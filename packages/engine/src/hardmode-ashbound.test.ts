import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { HARDMODE_SCARS_MULT, PARAGON_DUNGEON_ID, PRESTIGE_RECALL_MAX_CHAPTER, PRESTIGE_UNLOCK_QUEST_ID, TICK_MS } from "@hearthforge/shared";
import { PRESTIGE_POINTS_BASE, PRESTIGE_TALENT_TREE_ID, prestigeAshSignXp, prestigeRegularCount, prestigeTalentValue } from "@hearthforge/shared"; // claude:2026-12-05T10:17:08+01:00
import {
  advance,
  ascend,
  beginDungeonRun,
  combatStep,
  computeStats,
  createGame,
  canBuyTalent,
  findTalentTree,
  prestigeAscendCheck,
  prestigeAscendPreview,
  prestigeAshboundDeathPreview, // claude:2026-12-06T11:27:59+01:00 — 1.5 Spieler-Test: Altar-Vorschau bei Aschegebunden vor der Freischaltung
  prestigeForcedEarly,
  prestigeSkillXpMult,
  talentTreeUnlocked,
  prestigeForcedPending,
  prestigePointsPreview,
  prestigeRecallMaxChapter,
  prestigeUnlock,
  startCombat,
  startEliteCombat,
  startParagonFloor,
  startRaid,
  xpForLevel,
} from "./index";
import { grantAllZones } from "./test-helpers";

// claude:2026-12-05T09:57:17+01:00 — Update 1.5 Aschegebunden + Narben-Bonus (H1, design/1.5/hardmode-konzept.md §§ 3–5): Tod in jeder
// Kampfart ⇒ erzwungener Sturz, Fortschritt ruht online und offline, erzwungener Sturz ohne Voraussetzungen, Moduswahl, Narben ×1,25.

const SKILLS = Object.keys(content.skills);
const MIN = 60_000;

function weak(seed = 31, opts: { ashbound?: boolean; runMode?: "normal" | "hard" } = {}): GameState {
  const s = createGame({ name: "Asche", createdAt: 1_760_000_000_000, runMode: opts.runMode, ashbound: opts.ashbound ?? true }, content, seed);
  grantAllZones(s, content);
  s.character.food = null;
  return s;
}

/** Kämpft (ohne Essen, 1 LP) bis zum Tod oder Sturz; liefert die Zahl der Schritte. */
function dieHere(s: GameState): number {
  s.character.hp = 1;
  let i = 0;
  for (; i < 50_000 && !prestigeForcedPending(s) && s.combat.monsterId !== null; i++) combatStep(s, content);
  return i;
}

/** Ein aufstiegsbereiter Stand (4×99 + Kapitel 21), wie prestige.test.ts `ready`. */
function ready(seed = 7, runMode: "normal" | "hard" = "normal"): GameState {
  const s = createGame({ name: "Asche", createdAt: 1_760_000_000_000, runMode }, content, seed);
  for (const id of SKILLS.slice(0, 4)) s.skills[id] = { xp: xpForLevel(99) };
  for (const id of SKILLS.slice(4, 10)) s.skills[id] = { xp: xpForLevel(70) };
  for (const q of [PRESTIGE_UNLOCK_QUEST_ID, "chronicle_22", "chronicle_23", "chronicle_05"]) s.quests.claimed.push(q);
  s.character.gold = 1_234_567;
  s.character.ownedPets = { [Object.keys(content.pets)[0]!]: true, [Object.keys(content.pets)[1]!]: true };
  s.stats.kills = 9_000;
  s.paragon = { checkpoint: 12, best: 37 };
  return s;
}

/** Alles außer der Uhr (Zeit darf weiterlaufen, sonst nichts). */
function withoutClock(s: GameState): string {
  const c = structuredClone(s) as Partial<GameState>;
  delete c.elapsedMs;
  delete c.totalTicks;
  delete c.activePlayMs;
  delete c.accumulatorMs;
  return JSON.stringify(c);
}

