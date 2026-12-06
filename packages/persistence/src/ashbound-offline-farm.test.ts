import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { TICK_MS } from "@hearthforge/shared";
import { advance, createGame, plantCrop, plotProgress, prestigeForcedPending, startCombat, xpForLevel } from "@hearthforge/engine";
import { deserialize, serialize } from "./index";

/**
 * claude:2026-12-05T15:27:08+01:00 — Review R1 (Update 1.5, Aschegebunden, design/1.5/hardmode-konzept.md § 4) über den echten Ladepfad: stirbt der Held im
 * Offline-Fenster, reifen Beete nur bis zum Tod; ein weiteres Laden Stunden später ändert nichts mehr (Sim-Uhr läuft, Beete ruhen).
 */
const AT = 1_760_787_601_000;
const H = 3_600_000;

function dyingSave(): string {
  const s = createGame({ name: "Asche", createdAt: AT, runMode: "hard", ashbound: true }, content, 77);
  s.skills.farming = { xp: xpForLevel(30) };
  s.bank.graywort_seed = 20;
  expect(plantCrop(s, content, 0, "graywort")).toBe(true);
  s.farmPlots[0]!.autoReplant = true;
  s.character.food = null;
  expect(startCombat(s, content, "chicken")).toBe(true);
  s.character.hp = 1;
  return serialize(s, AT);
}

function load(json: string, now: number): { state: GameState; deaths: number; harvests: number } {
  const r = deserialize(json, content, now);
  expect(r).not.toBeNull();
  return { state: r!.state, deaths: r!.offline.deaths ?? 0, harvests: (r!.offline.farmHarvests ?? []).reduce((a, h) => a + h.qty, 0) };
}

describe("Aschegebunden beim Laden: Beete ruhen ab dem Tod", () => {
  it("Tod im Offline-Fenster: Reife nur bis zum Tod, keine Ernte; späteres Laden ändert nichts", () => {
    const json = dyingSave();
    // Todes-Tick am geladenen Stand messen (Laden ohne Offline-Zeit = Fensterbeginn).
    const probe = load(json, AT).state;
    let deathTicks = 0;
    while (!prestigeForcedPending(probe) && deathTicks < 100_000) deathTicks += advance(probe, content, TICK_MS, { offline: true });
    const grow = content.crops!.graywort!.growMs;
    expect(deathTicks * TICK_MS).toBeLessThan(grow);

    const first = load(json, AT + 2 * H);
    expect(first.deaths).toBe(1);
    expect(prestigeForcedPending(first.state)).not.toBeNull();
    expect(first.harvests).toBe(0);
    expect(plotProgress(first.state, content, 0).remainingMs).toBe(grow - deathTicks * TICK_MS);

    const second = load(serialize(first.state, AT + 2 * H), AT + 10 * H);
    expect(second.harvests).toBe(0);
    expect(second.state.stats.harvestedById?.graywort ?? 0).toBe(0);
    expect(plotProgress(second.state, content, 0).remainingMs).toBe(grow - deathTicks * TICK_MS);
    expect(second.state.farmPlots[0]!.plantedAtMs).toBeLessThanOrEqual(second.state.elapsedMs);
  });
});
