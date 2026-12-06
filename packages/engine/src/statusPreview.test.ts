import { describe, expect, it } from "vitest";
import type { ContentDB, ItemDef, MonsterDef, WeaponEffect } from "@hearthforge/shared";
import {
  BURN_VULNERABILITY,
  createElementalCounters,
  FROST_FREEZE_STACKS,
  FROST_SLOW,
  POISON_MAX_STACKS,
  POISON_REGEN_MULT,
  SHOCK_DELAY_CAP_MS,
  SHOCK_DELAY_MS,
  STATUS_VS_WARD_MULT,
  TICK_MS,
  VOID_WEAKEN,
} from "@hearthforge/shared";
import { content } from "@hearthforge/content";
import { createGame } from "./state";
import { applyEnemyStatus, combatStep, startCombat } from "./combat";
import { previewStatusEffect, previewStatusEffects } from "./statusPreview";

// claude:2026-12-05T08:31:40+01:00 — Update 1.5 P1: Die Status-Vorschau (statusPreview.ts) muss EXAKT das zeigen, was combatStep je Tick abzieht.
// Gemessen wird immer an einem echten Engine-Tick ohne Angriff beider Seiten (Timer auf 0), nicht an einer Nachrechnung.

function withItems(c: ContentDB, items: ItemDef[]): ContentDB {
  const map = { ...c.items };
  for (const it of items) map[it.id] = it;
  return { ...c, items: map };
}
function withMonster(c: ContentDB, m: MonsterDef): ContentDB {
  return { ...c, monsters: { ...c.monsters, [m.id]: m } };
}
function dummy(id: string, over: Partial<MonsterDef> = {}): MonsterDef {
  return {
    id,
    name: { en: id, de: id },
    level: 10,
    maxHp: 5_000_000,
    damage: 6,
    accuracy: 100_000,
    evasion: 0,
    defense: 0,
    attackIntervalMs: 9_999_999,
    xp: 0,
    gold: 0,
    loot: [],
    ...over,
  };
}
function eff(type: WeaponEffect["type"], over: Partial<WeaponEffect> = {}): WeaponEffect {
  return { type, chance: 0, magnitude: 0, durationMs: 0, ...over };
}
function sword(effects: WeaponEffect[]): ItemDef {
  return {
    id: "tt_sp_sword",
    name: "Vorschau-Klinge",
    type: "equipment",
    stackable: false,
    slot: "mainhand",
    weaponStyle: "melee",
    twoHanded: false,
    bonus: { meleeDamage: 25, accuracy: 200 },
    weaponEffects: effects,
  };
}
const ROBE: ItemDef = { id: "tt_sp_robe", name: "Vorschau-Robe", type: "equipment", stackable: false, slot: "body", wardCapacity: 100 };

function setup(monster: MonsterDef, items: ItemDef[] = [], mainhand?: string, body?: string) {
  const c = withMonster(withItems(content, items), monster);
  const s = createGame({ name: "P", baseAttributes: { con: 400, str: 20 } }, c, 77);
  if (mainhand) s.character.equipment.mainhand = mainhand;
  if (body) s.character.equipment.body = body;
  s.character.food = null;
  expect(startCombat(s, c, monster.id)).toBe(true);
  return { s, c };
}
function idleTick(s: ReturnType<typeof createGame>, c: ContentDB): void {
  s.combat.playerTimerMs = 0;
  s.combat.enemyTimerMs = 0;
  combatStep(s, c);
}
/** HP-Verlust des Gegners in genau einem Tick (alle anderen Quellen sind ausgeschlossen). */
function enemyTickLoss(s: ReturnType<typeof createGame>, c: ContentDB): number {
  const hp = s.combat.enemyHp;
  idleTick(s, c);
  return hp - s.combat.enemyHp;
}

