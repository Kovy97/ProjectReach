import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { EquipSlot, GameState, ItemId, WeaponStyle } from "@hearthforge/shared";
import { PARAGON_DUNGEON_ID, PARAGON_KEY_ITEM_ID, QUIVER_CAPACITY, affixAppliesToItem } from "@hearthforge/shared";
import { computeStats } from "./character";
import { unlockDungeonsForKey } from "./dungeon";
import { trinityGatePasses } from "./enchant";
import { meetsRequirements, offhandFitsMain } from "./equipment";
import { heavyHitDamping } from "./heavy-hit";
import { addItem, expandBaseCapacity, itemCount } from "./inventory";
import { xpForLevel } from "./leveling";
import { startParagonFloor } from "./paragon";
import { createGame } from "./state";
import { advance } from "./tick";

/**
 * Paragonturm-Machbarkeits-Korridor (BLOCKER-Fix Welle BB, 2026-07-16).
 *
 * Befund (design/fun-review/paragon-aldric.md #1): `paragonScaledMonster` erbte die
 * SEKUNDÄRWERTE der L175–242-Pool-Monster roh (Rüstung 90–170, Enrage ×1,7–1,8, Ausweichen 86,
 * Regen, Inflicts) — der Turm begann oberhalb der Story-Endgame-Decke und Chronik-Kapitel 21
 * („Erreiche Etage 5") war mit realistischem Gear unabschließbar. Fix: Sekundärwert-Rampe +
 * HP-Onramp in paragon.ts; Kalibrierung/Messwerte in design/balance-paragon-calibration.md.
 *
 * Diese Suite friert den beschlossenen Korridor als DETERMINISTISCHE Engine-Sims ein
 * (echtes `advance`→`combatStep`, feste Seeds — kein Flake; Muster: paragon.test.ts Envelope):
 *  §1 Etage 1: Tod-Risiko 0, TTK ≤ ~30 s (Median-Toleranz 36 s) — „unten Tempo".
 *  §2 Kapitel-21-Onramp: E1→E5 ohne Tod ≥ 70 % je Referenz, ≥ 80 % über alle Referenzen (gemessen
 *     2026-07-16: 100 % je Stil bei N=150; 2026-12-05 mit den legalen Referenzen 100 % bei N=25 — die
 *     Schwellen sind bewusst tolerant, damit normale Combat-Balance-Wellen den Guard nicht reißen, ein
 *     Regressions-Rückfall Richtung „Wand auf Etage 3" aber sofort).
 *  §3 Oben bleibt der Turm hart: E10 fordernd, E20 = Wand für das Referenz-Loadout
 *     (BiS-/Suffix-Territorium; ab E20 sind Rampe & Onramp exakt ×1 — Formel-Guard in
 *     paragon.test.ts — d.h. die Alt-Härte dort ist unverändert).
 *
 * claude:2026-12-05T15:17:48+01:00 — 1.5 K3-Nachtrag (design/1.5/rebalancing-results.md §12, Wuchtdämpfung
 * design/1.5/balance-wuchtdaempfung.md): Die alte Fernkampf-Referenz „Kurzbogen + Kiteschild" war im Spiel nicht
 * anlegbar (Bögen sind seit 1.4.0 zweihändig, einzige Nebenhand ist der Köcher; `offhandFitsMain`) und trug als
 * einzige den alten §3-Guard „E10: mindestens ein Tod". Mit legaler Ausrüstung stirbt auf E10 seit der Wuchtdämpfung
 * niemand mehr (vorher Großschwert/Bogen 6/6 Tode = Wand). Darum:
 *  - REFERENZEN sind jetzt die vier legalen Kapitel-20-craft-Loadouts (Nahkampf mit Schild = Block-Zweig, Nahkampf
 *    Zweihand = Dämpfungs-Zweig, Fernkampf Bogen + Köcher in Leder, Magie mit Schild). Der Existenz-Guard prüft
 *    zusätzlich die Anlegbarkeit (Nebenhand, Runen-Klassen-Gate, appliesTo, Anforderungen, K3-Zweig).
 *  - „E10 fordernd" wird über das Auto-Essen belegt statt über Tode: jede Referenz cleart E10, braucht dafür aber im
 *    Median ≥ 15 Bankette (gemessen 26–43; E1: 0). Gleichzeitig keine neue Wand unten (≥ 3/6 Clears je Referenz).
 *  - „E20 = Wand" doppelt: ab Checkpoint E10 klettert keine Referenz bis E20 (gemessen: alle sterben bis E15), und
 *    der E20-Boss frisch ist keine Freikarte (≤ 2/4 je Referenz, ≤ 4/16 gesamt; gemessen 0/1/1/0).
 *  Die Turmkurve selbst ist unverändert (Entscheid E1c).
 *
 * REFERENZ-LOADOUTS = das Kapitel-20-„craft"-Loadout des Drazhan-Audits (§3, design/balance-drazhan-audit.md):
 * 100 % craft-garantiert — volles Godiron-Panzer-Set (Fernkampf: Leerenleder, die Fernkampf-Rüstung der Stufe 99) +
 * Godgem-Schmuck, Tier-III-Runen (Waffen-Rune je Stil; Ägide auf jedem Plattenteil und dem Schild, Ausweichen auf
 * jedem Lederteil), Skills 99, Auto-Eat Tier 3 mit soulfire_banquet; der Bogen schießt Götzeneisen-Pfeile aus dem
 * Köcher. KEINE Suffixe, kein Pet, keine Chase-Items, KEIN Auto-Trank, KEINE Tonika — bewusst der nackte,
 * garantierte Craft-Floor.
 *
 * TRANK-/TONIKA-HONESTY (SAVE-69-Fund, 2026-07-18): die ursprüngliche Fassung DEKLARIERTE
 * godbloom_infusion @40 % + 3 Tonika, aber beim alten MAX_STACK 999 fraßen die 100k Banquet
 * ALLE ~80 Slots — Tränke/Tonika kamen real NIE ins Inventar (addItem lieferte 0, useConsumable
 * false). Die komplette Welle-BB-Kalibrierung (Onramp-Quoten, „E10 fordernd, E20 Wand") wurde
 * also faktisch am potion-losen Floor gemessen. Mit MAX_STACK 9999 passte plötzlich alles —
 * und der Korridor kippte: E10–E18 todesfrei, E20-Boss fällt für Melee in 2/6 Läufen (Messung
 * 2026-07-18, N=6 je Stil). Damit dieser Guard weiter EXAKT die kalibrierte Größe misst, ist
 * der Trank-/Tonika-Verzicht jetzt EXPLIZIT (kein stiller Fixture-Nebeneffekt mehr). Der
 * Balance-Befund „Kapitel-20-Gear + Auto-Trank/Tonika trivialisiert E10–E18" liegt beim
 * CEO/balance-designer (Kandidat für den Armor-Trinity-/Turm-Balance-Block) — ein Turm-Härtungs-
 * Pass misst dann ehrlich NEU und pinnt beide Varianten.
 */

// claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: Rüstungs-Kits je Trinity-Klasse statt eines gemeinsamen Panzer-Kits mit Schild.
type ArmorSlot = "helmet" | "body" | "legs" | "gloves" | "boots";
const PLATE: Record<ArmorSlot, ItemId> = {
  helmet: "godiron_fullhelm",
  body: "godiron_platebody",
  legs: "godiron_platelegs",
  gloves: "godiron_gauntlets",
  boots: "godiron_sabatons",
};
const LEATHER: Record<ArmorSlot, ItemId> = {
  helmet: "voidhide_helm",
  body: "voidhide_body",
  legs: "voidhide_legs",
  gloves: "voidhide_vambraces",
  boots: "voidhide_boots",
};
const JEWELRY: Partial<Record<EquipSlot, ItemId>> = {
  amulet: "godgem_amulet",
  ring1: "godgem_ring",
  ring2: "godgem_ring",
};

/** claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: ein legales Kapitel-20-craft-Loadout (anlegbar, s. assertLoadoutLegal). */
interface ReferenceLoadout {
  style: WeaponStyle;
  mainhand: ItemId;
  offhand: ItemId | null;
  armor: Record<ArmorSlot, ItemId>;
  /** Tier-III-Rune auf jedem Rüstungsteil (Klasse passend: Ägide → Platte, Ausweichen → Leder). */
  armorAffix: string;
  weaponAffix: string;
  /** Tier-III-Rune auf der Nebenhand (nur Schild: Ägide). */
  offhandAffix: string | null;
  /** Im Köcher geladener Pfeil (nur Bogen + Köcher). */
  arrow: ItemId | null;
  /** Erwarteter Wuchtdämpfungs-Zweig (heavy-hit.ts): Schild-Block, Platten-/Leder-Dämpfung oder Magie (keine). */
  heavyHit: "block" | "damping" | "magic";
}

// claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: vier legale Referenzen; Nahkampf mit UND ohne Schild, weil beide Zweige im Spiel real sind.
const REFERENCES = {
  melee_shield: {
    style: "melee",
    mainhand: "godiron_mace",
    offhand: "godiron_kiteshield",
    armor: PLATE,
    armorAffix: "affix_aegis",
    weaponAffix: "affix_keen",
    offhandAffix: "affix_aegis",
    arrow: null,
    heavyHit: "block",
  },
  melee_2h: {
    style: "melee",
    mainhand: "godiron_greatsword",
    offhand: null,
    armor: PLATE,
    armorAffix: "affix_aegis",
    weaponAffix: "affix_keen",
    offhandAffix: null,
    arrow: null,
    heavyHit: "damping",
  },
  ranged: {
    style: "ranged",
    mainhand: "godiron_shortbow",
    offhand: "godiron_quiver",
    armor: LEATHER,
    armorAffix: "affix_evasion",
    weaponAffix: "affix_hunter",
    offhandAffix: null,
    arrow: "godiron_arrow",
    heavyHit: "damping",
  },
  magic: {
    style: "magic",
    mainhand: "godiron_wand",
    offhand: "godiron_kiteshield",
    armor: PLATE,
    armorAffix: "affix_aegis",
    weaponAffix: "affix_arcane",
    offhandAffix: "affix_aegis",
    arrow: null,
    heavyHit: "magic",
  },
} satisfies Record<string, ReferenceLoadout>;
type ReferenceId = keyof typeof REFERENCES;
const REFERENCE_IDS = Object.keys(REFERENCES) as ReferenceId[];

/** Existenz-Guard: reißt laut bei Content-Renames statt still ein schwächeres Loadout zu messen. */
function assertLoadoutContent(): void {
  // claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: alle vier Referenzen inkl. Köcher, Pfeil und Leder-Kit.
  for (const ref of REFERENCE_IDS) {
    const r: ReferenceLoadout = REFERENCES[ref];
    const ids: ItemId[] = [
      r.mainhand,
      ...(r.offhand ? [r.offhand] : []),
      ...Object.values(r.armor),
      ...(Object.values(JEWELRY) as ItemId[]),
      ...(r.arrow ? [r.arrow] : []),
      "soulfire_banquet",
    ];
    for (const id of ids) expect(content.items[id], `${ref}: Loadout-Item ${id} fehlt im Content`).toBeDefined();
    for (const a of [r.weaponAffix, r.armorAffix, ...(r.offhandAffix ? [r.offhandAffix] : [])]) {
      expect(content.affixes?.[a], `${ref}: Loadout-Affix ${a} fehlt im Content`).toBeDefined();
    }
  }
}

/**
 * claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: Anlegbarkeits-Guard. Die alte Referenz „Kurzbogen + Kiteschild" war nicht
 * anlegbar und hat den §3-Guard getragen; jede Referenz muss jetzt dieselben Regeln bestehen wie im Spiel (Nebenhand zur
 * Haupthand, Runen-Typ und Trinity-Klasse je Teil, Stufen-Anforderungen) und den erwarteten Wuchtdämpfungs-Zweig treffen.
 */