describe("Aschegebunden: jeder Tod erzwingt den Sturz", () => {
  it("Zone: Ort und Gegner festgehalten; ohne Aschegebunden kein Sturz", () => {
    const s = weak();
    expect(startCombat(s, content, "goblin")).toBe(true);
    dieHere(s);
    expect(s.stats.deaths).toBe(1);
    expect(prestigeForcedPending(s)).toEqual({ monsterId: "goblin", where: "zone" });
    const n = weak(31, { ashbound: false });
    startCombat(n, content, "goblin");
    dieHere(n);
    expect(n.stats.deaths).toBe(1);
    expect(prestigeForcedPending(n)).toBeNull();
    expect(n.prestige.forced).toBeUndefined();
  });

  it("Hardmode + Aschegebunden: Tod gegen ein Hardmode-Huhn", () => {
    const s = weak(5, { runMode: "hard" });
    expect(startCombat(s, content, "chicken")).toBe(true);
    dieHere(s);
    expect(prestigeForcedPending(s)).toEqual({ monsterId: "chicken", where: "zone" });
  });

  it("Elite", () => {
    const s = weak(9);
    for (const z of Object.keys(s.eliteZones)) s.eliteZones[z] = { cooldownMs: TICK_MS };
    advance(s, content, 1000);
    const zone = Object.keys(s.eliteZones).find((z) => "variantId" in s.eliteZones[z]!)!;
    expect(startEliteCombat(s, content, zone)).toBe(true);
    const monsterId = s.combat.monsterId;
    dieHere(s);
    expect(prestigeForcedPending(s)).toEqual({ monsterId, where: "elite" });
  });

  it("Dungeon", () => {
    const s = weak(11);
    const d = content.dungeons.find((x) => !x.raidOnly && x.id !== PARAGON_DUNGEON_ID)!;
    s.dungeonsUnlocked[d.id] = true;
    expect(beginDungeonRun(s, content, d)).toBe(true);
    const monsterId = s.combat.monsterId;
    dieHere(s);
    expect(prestigeForcedPending(s)).toEqual({ monsterId, where: "dungeon", placeId: d.id });
  });

  it("Raid (Niederlage-Logik läuft, offline kein Neustart danach)", () => {
    const s = weak(13);
    s.dungeonsCleared.behind_the_throne = 1;
    s.character.gold = 400_000;
    expect(startRaid(s, content, "gobkharaz", "normal", 1_760_000_000_000)).toBe("ok");
    const monsterId = s.combat.monsterId;
    s.character.hp = 1;
    advance(s, content, 60 * MIN, { offline: true, nowMs: 1_760_000_000_000 });
    expect(s.stats.deaths).toBe(1); // ohne Aschegebunden startete Normal offline den Raum bis zu dreimal neu
    expect(prestigeForcedPending(s)).toEqual({ monsterId, where: "raid", placeId: "gobkharaz" });
  });

  it("Paragon-Turm: Etage festgehalten", () => {
    const s = weak(17);
    s.dungeonsUnlocked[PARAGON_DUNGEON_ID] = true;
    expect(startParagonFloor(s, content)).toBe(true);
    const monsterId = s.combat.monsterId;
    dieHere(s);
    expect(prestigeForcedPending(s)).toEqual({ monsterId, where: "paragon", floor: 1 });
  });

  it("Offline-Nachholen: Tod mitten im Fenster ⇒ Sturz steht aus, danach nur noch Zeit", () => {
    const s = weak(19);
    startCombat(s, content, "goblin");
    s.character.hp = 1;
    advance(s, content, 2 * 60 * MIN, { offline: true });
    expect(s.stats.deaths).toBe(1);
    expect(prestigeForcedPending(s)).not.toBeNull();
  });
});

