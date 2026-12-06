import { describe, expect, it } from "vitest";
import type { ActionDef, ContentDB, GameState } from "@hearthforge/shared";
import { TICK_MS } from "@hearthforge/shared";
import { content } from "@hearthforge/content";
import { createGame } from "./state";
import { xpForLevel } from "./leveling";
import { advance } from "./tick";
import { addItem, itemCount, MAX_STACK } from "./inventory";
import {
  availableRefineRecipes,
  campRefineProgress,
  isRefineRecipe,
  refineAccCapMs,
  refineMsPerRun,
  refineRatePerHour,
  refineRecipeExclusion,
  refineRecipeGroups,
  refineRecipeMinLevel,
  refineRecipeRateAtLevel,
  refineRecipeRatePerHour,
  refineRecipeUnlocked,
  setCampRefineRecipe,
  tickCampRefine,
} from "./refine";
import type { RefineKind } from "./refine";

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2 (Spieler-Report, Chef-Vorgabe E2): Räucherhaus
 * Stufe III veredelt zusätzlich „Eintöpfe & Festmahle" und „Feldfrüchte & Backwaren".
 *
 * Deckt ab: Katalog-Inventur (welche Rezepte neu sind), Zulässigkeit je Stufe (I/II exakt wie vor
 * 1.5), exakter Mehr-Zutaten-Verbrauch (Inventar zuerst, dann Bank/Lager, alles oder nichts),
 * sauberes Ruhen bei fehlender Zutat / zu niedriger Stufe / vollem Ziel, offline == online,
 * Determinismus und die eisernen Regeln (kein RNG, kein XP, kein Mastery, keine Crafting-Statistik),
 * die Rezeptwahl-Übersicht (vier Gruppen) und Ausschlussgründe.
 */

const SMOKEHOUSE = "camp_smokehouse";
const SMELTER = "camp_smelter";

/** Die 19 Rezepte, die mit Stufe III neu wählbar werden (Stand Katalog 1.5). */
const TIER3_FEASTS = [
  "cook_marshroot_chowder",
  "cook_bloodgrain_stew",
  "cook_duskfin_rangers_stew",
  "cook_spellwarden_bisque",
  "cook_soulgourd_brisket",
  "cook_witherleek_bouillabaisse",
  "cook_witherleek_sharpshooters_pie",
  "cook_witherleek_arcane_broth",
  "cook_ambergrain_feast",
  "cook_voidray_banquet",
  "cook_abyssal_feast",
  "cook_soulfire_banquet",
  "cook_steelshot_bisque",
  "cook_spellflare_tisane",
];
const TIER3_CROPS = [
  "cook_ashroot_broth",
  "cook_grimwheat_porridge",
  "cook_gallows_preserve",
  "cook_honey_cake",
  "cook_starcap_risotto",
];

/** Soulfire-Bankett: 1 Seelenfisch + 2 Wyvernkeulen + 1 Bernsteinkorn + 1 Götteratem → 2 Bankette. */
const BANQUET = "cook_soulfire_banquet";
const BANQUET_INPUTS: Record<string, number> = {
  raw_soulfish: 1,
  raw_wyvern_haunch: 2,
  ambergrain: 1,
  herb_godsbreath: 1,
};
const BANQUET_OUT = "soulfire_banquet";
/**
 * claude:2026-12-05T08:59:57+01:00 — E6: das Bankett (24 s aktiv) läuft auf Stufe III mit 30 statt 60
 * Durchläufen pro Stunde (20 % der aktiven Grundrate 150/h) ⇒ ein Durchlauf dauert 120 000 ms.
 */
const BANQUET_RATE = 30;
const BANQUET_RUN_MS = refineMsPerRun(BANQUET_RATE);

/** Räucherhaus auf `level`, Kochen auf `cookingLevel`. Direkte buildings-Mutation ⇒ buildSeq anfassen. */
function smokehouseGame(level = 3, cookingLevel = 99): GameState {
  const s = createGame({ name: "Rauch" }, content, 1);
  if (level > 0) s.camp.buildings[SMOKEHOUSE] = level;
  s.camp.buildSeq += 1;
  s.skills.cooking = { xp: xpForLevel(cookingLevel) };
  return s;
}

/** Legt Zutaten für genau `runs` Bankett-Durchläufe in die Bank (= Lager-/Bankbestand). */
function stockBanquet(s: GameState, runs: number): void {
  for (const [id, qty] of Object.entries(BANQUET_INPUTS)) s.bank[id] = (s.bank[id] ?? 0) + qty * runs;
}

