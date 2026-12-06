import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { TICK_MS } from "@hearthforge/shared";
import {
  advance,
  createGame,
  enqueueAction,
  huntZoneBaitId,
  plantCrop,
  plotProgress,
  prestigeForcedPending,
  setCampRefineRecipe,
  startCombat,
  xpForLevel,
} from "./index";
import { grantAllZones } from "./test-helpers";

// claude:2026-12-05T15:18:52+01:00 — Review R1 (Update 1.5, Aschegebunden, design/1.5/hardmode-konzept.md § 4): nach dem Tod ruht JEDER Fortschritt, und das
// Offline-Nachholen ist dabei fensterunabhängig. Befund: Beete reiften gegen die Sim-Uhr `elapsedMs`, die nach dem Tod weiterläuft; ein großes
// Offline-Fenster erntete so die ganze Zeit nach dem Tod (2 h ⇒ 86 Grauwurz), viele kleine Fenster nichts. Hier alle Systeme mit eigener Uhr
// zusammen: Beete (eines wachsend, eines leer mit Folgesorte), Falle, New-Haven-Bau, Schmelzofen, Tonikum, Warteschlange.

const MIN = 60_000;
const WINDOW = 2 * 60 * MIN;
const SMALL = 10_000; // viele kleine Fenster (720 in 2 h); der Tod fällt ins erste

const SMELTER = "camp_smelter";

/** Aschegebundener Stand, der in den ersten Sekunden stirbt, mit laufenden Uhren in jedem System. */
function crowded(seed = 19): GameState {
  const s = createGame({ name: "Asche", createdAt: 1_760_000_000_000, ashbound: true }, content, seed);
  grantAllZones(s, content);
  s.character.food = null;
  s.skills.farming = { xp: xpForLevel(30) };
  s.skills.hunting = { xp: xpForLevel(30) };
  s.skills.smithing = { xp: xpForLevel(50) };
  // Beete: Grauwurz wachsend mit Auto-Nachpflanzen; ein zweites, reifes Beet erntet VOR dem Tod; ein drittes leer mit Folgesorte.
  s.bank.graywort_seed = 50;
  expect(plantCrop(s, content, 0, "graywort")).toBe(true);
  expect(plantCrop(s, content, 1, "graywort")).toBe(true);
  const grow = content.crops!.graywort!.growMs;
  s.elapsedMs += grow; // Beet 1 ist bei Fensterbeginn fast reif (s. u.)
  s.farmPlots[0]!.plantedAtMs = s.elapsedMs - 30_000; // Beet 0: 30 s gewachsen
  s.farmPlots[1]!.plantedAtMs = s.elapsedMs - grow + 3 * TICK_MS; // Beet 1: reift nach 3 Ticks
  s.farmPlots[2]!.nextCropId = "graywort";
  for (const p of s.farmPlots.slice(0, 2)) p.autoReplant = true;
  // Falle mit Spielzeit-Rest, Köder im Lager.
  const zone = content.huntingZones![0]!;
  s.huntTraps[0] = { zoneId: zone.zoneId, remainingMs: Math.max(1, zone.trapMs), autoRebait: true, lastCatch: null, lastMissed: false };
  s.bank[huntZoneBaitId(zone)] = 20;
  // New Haven: laufender Bau und Schmelzofen mit Rezept und Erz.
  const building = content.campBuildings!.find((b) => b.id !== SMELTER)!;
  s.camp.buildJob = { buildingId: building.id, targetLevel: 1, remainingMs: 30 * MIN };
  s.camp.buildings[SMELTER] = 3;
  s.camp.buildSeq += 1;
  expect(setCampRefineRecipe(s, content, SMELTER, "smelt_copper")).toBe("ok");
  s.bank.copper_ore = 500;
  // Tonikum mit Restzeit.
  const tonic = Object.values(content.items).find((i) => i.buff?.category && i.buff.category !== "food")!;
  s.character.buffs.push({ itemId: tonic.id, remainingMs: 30 * MIN });
  // Warteschlange: nach dem Kampf eine Sammel-Aktion (startet im Todes-Tick, läuft danach nicht).
  expect(enqueueAction(s, content, "cut_normal_tree", null)).toBe(true);
  expect(startCombat(s, content, "goblin")).toBe(true);
  s.character.hp = 1;
  return s;
}

/** Alles außer den Uhren; Beete als Alter (Uhr − Pflanzzeit) statt absoluter Pflanzzeit. */
function frozenView(s: GameState): string {
  const c = structuredClone(s) as Partial<GameState>;
  c.farmPlots = s.farmPlots.map((p) => ({ ...p, plantedAtMs: p.cropId === null ? 0 : s.elapsedMs - p.plantedAtMs }));
  delete c.elapsedMs;
  delete c.totalTicks;
  delete c.activePlayMs;
  delete c.accumulatorMs;
  return JSON.stringify(c);
}