function assertLoadoutLegal(ref: ReferenceId): void {
  const r: ReferenceLoadout = REFERENCES[ref];
  const main = content.items[r.mainhand]!;
  const off = r.offhand ? content.items[r.offhand]! : null;
  expect(main.weaponStyle, `${ref}: Waffenstil der Haupthand`).toBe(r.style);
  expect(offhandFitsMain(main, off), `${ref}: ${r.offhand} passt nicht neben ${r.mainhand}`).toBe(true);
  const runeTargets: Array<[string, ItemId]> = [
    [r.weaponAffix, r.mainhand],
    ...Object.values(r.armor).map((id): [string, ItemId] => [r.armorAffix, id]),
    ...(r.offhand && r.offhandAffix ? [[r.offhandAffix, r.offhand] as [string, ItemId]] : []),
  ];
  for (const [affixId, itemId] of runeTargets) {
    const def = content.affixes![affixId]!;
    const base = content.items[itemId]!;
    expect(affixAppliesToItem(def.appliesTo, base), `${ref}: ${affixId} passt nicht auf ${itemId} (appliesTo)`).toBe(true);
    expect(trinityGatePasses(def, 3, base), `${ref}: ${affixId} III verletzt das Klassen-Gate auf ${itemId}`).toBe(true);
  }
  const s = buildChapter20(ref, 1);
  for (const id of Object.values(s.character.equipment)) {
    if (id) expect(meetsRequirements(s, content.items[id]!), `${ref}: Anforderung von ${id}`).toBe(true);
  }
  const stats = computeStats(s, content);
  expect(stats.style, `${ref}: Kampfstil`).toBe(r.style);
  const hh = heavyHitDamping(s, content, stats.style);
  if (r.heavyHit === "damping") expect(hh.damping, `${ref}: Wuchtdämpfung aktiv`).toBeGreaterThan(0);
  else expect(hh.damping, `${ref}: keine Wuchtdämpfung (${r.heavyHit})`).toBe(0);
  if (r.heavyHit !== "magic") expect(hh.shield, `${ref}: Schild-Zweig`).toBe(r.heavyHit === "block");
}

/** Baut eine Kapitel-20-Referenz (s. Kopfkommentar) als echten GameState. */
function buildChapter20(ref: ReferenceId, seed: number): GameState {
  // claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: Referenz statt Stil; Nebenhand optional, Köcher lädt Pfeile, Rune je Klasse.
  const r: ReferenceLoadout = REFERENCES[ref];
  const s = createGame({ name: `C20-${ref}` }, content, seed);
  for (const skillId of Object.keys(content.skills)) s.skills[skillId] = { xp: xpForLevel(99) };
  for (const slot of Object.keys(s.character.equipment) as EquipSlot[]) {
    s.character.equipment[slot] = null;
  }
  s.character.equipment.mainhand = r.mainhand;
  if (r.offhand) s.character.equipment.offhand = r.offhand;
  for (const [slot, id] of Object.entries({ ...r.armor, ...JEWELRY }) as Array<[EquipSlot, ItemId]>) {
    s.character.equipment[slot] = id;
  }
  const eqi: NonNullable<GameState["character"]["equippedInstances"]> = {
    mainhand: {
      instanceId: "c20-mainhand",
      baseItemId: r.mainhand,
      affixes: [{ affixId: r.weaponAffix, tier: 3 }],
    },
  };
  for (const [slot, id] of Object.entries(r.armor) as Array<[ArmorSlot, ItemId]>) {
    eqi[slot] = {
      instanceId: `c20-${slot}`,
      baseItemId: id,
      affixes: [{ affixId: r.armorAffix, tier: 3 }],
    };
  }
  if (r.offhand && r.offhandAffix) {
    eqi.offhand = {
      instanceId: "c20-offhand",
      baseItemId: r.offhand,
      affixes: [{ affixId: r.offhandAffix, tier: 3 }],
    };
  }
  s.character.equippedInstances = eqi;
  // Voller Köcher (QUIVER_CAPACITY) reicht für jeden Einzel-Etagen-Kampf und jeden Kletterlauf dieser Suite.
  if (r.arrow) s.character.quiver = { itemId: r.arrow, qty: QUIVER_CAPACITY };

  expandBaseCapacity(s.inventory, content, 60);
  // Nur Auto-Eat-Food — BEWUSST keine Tränke/Tonika (s. Kopfkommentar TRANK-/TONIKA-HONESTY:
  // die Welle-BB-Kalibrierung wurde faktisch am potion-losen Floor gemessen; hier explizit).
  addItem(s.inventory, content, "soulfire_banquet", 100_000);
  s.character.food = "soulfire_banquet";
  s.character.autoEatTier = 3;
  const stats = computeStats(s, content);
  s.character.hp = stats.maxHp;
  s.character.mana = stats.maxMana;
  s.character.ward = stats.maxWard;
  const newly = unlockDungeonsForKey(s, content, PARAGON_KEY_ITEM_ID);
  expect(newly).toContain(PARAGON_DUNGEON_ID);
  return s;
}

