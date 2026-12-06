import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { ELITE_WINDOW_MS, type GameState } from "@hearthforge/shared";
import { combatStep, computeStats, startEliteCombat, xpForLevel } from "./index";
import { addItem } from "./inventory";
import { createTestGame } from "./test-helpers";

// claude:2026-12-05T16:14:23+01:00 — A1 (design/1.5/balance-endstand-hard.md § 6.2/§ 8): Nach einem Patt gegen einen Champion blieb
// `combat.eliteVariantId` stehen; `startEliteCombat` lehnte danach ab („beschäftigt“), bis ein anderer Kampf lief. Der Patt-Zweig in
// `trackStalemate` räumt jetzt wie Tod und `stopCombat` den Elite-Zeiger und die Hardmode-Eigenschaften der beendeten Begegnung.
// Gilt in beiden Modi; der Patt wird über den echten Kampfpfad erzeugt (Held ohne Offensive, praktisch unsterblich).

const VARIANT = "elite_high_roc";

/** Held, der weder tötet noch stirbt: riesige Konstitution, Angriff/Kraft Stufe 1, keine Waffe, reichlich Essen. */
function wallHero(seed: number): GameState {
  const s = createTestGame({ name: "Patt" }, content, seed);
  s.character.baseAttributes.con = 9999;
  s.skills.attack = { xp: xpForLevel(1) };
  s.skills.power = { xp: xpForLevel(1) };
  s.character.equipment.mainhand = null;
  const food = Object.values(content.items).find((it) => (it.healAmount ?? 0) > 0)!.id;
  addItem(s.inventory, content, food, 1_000_000);
  s.character.food = food;
  return s;
}

/** Champion `VARIANT` in seiner Zone aktiv stellen (volles Fenster); liefert die Zone. */
function spawnChampion(s: GameState): string {
  const zone = content.elites![VARIANT]!.zone;
  s.eliteZones[zone] = { variantId: VARIANT, remainingMs: ELITE_WINDOW_MS };
  return zone;
}

/** combatStep bis zum Kampfende (ohne tickEliteSpawns: das Fenster bleibt stehen). */
function fightUntilStopped(s: GameState): void {
  for (let t = 0; t < 20_000 && s.combat.monsterId !== null; t++) combatStep(s, content);
}

describe("Patt gegen einen Champion blockiert ihn nicht (A1)", () => {
  it("Normalmodus: nach dem Patt ist der Elite-Zeiger geräumt und startEliteCombat gelingt erneut", () => {
    const s = wallHero(1);
    const zone = spawnChampion(s);
    expect(startEliteCombat(s, content, zone)).toBe(true);
    expect(s.combat.eliteVariantId).toBe(VARIANT);
    s.character.hp = computeStats(s, content).maxHp;
    const deaths = s.stats.deaths;
    fightUntilStopped(s);
    expect(s.combat.stopReason).toBe("stalemate");
    expect(s.combat.kills).toBe(0);
    expect(s.stats.deaths).toBe(deaths);
    expect(s.combat.monsterId).toBeNull();
    expect(s.combat.eliteVariantId).toBeUndefined();
    // Die Zone trägt den Champion weiter (ein Patt ist kein Kill), der Neustart geht sofort.
    expect(s.eliteZones[zone]).toMatchObject({ variantId: VARIANT });
    expect(startEliteCombat(s, content, zone)).toBe(true);
    expect(s.combat.eliteVariantId).toBe(VARIANT);
    expect(s.combat.monsterId).not.toBeNull();
    expect(s.combat.stopReason).toBeUndefined();
  });

  it("Hardmode: Patt räumt Elite-Zeiger und Eigenschaften; der Neustart würfelt frisch", () => {
    const s = wallHero(2);
    s.prestige.runMode = "hard";
    const zone = spawnChampion(s);
    expect(startEliteCombat(s, content, zone)).toBe(true);
    expect(s.combat.hardAffixes!.length).toBeGreaterThanOrEqual(1); // Champion = Bossbegegnung
    s.combat.hardAffixes = [{ id: "regenerating" }, { id: "crushing" }]; // Patt sicher erzwingen, Wuchtig-Zähler mitlaufen lassen
    s.character.hp = computeStats(s, content).maxHp;
    fightUntilStopped(s);
    expect(s.combat.stopReason).toBe("stalemate");
    expect(s.combat.kills).toBe(0);
    expect(s.combat.eliteVariantId).toBeUndefined();
    expect(s.combat.hardAffixes).toBeUndefined();
    expect(s.combat.hardAttackCount).toBeUndefined();
    const rng0 = s.rng.state;
    expect(startEliteCombat(s, content, zone)).toBe(true);
    expect(s.combat.eliteVariantId).toBe(VARIANT);
    expect(s.combat.hardAffixes!.length).toBeGreaterThanOrEqual(1);
    expect(s.rng.state).not.toBe(rng0); // neuer Eigenschaften-Wurf
  });
});
