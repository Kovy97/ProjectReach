// claude:2026-12-05T10:49:22+01:00 — Update 1.5 P7 (Begleiter-Umbau, Variante A „aus deinem Schaden“, Chef E1/E1e; design/1.5/balance-pets.md,
// design/1.5/rebalancing-plan.md E1–E9, E15). Prüft je Fähigkeitsart die neue Basis (dein Durchschnitts- bzw. Krit-Treffer statt Gegner-LP),
// die Deckel, die eigene Heilung von `lifestealBurst` (E3), die getrennten Begleiter-Anteile an Gegner-Status (keine doppelte Narbenfaust E4,
// kein `gutter` E5, keine Seuchen-Stapel E6), Rüstung und Durchbohren (E7), `currentHpStrike` (E8) und die Status-Vorschau (E9).
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import {
  CRIT_DAMAGE_CAP,
  PET_ABILITY_CAP,
  PET_ABILITY_MULTIHIT_COUNT,
  PET_HIT_SCALED_KINDS,
  PET_LIFESTEAL_HEAL_CAP,
  POISON_MAX_STACKS,
  STATUS_VS_WARD_MULT,
  petAverageHit,
  petCritHit,
  petDotMagnitude,
  type ContentDB,
  type GameState,
  type MonsterDef,
  type PetCombatAbility,
  type StatusEffect,
} from "@hearthforge/shared";
import { createGame } from "./state";
import { computeStats } from "./character";
import {
  applyEnemyStatus,
  collectSpecialEffects,
  combatMods,
  combatStep,
  enemyDotCtx,
  enemyDotRate,
  enemyDotShares,
  petArmorFactor,
  startCombat,
} from "./combat";
import { petCombatAbility } from "./pets";
import { talentDamageMult } from "./prestige-effects";
import { previewStatusEffect } from "./statusPreview";

const NAME = { en: "Test", de: "Test" };

/** Trainings-Huhn mit viel LP (kein Regen, keine Resistenzen, kein Schaden), optional mit Rüstung und Test-Begleiter. */
function arena(patch: Partial<MonsterDef> = {}, ability?: PetCombatAbility): ContentDB {
  return {
    ...content,
    pets: ability
      ? {
          ...content.pets,
          test_pet: {
            id: "test_pet",
            name: NAME,
            skillEffect: { kind: "spellReserve", value: 0.05 },
            combatAbility: ability,
            source: { kind: "combat", style: "melee" },
            dropChance: 1,
            icon: "x",
          },
        }
      : content.pets,
    monsters: {
      ...content.monsters,
      chicken: { ...content.monsters.chicken!, maxHp: 1_000_000, regen: undefined, resist: undefined, damage: 0, ...patch },
    },
  };
}

function fighter(c: ContentDB, petId: string | null, seed = 11): GameState {
  const s = createGame({ name: "P7", baseAttributes: { str: 60, dex: 60, int: 60 } }, c, seed);
  if (petId) {
    s.character.ownedPets[petId] = true;
    s.character.companionPetId = petId;
  }
  expect(startCombat(s, c, "chicken")).toBe(true);
  return s;
}

/** Ein Tick ohne Spieler-Angriff: isoliert Begleiter- und DoT-Schaden. */
function quietStep(s: GameState, c: ContentDB): void {
  s.combat.playerTimerMs = -1_000_000;
  combatStep(s, c);
}

function firstPetLog(s: GameState, c: ContentDB, max = 200): { amount: number; hpBefore: number } | null {
  for (let i = 0; i < max; i++) {
    const hpBefore = s.combat.enemyHp;
    const n = s.combat.log.length;
    quietStep(s, c);
    const e = s.combat.log.slice(n).find((l) => l.kind === "petAbility");
    if (e) return { amount: e.amount, hpBefore };
  }
  return null;
}

const armorOf = (s: GameState, c: ContentDB) => petArmorFactor(c.monsters.chicken!.defense * (1 - computeStats(s, c).armorPen));