interface ClimbResult {
  /** Höchste ohne Tod/Patt geclearte Etage (absolut). */
  cleared: number;
  died: boolean;
  stalled: boolean;
  /** Sim-TTK je geclearter Etage (ms, 500-ms-Raster). */
  ttksMs: number[];
  /** claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: per Auto-Essen verbrauchte Bankette je geclearter Etage (ohne Heilpause). */
  foodEaten: number[];
}

/** Klettert deterministisch von Etage `fromFloor` bis `toFloor` (Clear/Tod/Patt), inkl. Heilpause. */
function climb(s: GameState, fromFloor: number, toFloor: number): ClimbResult {
  s.paragon ??= { checkpoint: 0, best: 0 };
  s.paragon.checkpoint = fromFloor - 1;
  const ttksMs: number[] = [];
  const foodEaten: number[] = [];
  for (let f = fromFloor; f <= toFloor; f++) {
    if (!startParagonFloor(s, content)) return { cleared: f - 1, died: false, stalled: true, ttksMs, foodEaten };
    const foodBefore = itemCount(s.inventory, "soulfire_banquet");
    let t = 0;
    while (s.combat.monsterId !== null && t < 900_000) {
      advance(s, content, 500);
      t += 500;
    }
    if (s.stats.deaths > 0) return { cleared: f - 1, died: true, stalled: false, ttksMs, foodEaten };
    if (s.combat.stopReason === "stalemate" || t >= 900_000) {
      return { cleared: f - 1, died: false, stalled: true, ttksMs, foodEaten };
    }
    ttksMs.push(t);
    foodEaten.push(foodBefore - itemCount(s.inventory, "soulfire_banquet"));
    // Heilpause zwischen den Etagen (die Etagen-Pause ist laut Spec explizit zum Aufstocken da):
    // natürliche 1 %/s-Out-of-Combat-Regen bis voll (Guard 4 min Sim-Zeit).
    const stats = computeStats(s, content);
    let p = 0;
    while (s.character.hp < stats.maxHp - 0.5 && p < 240_000) {
      advance(s, content, 1000);
      p += 1000;
    }
  }
  return { cleared: toFloor, died: false, stalled: false, ttksMs, foodEaten };
}

