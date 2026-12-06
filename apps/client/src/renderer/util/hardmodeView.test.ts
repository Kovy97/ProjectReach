import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { createGame, prestigeForcedPending } from "@hearthforge/engine";
import { HARDMODE_RARE_DROP_MULT } from "@hearthforge/shared";
import { activeAffixViews, activeHardAffixes, enemyWardMax, isForcedLocked, runBadgeInfo } from "./hardmodeView";
import { lootDisplayChance } from "./lootView";
import { estimateFightKillMs } from "./queueTiming";

// claude:2026-12-05T11:38:55+01:00 — Update 1.5 (H2): Tests der Hardmode-Ansichtshelfer (Normalmodus unverändert, Abzeichen, Sperre, Beute-Chance).

function game(runMode: "normal" | "hard", ashbound = false) {
  return createGame({ name: "T", runMode, ashbound }, content, 7);
}

describe("hardmodeView", () => {
  it("Normalmodus: keine Eigenschaften, kein Abzeichen, keine Sperre", () => {
    const s = game("normal");
    const m = Object.values(content.monsters)[0]!;
    expect(activeHardAffixes(s)).toBeUndefined();
    expect(activeAffixViews(s, m)).toEqual([]);
    expect(enemyWardMax(s, m)).toBe(m.wardCapacity ?? 0);
    expect(runBadgeInfo(s)).toBeNull();
    expect(isForcedLocked(s)).toBe(false);
  });

  it("Hardmode/Aschegebunden: Abzeichen-Zustand", () => {
    expect(runBadgeInfo(game("hard"))).toEqual({ hard: true, ashbound: false });
    expect(runBadgeInfo(game("normal", true))).toEqual({ hard: false, ashbound: true });
    expect(runBadgeInfo(game("hard", true))).toEqual({ hard: true, ashbound: true });
  });

  it("Sperre folgt dem ausstehenden erzwungenen Sturz", () => {
    const s = game("hard", true);
    expect(isForcedLocked(s)).toBe(false);
    s.prestige.forced = { monsterId: Object.keys(content.monsters)[0]!, where: "zone" };
    expect(prestigeForcedPending(s)).not.toBeNull();
    expect(isForcedLocked(s)).toBe(true);
  });

  it("Beute-Chance: Normal unverändert, Hardmode erhöht seltene Drops", () => {
    expect(lootDisplayChance(game("normal"), { chance: 0.02 })).toEqual({ chance: 0.02, boosted: false });
    const hard = lootDisplayChance(game("hard"), { chance: 0.02 });
    expect(hard.chance).toBeCloseTo(0.02 * HARDMODE_RARE_DROP_MULT, 10);
    expect(hard.boosted).toBe(true);
    expect(lootDisplayChance(game("hard"), { chance: 0.9 }).boosted).toBe(false);
  });

  it("Kampfdauer-Schätzung: Hardmode dauert länger als Normal", () => {
    const m = Object.values(content.monsters).find((x) => !x.wardCapacity)!;
    const n = estimateFightKillMs(game("normal"), content, m.id);
    const h = estimateFightKillMs(game("hard"), content, m.id);
    expect(n).not.toBeNull();
    expect(h!).toBeGreaterThan(n!);
  });
});