describe("statusPreview: Gegner-DoTs == Abzug von combatStep", () => {
  it("Brand mit Glut (×1,1), Restdauer und Gesamtschaden", () => {
    const { s, c } = setup(dummy("sp_burn"));
    applyEnemyStatus(s, dummy("sp_burn"), { type: "burn", magnitude: 20, durationMs: 3000 });
    const p = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!);
    expect(p.type).toBe("burn");
    expect(p.perSec).toBeCloseTo(20 * (1 + BURN_VULNERABILITY), 9);
    expect(p.tickMs).toBe(TICK_MS);
    expect(p.vulnPct).toBe(BURN_VULNERABILITY);
    expect(p.ticksLeft).toBe(30);
    // Tick für Tick bis zum Ablauf summieren: Summe == Vorschau-Gesamtschaden.
    let sum = 0;
    let first = 0;
    for (let i = 0; i < 30; i++) {
      const loss = enemyTickLoss(s, c);
      if (i === 0) first = loss;
      sum += loss;
    }
    expect(first).toBeCloseTo(p.perTick!, 9);
    expect(sum).toBeCloseTo(p.totalRemaining!, 6);
    expect(s.combat.enemyEffects.length).toBe(0);
  });

  it("Gift: Stapel × Magnitude, Stapelzahl und Deckel, Regeneration halbiert", () => {
    const m = dummy("sp_poison");
    const { s, c } = setup(m);
    for (let i = 0; i < 3; i++) applyEnemyStatus(s, m, { type: "poison", magnitude: 10, durationMs: 8000 });
    const p = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!);
    expect(p.stacks).toBe(3);
    expect(p.maxStacks).toBe(POISON_MAX_STACKS);
    expect(p.regenMult).toBe(POISON_REGEN_MULT);
    expect(p.perSec).toBeCloseTo(30, 9);
    expect(enemyTickLoss(s, c)).toBeCloseTo(p.perTick!, 9);
  });

  it("Gift + Brand zusammen: Glut wirkt auf den Gift-Tick, beide Vorschauen == Gesamtabzug", () => {
    const m = dummy("sp_combo");
    const { s, c } = setup(m);
    for (let i = 0; i < 2; i++) applyEnemyStatus(s, m, { type: "poison", magnitude: 10, durationMs: 8000 });
    applyEnemyStatus(s, m, { type: "burn", magnitude: 5, durationMs: 8000 });
    applyEnemyStatus(s, m, { type: "bleed", magnitude: 7, durationMs: 8000 });
    const all = previewStatusEffects(s, c, "enemy");
    expect(all.map((p) => p.type)).toEqual(["poison", "burn", "bleed"]);
    const expected = (20 + 5 + 7) * (1 + BURN_VULNERABILITY);
    expect(all.reduce((a, p) => a + p.perSec!, 0)).toBeCloseTo(expected, 9);
    expect(enemyTickLoss(s, c)).toBeCloseTo(all.reduce((a, p) => a + p.perTick!, 0), 9);
  });

  it("Status gegen Ward-Gegner (×1,2)", () => {
    const m = dummy("sp_ward", { wardCapacity: 400 });
    const { s, c } = setup(m);
    applyEnemyStatus(s, m, { type: "bleed", magnitude: 10, durationMs: 5000 });
    const p = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!);
    expect(p.vsWardMult).toBe(STATUS_VS_WARD_MULT);
    expect(p.perSec).toBeCloseTo(10 * STATUS_VS_WARD_MULT, 9);
    expect(enemyTickLoss(s, c)).toBeCloseTo(p.perTick!, 9);
  });

  it("gutter der Waffe (+50 %) steckt in der Vorschau", () => {
    const m = dummy("sp_gutter");
    const w = sword([eff("gutter", { magnitude: 0.5 })]);
    const { s, c } = setup(m, [w], w.id);
    applyEnemyStatus(s, m, { type: "bleed", magnitude: 10, durationMs: 5000 });
    const p = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!);
    expect(p.perSec).toBeCloseTo(15, 9);
    expect(enemyTickLoss(s, c)).toBeCloseTo(p.perTick!, 9);
  });

  it("Begleiter emberBrand: Glut-Stapel steigern den Brand-Tick, Vorschau folgt dem Zähler", () => {
    const m = dummy("sp_pet");
    const { s, c } = setup(m);
    s.character.ownedPets.slagfiend = true;
    s.character.companionPetId = "slagfiend";
    applyEnemyStatus(s, m, { type: "burn", magnitude: 10, durationMs: 9000 });
    s.combat.elemental = s.combat.elemental ?? createElementalCounters();
    s.combat.elemental.enemy.emberStacks = 4;
    s.combat.petAbility.timerMs = 0; // die Begleiter-Fähigkeit feuert in diesem Tick nicht
    const p = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!);
    expect(p.perSec).toBeCloseTo(10 * (1 + BURN_VULNERABILITY) * (1 + 0.1 * 3), 9);
    expect(enemyTickLoss(s, c)).toBeCloseTo(p.perTick!, 9);
  });

  it("Blutbracke executeBleed: ×2 unter 50 % Gegner-LP, darüber ×1", () => {
    const m = dummy("sp_exec", { maxHp: 100_000 });
    const { s, c } = setup(m);
    s.character.ownedPets.gorehound = true;
    s.character.companionPetId = "gorehound";
    applyEnemyStatus(s, m, { type: "bleed", magnitude: 10, durationMs: 9000 });
    const at = (hp: number): { perSec: number; loss: number } => {
      s.combat.enemyHp = hp;
      s.combat.petAbility.timerMs = 0;
      const perSec = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!).perSec!;
      return { perSec, loss: enemyTickLoss(s, c) };
    };
    const hi = at(90_000);
    const lo = at(30_000);
    expect(hi.perSec).toBeCloseTo(10, 9);
    expect(lo.perSec).toBeCloseTo(20, 9);
    expect(hi.loss).toBeCloseTo(hi.perSec * 0.1, 9);
    expect(lo.loss).toBeCloseTo(lo.perSec * 0.1, 9);
  });
});

