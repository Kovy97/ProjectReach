import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { UI_TEXT } from "../i18n/translations";
import { petAverageHit, petCritHit } from "@hearthforge/shared"; // claude:2026-12-05T10:49:22+01:00 — 1.5 P7
import { abilityText } from "./petText";
import { formatDamage, formatNum, formatPct2 } from "./format";

/**
 * Guard-Test (Review 1.2.0 P2, „kein Test prüft, dass jeder Pet-Kind/-Ability einen Text-Key
 * hat — genau da fehlten heute vier Keys"): läuft über den TATSÄCHLICHEN Content-Katalog (nicht
 * nur die geschlossene Typ-Taxonomie in shared/index.ts) und verlangt für jedes vorkommende
 * `skillEffect.kind`/`combatAbility.kind` beide Text-Familien, die die UI tatsächlich liest:
 *  - `pet.effect.skill.<kind>` (PetGalleryPage.tsx, kurzes Label) UND `pet.passive.<kind>`
 *    (util/petText.ts `passiveText`, voller Satz mit echten Zahlen).
 *  - `pet.effect.combat.<kind>` (PetGalleryPage.tsx) UND `pet.ability.<kind>` (util/petText.ts
 *    `abilityBody`).
 * Prüft `UI_TEXT.en`/`UI_TEXT.de` DIREKT statt über `t()` — `t()` fällt bei einer fehlenden
 * Übersetzung still auf `en` und dann auf den rohen Key zurück (s. i18n/index.tsx), genau das
 * würde die Lücke verschlucken, die dieser Test finden soll (traf `pet.effect.skill.bonusAmmo`,
 * s. Fix daneben).
 */
describe("Pet-Texte — jedes Content-Kind hat en+de Keys (Guard, Review 1.2.0 P2)", () => {
  const pets = Object.values(content.pets);
  const skillKinds = Array.from(new Set(pets.map((p) => p.skillEffect.kind))).sort();
  const abilityKinds = Array.from(new Set(pets.map((p) => p.combatAbility.kind))).sort();

  it("hat mindestens ein skillEffect- und ein combatAbility-Kind zu prüfen (Guard lebt)", () => {
    expect(pets.length).toBeGreaterThan(0);
    expect(skillKinds.length).toBeGreaterThan(0);
    expect(abilityKinds.length).toBeGreaterThan(0);
  });

  for (const kind of skillKinds) {
    it(`skillEffect.kind "${kind}": pet.effect.skill.${kind} existiert in en UND de`, () => {
      expect(UI_TEXT.en[`pet.effect.skill.${kind}`]).toBeTypeOf("string");
      expect(UI_TEXT.de?.[`pet.effect.skill.${kind}`]).toBeTypeOf("string");
    });

    it(`skillEffect.kind "${kind}": pet.passive.${kind} existiert in en UND de`, () => {
      expect(UI_TEXT.en[`pet.passive.${kind}`]).toBeTypeOf("string");
      expect(UI_TEXT.de?.[`pet.passive.${kind}`]).toBeTypeOf("string");
    });
  }

  for (const kind of abilityKinds) {
    it(`combatAbility.kind "${kind}": pet.effect.combat.${kind} existiert in en UND de`, () => {
      expect(UI_TEXT.en[`pet.effect.combat.${kind}`]).toBeTypeOf("string");
      expect(UI_TEXT.de?.[`pet.effect.combat.${kind}`]).toBeTypeOf("string");
    });

    it(`combatAbility.kind "${kind}": pet.ability.${kind} existiert in en UND de`, () => {
      expect(UI_TEXT.en[`pet.ability.${kind}`]).toBeTypeOf("string");
      expect(UI_TEXT.de?.[`pet.ability.${kind}`]).toBeTypeOf("string");
    });
  }
});

// claude:2026-12-05T10:49:22+01:00 — 1.5 P7 Begleiter-Umbau (T1/T3): Fähigkeiten nennen „× dein durchschnittlicher Treffer“ statt
// „% der Gegner-HP“, ohne den entfallenen 150×-Deckel-Satz; mit Kampfwerten hängt die Live-Zahl an (Koeffizient × H wie in der Engine).
describe("Begleiter-Fähigkeit: Treffer-Koeffizient und Live-Zahl (1.5 Variante A)", () => {
  const t = (k: string): string => UI_TEXT.en[k] ?? k;
  const tr = (s: unknown): string => (typeof s === "string" ? s : (s as { en: string }).en);
  const stats = { attackDamageMin: 80, attackDamageMax: 120, critChance: 0.25, critDamage: 2 };

  it("kein Text trägt noch einen Platzhalter, „max HP“ des Gegners oder den alten Deckel-Satz", () => {
    for (const pet of Object.values(content.pets)) {
      for (const text of [abilityText(pet, t, tr), abilityText(pet, t, tr, stats)]) {
        expect(text, pet.id).not.toMatch(/\{[a-z]+\}/);
        expect(text, pet.id).not.toMatch(/at most \d+× your highest hit/);
        expect(text, pet.id).not.toMatch(/of (its|the enemy's) max HP/);
      }
    }
  });

  it("Live-Zahl = Koeffizient × durchschnittlicher Treffer (bzw. × Krit-Treffer bei Krit-Arten)", () => {
    const h = petAverageHit(stats); // 100 × (1 + 0,25 × 1) = 125
    const crit = petCritHit(stats); // 100 × 2 = 200
    for (const pet of Object.values(content.pets)) {
      const ce = pet.combatAbility;
      const v = ce.value ?? 0;
      const text = abilityText(pet, t, tr, stats);
      if (ce.kind === "burstDamage" || ce.kind === "armorPierceHit" || ce.kind === "multiHit") {
        expect(text, pet.id).toContain(`about ${formatDamage(v * h)} damage`);
      } else if (ce.kind === "guaranteedCrit" || ce.kind === "crippleStrike") {
        expect(text, pet.id).toContain(`about ${formatDamage(v * crit)} damage`);
      }
    }
  });

  it("Lebensraub nennt die Heilung aus dem eigenen Feld (E3), nicht den Schadens-Koeffizienten", () => {
    const charnel = Object.values(content.pets).find((p) => p.combatAbility.kind === "lifestealBurst");
    expect(charnel).toBeDefined();
    const text = abilityText(charnel!, t, tr);
    expect(text).toContain(`${formatPct2(charnel!.combatAbility.healValue ?? 0)}% of your max HP`);
    expect(text).toContain(`${formatNum(charnel!.combatAbility.value ?? 0)}× your average hit`);
  });
});
