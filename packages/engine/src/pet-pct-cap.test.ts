// claude:2026-11-06T18:12:57+01:00 — Hotfix 1.4.2.3. Spieler-Report: „ich brenne für 11, mein Pyreling für 250k pro Tick“
// (Paragon-Turm E~100). Belegt: (1) Begleiter-Schaden hängt nicht an den Gegner-LP, (2) Äxte wirken als Werkzeug auch mit Holzfällen.
// claude:2026-12-05T10:49:22+01:00 — 1.5 P7 (Variante A, E1): der 150×-Deckel aus 1.4.2.3 ist entfallen, weil der Begleiter-Schaden jetzt
// aus deinem Durchschnittstreffer kommt; Teil (1) prüft das neue Verhalten (gleicher Schaden auf 132 Mio. und 2.000 LP). Die übrigen
// Variante-A-Prüfungen stehen in pet-variant-a.test.ts.
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { type ContentDB, type PetCombatAbility, petAverageHit, petDotMagnitude } from "@hearthforge/shared";
import { xpForLevel } from "./leveling";
import { createGame } from "./state";
import { startCombat, combatStep, petArmorFactor } from "./combat";
import { computeStats } from "./character";
import { equipTool, meetsRequirements, meetsToolRequirements } from "./equipment";
import { bestToolSpeed } from "./tools";
import { addItem } from "./inventory";

const NAME = { en: "Test Ability", de: "Test-Fähigkeit" };

function withPet(ability: PetCombatAbility, maxHp: number): ContentDB {
  return {
    ...content,
    pets: {
      test_pet: {
        id: "test_pet",
        name: { en: "T", de: "T" },
        skillEffect: { kind: "spellReserve", value: 0.05 },
        combatAbility: ability,
        source: { kind: "combat", style: "melee" },
        dropChance: 1,
        icon: "x",
      },
    },
    monsters: { ...content.monsters, chicken: { ...content.monsters.chicken!, maxHp } },
  };
}

function fight(local: ContentDB, seed = 7) {
  const s = createGame({ name: "X", baseAttributes: { str: 80, dex: 80 } }, local, seed);
  s.character.ownedPets.test_pet = true;
  s.character.companionPetId = "test_pet";
  startCombat(s, local, "chicken");
  s.combat.enemyHp = local.monsters.chicken!.maxHp; // kein Kill im Fenster
  return s;
}

describe("Begleiter-Schaden ohne Gegner-LP-Bezug (1.4.2.3-Report, seit 1.5 Variante A)", () => {
  it("Gift auf einem Turm-Gegner mit 132 Mio. LP: Magnitude = Koeffizient × dein Treffer, nicht von den LP", () => {
    const local = withPet({ name: NAME, kind: "delayedDot", status: "poison", intervalMs: 1000, value: 0.014 }, 132_000_000);
    const s = fight(local);
    let poison;
    for (let i = 0; i < 60 && !poison; i++) {
      combatStep(s, local);
      poison = s.combat.enemyEffects.find((e) => e.type === "poison");
    }
    expect(poison?.pet?.magnitude).toBe(petDotMagnitude(petAverageHit(computeStats(s, local)), 0.014));
    expect(poison!.pet!.magnitude).toBeLessThan(100);
  });

  it("Sofortschaden ist auf 132 Mio. und auf 2.000 LP gleich (Koeffizient × H × Rüstung)", () => {
    const ability: PetCombatAbility = { name: NAME, kind: "burstDamage", intervalMs: 1000, value: 0.39 };
    const hitOn = (maxHp: number): number | undefined => {
      const local = withPet(ability, maxHp);
      const s = fight(local);
      let hit: number | undefined;
      for (let i = 0; i < 60 && hit === undefined; i++) {
        s.combat.playerTimerMs = -1_000_000; // nur der Begleiter
        combatStep(s, local);
        hit = s.combat.log.find((e) => e.kind === "petAbility")?.amount;
      }
      const st = computeStats(s, local);
      expect(hit).toBe(Math.max(1, Math.round(0.39 * petAverageHit(st) * petArmorFactor(local.monsters.chicken!.defense * (1 - st.armorPen)))));
      return hit;
    };
    expect(hitOn(132_000_000)).toBe(hitOn(2000));
  });
});

describe("Äxte als Werkzeug (Hotfix 1.4.2.3)", () => {
  it("Holzfällen in Höhe der Angriffs-Anforderung genügt für Werkzeug-Tempo und Werkzeug-Slot, nicht für die Waffenhand", () => {
    const axe = content.items.godiron_axe!;
    expect(axe.requirements).toEqual({ attack: 99 });
    const s = createGame({ name: "W" }, content, 3);
    s.skills.woodcutting = { xp: xpForLevel(99) };
    s.skills.attack = { xp: 0 };
    expect(meetsRequirements(s, axe)).toBe(false);
    expect(meetsToolRequirements(s, axe)).toBe(true);
    for (const slot of s.inventory.slots.keys()) s.inventory.slots[slot] = null;
    addItem(s.inventory, content, "godiron_axe", 1);
    expect(bestToolSpeed(s, content, "woodcutting")).toBe(axe.tool!.speedMult);
    expect(equipTool(s, content, "godiron_axe").ok).toBe(true);
  });

  it("zu niedriges Holzfällen und zu niedriger Angriff: Axt wirkt weiterhin nicht", () => {
    const axe = content.items.godiron_axe!;
    const s = createGame({ name: "W" }, content, 3);
    s.skills.woodcutting = { xp: xpForLevel(98) };
    s.skills.attack = { xp: 0 };
    expect(meetsToolRequirements(s, axe)).toBe(false);
  });

  it("Spitzhacken (Anforderung im eigenen Beruf) verhalten sich wie vorher", () => {
    const pick = content.items.runite_pickaxe!;
    const s = createGame({ name: "W" }, content, 3);
    s.skills.mining = { xp: xpForLevel(54) };
    expect(meetsToolRequirements(s, pick)).toBe(false);
    s.skills.mining = { xp: xpForLevel(55) };
    expect(meetsToolRequirements(s, pick)).toBe(true);
  });
});
