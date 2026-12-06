// claude:2026-12-05T11:21:52+01:00 — Update 1.5 Regen (design/1.5/balance-regen.md §6, Risotto 2.0): Werte festhalten und Bloodmend im
// Auto-Trank-Pfad prüfen (14 LP/s, im Auto-Trank-Pfad simuliert gleichauf mit duskcap_tonic).
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { createTestGame } from "./test-helpers";
import { computeStats } from "./character";
import { addItem, itemCount } from "./inventory";
import { advance } from "./tick";
import { selectHealPotion, setAutoPotionThreshold, startCombat } from "./combat";
import { xpForLevel } from "./leveling";

const REGEN: Record<string, number> = {
  tonic_emberleaf: 0.5,
  emberroot_tonic: 1.0,
  tonic_ironbark: 0.6,
  panacea_elixir: 3.0,
  risotto_starcap: 2,
  bloodmend_draught: 14,
};

describe("LP-Regen 1.5", () => {
  for (const [id, v] of Object.entries(REGEN)) {
    it(`${id}: hpRegenPerSec ${v}`, () => {
      expect(content.items[id]?.buff?.bonus?.hpRegenPerSec).toBe(v);
    });
  }

  it("Bloodmend bleibt ein Heil-über-Zeit-Trank ohne Kategorie (blockiert keinen Tonikum-Slot)", () => {
    expect(content.items.bloodmend_draught?.buff?.category).toBeUndefined();
    expect(content.items.bloodmend_draught?.buff?.durationMs).toBe(4000);
  });

  it("Auto-Trank: ein Bloodmend heilt über seine 4 s rund 3 + 14 × 4 LP (Gegner schlägt nicht zu)", () => {
    const s = createTestGame({ name: "R" }, content, 1);
    for (const id of Object.keys(content.skills)) s.skills[id] = { xp: xpForLevel(99) };
    addItem(s.inventory, content, "bloodmend_draught", 3);
    selectHealPotion(s, content, "bloodmend_draught");
    setAutoPotionThreshold(s, 0.4);
    expect(startCombat(s, content, "chicken")).toBe(true);
    const maxHp = computeStats(s, content).maxHp;
    expect(maxHp).toBeGreaterThan(120);
    s.character.hp = Math.floor(maxHp * 0.2);
    const before = s.character.hp;
    s.combat.enemyTimerMs = 60_000; // kein Gegner-Treffer im Messfenster
    advance(s, content, 100); // Schwelle unterschritten ⇒ Auto-Trank
    expect(itemCount(s.inventory, "bloodmend_draught")).toBe(2);
    s.combat.enemyTimerMs = 60_000;
    advance(s, content, 4_000);
    const healed = s.character.hp - before;
    expect(healed).toBeGreaterThanOrEqual(3 + 14 * 4 - 14); // Tick-Raster: höchstens eine Sekunde Regen Toleranz
    expect(healed).toBeLessThanOrEqual(3 + 14 * 4 + 14 + computeStats(s, content).hpRegenPerSec * 5);
  });
});