describe("H und Krit-Treffer (shared, pure)", () => {
  it("H = (min+max)/2 × (1 + Krit-Chance × (Krit-Schaden − 1)); Krit-Treffer = (min+max)/2 × Krit-Schaden; Krit-Schaden gedeckelt", () => {
    const st = { attackDamageMin: 80, attackDamageMax: 120, critChance: 0.25, critDamage: 2 };
    expect(petAverageHit(st)).toBeCloseTo(100 * 1.25, 9);
    expect(petCritHit(st)).toBeCloseTo(200, 9);
    const capped = { ...st, critDamage: 9 };
    expect(petCritHit(capped)).toBeCloseTo(100 * CRIT_DAMAGE_CAP, 9);
    expect(petAverageHit({ attackDamageMin: Number.NaN, attackDamageMax: -5, critChance: Number.NaN, critDamage: Number.NaN })).toBe(0);
  });

  it("petDotMagnitude: Koeffizient × H auf zwei Nachkommastellen, mindestens 0,01; Unsinn ⇒ 0,01", () => {
    expect(petDotMagnitude(212, 0.042)).toBeCloseTo(8.9, 9);
    expect(petDotMagnitude(40, 0.014)).toBeCloseTo(0.56, 9);
    expect(petDotMagnitude(Number.NaN, 0.1)).toBe(0.01);
    expect(petDotMagnitude(100, -1)).toBe(0.01);
  });
});

describe("Deckel und Content (E1, E2, E3)", () => {
  it("jede Schadens-Fähigkeit des Contents liegt unter ihrem Deckel und skaliert mit deinem Treffer", () => {
    for (const pet of Object.values(content.pets)) {
      const ab = pet.combatAbility;
      expect(ab.value ?? 0, `${pet.id}`).toBeLessThanOrEqual(PET_ABILITY_CAP[ab.kind]);
      if (ab.burnValue !== undefined) expect(ab.burnValue, `${pet.id} burnValue`).toBeLessThanOrEqual(PET_ABILITY_CAP.emberBrand);
      if (ab.healValue !== undefined) expect(ab.healValue, `${pet.id} healValue`).toBeLessThanOrEqual(PET_LIFESTEAL_HEAL_CAP);
      if (pet.role === "damage") expect(PET_HIT_SCALED_KINDS, `${pet.id}`).toContain(ab.kind);
    }
  });

  it("petCombatAbility deckelt value und healValue getrennt", () => {
    const c = arena({}, { name: NAME, kind: "lifestealBurst", intervalMs: 1000, value: 5, healValue: 0.9 });
    const s = createGame({ name: "P7" }, c, 3);
    s.character.ownedPets.test_pet = true;
    s.character.companionPetId = "test_pet";
    const ab = petCombatAbility(s, c)!;
    expect(ab.value).toBe(PET_ABILITY_CAP.lifestealBurst);
    expect(ab.healValue).toBe(PET_LIFESTEAL_HEAL_CAP);
  });

  it("charnel: Schaden = Koeffizient × H, Heilung = healValue × max. LP (0,035), nicht der Schadens-Koeffizient", () => {
    const c = arena();
    const s = fighter(c, "charnel");
    const maxHp = computeStats(s, c).maxHp;
    s.character.hp = Math.floor(maxHp * 0.2);
    let heal = 0;
    for (let i = 0; i < 100 && heal === 0; i++) {
      const n = s.combat.log.length;
      quietStep(s, c);
      heal = s.combat.log.slice(n).find((l) => l.kind === "heal" && l.source === "lifesteal")?.amount ?? 0;
    }
    expect(heal).toBe(Math.round(maxHp * 0.035));
    expect(heal).toBeLessThan(maxHp * c.pets.charnel!.combatAbility.value!);
  });
});

describe("Direkte Treffer: Basis H, Rüstung, Krit, Durchbohren (E1, E7, E8)", () => {
  const cases: Array<[PetCombatAbility["kind"], number]> = [
    ["burstDamage", 0.39],
    ["armorPierceHit", 0.29],
    ["guaranteedCrit", 0.28],
    ["crippleStrike", 0.37],
  ];
  for (const [kind, value] of cases) {
    it(`${kind}: Wirkung hängt nur an deinem Treffer, nicht an den Gegner-LP`, () => {
      const hit = (maxHp: number) => {
        const c = arena({ maxHp, defense: 120 }, { name: NAME, kind, intervalMs: 1000, value });
        const s = fighter(c, "test_pet");
        const r = firstPetLog(s, c)!;
        const st = computeStats(s, c);
        const base = kind === "guaranteedCrit" || kind === "crippleStrike" ? petCritHit(st) : petAverageHit(st);
        const armor = kind === "armorPierceHit" ? 1 : armorOf(s, c);
        expect(r.amount).toBe(Math.max(1, Math.round(value * base * armor)));
        return r.amount;
      };
      expect(hit(1_000_000)).toBe(hit(5_000));
    });
  }

  it("Rüstung: Felsbiss verliert an einem gepanzerten Gegner, Durchbohren nicht", () => {
    const run = (kind: PetCombatAbility["kind"], defense: number) => {
      const c = arena({ defense }, { name: NAME, kind, intervalMs: 1000, value: 0.3 });
      return firstPetLog(fighter(c, "test_pet"), c)!.amount;
    };
    expect(run("burstDamage", 500)).toBeLessThan(run("burstDamage", 0));
    expect(run("armorPierceHit", 500)).toBe(run("armorPierceHit", 0));
  });

  it("multiHit: drei Treffer zu je Koeffizient × H × Rüstung", () => {
    const c = arena({ defense: 60 }, { name: NAME, kind: "multiHit", intervalMs: 1000, value: 0.15 });
    const s = fighter(c, "test_pet");
    const r = firstPetLog(s, c)!;
    const one = Math.max(1, Math.round(0.15 * petAverageHit(computeStats(s, c)) * armorOf(s, c)));
    expect(r.amount).toBe(one * PET_ABILITY_MULTIHIT_COUNT);
  });

  it("currentHpStrike: × aktuelle/max. Gegner-LP (halbe LP ⇒ halber Treffer)", () => {
    const strike = (frac: number) => {
      const c = arena({}, { name: NAME, kind: "currentHpStrike", intervalMs: 1000, value: 0.74 });
      const s = fighter(c, "test_pet");
      s.combat.enemyHp = 1_000_000 * frac;
      const r = firstPetLog(s, c)!;
      expect(r.amount).toBe(Math.max(1, Math.round(0.74 * petAverageHit(computeStats(s, c)) * (r.hpBefore / 1_000_000) * armorOf(s, c))));
      return r.amount;
    };
    const full = strike(1);
    expect(strike(0.5)).toBeCloseTo(full / 2, -1);
  });
});