describe("Erzwungener Sturz: Fortschritt ruht, Kämpfe gesperrt", () => {
  function forcedState(): GameState {
    const s = weak(23);
    startCombat(s, content, "goblin");
    dieHere(s);
    expect(prestigeForcedPending(s)).not.toBeNull();
    // Eine laufende Sammel-Aktion (wie aus der Warteschlange) bewegt sich trotzdem nicht.
    s.activeActionId = "cut_normal_tree";
    s.actionProgressMs = 0;
    return s;
  }

  it("online und offline: nur die Uhr läuft", () => {
    const s = forcedState();
    const before = withoutClock(s);
    const t0 = s.elapsedMs;
    advance(s, content, 10 * MIN);
    advance(s, content, 3 * 60 * MIN, { offline: true });
    expect(s.elapsedMs).toBe(t0 + 10 * MIN + 3 * 60 * MIN);
    expect(withoutClock(s)).toBe(before);
  });

  it("kein Kampfstart in irgendeiner Kampfart", () => {
    const s = forcedState();
    expect(startCombat(s, content, "goblin")).toBe(false);
    const d = content.dungeons.find((x) => !x.raidOnly && x.id !== PARAGON_DUNGEON_ID)!;
    s.dungeonsUnlocked[d.id] = true;
    expect(beginDungeonRun(s, content, d)).toBe(false);
    s.dungeonsUnlocked[PARAGON_DUNGEON_ID] = true;
    expect(startParagonFloor(s, content)).toBe(false);
    s.dungeonsCleared.behind_the_throne = 1;
    s.character.gold = 400_000;
    expect(startRaid(s, content, "gobkharaz", "normal", 1_760_000_000_000)).toBe("busy");
    s.eliteZones.pastures = { variantId: Object.keys(content.elites ?? {})[0]!, remainingMs: 60_000 };
    expect(startEliteCombat(s, content, "pastures")).toBe(false);
    expect(s.combat.monsterId).toBeNull();
  });

  it("Sturz ohne Voraussetzungen; Narben = Vorschau; Eintrag „durch Tod beendet“; Moduswahl gilt für den nächsten Durchgang", () => {
    const s = forcedState();
    s.prestige.runMode = "hard";
    expect(prestigeUnlock(s, content).ok).toBe(false);
    expect(prestigeAscendCheck(s, content).ok).toBe(true);
    const preview = prestigeAscendPreview(s, content);
    expect(preview.forced).toEqual({ monsterId: "goblin", where: "zone" });
    expect(preview.runMode).toBe("hard");
    expect(preview.ashbound).toBe(true);
    const total = prestigePointsPreview(s, content).total;
    expect(preview.points.total).toBe(total);
    const points0 = s.prestige.points;
    expect(ascend(s, content, { runMode: "normal", ashbound: false })).toBe(true);
    expect(s.prestige.points).toBe(points0 + total);
    expect(s.prestige.count).toBe(1);
    expect(s.prestige.forced).toBeUndefined();
    expect(s.prestige.runMode).toBe("normal");
    expect(s.prestige.ashbound).toBe(false);
    expect(s.prestige.history.at(-1)).toMatchObject({ count: 1, points: total, runMode: "hard", ashbound: true, endedByDeath: true, forcedEarly: true });
    // Der neue Durchgang läuft wieder.
    expect(startCombat(s, content, "chicken")).toBe(true);
  });

  it("ohne Wahl bleibt der Modus; ungültige Wahl wird ignoriert; regulärer Sturz ist nicht „durch Tod beendet“", () => {
    const s = ready(3, "hard");
    s.prestige.ashbound = true;
    expect(ascend(s, content, { runMode: "nightmare" as never, ashbound: "ja" as never })).toBe(true);
    expect(s.prestige.runMode).toBe("hard");
    expect(s.prestige.ashbound).toBe(true);
    expect(s.prestige.history.at(-1)).toMatchObject({ runMode: "hard", ashbound: true, endedByDeath: false });
  });

  it("einmalige Quellen bleiben einmalig über erzwungene Stürze", () => {
    const s = weak(29);
    s.character.ownedPets = { [Object.keys(content.pets)[0]!]: true };
    startCombat(s, content, "goblin");
    dieHere(s);
    const first = prestigePointsPreview(s, content);
    expect(first.fromPets).toBeGreaterThan(0);
    expect(ascend(s, content)).toBe(true);
    s.character.food = null;
    startCombat(s, content, "chicken");
    s.character.hp = 1;
    for (let i = 0; i < 50_000 && !prestigeForcedPending(s); i++) combatStep(s, content);
    expect(prestigeForcedPending(s)).not.toBeNull();
    expect(prestigePointsPreview(s, content).fromPets).toBe(0);
  });

  it("Kapitel-Erinnerung nur bis zum erlebten Kapitel eines erzwungenen Sturzes", () => {
    const s = forcedState();
    expect(ascend(s, content)).toBe(true);
    expect(s.prestige.history.at(-1)!.endedByDeath).toBe(true);
    expect(prestigeRecallMaxChapter(s)).toBe(s.prestige.history.at(-1)!.tally?.chronicleChapter ?? 0);
    expect(prestigeRecallMaxChapter(s)).toBeLessThan(PRESTIGE_RECALL_MAX_CHAPTER);
    const r = ready(5);
    expect(ascend(r, content)).toBe(true);
    expect(prestigeRecallMaxChapter(r)).toBe(PRESTIGE_RECALL_MAX_CHAPTER);
  });
});

