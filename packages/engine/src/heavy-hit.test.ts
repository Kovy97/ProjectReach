// claude:2026-12-05T14:53:45+01:00 — Update 1.5 „Wuchtdämpfung“ (engine/heavy-hit.ts, STEP 5b in combat.ts): Formel, Schwelle,
// Mischrüstung, Stil-/Schild-Gate, Magier bit-gleich und Reihenfolge vor dem One-Shot-Deckel.
import { describe, expect, it, vi } from "vitest";

// Schalter „Wuchtdämpfung aus“ für die Bit-Gleichheits-Vergleiche: dieselbe Sim einmal mit den echten Konstanten, einmal mit 0 je Teil.
vi.mock("@hearthforge/shared", async (orig) => {
  const a = (await orig()) as Record<string, unknown>;
  const g = globalThis as unknown as { __HH_OFF?: boolean };
  return {
    ...a,
    get HEAVY_HIT_DAMPING_PER_PLATE() {
      return g.__HH_OFF ? 0 : a.HEAVY_HIT_DAMPING_PER_PLATE;
    },
    get HEAVY_HIT_DAMPING_PER_LEATHER() {
      return g.__HH_OFF ? 0 : a.HEAVY_HIT_DAMPING_PER_LEATHER;
    },
  };
});

import { content } from "@hearthforge/content";
import type { ContentDB, EquipSlot, GameState, ItemDef, MonsterDef } from "@hearthforge/shared";
import {
  HEAVY_HIT_DAMPING_MAX,
  HEAVY_HIT_DAMPING_PER_LEATHER,
  HEAVY_HIT_DAMPING_PER_PLATE,
  HEAVY_HIT_THRESHOLD,
  ONE_SHOT_CAP,
} from "@hearthforge/shared";
import { computeStats } from "./character";
import { combatStep, startCombat } from "./combat";
import { dampHeavyHit, heavyHitArmorCounts, heavyHitDamping, heavyHitDampingFromCounts } from "./heavy-hit";
import { createTestGame } from "./test-helpers";

function setOff(off: boolean): void {
  (globalThis as unknown as { __HH_OFF?: boolean }).__HH_OFF = off;
}

// ── Test-Content (Muster wie armor-trinity-combat.test.ts) ───────────────────
function item(id: string, slot: ItemDef["slot"], fields: Partial<ItemDef>): ItemDef {
  return { id, name: id, type: "equipment", stackable: false, slot, ...fields } as ItemDef;
}
const GREATSWORD = item("hh_greatsword", "mainhand", { weaponStyle: "melee", twoHanded: true, bonus: { meleeDamage: 5, accuracy: 40 } });
const MACE = item("hh_mace", "mainhand", { weaponStyle: "melee", twoHanded: false, bonus: { meleeDamage: 5, accuracy: 40 } });
const WAND = item("hh_wand", "mainhand", { weaponStyle: "magic", twoHanded: false, bonus: { magicDamage: 5, accuracy: 40 } });
const SHIELD = item("hh_shield", "offhand", { armorRating: 1, blockChance: 0.3 });
const ARMOR_SLOTS = ["helmet", "body", "legs", "gloves", "boots"] as const;
const PLATE = ARMOR_SLOTS.map((s) => item(`hh_plate_${s}`, s, { armorRating: 1 }));
const LEATHER = ARMOR_SLOTS.map((s) => item(`hh_leather_${s}`, s, { evasionRating: 1 }));
const CLOTH = ARMOR_SLOTS.map((s) => item(`hh_cloth_${s}`, s, { wardCapacity: 1 }));
const DODGE_RING = item("hh_ring", "ring1", { evasionRating: 5 });

/** Gegner, der praktisch immer trifft und nie stirbt (Testfenster stabil). */
function hitter(id: string, damage: number, attackIntervalMs = 1000): MonsterDef {
  return { id, name: { en: id, de: id }, level: 10, maxHp: 5_000_000, damage, accuracy: 100_000, evasion: 0, defense: 0, attackIntervalMs, xp: 0, gold: 0, loot: [] };
}

function testContent(monsters: MonsterDef[] = []): ContentDB {
  const items = { ...content.items };
  for (const it of [GREATSWORD, MACE, WAND, SHIELD, DODGE_RING, ...PLATE, ...LEATHER, ...CLOTH]) items[it.id] = it;
  const mons = { ...content.monsters };
  for (const m of monsters) mons[m.id] = m;
  return { ...content, items, monsters: mons };
}