/** Gesamtbestand Inventar + Bank (die Quelle, aus der die Anlage zieht). */
function total(s: GameState, id: string): number {
  return itemCount(s.inventory, id) + (s.bank[id] ?? 0);
}

/**
 * Die Zulässigkeits-Regel von VOR 1.5 (refine.ts bis Task #366), wörtlich nachgebaut: der
 * Regressions-Anker für „Stufe I/II verhalten sich exakt wie heute".
 */
function legacyIsRefineRecipe(action: ActionDef | undefined, kind: RefineKind): boolean {
  if (!action) return false;
  if (action.skill !== (kind === "smeltRate" ? "smithing" : "cooking")) return false;
  if (!action.id.startsWith(kind === "smeltRate" ? "smelt_" : "cook_")) return false;
  const inputs = action.inputs;
  if (!inputs) return false;
  let shapeOk = false;
  if (inputs.length === 1) shapeOk = !!inputs[0]!.itemId && inputs[0]!.qty > 0;
  else if (inputs.length === 2) {
    const coal = inputs.filter((i) => i.itemId === "coal").length;
    shapeOk = coal === 1 && inputs.every((i) => !!i.itemId && i.qty > 0);
  }
  if (!shapeOk) return false;
  if (action.successBase !== undefined) return false;
  if (!Array.isArray(action.loot) || action.loot.length !== 1) return false;
  const out = action.loot[0]!;
  return !!out.itemId && out.chance >= 1 && out.min === out.max && out.min > 0;
}

describe("Räucherhaus III — Katalog-Inventur", () => {
  it("genau die 19 Rezepte aus Eintöpfe & Festmahle / Feldfrüchte & Backwaren kommen ab Stufe III dazu", () => {
    const tier3 = Object.values(content.actions)
      .filter((a) => refineRecipeMinLevel(a, "smokeRate") === 3)
      .map((a) => a.id)
      .sort();
    expect(tier3).toEqual([...TIER3_FEASTS, ...TIER3_CROPS].sort());
    // Jedes Rezept beider Gruppen ist dabei — keins fällt heute durch (fester Einzel-Output,
    // kein successBase, keine doppelte Zutat).
    for (const a of Object.values(content.actions)) {
      if (a.category !== "cook_feasts" && a.category !== "cook_crops") continue;
      expect(refineRecipeMinLevel(a, "smokeRate"), a.id).toBe(3);
      expect(refineRecipeExclusion(a, "smokeRate"), a.id).toBeNull();
    }
  });

  it("Basisrezepte: Zulässigkeit ab Stufe I ist für JEDE Aktion und BEIDE Anlagen exakt die Regel von vor 1.5", () => {
    let base = 0;
    for (const a of Object.values(content.actions)) {
      for (const kind of ["smeltRate", "smokeRate"] as const) {
        expect(refineRecipeMinLevel(a, kind) === 1, `${kind}:${a.id}`).toBe(legacyIsRefineRecipe(a, kind));
        if (kind === "smokeRate" && refineRecipeMinLevel(a, kind) === 1) base++;
      }
    }
    expect(base).toBe(31); // die 31 aus dem Spieler-Report (Fisch & Meeresgetier + Fleisch & Wildbret)
  });

  it("der Schmelzofen hat keine Erweiterung: Legierungen bleiben auch auf Stufe III unzulässig", () => {
    expect(refineRecipeMinLevel(content.actions.smelt_bronze, "smeltRate")).toBeNull();
    expect(isRefineRecipe(content.actions.smelt_bronze, "smeltRate")).toBe(false);
    // Kochrezepte gehören nie in den Schmelzofen, Festmahle auch nicht.
    expect(refineRecipeMinLevel(content.actions[BANQUET], "smeltRate")).toBeNull();
  });
});

