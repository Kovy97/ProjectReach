import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { SAVE_VERSION, defaultCampState } from "@hearthforge/shared";
import { createGame, refineAccCapMs, refineMsPerRun, setCampRefineRecipe, xpForLevel } from "@hearthforge/engine";
import { deserialize, serialize } from "./index";

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2 (Räucherhaus Stufe III: Eintöpfe & Festmahle,
 * Feldfrüchte & Backwaren). KEIN neues Save-Feld, keine neue ID, kein SAVE_VERSION-Bump: ein Stufe-
 * III-Rezept ist ein gewöhnlicher `camp.refine`-Slot ({recipeId, accMs, produced}). Diese Suite
 * belegt, dass der bestehende Load-Sanitize (`isRefineRecipe` = „auf irgendeiner Stufe zulässig")
 * solche Slots verlustfrei durchreicht, dass das Offline-Nachholen sie korrekt verrechnet und dass
 * jedes Vault-Fixture einen Stufe-III-Slot tragen kann.
 */

const SMOKEHOUSE = "camp_smokehouse";
const BANQUET = "cook_soulfire_banquet"; // 1 Seelenfisch + 2 Wyvernkeulen + 1 Bernsteinkorn + 1 Götteratem → 2
/**
 * claude:2026-12-05T08:59:57+01:00 — E6: Stufe-III-Rezepte laufen an ihre Rezeptdauer gekoppelt
 * (höchstens 20 % der aktiven Grundrate). Das Bankett (24 s) schafft 30 Durchläufe/h ⇒ 120 000 ms.
 */
const BANQUET_RATE = 30;
const BANQUET_RUN_MS = refineMsPerRun(BANQUET_RATE);

function roundTrip(s: GameState): GameState {
  const now = 1_000_000;
  const r = deserialize(serialize(s, now), content, now);
  expect(r).not.toBeNull();
  return r!.state;
}

function smokehouseState(level = 3): GameState {
  const s = createGame({ name: "Rauch" }, content, 1);
  s.camp = defaultCampState();
  s.camp.buildings[SMOKEHOUSE] = level;
  s.skills.cooking = { xp: xpForLevel(98) };
  return s;
}

describe("Räucherhaus III — Speichern/Laden", () => {
  it("ein gesetztes Stufe-III-Rezept übersteht Speichern/Laden unverändert (idempotent)", () => {
    const s = smokehouseState();
    expect(setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET)).toBe("ok");
    s.camp.refine[SMOKEHOUSE]!.accMs = 42_000;
    s.camp.refine[SMOKEHOUSE]!.produced = 17;
    const once = roundTrip(s);
    expect(once.version).toBe(SAVE_VERSION);
    expect(once.camp.refine[SMOKEHOUSE]).toEqual({ recipeId: BANQUET, accMs: 42_000, produced: 17 });
    expect(roundTrip(once).camp.refine).toEqual(once.camp.refine);
  });

  it("alle 19 neuen Rezepte überstehen den Load (keins wird als unzulässig gestrippt)", () => {
    const ids = Object.values(content.actions)
      .filter((a) => a.category === "cook_feasts" || a.category === "cook_crops")
      .map((a) => a.id);
    expect(ids.length).toBe(19);
    for (const id of ids) {
      const s = smokehouseState();
      s.camp.refine[SMOKEHOUSE] = { recipeId: id, accMs: 0, produced: 3 };
      expect(roundTrip(s).camp.refine[SMOKEHOUSE], id).toEqual({ recipeId: id, accMs: 0, produced: 3 });
    }
  });

  it("Stufe-III-Slot bei Gebäudestufe II im Save: bleibt erhalten (kein Datenverlust), ruht offline still", () => {
    const s = smokehouseState(2);
    s.camp.refine[SMOKEHOUSE] = { recipeId: BANQUET, accMs: 30_000, produced: 9 };
    s.bank.raw_soulfish = 50;
    s.bank.raw_wyvern_haunch = 100;
    s.bank.ambergrain = 50;
    s.bank.herb_godsbreath = 50;
    expect(roundTrip(s).camp.refine[SMOKEHOUSE]).toEqual({ recipeId: BANQUET, accMs: 30_000, produced: 9 });

    const savedAt = 1_000_000;
    const r = deserialize(serialize(s, savedAt), content, savedAt + 3_600_000);
    expect(r).not.toBeNull();
    expect(r!.state.camp.refine[SMOKEHOUSE]).toEqual({ recipeId: BANQUET, accMs: 30_000, produced: 9 });
    expect(r!.offline.campRefined).toBeUndefined();
    expect(r!.state.bank.raw_soulfish).toBe(50);
  });

  it("Offline-Nachholen: 1 h Stufe III = 30 Bankett-Durchläufe (E6), Report zählt Stück (2 je Durchlauf), Zutaten exakt abgebucht", () => {
    const s = smokehouseState();
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    s.bank.raw_soulfish = 100;
    s.bank.raw_wyvern_haunch = 200;
    s.bank.ambergrain = 100;
    s.bank.herb_godsbreath = 100;
    const savedAt = 1_000_000;
    const r = deserialize(serialize(s, savedAt), content, savedAt + 3_600_000);
    expect(r).not.toBeNull();
    expect(r!.state.camp.refine[SMOKEHOUSE]!.produced).toBe(BANQUET_RATE);
    expect(r!.offline.campRefined).toEqual([{ buildingId: SMOKEHOUSE, itemId: "soulfire_banquet", qty: 2 * BANQUET_RATE }]);
    expect(r!.state.bank.raw_soulfish).toBe(100 - BANQUET_RATE);
    expect(r!.state.bank.raw_wyvern_haunch).toBe(200 - 2 * BANQUET_RATE);
    expect(r!.state.bank.ambergrain).toBe(100 - BANQUET_RATE);
    expect(r!.state.bank.herb_godsbreath).toBe(100 - BANQUET_RATE);
  });

  it("Offline-Nachholen mit Zutatenmangel: stoppt sauber, nichts negativ, Rest-Akku übersteht den Load", () => {
    const s = smokehouseState();
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    s.bank.raw_soulfish = 100;
    s.bank.raw_wyvern_haunch = 9; // reicht für 4 Durchläufe (je 2)
    s.bank.ambergrain = 100;
    s.bank.herb_godsbreath = 100;
    const savedAt = 1_000_000;
    const r = deserialize(serialize(s, savedAt), content, savedAt + 3_600_000);
    expect(r).not.toBeNull();
    const st = r!.state;
    expect(st.camp.refine[SMOKEHOUSE]!.produced).toBe(4);
    expect(st.bank.raw_wyvern_haunch).toBe(1);
    expect(st.bank.raw_soulfish).toBe(96);
    // E6: der Rest-Akku ist ein voller BANKETT-Durchlauf (120 000 ms), nicht die 60 000 ms der Gebäude-Rate.
    expect(st.camp.refine[SMOKEHOUSE]!.accMs).toBe(BANQUET_RUN_MS);
    for (const [id, qty] of Object.entries(st.bank)) expect(qty, id).toBeGreaterThan(0);
    expect(roundTrip(st).camp.refine[SMOKEHOUSE]).toEqual(st.camp.refine[SMOKEHOUSE]);
  });

  it("E6: Load-Klemme Räucherhaus III = längster Rezept-Durchlauf; ein fast voller Bankett-Akku bleibt erhalten", () => {
    const s = smokehouseState();
    expect(refineAccCapMs(s.camp, content, "smokeRate")).toBe(BANQUET_RUN_MS);
    setCampRefineRecipe(s, content, SMOKEHOUSE, BANQUET);
    s.camp.refine[SMOKEHOUSE]!.accMs = BANQUET_RUN_MS - 1;
    expect(roundTrip(s).camp.refine[SMOKEHOUSE]!.accMs).toBe(BANQUET_RUN_MS - 1);
    s.camp.refine[SMOKEHOUSE]!.accMs = BANQUET_RUN_MS;
    expect(roundTrip(s).camp.refine[SMOKEHOUSE]!.accMs).toBe(BANQUET_RUN_MS);
    // Korrupter Wert darüber wird weiterhin geklemmt (idempotent).
    s.camp.refine[SMOKEHOUSE]!.accMs = 10 * BANQUET_RUN_MS;
    const once = roundTrip(s);
    expect(once.camp.refine[SMOKEHOUSE]!.accMs).toBe(BANQUET_RUN_MS);
    expect(roundTrip(once).camp.refine[SMOKEHOUSE]).toEqual(once.camp.refine[SMOKEHOUSE]);
  });

  it("E6: Räucherhaus I/II und Schmelzofen behalten ihre bisherige Klemme (bit-gleich)", () => {
    for (const [level, cap] of [[1, 180_000], [2, 90_000]] as const) {
      const s = smokehouseState(level);
      expect(refineAccCapMs(s.camp, content, "smokeRate")).toBe(cap);
      s.camp.refine[SMOKEHOUSE] = { recipeId: "cook_shrimp", accMs: 10 * cap, produced: 0 };
      expect(roundTrip(s).camp.refine[SMOKEHOUSE]!.accMs).toBe(cap);
    }
    const s = smokehouseState();
    for (const [level, cap] of [[1, 180_000], [2, 90_000], [3, 60_000]] as const) {
      s.camp.buildings.camp_smelter = level;
      expect(refineAccCapMs(s.camp, content, "smeltRate")).toBe(cap);
    }
  });

  it("E6: Offline-Nachholen eines Basisrezepts im Räucherhaus III bleibt bei 60 Durchläufen/h", () => {
    const s = smokehouseState();
    s.bank.raw_shrimp = 500;
    setCampRefineRecipe(s, content, SMOKEHOUSE, "cook_shrimp");
    const savedAt = 1_000_000;
    const r = deserialize(serialize(s, savedAt), content, savedAt + 3_600_000);
    expect(r).not.toBeNull();
    expect(r!.state.camp.refine[SMOKEHOUSE]!.produced).toBe(60);
    expect(r!.state.bank.raw_shrimp).toBe(440);
  });
});