type Kit = { main: ItemDef; armor: ItemDef[]; offhand?: ItemDef; ring?: ItemDef };
function hero(c: ContentDB, kit: Kit, seed: number, con = 40): GameState {
  const s = createTestGame({ name: "H", baseAttributes: { str: 6, int: 6, con } }, c, seed);
  s.character.equipment.mainhand = kit.main.id;
  for (const a of kit.armor) s.character.equipment[a.slot as EquipSlot] = a.id;
  if (kit.offhand) s.character.equipment.offhand = kit.offhand.id;
  if (kit.ring) s.character.equipment.ring1 = kit.ring.id;
  s.character.food = null;
  s.character.hp = computeStats(s, c).maxHp;
  return s;
}

/** Setzt die Timer so, dass im nächsten combatStep NUR der Gegner zuschlägt. */
function enemyOnlyTick(s: GameState, m: MonsterDef): void {
  s.combat.playerTimerMs = 0;
  s.combat.enemyTimerMs = m.attackIntervalMs;
}

/** Ein einzelner Gegnertreffer (Log-Betrag, 0 = verfehlt/ausgewichen) mit oder ohne Wuchtdämpfung, gleicher Seed. */
function singleHit(c: ContentDB, kit: Kit, m: MonsterDef, seed: number, off: boolean, con = 40): { amount: number; maxHp: number } {
  setOff(off);
  try {
    const s = hero(c, kit, seed, con);
    const maxHp = computeStats(s, c).maxHp;
    startCombat(s, c, m.id);
    s.character.ward = 0;
    enemyOnlyTick(s, m);
    combatStep(s, c);
    const hit = [...s.combat.log].reverse().find((e) => e.by === "enemy" && e.kind === "hit");
    return { amount: hit?.amount ?? 0, maxHp };
  } finally {
    setOff(false);
  }
}

/** Komplette Sim über `ticks` Kampf-Ticks; liefert den serialisierten Endzustand (inkl. RNG). */
function runFight(c: ContentDB, kit: Kit, monsterId: string, seed: number, ticks: number, off: boolean): string {
  setOff(off);
  try {
    const s = hero(c, kit, seed, 400);
    expect(startCombat(s, c, monsterId)).toBe(true);
    for (let i = 0; i < ticks; i++) combatStep(s, c);
    const { createdAt: _createdAt, ...character } = s.character; // Erstellzeit (Uhr in createGame) gehört nicht zum Kampf
    return JSON.stringify({ character, combat: s.combat, rng: s.rng, stats: s.stats });
  } finally {
    setOff(false);
  }
}

describe("Wuchtdämpfung: Formel", () => {
  it("nur der Teil über der Schwelle wird gedämpft; darunter und bei Dämpfung 0 bit-gleich", () => {
    const maxHp = 1000;
    const limit = HEAVY_HIT_THRESHOLD * maxHp;
    expect(dampHeavyHit(limit, maxHp, 0.8)).toBe(limit);
    expect(dampHeavyHit(limit - 0.001, maxHp, 0.8)).toBe(limit - 0.001);
    expect(dampHeavyHit(37.25, maxHp, 0.8)).toBe(37.25);
    expect(dampHeavyHit(600, maxHp, 0)).toBe(600);
    expect(dampHeavyHit(600, 0, 0.8)).toBe(600);
    expect(dampHeavyHit(600, maxHp, 0.8)).toBeCloseTo(limit + (600 - limit) * 0.2, 9);
    expect(dampHeavyHit(600, maxHp, 0.5, 0.25)).toBeCloseTo(250 + 350 * 0.5, 9);
  });

  it("Dämpfung summiert je Teil (Platte stärker als Leder) und ist gedeckelt", () => {
    expect(HEAVY_HIT_DAMPING_PER_PLATE).toBeGreaterThan(HEAVY_HIT_DAMPING_PER_LEATHER);
    expect(heavyHitDampingFromCounts(0, 0)).toBe(0);
    expect(heavyHitDampingFromCounts(1, 0)).toBeCloseTo(HEAVY_HIT_DAMPING_PER_PLATE, 12);
    expect(heavyHitDampingFromCounts(0, 1)).toBeCloseTo(HEAVY_HIT_DAMPING_PER_LEATHER, 12);
    expect(heavyHitDampingFromCounts(3, 2)).toBeCloseTo(Math.min(HEAVY_HIT_DAMPING_MAX, 3 * HEAVY_HIT_DAMPING_PER_PLATE + 2 * HEAVY_HIT_DAMPING_PER_LEATHER), 12);
    expect(heavyHitDampingFromCounts(5, 5)).toBe(HEAVY_HIT_DAMPING_MAX);
    expect(heavyHitDampingFromCounts(5, 0)).toBeLessThanOrEqual(HEAVY_HIT_DAMPING_MAX);
    expect(heavyHitDampingFromCounts(0, 5)).toBeLessThan(heavyHitDampingFromCounts(5, 0));
  });
});