describe("Räucherhaus III — Zulässigkeit je Stufe", () => {
  it("Stufe I/II: exakt die 31 Basisrezepte; Stufe III: 50", () => {
    const ids = (level: number): string[] =>
      availableRefineRecipes(smokehouseGame(level), content, SMOKEHOUSE).map((a) => a.id);
    const legacy = Object.values(content.actions)
      .filter((a) => legacyIsRefineRecipe(a, "smokeRate"))
      .map((a) => a.id);
    expect(ids(1)).toEqual(legacy);
    expect(ids(2)).toEqual(legacy);
    const l3 = ids(3);
    expect(l3.length).toBe(50);
    for (const id of [...legacy, ...TIER3_FEASTS, ...TIER3_CROPS]) expect(l3, id).toContain(id);
  });

  it("refineRecipeUnlocked folgt der Ausbaustufe", () => {
    for (const [level, expected] of [[1, false], [2, false], [3, true]] as const) {
      const s = smokehouseGame(level);
      expect(refineRecipeUnlocked(s, content, content.actions[BANQUET], "smokeRate"), `Stufe ${level}`).toBe(expected);
      expect(refineRecipeUnlocked(s, content, content.actions.cook_shrimp, "smokeRate"), `Stufe ${level}`).toBe(true);
    }
    expect(refineRecipeUnlocked(smokehouseGame(3), content, content.actions.smelt_bronze, "smeltRate")).toBe(false);
  });

  it("setCampRefineRecipe: Stufe II ⇒ tier_locked ohne Slot, Stufe III ⇒ ok; Skill-Level wird VOR der Stufe geprüft", () => {
    const s2 = smokehouseGame(2);
    expect(setCampRefineRecipe(s2, content, SMOKEHOUSE, BANQUET)).toBe("tier_locked");
    expect(setCampRefineRecipe(s2, content, SMOKEHOUSE, "cook_ashroot_broth")).toBe("tier_locked");
    expect(s2.camp.refine[SMOKEHOUSE]).toBeUndefined();
    // Basisrezepte laufen auf Stufe II wie bisher.
    expect(setCampRefineRecipe(s2, content, SMOKEHOUSE, "cook_shrimp")).toBe("ok");

    const low = smokehouseGame(1, 1);
    expect(setCampRefineRecipe(low, content, SMOKEHOUSE, BANQUET)).toBe("recipe_not_known");

    const s3 = smokehouseGame(3);
    expect(setCampRefineRecipe(s3, content, SMOKEHOUSE, BANQUET)).toBe("ok");
    expect(s3.camp.refine[SMOKEHOUSE]).toEqual({ recipeId: BANQUET, accMs: 0, produced: 0 });
    // Festmahle gehören nie in den Schmelzofen.
    s3.camp.buildings[SMELTER] = 3;
    s3.camp.buildSeq += 1;
    expect(setCampRefineRecipe(s3, content, SMELTER, BANQUET)).toBe("ineligible_recipe");
  });
});