describe("Räucherhaus III — Vault-Fixtures", () => {
  const VAULT_DIR = join(__dirname, "..", "fixtures", "save-compat");
  const fixtures = readdirSync(VAULT_DIR).filter((f) => f.endsWith(".json"));

  for (const file of fixtures) {
    it(`${file}: bestehender refine-Stand bleibt, ein Stufe-III-Rezept lässt sich setzen und übersteht den Load`, () => {
      const json = readFileSync(join(VAULT_DIR, file), "utf-8");
      const raw = JSON.parse(json) as { savedAt?: number; state?: { camp?: { refine?: unknown } } };
      const now = typeof raw.savedAt === "number" ? raw.savedAt : 1_000_000;
      const loaded = deserialize(json, content, now);
      expect(loaded, file).not.toBeNull();
      const st = loaded!.state;

      // Bestehende Slots aus dem Fixture (v80-filled: Schmelzofen smelt_copper) überleben unverändert.
      const before = raw.state?.camp?.refine;
      if (before && typeof before === "object") {
        for (const [id, slot] of Object.entries(before as Record<string, { recipeId: string; produced: number }>)) {
          expect(st.camp.refine[id]?.recipeId, `${file}:${id}`).toBe(slot.recipeId);
          expect(st.camp.refine[id]?.produced, `${file}:${id}`).toBe(slot.produced);
        }
      }

      st.camp.buildings[SMOKEHOUSE] = 3;
      st.camp.buildSeq += 1;
      st.skills.cooking = { xp: xpForLevel(98) };
      expect(setCampRefineRecipe(st, content, SMOKEHOUSE, BANQUET), file).toBe("ok");
      const again = deserialize(serialize(st, now), content, now);
      expect(again, file).not.toBeNull();
      expect(again!.state.camp.refine[SMOKEHOUSE], file).toEqual({ recipeId: BANQUET, accMs: 0, produced: 0 });
    });
  }
});