describe("Wuchtdämpfung: Rüstungsklasse je Teil", () => {
  it("Mischrüstung zählt Platte und Leder getrennt; Stoff, Schild und Schmuck zählen nicht", () => {
    const c = testContent();
    const kit: Kit = { main: GREATSWORD, armor: [PLATE[0]!, PLATE[1]!, LEATHER[2]!, LEATHER[3]!, CLOTH[4]!], ring: DODGE_RING };
    const s = hero(c, kit, 1);
    s.character.equipment.offhand = SHIELD.id; // Zählung ignoriert die Nebenhand (das Schild-Gate prüft heavyHitDamping)
    expect(heavyHitArmorCounts(s, c)).toEqual({ plate: 2, leather: 2 });
    s.character.equipment.helmet = null;
    expect(heavyHitArmorCounts(s, c)).toEqual({ plate: 1, leather: 2 });
  });

  it("echter Katalog: Götzeneisen ist Platte, Leerenhaut ist Leder (Feld-Guard gegen Content-Umbauten)", () => {
    const s = createTestGame({ name: "K" }, content, 1);
    for (const slot of Object.keys(s.character.equipment) as EquipSlot[]) s.character.equipment[slot] = null;
    Object.assign(s.character.equipment, { mainhand: "godiron_greatsword", helmet: "godiron_fullhelm", body: "godiron_platebody", legs: "voidhide_legs", gloves: "voidhide_vambraces", boots: "voidhide_boots", ring1: "godgem_ring" });
    expect(heavyHitArmorCounts(s, content)).toEqual({ plate: 2, leather: 3 });
  });
});

describe("Wuchtdämpfung: Stil- und Schild-Gate", () => {
  const c = testContent();
  const style = (s: GameState) => computeStats(s, c).style;

  it("Zweihand-Nahkampf in voller Platte erhält die volle Plattendämpfung", () => {
    const s = hero(c, { main: GREATSWORD, armor: PLATE }, 1);
    const h = heavyHitDamping(s, c, style(s));
    expect(h).toMatchObject({ plate: 5, leather: 0, shield: false, threshold: HEAVY_HIT_THRESHOLD });
    expect(h.damping).toBeCloseTo(heavyHitDampingFromCounts(5, 0), 12);
  });

  it("Magier in voller Platte: Dämpfung 0 (Teile werden für die Anzeige trotzdem gezählt)", () => {
    const s = hero(c, { main: WAND, armor: PLATE }, 1);
    expect(style(s)).toBe("magic");
    expect(heavyHitDamping(s, c, "magic")).toMatchObject({ plate: 5, damping: 0 });
  });

  it("ein Schild in der Nebenhand schließt die Dämpfung aus (Block ist seine Antwort auf schwere Treffer)", () => {
    const s = hero(c, { main: MACE, armor: PLATE, offhand: SHIELD }, 1);
    expect(heavyHitDamping(s, c, style(s))).toMatchObject({ plate: 5, shield: true, damping: 0 });
  });
});