describe("Räucherhaus III — Mehr-Zutaten-Verarbeitung", () => {
  it("verbraucht ALLE Zutaten in exakter Rezeptmenge, Inventar zuerst, dann Bank — Ausstoß 2 je Durchlauf", () => {
    const s = smokehouseGame();
    stockBanquet(s, 5);
    // Wyvernkeulen gemischt: 3 im Inventar, 7 in der Bank (5 Durchläufe × 2 = 10).
    s.bank.raw_wyvern_haunch = 7;
    addItem(s.inventory, content, "raw_wyvern_haunch", 3);
    expect(setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET)).toBe("ok");

    tickCampRefine(s, content, 5 * BANQUET_RUN_MS);

    const slot = s.camp.refine[SMOKEHOUSE]!;
    expect(slot.produced).toBe(5);
    expect(itemCount(s.inventory, BANQUET_OUT)).toBe(10);
    for (const id of Object.keys(BANQUET_INPUTS)) {
      expect(total(s, id), id).toBe(0);
      expect(s.bank[id], id).toBeUndefined(); // leer gebuchte Bank-Zellen verschwinden, nie 0/negativ
    }
    expect(slot.accMs).toBe(0);
  });

  it("ruht SAUBER, sobald EINE Zutat fehlt — keine Teilabbuchung der übrigen, kein negativer Bestand", () => {
    const s = smokehouseGame();
    s.bank.raw_soulfish = 100;
    s.bank.raw_wyvern_haunch = 100;
    s.bank.ambergrain = 100;
    s.bank.herb_godsbreath = 3; // reicht für genau 3 Durchläufe
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);

    tickCampRefine(s, content, 3_600_000); // Zeit für 30, Götteratem für 3
    const slot = s.camp.refine[SMOKEHOUSE]!;
    expect(slot.produced).toBe(3);
    expect(itemCount(s.inventory, BANQUET_OUT)).toBe(6);
    expect(s.bank.raw_soulfish).toBe(97);
    expect(s.bank.raw_wyvern_haunch).toBe(94);
    expect(s.bank.ambergrain).toBe(97);
    expect(s.bank.herb_godsbreath).toBeUndefined();
    expect(slot.accMs).toBe(BANQUET_RUN_MS); // genau ein aufgeladener (Bankett-)Durchlauf
    for (const [id, qty] of Object.entries(s.bank)) expect(qty, id).toBeGreaterThan(0);
    for (const cell of s.inventory.slots) if (cell) expect(cell.qty).toBeGreaterThan(0);

    // Nachfüllen ⇒ der aufgeladene Durchlauf löst sofort aus und verbraucht ALLE Zutaten.
    s.bank.herb_godsbreath = 1;
    tickCampRefine(s, content, 1);
    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(4);
    expect(s.bank.raw_soulfish).toBe(96);
    expect(s.bank.raw_wyvern_haunch).toBe(92);
    expect(s.bank.ambergrain).toBe(96);
    expect(s.bank.herb_godsbreath).toBeUndefined();
  });

  it("von Anfang an fehlt eine Zutat komplett ⇒ nichts wird angetastet, kein Crash", () => {
    const s = smokehouseGame();
    s.bank.raw_soulfish = 50;
    s.bank.raw_wyvern_haunch = 50;
    s.bank.ambergrain = 50; // kein Götteratem
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    expect(() => tickCampRefine(s, content, 3_600_000)).not.toThrow();
    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(0);
    expect(s.bank).toMatchObject({ raw_soulfish: 50, raw_wyvern_haunch: 50, ambergrain: 50 });
    expect(itemCount(s.inventory, BANQUET_OUT)).toBe(0);
  });

  it("Stufe-III-Rezept auf Stufe II (Slot per Hand) ruht still — kein Aufladen, kein Verbrauch; ab Stufe III läuft es von selbst an", () => {
    const s = smokehouseGame(2);
    stockBanquet(s, 100);
    s.camp.refine[SMOKEHOUSE] = { recipeId: BANQUET, accMs: 0, produced: 0 };

    tickCampRefine(s, content, 3_600_000);
    expect(s.camp.refine[SMOKEHOUSE]).toEqual({ recipeId: BANQUET, accMs: 0, produced: 0 });
    expect(total(s, "raw_soulfish")).toBe(100);

    s.camp.buildings[SMOKEHOUSE] = 3;
    s.camp.buildSeq += 1;
    tickCampRefine(s, content, 3_600_000);
    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(BANQUET_RATE);
    expect(itemCount(s.inventory, BANQUET_OUT)).toBe(2 * BANQUET_RATE);
    expect(total(s, "raw_wyvern_haunch")).toBe(200 - 2 * BANQUET_RATE);
  });

  it("Feldfrüchte: Aschwurzelbrühe (2 Aschwurzeln + 1 Wasserfläschchen → 1) läuft ab Stufe III mit exakter Menge", () => {
    const s = smokehouseGame(3, 1);
    s.bank.ashroot = 20;
    s.bank.vial_of_water = 7;
    expect(setCampRefineRecipe(s, content, SMOKEHOUSE, "cook_ashroot_broth")).toBe("ok");
    tickCampRefine(s, content, 3_600_000);
    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(7); // Wasser reicht für 7
    expect(s.bank.ashroot).toBe(6);
    expect(s.bank.vial_of_water).toBeUndefined();
    expect(itemCount(s.inventory, "ashroot_broth")).toBe(7);
  });

  it("vergibt WEDER Skill-XP NOCH Mastery NOCH Crafting-Statistik und zieht KEINEN RNG", () => {
    const s = smokehouseGame();
    stockBanquet(s, 100);
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    const xpBefore = s.skills.cooking!.xp;
    const statsBefore = JSON.stringify(s.stats);
    const rngBefore = { ...s.rng };
    const eliteRngBefore = { ...s.eliteRng };

    tickCampRefine(s, content, 3_600_000);

    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(BANQUET_RATE);
    expect(s.skills.cooking!.xp).toBe(xpBefore);
    expect(s.mastery[BANQUET]).toBeUndefined();
    expect(JSON.stringify(s.stats)).toBe(statsBefore);
    expect(s.rng).toEqual(rngBefore);
    expect(s.eliteRng).toEqual(eliteRngBefore);
  });
});

describe("Räucherhaus III — Platz für den ganzen Ausstoß", () => {
  /** Inventar voll: Fach 0 = Bankett-Stapel mit `stack` Stück, Rest fremde Waren. */
  function fullInventory(s: GameState, stack: number): void {
    addItem(s.inventory, content, BANQUET_OUT, stack);
    const fillers = Object.keys(content.items).filter(
      (id) => id !== BANQUET_OUT && !(id in BANQUET_INPUTS),
    );
    let f = 0;
    while (s.inventory.slots.some((cell) => cell === null)) addItem(s.inventory, content, fillers[f++]!, 1);
  }

  it("Stapel hat nur Luft für 1 von 2 Stück, Inventar voll, Auto-Bank aus ⇒ sauberer Stopp, kein Postfach", () => {
    const s = smokehouseGame();
    s.settings.autoBank = false;
    stockBanquet(s, 10);
    fullInventory(s, MAX_STACK - 1);
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);

    tickCampRefine(s, content, 3_600_000);
    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(0);
    expect(itemCount(s.inventory, BANQUET_OUT)).toBe(MAX_STACK - 1);
    expect(total(s, "raw_soulfish")).toBe(10); // Material unangetastet
    expect(s.mailbox.length).toBe(0);
  });

  it("dieselbe Lage mit Auto-Bank ⇒ läuft, der Rest geht in die Bank (nicht ins Postfach)", () => {
    const s = smokehouseGame();
    s.settings.autoBank = true;
    stockBanquet(s, 3);
    fullInventory(s, MAX_STACK - 1);
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);

    tickCampRefine(s, content, 3_600_000);
    expect(s.camp.refine[SMOKEHOUSE]!.produced).toBe(3);
    expect(itemCount(s.inventory, BANQUET_OUT) + (s.bank[BANQUET_OUT] ?? 0)).toBe(MAX_STACK - 1 + 6);
    expect(s.mailbox.length).toBe(0);
  });
});