describe("Narben ×1,25 im Hardmode, identisch in Vorschau und Sturz", () => {
  it("Vorschau = floor((Durchgang + einmalig) × 1,25); Altar-Vorschau und Gutschrift gleich", () => {
    const n = ready(41, "normal");
    const h = ready(41, "hard");
    const pn = prestigePointsPreview(n, content);
    const ph = prestigePointsPreview(h, content);
    expect(pn.hardmode).toBe(false);
    expect(pn.fromHardmode).toBe(0);
    expect(ph.hardmode).toBe(true);
    expect(ph.hardmodeMult).toBe(HARDMODE_SCARS_MULT);
    expect(ph.total).toBe(Math.floor(pn.total * HARDMODE_SCARS_MULT + 1e-9));
    expect(ph.fromHardmode).toBe(ph.total - pn.total);
    expect(ph.fromHardmode).toBeGreaterThan(0);
    const altar = prestigeAscendPreview(h, content);
    expect(altar.points.total).toBe(ph.total);
    const p0 = h.prestige.points;
    expect(ascend(h, content)).toBe(true);
    expect(h.prestige.points - p0).toBe(ph.total);
    expect(h.prestige.history.at(-1)!.points).toBe(ph.total);
  });

  it("Charaktererstellung setzt Modus und Aschegebunden des ersten Durchgangs", () => {
    const a = createGame({ name: "A", createdAt: 1, runMode: "hard", ashbound: true }, content, 1);
    expect(a.prestige.runMode).toBe("hard");
    expect(a.prestige.ashbound).toBe(true);
    const b = createGame({ name: "B", createdAt: 1 }, content, 1);
    expect(b.prestige.runMode).toBe("normal");
    expect(b.prestige.ashbound).toBe(false);
    expect(computeStats(a, content).maxHp).toBe(computeStats(b, content).maxHp);
  });
});