/** In Einzel-Ticks bis zum erzwungenen Sturz; liefert die Zahl der Ticks. */
function tickUntilForced(s: GameState): number {
  let n = 0;
  while (!prestigeForcedPending(s) && n < 100_000) n += advance(s, content, TICK_MS, { offline: true });
  return n;
}

describe("Aschegebunden: nach dem Tod ruht jeder Fortschritt, fensterunabhängig", () => {
  it("Tod mitten im Fenster: ein großes Fenster == viele kleine (offline und online), alle Systeme", () => {
    const big = crowded();
    // Todes-Tick messen: ohne die Ernte vor dem Tod zieht bis dahin nur der Kampf RNG, also stirbt die Sonde im selben Tick.
    const probe = structuredClone(big);
    probe.farmPlots[1]!.plantedAtMs = probe.elapsedMs;
    const deathTicks = tickUntilForced(probe);
    expect(deathTicks).toBeGreaterThan(3); // Beet 1 reift vor dem Tod
    expect(deathTicks * TICK_MS).toBeLessThanOrEqual(SMALL); // Tod im ersten Kleinfenster ⇒ dieselbe RNG-Folge in allen Varianten

    const small = structuredClone(big);
    const liveBig = structuredClone(big);
    const liveSmall = structuredClone(big);
    advance(big, content, WINDOW, { offline: true });
    for (let t = 0; t < WINDOW; t += SMALL) advance(small, content, SMALL, { offline: true });
    advance(liveBig, content, WINDOW);
    for (let t = 0; t < WINDOW; t += SMALL) advance(liveSmall, content, SMALL);

    for (const s of [big, small, liveBig, liveSmall]) {
      expect(prestigeForcedPending(s)).not.toBeNull();
      expect(s.stats.deaths).toBe(1);
    }
    expect(JSON.stringify(small)).toBe(JSON.stringify(big));
    expect(JSON.stringify(liveSmall)).toBe(JSON.stringify(liveBig));
    // Beet 1 ist vor dem Tod gereift: genau eine Ernte, danach wächst nichts mehr (Grauwurz braucht Minuten).
    const grow = content.crops!.graywort!.growMs;
    expect(big.skills.farming!.xp).toBe(xpForLevel(30) + content.crops!.graywort!.xp);
    expect(plotProgress(big, content, 0).remainingMs).toBe(grow - 30_000 - deathTicks * TICK_MS);
    expect(plotProgress(big, content, 1).remainingMs).toBe(grow - (deathTicks - 3) * TICK_MS);
    // Leeres Beet mit Folgesorte: zum Fensterbeginn gesät, gewachsen nur bis zum Tod.
    expect(big.farmPlots[2]!.cropId).toBe("graywort");
    expect(plotProgress(big, content, 2).remainingMs).toBe(grow - deathTicks * TICK_MS);
  });

  it("nach dem Tod: Beete, Falle, Bau, Veredelung, Tonikum und Warteschlange stehen still, online wie offline", () => {
    const s = crowded(7);
    tickUntilForced(s);
    const at = frozenView(s);
    const remaining = [0, 1, 2].map((i) => plotProgress(s, content, i).remainingMs);
    const t0 = s.elapsedMs;
    advance(s, content, 10 * MIN);
    advance(s, content, 3 * 60 * MIN, { offline: true });
    expect(s.elapsedMs).toBe(t0 + 10 * MIN + 3 * 60 * MIN); // die Uhr läuft (Konzept § 4: „Tick tut nichts mehr außer Zeit“)
    expect(frozenView(s)).toBe(at);
    expect([0, 1, 2].map((i) => plotProgress(s, content, i).remainingMs)).toEqual(remaining);
  });

  it("ohne Aschegebunden reift alles wie bisher weiter (Tod ohne Sturz)", () => {
    const big = crowded();
    big.prestige.ashbound = false;
    const small = structuredClone(big);
    advance(big, content, WINDOW, { offline: true });
    for (let t = 0; t < WINDOW; t += SMALL) advance(small, content, SMALL, { offline: true });
    expect(prestigeForcedPending(big)).toBeNull();
    expect(big.stats.deaths).toBe(1);
    expect(big.stats.harvestedById?.graywort ?? 0).toBeGreaterThan(10);
    expect(small.stats.harvestedById?.graywort ?? 0).toBeGreaterThan(10);
  });
});