function median(arr: number[]): number {
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

describe("Paragon-Korridor (Welle BB): Kapitel 21 mit Kapitel-20-Gear machbar, oben bleibt hart", () => {
  it("Existenz- und Anlegbarkeits-Guard: jede Referenz ist vollständig im Content und im Spiel so anlegbar", () => {
    assertLoadoutContent();
    // claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: nie wieder eine nicht anlegbare Referenz (Bogen + Schild).
    for (const ref of REFERENCE_IDS) assertLoadoutLegal(ref);
  });

  it(
    "§1+§2 E1→E5: je Referenz ≥ 70 % ohne Tod (pooled ≥ 80 %), Etage 1 ohne Tod-Risiko und mit Tempo",
    { timeout: 300_000 },
    () => {
      // claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: vier Referenzen à 20 statt drei Stile à 25 (gleiche Laufzahl-Größenordnung).
      const N = 20;
      let pooledOk = 0;
      for (const ref of REFERENCE_IDS) {
        let ok = 0;
        let diedBeforeFloor2 = 0;
        const ttk1: number[] = [];
        for (let n = 0; n < N; n++) {
          const s = buildChapter20(ref, 1000 + n * 17);
          const r = climb(s, 1, 5);
          if (r.ttksMs[0] !== undefined) ttk1.push(r.ttksMs[0]);
          if (r.cleared >= 5) ok++;
          if (r.died && r.cleared < 1) diedBeforeFloor2++;
        }
        pooledOk += ok;
        // §2: Kapitel-21-Onramp je Referenz (gemessen 100 % je Referenz; Schwelle bewusst tolerant).
        expect(ok / N, `${ref}: E1→E5-Erfolgsquote`).toBeGreaterThanOrEqual(0.7);
        // §1: Etage 1 tötet den Kapitel-20-Sieger nicht (Korridor „Tod-Risiko ≈ 0 %").
        expect(diedBeforeFloor2, `${ref}: Tode auf Etage 1`).toBe(0);
        // §1: „unten Tempo" — Median-TTK Etage 1 ≤ 36 s (Ziel ~30 s; gemessen 2026-12-05: Schild 19,5 s,
        // Zweihand 20,5 s, Bogen 17,5 s, Magie 33,5 s).
        expect(median(ttk1), `${ref}: Median-TTK Etage 1`).toBeLessThanOrEqual(36_000);
      }
      expect(pooledOk / (N * REFERENCE_IDS.length), "E1→E5 über alle Referenzen").toBeGreaterThanOrEqual(0.8);
    },
  );

  it(
    "§3a E10 fordernd: jede Referenz cleart den E10-Boss, aber nur mit spürbarem Auto-Essen",
    { timeout: 300_000 },
    () => {
      // claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: Seit der Wuchtdämpfung stirbt keine legale Referenz mehr auf E10
      // (gemessen 0 Tode bei 6/6 Clears je Referenz). „Fordernd" heißt darum: der Kampf läuft nur über das Auto-Essen.
      // Gemessen 2026-12-05 (Median Bankette je E10-Clear): Schild 29, Zweihand 43, Bogen 26, Magie 43; auf E1 0.
      // Schwelle 15 (≈ halber kleinster Median) fängt einen Rückfall Richtung „E10 nebenbei"; ≥ 3/6 Clears je Referenz
      // fängt eine neue Wand unten (vor der Dämpfung: Zweihand und Bogen je 0/6).
      const N = 6;
      for (const ref of REFERENCE_IDS) {
        let clears = 0;
        const food: number[] = [];
        for (let n = 0; n < N; n++) {
          const s = buildChapter20(ref, 5000 + n * 13);
          const r = climb(s, 10, 10);
          if (r.cleared >= 10) {
            clears++;
            food.push(r.foodEaten[0] ?? 0);
          }
        }
        expect(clears, `${ref}: E10-Clears (keine neue Wand unten)`).toBeGreaterThanOrEqual(3);
        expect(median(food), `${ref}: Median-Bankette je E10-Clear (E10 fordernd)`).toBeGreaterThanOrEqual(15);
      }
    },
  );

  it(
    "§3b E20 = Wand: ab Checkpoint E10 klettert keine Referenz bis E20, und der E20-Boss ist keine Freikarte",
    { timeout: 300_000 },
    () => {
      // claude:2026-12-05T15:17:48+01:00 — K3-Nachtrag: Wand doppelt geprüft. (1) Realer Weg: ab Checkpoint E10 klettern
      // (gemessen: alle Referenzen sterben bis E15). (2) E20-Boss frisch angesetzt: gemessen Schild 0/4, Zweihand 1/4,
      // Bogen 1/4, Magie 0/4 — Einzelsiege nach 11–14 min mit 125–165 Banketten. Toleranz ≤ 2/4 je Referenz und ≤ 4/16
      // gesamt; der K3-Zwischenstand Dämpfung + Schild (E22–24) hätte beide Prüfungen gerissen.
      for (const ref of REFERENCE_IDS) {
        for (let n = 0; n < 2; n++) {
          const s = buildChapter20(ref, 8000 + n * 23);
          const r = climb(s, 11, 20);
          expect(r.cleared, `${ref}: Kletterlauf ab Checkpoint E10 darf E20 nicht erreichen`).toBeLessThan(20);
        }
      }
      let pooledE20 = 0;
      for (const ref of REFERENCE_IDS) {
        let e20Clears = 0;
        for (let n = 0; n < 4; n++) {
          const s = buildChapter20(ref, 7000 + n * 29);
          const r = climb(s, 20, 20);
          if (r.cleared >= 20) e20Clears++;
        }
        pooledE20 += e20Clears;
        expect(e20Clears, `${ref}: E20 darf für das suffix-lose Referenz-Loadout keine Freikarte sein`).toBeLessThanOrEqual(2);
      }
      expect(pooledE20, "E20-Boss über alle Referenzen").toBeLessThanOrEqual(4);
    },
  );
});