// {T} — Chef-Entscheid 05.12. (Narben-Ausnutzung): ein erzwungener Sturz VOR erfüllter Freischaltung zahlt weder Basis
// noch Gold (Startgold-Narbe), nur echte Fortschritts-Quellen des Durchgangs und die einmaligen Quellen (weiter nur einmal), und er
// zählt nicht für „Zeichen der Asche“ und die Narbenbuch-Freischaltung. Mit erfüllter Freischaltung ist er ein regulärer Sturz.
describe("Erzwungener Sturz vor der Freischaltung: keine Narben-Ausnutzung", () => {
  it("1–2-Minuten-Farmlauf mit Startgold-Talent (Hardmode): 0 Basis-/Gold-Narben, 0 Narben gesamt, kein Zähler-Fortschritt; Vorschau exakt", () => {
    const s = weak(37, { runMode: "hard" });
    // Vorher: ein regulärer Sturz, Narbenbuch offen, Grabmünzen auf Höchstrang (Startgold je Durchgang).
    s.prestige.count = 1;
    s.talents = { ...(s.talents ?? {}), [PRESTIGE_TALENT_TREE_ID]: { startingGold: 3 } };
    s.character.gold = 400_000;
    const signBefore = prestigeSkillXpMult(s, content, "attack", 0);
    expect(signBefore).toBe(1 + prestigeAshSignXp(1));
    for (let run = 1; run <= 3; run++) {
      advance(s, content, 60_000);
      s.character.food = null;
      expect(startCombat(s, content, "chicken")).toBe(true);
      dieHere(s);
      expect(prestigeForcedPending(s)).not.toBeNull();
      expect(prestigeForcedEarly(s, content)).toBe(true);
      expect(s.character.gold).toBeGreaterThanOrEqual(400_000);
      const preview = prestigeAscendPreview(s, content);
      expect(preview.forcedEarly).toBe(true);
      expect(preview.ashSignAfter).toBe(prestigeAshSignXp(1));
      const p = preview.points;
      expect(p).toEqual(prestigePointsPreview(s, content));
      expect(p.forcedEarly).toBe(true);
      expect(p.fromBase).toBe(0);
      expect(p.fromGold).toBe(0);
      expect(p.sources.find((x) => x.id === "base")).toMatchObject({ scars: 0, cap: PRESTIGE_POINTS_BASE, withheld: true });
      expect(p.sources.find((x) => x.id === "gold")).toMatchObject({ scars: 0, next: null, withheld: true });
      expect(p.sources.filter((x) => x.withheld).map((x) => x.id)).toEqual(["base", "gold"]);
      expect(p.runSubtotal).toBe(0);
      expect(p.total).toBe(0);
      const points0 = s.prestige.points;
      expect(ascend(s, content)).toBe(true);
      expect(s.prestige.points).toBe(points0);
      expect(s.prestige.count).toBe(1 + run);
      expect(s.prestige.forcedEarlyCount).toBe(run);
      expect(prestigeRegularCount(s)).toBe(1);
      expect(s.prestige.history.at(-1)).toMatchObject({ count: 1 + run, points: 0, endedByDeath: true, forcedEarly: true });
      // Kein Fortschritt beim „Zeichen der Asche“.
      expect(prestigeSkillXpMult(s, content, "attack", 0)).toBe(signBefore);
    }
  });

  it("zählt nicht für die Narbenbuch-Freischaltung; erst ein regulärer Sturz öffnet sie", () => {
    const s = weak(43);
    const tree = findTalentTree(content, PRESTIGE_TALENT_TREE_ID)!;
    expect(tree.unlock.prestigeCount).toBe(1);
    expect(startCombat(s, content, "goblin")).toBe(true);
    dieHere(s);
    expect(ascend(s, content)).toBe(true);
    expect(s.prestige.count).toBe(1);
    expect(prestigeRegularCount(s)).toBe(0);
    expect(talentTreeUnlocked(s, tree)).toBe(false);
    expect(canBuyTalent(s, content, PRESTIGE_TALENT_TREE_ID, "startingGold")).toMatchObject({ ok: false, reason: "locked" });
    s.talents = { ...(s.talents ?? {}), [PRESTIGE_TALENT_TREE_ID]: { startingGold: 3 } };
    expect(prestigeTalentValue(s, content, "prestigeStartingGold")).toBe(0);
    expect(prestigeSkillXpMult(s, content, "attack", 0)).toBe(1);
    // Regulärer Sturz (Freischaltung erfüllt) ⇒ Narbenbuch offen, Zeichen der Asche +2 %.
    for (const id of SKILLS.slice(0, 4)) s.skills[id] = { xp: xpForLevel(99) };
    s.quests.claimed.push(PRESTIGE_UNLOCK_QUEST_ID);
    expect(prestigeUnlock(s, content).ok).toBe(true);
    expect(prestigeAscendPreview(s, content)).toMatchObject({ forcedEarly: false, ashSignAfter: prestigeAshSignXp(1) });
    expect(ascend(s, content)).toBe(true);
    expect(s.prestige.count).toBe(2);
    expect(prestigeRegularCount(s)).toBe(1);
    expect(s.prestige.forcedEarlyCount).toBe(1);
    expect(s.prestige.history.at(-1)!.forcedEarly).toBeUndefined();
    expect(talentTreeUnlocked(s, tree)).toBe(true);
    expect(prestigeSkillXpMult(s, content, "attack", 0)).toBe(1 + prestigeAshSignXp(1));
  });

  it("echte Fortschritts-Quellen des Durchgangs zahlen weiter (99er, Gesamtstufe, Chronik, Paragon), Basis und Gold nicht", () => {
    const s = ready(19, "normal");
    s.quests.claimed = s.quests.claimed.filter((q) => q !== PRESTIGE_UNLOCK_QUEST_ID);
    s.prestige.ashbound = true;
    expect(prestigeUnlock(s, content).ok).toBe(false);
    const regular = prestigePointsPreview(s, content);
    s.prestige.forced = { monsterId: "chicken", where: "zone" };
    const early = prestigePointsPreview(s, content);
    expect(early.forcedEarly).toBe(true);
    expect(early.fromSkills).toBe(regular.fromSkills);
    expect(early.fromSkills).toBeGreaterThan(0);
    expect(early.fromTotalLevel).toBe(regular.fromTotalLevel);
    expect(early.fromChronicle).toBe(regular.fromChronicle);
    expect(early.fromChronicle).toBeGreaterThan(0);
    expect(early.fromParagon).toBe(regular.fromParagon);
    expect(early.fromParagon).toBeGreaterThan(0);
    expect(early.onceTotal).toBe(regular.onceTotal);
    expect(early.onceTotal).toBeGreaterThan(0);
    expect(regular.fromGold).toBeGreaterThan(0);
    expect(early.runSubtotal).toBe(regular.runSubtotal - PRESTIGE_POINTS_BASE - regular.fromGold);
    const p0 = s.prestige.points;
    expect(ascend(s, content)).toBe(true);
    expect(s.prestige.points - p0).toBe(early.total);
    expect(s.prestige.forcedEarlyCount).toBe(1);
  });

  it("nach erfüllter Freischaltung ist der erzwungene Sturz in allem ein regulärer (Narben, Zähler, Zeichen der Asche)", () => {
    const forced = ready(23, "hard");
    forced.prestige.ashbound = true;
    const twin = structuredClone(forced);
    forced.prestige.forced = { monsterId: "chicken", where: "zone" };
    expect(prestigeForcedEarly(forced, content)).toBe(false);
    expect(prestigePointsPreview(forced, content)).toEqual(prestigePointsPreview(twin, content));
    expect(prestigeAscendPreview(forced, content)).toMatchObject({ forcedEarly: false, ashSignAfter: prestigeAshSignXp(1) });
    expect(ascend(forced, content)).toBe(true);
    expect(ascend(twin, content)).toBe(true);
    expect(forced.prestige.points).toBe(twin.prestige.points);
    expect(forced.prestige.count).toBe(twin.prestige.count);
    expect(forced.prestige.forcedEarlyCount).toBeUndefined();
    expect(prestigeRegularCount(forced)).toBe(1);
    const { endedByDeath: a, ...recForced } = forced.prestige.history.at(-1)!;
    const { endedByDeath: b, ...recTwin } = twin.prestige.history.at(-1)!;
    expect([a, b]).toEqual([true, false]);
    expect(recForced).toEqual(recTwin);
  });
});