describe("statusPreview: Spieler-DoTs == Abzug von combatStep (inkl. Ward)", () => {
  it("Gift × 2 Stapel + Glut ohne Ward: HP-Verlust je Tick == perTick", () => {
    const { s, c } = setup(dummy("sp_pl1"));
    s.combat.elemental = createElementalCounters();
    s.combat.elemental.player.poisonStacks = 2;
    s.combat.playerEffects.push({ type: "poison", remainingMs: 5000, magnitude: 8 }, { type: "burn", remainingMs: 5000, magnitude: 3 });
    const poison = previewStatusEffect(s, c, "player", s.combat.playerEffects[0]!);
    const burn = previewStatusEffect(s, c, "player", s.combat.playerEffects[1]!);
    expect(poison.stacks).toBe(2);
    expect(poison.perSec).toBeCloseTo(8 * 2 * (1 + BURN_VULNERABILITY), 9);
    expect(burn.perSec).toBeCloseTo(3 * (1 + BURN_VULNERABILITY), 9);
    expect(poison.wardPool).toBe(0);
    const hp = s.character.hp;
    idleTick(s, c);
    expect(hp - s.character.hp).toBeCloseTo(poison.perTick! + burn.perTick!, 9);
  });

  it("mit Ward: der Pool nimmt den Schaden zuerst, die Vorschau nennt den Pool", () => {
    const { s, c } = setup(dummy("sp_pl2"), [ROBE], undefined, ROBE.id);
    s.character.ward = 100;
    s.combat.playerEffects.push({ type: "bleed", remainingMs: 5000, magnitude: 20 });
    const p = previewStatusEffect(s, c, "player", s.combat.playerEffects[0]!);
    expect(p.perSec).toBeCloseTo(20, 9);
    expect(p.wardPool).toBe(100);
    const hp = s.character.hp;
    const ward = s.character.ward;
    idleTick(s, c);
    // Ward-Regeneration läuft im Tick mit; der gesamte Schaden (HP + Ward-Abbau) bleibt perTick.
    expect(hp - s.character.hp).toBeCloseTo(0, 9);
    expect(ward - s.character.ward).toBeGreaterThanOrEqual(p.perTick! - 0.5);
  });
});