describe("Begleiter-Anteil an Gegner-Status (E4, E5, E6)", () => {
  const share = (type: "burn" | "poison" | "bleed", mag: number, ms: number, stacks = 1, own?: { mag: number; ms: number }): StatusEffect => ({
    type,
    remainingMs: Math.max(ms, own?.ms ?? 0),
    magnitude: own?.mag ?? 0,
    ownMs: own?.ms ?? 0,
    pet: { magnitude: mag, remainingMs: ms, stacks },
  });

  it("enemyDotRate: Faktor `dotMult` (gutter × Narbenfaust) und Seuchen-Stapel wirken nur auf den eigenen Anteil", () => {
    const s = fighter(arena(), null);
    const ctx = { vuln: 1, poisonStacks: 7, burnPetMult: 1, bleedPetMult: 1, dotMult: 1.5 * 1.1, statusVsWardMult: 1, cm: combatMods(s, content) };
    const petOnly = enemyDotRate(s.combat, ctx, share("poison", 10, 3000, 2))!;
    expect(petOnly.total).toBeCloseTo(10 * 2, 9); // eigene Begleiter-Stapel (2), kein dotMult, nicht die 7 Seuchen-Stapel
    const both = enemyDotRate(s.combat, ctx, share("poison", 10, 3000, 2, { mag: 4, ms: 2000 }))!;
    expect(both.total).toBeCloseTo(20 + 4 * 7 * 1.65, 9);
    const plain = enemyDotRate(s.combat, ctx, { type: "poison", remainingMs: 2000, magnitude: 4 })!;
    expect(plain.total).toBeCloseTo(4 * 7 * 1.65, 9); // ohne Begleiter-Anteil unverändert
  });

  it("Narbenfaust im echten Tick: eigener DoT × Talentfaktor, Begleiter-DoT ohne (H enthält ihn schon)", () => {
    const c = arena();
    const tickDmg = (eff: StatusEffect) => {
      const s = fighter(c, null);
      s.prestige.count = 1;
      s.talents = { ...(s.talents ?? {}), prestige: { damage: 5 } };
      s.combat.enemyEffects = [eff];
      const hp = s.combat.enemyHp;
      quietStep(s, c);
      return { dmg: hp - s.combat.enemyHp, mult: talentDamageMult(s, c) };
    };
    const own = tickDmg({ type: "bleed", remainingMs: 5000, magnitude: 10 });
    const pet = tickDmg(share("bleed", 10, 5000));
    expect(own.mult).toBeGreaterThan(1);
    expect(own.dmg / pet.dmg).toBeCloseTo(own.mult, 9);
  });

  it("Gift: Begleiter-Anwendungen erhöhen nie die geteilten Seuchen-Stapel; eigene Stapel bis POISON_MAX_STACKS", () => {
    const c = arena({}, { name: NAME, kind: "cripplingPoison", intervalMs: 1000, value: 0.1 });
    const s = fighter(c, "test_pet");
    for (let i = 0; i < 100; i++) quietStep(s, c);
    const poison = s.combat.enemyEffects.find((e) => e.type === "poison")!;
    expect(poison.pet?.stacks).toBe(POISON_MAX_STACKS);
    expect(poison.magnitude).toBe(0);
    expect(s.combat.elemental?.enemy.poisonStacks ?? 0).toBe(0);
    // Eigenes Gift mit Seuchen-Deckel 7: beginnt frisch bei 1 Stapel, der Begleiter-Anteil bleibt unberührt.
    const cm = { ...combatMods(s, c), poisonMaxStacks: 7 };
    applyEnemyStatus(s, c.monsters.chicken!, { type: "poison", magnitude: 6, durationMs: 4000 }, cm);
    expect(s.combat.elemental!.enemy.poisonStacks).toBe(1);
    expect(poison.magnitude).toBe(6);
    expect(poison.ownMs).toBe(4000);
    expect(poison.pet?.stacks).toBe(POISON_MAX_STACKS);
    for (let i = 0; i < 6; i++) applyEnemyStatus(s, c.monsters.chicken!, { type: "poison", magnitude: 6, durationMs: 4000 }, cm);
    expect(s.combat.elemental!.enemy.poisonStacks).toBe(7);
    expect(poison.pet?.stacks).toBe(POISON_MAX_STACKS);
  });

  it("Ablauf: beide Anteile laufen getrennt ab; danach ist der Status wieder gewöhnlich bzw. weg", () => {
    const c = arena();
    const s = fighter(c, null);
    s.combat.enemyEffects = [share("burn", 3, 3000, 1, { mag: 5, ms: 1000 })];
    for (let i = 0; i < 10; i++) quietStep(s, c);
    let burn = s.combat.enemyEffects.find((e) => e.type === "burn")!;
    expect(burn.magnitude).toBe(0); // eigener Anteil vorbei
    expect(burn.pet?.remainingMs).toBe(2000);
    expect(burn.remainingMs).toBe(2000);
    for (let i = 0; i < 20; i++) quietStep(s, c);
    expect(s.combat.enemyEffects.some((e) => e.type === "burn")).toBe(false);

    s.combat.enemyEffects = [share("burn", 3, 1000, 1, { mag: 5, ms: 3000 })];
    for (let i = 0; i < 10; i++) quietStep(s, c);
    burn = s.combat.enemyEffects.find((e) => e.type === "burn")!;
    expect(burn).toEqual({ type: "burn", remainingMs: 2000, magnitude: 5 });
  });

  it("Brand des Begleiters zählt als Glut-Stapel und macht das Ziel verwundbar", () => {
    const c = arena({}, { name: NAME, kind: "emberBrand", intervalMs: 1000, value: 0.042, durationMs: 5000 });
    const s = fighter(c, "test_pet");
    for (let i = 0; i < 30; i++) quietStep(s, c);
    expect(s.combat.elemental?.enemy.emberStacks).toBe(3);
    expect(s.combat.enemyEffects.find((e) => e.type === "burn")?.pet?.magnitude).toBe(
      petDotMagnitude(petAverageHit(computeStats(s, c)), 0.042),
    );
  });

  it("Status-Vorschau (E9): Rate und Restschaden je Anteil, Begleiter-Anteil ausgewiesen", () => {
    const c = arena({ wardCapacity: undefined });
    const s = fighter(c, null);
    const eff = share("bleed", 4, 3000, 1, { mag: 2, ms: 1000 });
    s.combat.enemyEffects = [eff];
    const p = previewStatusEffect(s, c, "enemy", eff);
    const ctx = enemyDotCtx(s, collectSpecialEffects(s, c), c.monsters.chicken!, undefined, talentDamageMult(s, c), combatMods(s, c));
    const sh = enemyDotShares(s.combat, ctx, eff);
    expect(p.perSec).toBeCloseTo(sh.own!.total + sh.pet!.total, 9);
    expect(p.pet).toEqual({ perSec: sh.pet!.total, remainingMs: 3000, stacks: 1 });
    expect(p.totalRemaining).toBeCloseTo(sh.own!.total * 1 + sh.pet!.total * 3, 6);
    expect(STATUS_VS_WARD_MULT).toBeGreaterThan(1); // gegen Ward-Gegner zählt der Konter für beide Anteile (hier ohne Ward: ×1)
  });
});

describe("Determinismus", () => {
  it("gleicher Seed, gleicher Begleiter ⇒ gleicher Kampfverlauf", () => {
    const c = arena({ defense: 80 });
    const run = () => {
      const s = fighter(c, "pyreling", 21);
      for (let i = 0; i < 600; i++) combatStep(s, c);
      return JSON.stringify({ hp: s.combat.enemyHp, eff: s.combat.enemyEffects, kills: s.combat.kills, rng: s.rng });
    };
    expect(run()).toBe(run());
  });
});