/**
 * claude:2026-12-05T08:59:57+01:00 — Update 1.5 P2, Chef-Entscheid E6: die Rate der Erweiterungs-
 * Rezepte hängt an der Rezeptdauer, höchstens 20 % der aktiven Grundrate (3 600 000 / durationMs).
 * Basisrezepte bleiben bit-gleich (Rate 20/40/60, Klemme, Fortschritt).
 */
describe("Räucherhaus III — Rate an die Rezeptdauer gekoppelt (E6)", () => {
  /** Erwartete Durchläufe/h auf Stufe III (Katalog 1.5): min(60, floor(720 000 / durationMs)). */
  const EXPECTED_RATE_III: Record<string, number> = {
    cook_marshroot_chowder: 51,
    cook_bloodgrain_stew: 45,
    cook_duskfin_rangers_stew: 60,
    cook_spellwarden_bisque: 60,
    cook_soulgourd_brisket: 40,
    cook_witherleek_bouillabaisse: 36,
    cook_witherleek_sharpshooters_pie: 36,
    cook_witherleek_arcane_broth: 36,
    cook_ambergrain_feast: 32,
    cook_voidray_banquet: 36,
    cook_abyssal_feast: 32,
    cook_soulfire_banquet: 30,
    cook_steelshot_bisque: 51,
    cook_spellflare_tisane: 51,
    cook_ashroot_broth: 60,
    cook_grimwheat_porridge: 60,
    cook_gallows_preserve: 55,
    cook_honey_cake: 60,
    cook_starcap_risotto: 48,
  };

  /** Anteil an der aktiven Grundrate, mit der TATSÄCHLICHEN Durchlauf-Dauer gerechnet (wie der Tick). */
  function activeShare(action: ActionDef, rate: number): number {
    return action.durationMs / refineMsPerRun(rate);
  }

  /** Höchster Anteil eines Basisrezepts (1 Zutat) auf Stufe III — der Maßstab aus E6. */
  const baseMaxShare = Math.max(
    ...Object.values(content.actions)
      .filter((a) => refineRecipeMinLevel(a, "smokeRate") === 1)
      .map((a) => activeShare(a, 60)),
  );

  it("Maßstab: das teuerste Basisrezept liegt bei genau 20 % (Idolschuppe 12 s bei 60/h)", () => {
    expect(baseMaxShare).toBeCloseTo(0.2, 10);
  });

  it("die Erwartungstabelle deckt genau die 19 neuen Rezepte ab", () => {
    expect(Object.keys(EXPECTED_RATE_III).sort()).toEqual([...TIER3_FEASTS, ...TIER3_CROPS].sort());
  });

  it.each([...TIER3_FEASTS, ...TIER3_CROPS])(
    "%s: Anteil an der aktiven Grundrate ≤ 20 % und ≤ dem teuersten Basisrezept",
    (id) => {
      const action = content.actions[id]!;
      const s = smokehouseGame(3);
      const rate = refineRecipeRatePerHour(s, content, action, "smokeRate");
      expect(rate).toBe(EXPECTED_RATE_III[id]);
      expect(refineRecipeRateAtLevel(content, action, "smokeRate", 3)).toBe(rate);
      expect(rate).toBeGreaterThanOrEqual(1);
      expect(rate).toBeLessThanOrEqual(refineRatePerHour(s, content, "smokeRate"));
      const share = activeShare(action, rate);
      expect(share, `${id} Anteil ${share}`).toBeLessThanOrEqual(0.2);
      expect(share).toBeLessThanOrEqual(baseMaxShare);
      expect(share).toBeLessThanOrEqual(0.3); // Leitplanke encampment-balance.md §4
    },
  );

  it.each([...TIER3_FEASTS, ...TIER3_CROPS])(
    "%s: der Tick schafft in 1 h exakt die angezeigte Rate (Zutaten satt)",
    (id) => {
      const action = content.actions[id]!;
      const s = smokehouseGame(3);
      for (const input of action.inputs!) s.bank[input.itemId] = input.qty * 500;
      expect(setCampRefineRecipe(s, content, SMOKEHOUSE, id)).toBe("ok");
      tickCampRefine(s, content, 3_600_000);
      const rate = EXPECTED_RATE_III[id]!;
      const slot = s.camp.refine[SMOKEHOUSE]!;
      expect(slot.produced).toBe(Math.floor(3_600_000 / refineMsPerRun(rate)));
      expect(slot.produced).toBeLessThanOrEqual(rate);
      const out = action.loot[0]!;
      expect(itemCount(s.inventory, out.itemId) + (s.bank[out.itemId] ?? 0)).toBe(slot.produced * out.min);
    },
  );

  it("Basisrezepte bleiben bit-gleich: Rate je Stufe = Gebäude-Rate (beide Anlagen, alle Stufen)", () => {
    let checked = 0;
    for (const action of Object.values(content.actions)) {
      for (const kind of ["smeltRate", "smokeRate"] as const) {
        if (refineRecipeMinLevel(action, kind) !== 1) continue;
        for (const [level, rate] of [[1, 20], [2, 40], [3, 60]] as const) {
          expect(refineRecipeRateAtLevel(content, action, kind, level), `${action.id} L${level}`).toBe(rate);
        }
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(40); // 31 Kochrezepte + die Schmelzrezepte
    for (const level of [1, 2, 3]) {
      const s = smokehouseGame(level);
      for (const action of Object.values(content.actions)) {
        if (refineRecipeMinLevel(action, "smokeRate") !== 1) continue;
        expect(refineRecipeRatePerHour(s, content, action, "smokeRate")).toBe(refineRatePerHour(s, content, "smokeRate"));
      }
    }
  });

  it("Basisrezept im Räucherhaus III: 60 Durchläufe/h, Klemme genau ein 60-s-Durchlauf (wie vor E6)", () => {
    const s = smokehouseGame(3);
    s.bank.raw_shrimp = 61;
    setCampRefineRecipe(s, content, SMOKEHOUSE, "cook_shrimp");
    tickCampRefine(s, content, 3_600_000 + 59_999);
    const slot = s.camp.refine[SMOKEHOUSE]!;
    expect(slot.produced).toBe(60);
    expect(slot.accMs).toBe(59_999);
    tickCampRefine(s, content, 1);
    expect(slot.produced).toBe(61);
    expect(s.bank.raw_shrimp).toBeUndefined(); // Vorrat aufgebraucht ⇒ Anlage lädt nur auf
    tickCampRefine(s, content, 3_600_000);
    expect(slot.accMs).toBe(refineMsPerRun(60));
  });

  it("refineAccCapMs: Schmelzofen und Räucherhaus I/II unverändert, Räucherhaus III trägt den längsten Rezept-Durchlauf", () => {
    const camp = (id: string, level: number) => ({ buildings: { [id]: level } }) as unknown as GameState["camp"];
    expect(refineAccCapMs(camp(SMELTER, 1), content, "smeltRate")).toBe(180_000);
    expect(refineAccCapMs(camp(SMELTER, 2), content, "smeltRate")).toBe(90_000);
    expect(refineAccCapMs(camp(SMELTER, 3), content, "smeltRate")).toBe(60_000);
    expect(refineAccCapMs(camp(SMOKEHOUSE, 1), content, "smokeRate")).toBe(180_000);
    expect(refineAccCapMs(camp(SMOKEHOUSE, 2), content, "smokeRate")).toBe(90_000);
    expect(refineAccCapMs(camp(SMOKEHOUSE, 3), content, "smokeRate")).toBe(BANQUET_RUN_MS);
    expect(refineAccCapMs(null, content, "smokeRate")).toBe(180_000);
    // Jeder Stufe-III-Durchlauf passt unter die Klemme ⇒ der Load schneidet nie legitimen Fortschritt ab.
    for (const id of [...TIER3_FEASTS, ...TIER3_CROPS]) {
      expect(refineMsPerRun(EXPECTED_RATE_III[id]!)).toBeLessThanOrEqual(refineAccCapMs(camp(SMOKEHOUSE, 3), content, "smokeRate"));
    }
  });

  it("campRefineProgress rechnet mit der Rezept-Dauer (Bankett 120 s, Basisrezept 60 s)", () => {
    const s = smokehouseGame(3);
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    s.camp.refine[SMOKEHOUSE]!.accMs = 60_000;
    expect(campRefineProgress(s, content, SMOKEHOUSE)).toBe(0.5);
    setCampRefineRecipe(s, content, SMOKEHOUSE, "cook_shrimp");
    s.camp.refine[SMOKEHOUSE]!.accMs = 30_000;
    expect(campRefineProgress(s, content, SMOKEHOUSE)).toBe(0.5);
  });

  it("Vorschau für gesperrte Stufen: die Rate wächst mit der Stufe, bleibt aber unter dem Anteil-Deckel", () => {
    const action = content.actions[BANQUET]!;
    expect(refineRecipeRateAtLevel(content, action, "smokeRate", 3)).toBe(BANQUET_RATE);
    expect(refineRecipeRateAtLevel(content, action, "smokeRate", 0)).toBe(0);
    const s = smokehouseGame(0);
    expect(refineRecipeRatePerHour(s, content, action, "smokeRate")).toBe(0);
  });
});

describe("Räucherhaus III — offline == online, Determinismus", () => {
  function build(): GameState {
    // Kochen 98 (Bankett-Anforderung), nicht 99: der Meisterring für Kochen 99 käme sonst über den
    // advance-Pfad zu unterschiedlichen Zeitpunkten ins Inventar (mit der Veredelung unverwandt).
    const s = smokehouseGame(3, 98);
    stockBanquet(s, 40);
    addItem(s.inventory, content, "raw_wyvern_haunch", 5); // gemischte Quelle Inventar + Bank
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    return s;
  }

  it("ein großer Sprung == lauter Einzel-Ticks (tickCampRefine)", () => {
    const bulk = build();
    const stepwise = build();
    const windowMs = 45 * 60_000;
    tickCampRefine(bulk, content, windowMs);
    for (let i = 0; i < windowMs / TICK_MS; i++) tickCampRefine(stepwise, content, TICK_MS);
    expect(bulk.camp.refine).toEqual(stepwise.camp.refine);
    expect(bulk.inventory).toEqual(stepwise.inventory);
    expect(bulk.bank).toEqual(stepwise.bank);
    expect(bulk.camp.refine[SMOKEHOUSE]!.produced).toBe(22); // 45 min × 30/h = 22,5 ⇒ 22 (Zutaten für 40)
  });

  it("über den echten advance-Pfad: Live (1-s-Schritte) und Offline-Nachholen sind identisch", () => {
    const live = build();
    const offline = build();
    const windowMs = 20 * 60_000;
    for (let i = 0; i < windowMs / 1000; i++) advance(live, content, 1000);
    advance(offline, content, windowMs, { offline: true });
    expect(live.camp.refine[SMOKEHOUSE]!.produced).toBe(10); // 20 min × 30/h
    expect(offline.camp.refine).toEqual(live.camp.refine);
    expect(offline.inventory.slots).toEqual(live.inventory.slots);
    expect(offline.bank).toEqual(live.bank);
    expect(offline.rng).toEqual(live.rng);
  });

  it("zwei identische Läufe liefern byte-gleiche Ergebnisse", () => {
    const a = build();
    const b = build();
    advance(a, content, 30 * 60_000, { offline: true });
    advance(b, content, 30 * 60_000, { offline: true });
    expect(JSON.stringify({ r: a.camp.refine, i: a.inventory, b: a.bank, rng: a.rng })).toBe(
      JSON.stringify({ r: b.camp.refine, i: b.inventory, b: b.bank, rng: b.rng }),
    );
  });
});

describe("Räucherhaus III — Rezeptwahl-Übersicht und Ausschlussgründe", () => {
  it("vier Gruppen in Katalog-Reihenfolge; die zwei neuen sind bis Stufe II gesperrt", () => {
    const g2 = refineRecipeGroups(smokehouseGame(2), content, SMOKEHOUSE);
    expect(g2.map((g) => g.category)).toEqual(["cook_fish", "cook_meat", "cook_feasts", "cook_crops"]);
    expect(g2.map((g) => g.minLevel)).toEqual([1, 1, 3, 3]);
    for (const g of g2) {
      const expected = g.minLevel === 3 ? "tier_locked" : "ok";
      for (const e of g.entries) expect(e.status, e.action.id).toBe(expected);
    }
    expect(g2[2]!.entries.map((e) => e.action.id).sort()).toEqual([...TIER3_FEASTS].sort());
    expect(g2[3]!.entries.map((e) => e.action.id).sort()).toEqual([...TIER3_CROPS].sort());
    // Innerhalb der Gruppe nach Rezept-Level sortiert.
    for (const g of g2) {
      const lv = g.entries.map((e) => e.action.levelRequired ?? 1);
      expect(lv).toEqual([...lv].sort((x, y) => x - y));
    }

    const g3 = refineRecipeGroups(smokehouseGame(3), content, SMOKEHOUSE);
    for (const g of g3) for (const e of g.entries) expect(e.status, e.action.id).toBe("ok");
    expect(g3.reduce((n, g) => n + g.entries.length, 0)).toBe(50);
  });

  it("zeigt nur beherrschte Rezepte (Kochen 1: Feldfrüchte nur die Aschwurzelbrühe, Eintöpfe leer)", () => {
    const g = refineRecipeGroups(smokehouseGame(1, 1), content, SMOKEHOUSE);
    expect(g.map((x) => x.category)).toEqual(["cook_fish", "cook_meat", "cook_feasts", "cook_crops"]);
    expect(g[2]!.entries).toEqual([]);
    expect(g[3]!.entries.map((e) => e.action.id)).toEqual(["cook_ashroot_broth"]);
  });

  it("Schmelzofen: eine flache Gruppe, exakt die bisherige Liste", () => {
    const s = smokehouseGame();
    s.camp.buildings[SMELTER] = 3;
    s.camp.buildSeq += 1;
    s.skills.smithing = { xp: xpForLevel(99) };
    const groups = refineRecipeGroups(s, content, SMELTER);
    expect(groups.length).toBe(1);
    expect(groups[0]!.category).toBeNull();
    expect(groups[0]!.entries.map((e) => e.action.id)).toEqual(
      availableRefineRecipes(s, content, SMELTER).map((a) => a.id),
    );
    expect(refineRecipeGroups(s, content, "camp_sawpit")).toEqual([]);
  });

  it("unzulässige Rezepte einer neuen Gruppe erscheinen mit Grund; in den Basisgruppen bleiben sie unsichtbar", () => {
    const base = content.actions[BANQUET]!;
    const extra: Record<string, ActionDef> = {
      cook_zz_roll: { ...base, id: "cook_zz_roll", successBase: 0.5 },
      cook_zz_chance: { ...base, id: "cook_zz_chance", loot: [{ ...base.loot[0]!, chance: 0.5 }] },
      cook_zz_range: { ...base, id: "cook_zz_range", loot: [{ ...base.loot[0]!, min: 1, max: 3 }] },
      cook_zz_dupe: {
        ...base,
        id: "cook_zz_dupe",
        inputs: [{ itemId: "raw_soulfish", qty: 1 }, { itemId: "raw_soulfish", qty: 1 }, { itemId: "ambergrain", qty: 1 }],
      },
      cook_zz_fishmix: {
        ...base,
        id: "cook_zz_fishmix",
        category: "cook_fish",
        inputs: [{ itemId: "raw_soulfish", qty: 1 }, { itemId: "ambergrain", qty: 1 }],
      },
    };
    const mod = { ...content, actions: { ...content.actions, ...extra } } as ContentDB;

    expect(refineRecipeExclusion(extra.cook_zz_roll!, "smokeRate")).toBe("success_roll");
    expect(refineRecipeExclusion(extra.cook_zz_chance!, "smokeRate")).toBe("random_output");
    expect(refineRecipeExclusion(extra.cook_zz_range!, "smokeRate")).toBe("random_output");
    expect(refineRecipeExclusion(extra.cook_zz_dupe!, "smokeRate")).toBe("input_shape");
    expect(refineRecipeExclusion(extra.cook_zz_fishmix!, "smokeRate")).toBe("input_shape");
    for (const a of Object.values(extra)) expect(isRefineRecipe(a, "smokeRate"), a.id).toBe(false);

    const s = smokehouseGame(3);
    const groups = refineRecipeGroups(s, mod, SMOKEHOUSE);
    const feasts = groups.find((g) => g.category === "cook_feasts")!;
    const excluded = feasts.entries.filter((e) => e.status === "excluded");
    expect(excluded.map((e) => [e.action.id, e.exclusion])).toEqual([
      ["cook_zz_roll", "success_roll"],
      ["cook_zz_chance", "random_output"],
      ["cook_zz_range", "random_output"],
      ["cook_zz_dupe", "input_shape"],
    ]);
    const fish = groups.find((g) => g.category === "cook_fish")!;
    expect(fish.entries.some((e) => e.action.id === "cook_zz_fishmix")).toBe(false);
    expect(setCampRefineRecipe(s, mod, SMOKEHOUSE, "cook_zz_roll")).toBe("ineligible_recipe");
    expect(setCampRefineRecipe(s, mod, SMOKEHOUSE, "cook_zz_dupe")).toBe("ineligible_recipe");
  });
});