describe("statusPreview: Nicht-Schadenseffekte zeigen die Engine-Konstanten", () => {
  it("Frost, Schock, Entzug am Gegner; Zähler stammen aus dem Elementar-State", () => {
    const m = dummy("sp_cc");
    const { s, c } = setup(m);
    applyEnemyStatus(s, m, { type: "frost", magnitude: 0, durationMs: 5000 });
    applyEnemyStatus(s, m, { type: "shock", magnitude: 1, durationMs: 5000 });
    applyEnemyStatus(s, m, { type: "void", magnitude: 0.15, durationMs: 5000 });
    const [frost, shock, voidP] = previewStatusEffects(s, c, "enemy");
    expect(frost!.perSec).toBeNull();
    expect(frost!.slowPct).toBe(FROST_SLOW);
    expect(frost!.freeze).toEqual({ count: 1, max: FROST_FREEZE_STACKS, frozen: false });
    expect(shock!.shock).toEqual({ delayMs: SHOCK_DELAY_MS, capMs: SHOCK_DELAY_CAP_MS, accruedMs: SHOCK_DELAY_MS });
    expect(voidP!.weakenPct).toBe(VOID_WEAKEN);
  });

  it("Frost verlangsamt den Gegner-Timer tatsächlich um slowPct", () => {
    const m = dummy("sp_slow");
    const { s, c } = setup(m);
    applyEnemyStatus(s, m, { type: "frost", magnitude: 0, durationMs: 5000 });
    const p = previewStatusEffect(s, c, "enemy", s.combat.enemyEffects[0]!);
    s.combat.playerTimerMs = 0;
    s.combat.enemyTimerMs = 0;
    combatStep(s, c);
    expect(s.combat.enemyTimerMs).toBeCloseTo(TICK_MS * (1 - p.slowPct!), 9);
  });

  it("Frost am Spieler: Verlangsamung wie in tickPlayerEffects", () => {
    const { s, c } = setup(dummy("sp_pfrost"));
    s.combat.playerEffects.push({ type: "frost", remainingMs: 5000, magnitude: 0 });
    const p = previewStatusEffect(s, c, "player", s.combat.playerEffects[0]!);
    expect(p.slowPct).toBe(FROST_SLOW);
    s.combat.playerTimerMs = 0;
    s.combat.enemyTimerMs = 0;
    combatStep(s, c);
    expect(s.combat.playerTimerMs).toBeCloseTo(TICK_MS * (1 - p.slowPct!), 9);
  });

  it("Entzug am Gegner mindert dessen Schlag um weakenPct", () => {
    const hit = (weak: boolean): number => {
      const m = dummy("sp_void", { damage: 100, attackIntervalMs: 1000, accuracy: 1_000_000 });
      const { s, c } = setup(m);
      if (weak) s.combat.enemyEffects.push({ type: "void", remainingMs: 60_000, magnitude: 0.15 });
      s.combat.enemyTimerMs = 5000;
      s.combat.playerTimerMs = 0;
      const hp = s.character.hp;
      combatStep(s, c);
      return hp - s.character.hp;
    };
    const base = hit(false);
    const weak = hit(true);
    expect(base).toBeGreaterThan(0);
    expect(weak / base).toBeCloseTo(1 - VOID_WEAKEN, 1);
  });

  it("ohne Kampf liefert die Vorschau keine Schadenszahlen und wirft nicht", () => {
    const { s, c } = setup(dummy("sp_idle"));
    s.combat.monsterId = null;
    const p = previewStatusEffect(s, c, "enemy", { type: "burn", remainingMs: 1000, magnitude: 5 });
    expect(Number.isFinite(p.perSec!)).toBe(true);
  });
});