describe("Wuchtdämpfung im Kampf (combat.ts STEP 5b)", () => {
  const TINY = hitter("hh_tiny", 1);
  /** Gegner, dessen Treffer bei con 400 deutlich über der Schwelle liegen (rund 15–35 % der max. LP). */
  function heavyHitter(kit: Kit): MonsterDef {
    const maxHp = computeStats(hero(testContent(), kit, 1, 400), testContent()).maxHp;
    return hitter("hh_heavy", Math.round(0.25 * maxHp));
  }
  /** Größter Gegnertreffer im Log (Vorbedingung: die Probe enthält wirklich schwere Treffer). */
  function maxEnemyHit(snapshot: string): number {
    const st = JSON.parse(snapshot) as { combat: { log: { by: string; kind: string; amount: number }[] } };
    return Math.max(0, ...st.combat.log.filter((e) => e.by === "enemy" && e.kind === "hit").map((e) => e.amount));
  }

  it("Magier bleibt bit-gleich, in Platte, Leder und Stoff (gleicher Seed, Dämpfung an/aus)", () => {
    for (const armor of [PLATE, CLOTH, LEATHER]) {
      const kit: Kit = { main: WAND, armor };
      const mon = heavyHitter(kit);
      const c = testContent([mon]);
      const maxHp = computeStats(hero(c, kit, 1, 400), c).maxHp;
      for (const seed of [3, 11]) {
        const live = runFight(c, kit, mon.id, seed, 600, false);
        expect(maxEnemyHit(live)).toBeGreaterThan(HEAVY_HIT_THRESHOLD * maxHp);
        expect(live).toBe(runFight(c, kit, mon.id, seed, 600, true));
      }
    }
  });

  it("Gegenprobe: derselbe Gegner trifft Nahkampf in Platte messbar schwächer (der Schalter wirkt)", () => {
    const kit: Kit = { main: GREATSWORD, armor: PLATE };
    const mon = heavyHitter(kit);
    const c = testContent([mon]);
    const live = runFight(c, kit, mon.id, 3, 600, false);
    const off = runFight(c, kit, mon.id, 3, 600, true);
    expect(live).not.toBe(off);
    expect(maxEnemyHit(live)).toBeLessThan(maxEnemyHit(off));
  });

  it("Schildträger bleibt bit-gleich (Block statt Wuchtdämpfung)", () => {
    const kit: Kit = { main: MACE, armor: PLATE, offhand: SHIELD };
    const mon = heavyHitter(kit);
    const c = testContent([mon]);
    expect(runFight(c, kit, mon.id, 5, 600, false)).toBe(runFight(c, kit, mon.id, 5, 600, true));
  });

  it("Treffer unter der Schwelle bleiben bit-gleich, auch in voller Platte", () => {
    const c = testContent([TINY]);
    const kit: Kit = { main: GREATSWORD, armor: PLATE };
    const s = hero(c, kit, 3, 400);
    expect(TINY.damage * 2).toBeLessThan(HEAVY_HIT_THRESHOLD * computeStats(s, c).maxHp); // Vorbedingung: jeder Treffer liegt unter der Schwelle
    expect(runFight(c, kit, TINY.id, 3, 600, false)).toBe(runFight(c, kit, TINY.id, 3, 600, true));
  });

  it("schwerer Einzeltreffer: der Teil über der Schwelle sinkt um den Dämpfungsanteil", () => {
    const kit: Kit = { main: GREATSWORD, armor: PLATE };
    const probe = hero(testContent(), kit, 1);
    const maxHp = computeStats(probe, testContent()).maxHp;
    const mon = hitter("hh_mid", Math.round(0.3 * maxHp));
    const c = testContent([mon]);
    const d = heavyHitDampingFromCounts(5, 0);
    const limit = HEAVY_HIT_THRESHOLD * maxHp;
    const cap = Math.round(ONE_SHOT_CAP * maxHp);
    let checked = 0;
    for (let seed = 1; seed <= 24; seed++) {
      const off = singleHit(c, kit, mon, seed, true);
      const live = singleHit(c, kit, mon, seed, false);
      if (off.amount === 0) {
        expect(live.amount).toBe(0); // derselbe RNG-Pfad (die Dämpfung zieht keine Zufallszahl)
        continue;
      }
      if (off.amount <= limit + 1 || off.amount >= cap) continue;
      checked++;
      expect(Math.abs(live.amount - (limit + (off.amount - limit) * (1 - d)))).toBeLessThanOrEqual(1);
      expect(live.amount).toBeLessThan(off.amount);
    }
    expect(checked).toBeGreaterThan(5);
  });

  it("vor dem One-Shot-Deckel: riesige Treffer enden weiter genau am Deckel, nicht darunter", () => {
    // Läge die Dämpfung NACH dem Deckel, käme ein gedeckelter Treffer bei voller Platte nur auf limit + (Deckel − limit) · (1 − d).
    const kit: Kit = { main: GREATSWORD, armor: PLATE };
    const probe = hero(testContent(), kit, 1, 3);
    const maxHp = computeStats(probe, testContent()).maxHp;
    const mon = hitter("hh_huge", Math.round(40 * maxHp));
    const c = testContent([mon]);
    const cap = Math.round(ONE_SHOT_CAP * maxHp);
    let landed = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const off = singleHit(c, kit, mon, seed, true, 3);
      const live = singleHit(c, kit, mon, seed, false, 3);
      if (off.amount === 0) continue;
      landed++;
      expect(off.amount).toBe(cap);
      expect(live.amount).toBe(cap);
    }
    expect(landed).toBeGreaterThan(0);
  });

  it("zwischen Schwelle und Deckel bremst die Dämpfung einen sonst gedeckelten Treffer unter den Deckel", () => {
    const kit: Kit = { main: GREATSWORD, armor: PLATE };
    const probe = hero(testContent(), kit, 1, 3);
    const maxHp = computeStats(probe, testContent()).maxHp;
    const mon = hitter("hh_over", Math.round(1.2 * maxHp));
    const c = testContent([mon]);
    const cap = Math.round(ONE_SHOT_CAP * maxHp);
    let below = 0;
    for (let seed = 1; seed <= 12; seed++) {
      const off = singleHit(c, kit, mon, seed, true, 3);
      const live = singleHit(c, kit, mon, seed, false, 3);
      if (off.amount === 0) continue;
      expect(off.amount).toBe(cap);
      expect(live.amount).toBeLessThanOrEqual(cap);
      if (live.amount < cap) below++;
    }
    expect(below).toBeGreaterThan(0);
  });
});