// claude:2026-12-06T11:27:59+01:00 — 1.5 Spieler-Test, Chef 06.12.: der Altar zeigte bei Aschegebunden vor der Freischaltung den regulären Betrag; der einzig
// mögliche Sturz ist dort aber ein Tod, und der zahlt ohne Basis- und Gold-Narben. `prestigeAshboundDeathPreview` liefert den Betrag des Todes.
describe("Altar-Vorschau bei Aschegebunden vor der Freischaltung (Tod-Vorschau)", () => {
  /** Aschegebundener Stand mit echtem Fortschritt, aber ohne Kapitel 21 (Freischaltung offen). */
  function ashboundLocked(seed: number, runMode: "normal" | "hard"): GameState {
    const s = ready(seed, runMode);
    s.quests.claimed = s.quests.claimed.filter((q) => q !== PRESTIGE_UNLOCK_QUEST_ID);
    s.prestige.ashbound = true;
    grantAllZones(s, content);
    s.character.food = null;
    return s;
  }

  for (const runMode of ["normal", "hard"] as const) {
    it(`${runMode}: Vorschau-Total == tatsächlich gutgeschriebene Narben nach dem Tod; der Stand bleibt unberührt`, () => {
      const s = ashboundLocked(runMode === "hard" ? 29 : 19, runMode);
      expect(prestigeUnlock(s, content).ok).toBe(false);
      const before = JSON.stringify(s);
      const regular = prestigeAscendPreview(s, content);
      const death = prestigeAshboundDeathPreview(s, content);
      expect(JSON.stringify(s)).toBe(before);
      expect(death).not.toBeNull();
      expect(death!.forced).toBeNull();
      expect(death!.forcedEarly).toBe(true);
      expect(death!.points.forcedEarly).toBe(true);
      expect(death!.points.fromBase).toBe(0);
      expect(death!.points.fromGold).toBe(0);
      expect(regular.points.fromGold).toBeGreaterThan(0);
      expect(death!.points.total).toBeLessThan(regular.points.total);
      expect(death!.points.total).toBeGreaterThan(0);
      expect(death!.points.hardmode).toBe(runMode === "hard");
      // Echter Tod: danach steht der Sturz aus, die Tod-Vorschau schweigt, die Altar-Vorschau zeigt denselben Betrag.
      expect(startCombat(s, content, "goblin")).toBe(true);
      dieHere(s);
      expect(prestigeForcedPending(s)).not.toBeNull();
      expect(prestigeAshboundDeathPreview(s, content)).toBeNull();
      expect(prestigeAscendPreview(s, content).points.total).toBe(death!.points.total);
      const p0 = s.prestige.points;
      expect(ascend(s, content)).toBe(true);
      expect(s.prestige.points - p0).toBe(death!.points.total);
    });
  }

  it("null: nicht aschegebunden, Freischaltung erfüllt oder Sturz steht schon aus", () => {
    const plain = ready(41, "normal");
    plain.quests.claimed = plain.quests.claimed.filter((q) => q !== PRESTIGE_UNLOCK_QUEST_ID);
    expect(prestigeAshboundDeathPreview(plain, content)).toBeNull();
    const unlocked = ready(43, "hard");
    unlocked.prestige.ashbound = true;
    expect(prestigeUnlock(unlocked, content).ok).toBe(true);
    expect(prestigeAshboundDeathPreview(unlocked, content)).toBeNull();
    const pending = ashboundLocked(47, "normal");
    pending.prestige.forced = { monsterId: "chicken", where: "zone" };
    expect(prestigeAshboundDeathPreview(pending, content)).toBeNull();
  });
});
