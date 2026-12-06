import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { PARAGON_MAX_FLOOR, PARAGON_REWORK_CHECKPOINT_LIMIT, PARAGON_REWORK_CHECKPOINT_TARGET, SAVE_VERSION } from "@hearthforge/shared";
import { acknowledgeTowerReworkNotice, createGame, startParagonFloor, towerReworkNoticePending, unlockParagonTower, xpForLevel } from "@hearthforge/engine";
import { deserialize, serialize } from "./index";

/**
 * claude:2026-12-06T11:27:59+01:00 — SAVE 107 (1.5 Spieler-Test, Chef 06.12.2026: Turm-Startpunkt entschärft + Hinweis beim ersten Turm-Besuch):
 * Migration < 107 (Startpunkt über 40 ⇒ 30, Rekord bleibt, Hinweis nur bei einem Rekord über 40, Rekord auch aus der Aschesturz-Historie),
 * ein laufender Turmkampf über dem Limit endet wie „Verlassen“ (kein Tod, kein Reset auf 0, auch nicht im Offline-Nachholen), Härtung des
 * Hinweises (Fuzz) und „Verstanden“ über Laden/Speichern.
 */
const VAULT_DIR = join(__dirname, "..", "fixtures", "save-compat");
const AT = 1_760_787_601_000;
const HOUR = 3_600_000;

type Raw = {
  version: number;
  savedAt: number;
  state: Record<string, unknown> & {
    version: number;
    paragon: { checkpoint: number; best: number };
    prestige: { history: Array<{ tally?: { paragonBest: number } }> };
    combat: Record<string, unknown>;
  };
};

/** Das echte v106-Fixture (vor SAVE 107), im Rohstand verbogen. */
function v106With(mutate: (st: Raw["state"]) => void): string {
  const raw = JSON.parse(readFileSync(join(VAULT_DIR, "v106-synthetic-1.5.json"), "utf-8")) as Raw;
  expect(raw.version).toBe(106);
  mutate(raw.state);
  return JSON.stringify({ ...raw, savedAt: AT });
}

function load(json: string, now = AT): GameState {
  const r = deserialize(json, content, now);
  expect(r).not.toBeNull();
  return r!.state;
}

function fixpoint(s: GameState): void {
  const once = serialize(s, AT);
  expect(serialize(load(once), AT)).toBe(once);
}

/** Ein Stand mitten in Turm-Etage `checkpoint + 1` (frischer, schwacher Charakter), als Rohstand der Version `version`. */
function towerFight(checkpoint: number, best: number, version: number): Raw {
  const s = createGame({ name: "Turm", createdAt: AT }, content, 11);
  for (const id of ["attack", "strength", "defence", "vitality"]) s.skills[id] = { xp: xpForLevel(30) };
  unlockParagonTower(s);
  s.paragon = { checkpoint, best };
  expect(startParagonFloor(s, content)).toBe(true);
  expect(s.combat.paragonFloor).toBe(checkpoint + 1);
  const raw = JSON.parse(serialize(s, AT)) as Raw;
  raw.version = version;
  raw.state.version = version;
  if (version < 107) delete raw.state.towerReworkNotice;
  return raw;
}

describe("SAVE 107: Migration < 107 (Turm-Startpunkt)", () => {
  it("SAVE_VERSION ist mindestens 107; Limit 40, neuer Startpunkt 30", () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(107);
    expect(PARAGON_REWORK_CHECKPOINT_LIMIT).toBe(40);
    expect(PARAGON_REWORK_CHECKPOINT_TARGET).toBe(30);
  });

  it("Startpunkt 121 ⇒ 30, Rekord bleibt, Hinweis { 121, 30, 140 }", () => {
    const s = load(v106With((st) => (st.paragon = { checkpoint: 121, best: 140 })));
    expect(s.paragon).toEqual({ checkpoint: 30, best: 140 });
    expect(s.towerReworkNotice).toEqual({ oldCheckpoint: 121, newCheckpoint: 30, oldBest: 140 });
    expect(towerReworkNoticePending(s)).toEqual(s.towerReworkNotice);
    fixpoint(s);
  });

  it("Startpunkt 20 / Rekord 35 ⇒ nichts ändert sich, kein Hinweis", () => {
    const s = load(v106With((st) => (st.paragon = { checkpoint: 20, best: 35 })));
    expect(s.paragon).toEqual({ checkpoint: 20, best: 35 });
    expect(s.towerReworkNotice).toBeNull();
    fixpoint(s);
  });

  it("Grenze: Startpunkt und Rekord genau 40 ⇒ nichts; Startpunkt 41 ⇒ 30 mit Hinweis", () => {
    const at40 = load(v106With((st) => (st.paragon = { checkpoint: 40, best: 40 })));
    expect(at40.paragon).toEqual({ checkpoint: 40, best: 40 });
    expect(at40.towerReworkNotice).toBeNull();
    const at41 = load(v106With((st) => (st.paragon = { checkpoint: 41, best: 41 })));
    expect(at41.paragon).toEqual({ checkpoint: 30, best: 41 });
    expect(at41.towerReworkNotice).toEqual({ oldCheckpoint: 41, newCheckpoint: 30, oldBest: 41 });
  });

  it("Rekord aus der Aschesturz-Historie über 40 ⇒ Hinweis ohne Änderung am Startpunkt", () => {
    const s = load(
      v106With((st) => {
        st.paragon = { checkpoint: 20, best: 35 };
        const withTally = st.prestige.history.find((h) => h.tally);
        expect(withTally).toBeDefined();
        withTally!.tally!.paragonBest = 88;
      }),
    );
    expect(s.paragon).toEqual({ checkpoint: 20, best: 35 });
    expect(s.towerReworkNotice).toEqual({ oldCheckpoint: 20, newCheckpoint: 20, oldBest: 88 });
    expect(s.prestige.history.some((h) => h.tally?.paragonBest === 88)).toBe(true); // Historie bleibt unangetastet
    fixpoint(s);
  });

  it("kaputte Rohwerte: Startpunkt als Bruch/Riesenzahl wird geklemmt, Historie mit Müll zählt nicht", () => {
    const s = load(
      v106With((st) => {
        st.paragon = { checkpoint: 1e12, best: 12.7 };
        (st.prestige.history as unknown[]).push(null, { tally: "x" }, { tally: { paragonBest: "999" } });
      }),
    );
    expect(s.paragon).toEqual({ checkpoint: 30, best: 30 });
    expect(s.towerReworkNotice).toEqual({ oldCheckpoint: PARAGON_MAX_FLOOR, newCheckpoint: 30, oldBest: PARAGON_MAX_FLOOR });
    fixpoint(s);
  });

  it("ein schon gehobener Stand (≥ 107) wird nicht erneut entschärft", () => {
    const once = serialize(load(v106With((st) => (st.paragon = { checkpoint: 121, best: 140 }))), AT);
    const raw = JSON.parse(once) as Raw;
    raw.state.paragon = { checkpoint: 77, best: 140 }; // nach 1.5 legitim erspielt
    const s = load(JSON.stringify(raw));
    expect(s.paragon).toEqual({ checkpoint: 77, best: 140 });
    expect(s.towerReworkNotice).toEqual({ oldCheckpoint: 121, newCheckpoint: 30, oldBest: 140 });
  });
});

describe("SAVE 107: laufender Turmkampf über dem Limit endet wie „Verlassen“", () => {
  it("Etage 122 (Startpunkt 121): Kampf beendet ohne Tod, Startpunkt 30, Hinweis; auch nach 8 h offline kein Tod, kein Reset", () => {
    const raw = towerFight(121, 121, 106);
    const r = deserialize(JSON.stringify(raw), content, AT + 8 * HOUR)!;
    expect(r).not.toBeNull();
    const s = r.state;
    expect(s.combat.monsterId).toBeNull();
    expect(s.combat.paragonFloor).toBeUndefined();
    expect(s.combat.dungeonId).toBeNull();
    expect(s.combat.hardAffixes).toBeUndefined();
    expect(s.stats.deaths).toBe(0);
    expect(r.offline.deaths).toBeUndefined();
    expect(s.paragon).toEqual({ checkpoint: 30, best: 121 });
    expect(s.towerReworkNotice).toEqual({ oldCheckpoint: 121, newCheckpoint: 30, oldBest: 121 });
    fixpoint(s);
    // Weiter geht es per Klick ab Etage 31.
    expect(startParagonFloor(s, content)).toBe(true);
    expect(s.combat.paragonFloor).toBe(31);
  });

  it("Gegenprobe ohne Migration (Stand ≥ 107): derselbe Kampf stirbt im Offline-Nachholen und setzt auf Etage 1 zurück", () => {
    const raw = towerFight(121, 121, SAVE_VERSION);
    const r = deserialize(JSON.stringify(raw), content, AT + 8 * HOUR)!;
    expect(r.state.stats.deaths).toBeGreaterThanOrEqual(1);
    expect(r.state.paragon.checkpoint).toBe(0);
  });

  it("Etage 41 (Startpunkt 40): Kampf über dem Limit endet, der Startpunkt 40 bleibt, kein Hinweis (Rekord 40)", () => {
    const s = load(JSON.stringify(towerFight(40, 40, 106)), AT + HOUR);
    expect(s.combat.monsterId).toBeNull();
    expect(s.combat.paragonFloor).toBeUndefined();
    expect(s.stats.deaths).toBe(0);
    expect(s.paragon).toEqual({ checkpoint: 40, best: 40 });
    expect(s.towerReworkNotice).toBeNull();
  });

  it("Etage 12 (unter dem Limit): der Kampf läuft unverändert weiter", () => {
    const raw = towerFight(11, 25, 106);
    const s = load(JSON.stringify(raw));
    expect(s.combat.paragonFloor).toBe(12);
    expect(s.combat.monsterId).toBe(raw.state.combat.monsterId);
    expect(s.paragon).toEqual({ checkpoint: 11, best: 25 });
    expect(s.towerReworkNotice).toBeNull();
  });
});

describe("SAVE 107: Härtung und „Verstanden“", () => {
  /** Ein aktueller Stand (≥ 107) mit beliebigem Rohwert im Feld; `undefined` = Feld fehlt. Literal-JSON erlaubt auch 1e400 (= Infinity). */
  function withNotice(literal: string | undefined): GameState {
    const s = createGame({ name: "Fuzz", createdAt: AT }, content, 13);
    const raw = JSON.parse(serialize(s, AT)) as Raw;
    delete raw.state.towerReworkNotice;
    let json = JSON.stringify(raw);
    if (literal !== undefined) json = json.replace(/}}$/, `,"towerReworkNotice":${literal}}}`);
    return load(json);
  }

  it("gültige Form bleibt (nur die drei Felder, feste Reihenfolge); alles andere ⇒ null; fehlendes Feld ⇒ null", () => {
    expect(withNotice('{"oldBest":140,"newCheckpoint":30,"oldCheckpoint":121,"x":1}').towerReworkNotice).toEqual({
      oldCheckpoint: 121,
      newCheckpoint: 30,
      oldBest: 140,
    });
    expect(Object.keys(withNotice('{"oldBest":140,"newCheckpoint":30,"oldCheckpoint":121}').towerReworkNotice!)).toEqual([
      "oldCheckpoint",
      "newCheckpoint",
      "oldBest",
    ]);
    const bad = [
      undefined,
      "null",
      "true",
      "7",
      '"hinweis"',
      "[121,30,140]",
      "{}",
      '{"oldCheckpoint":121,"newCheckpoint":30}',
      '{"oldCheckpoint":-1,"newCheckpoint":30,"oldBest":140}',
      '{"oldCheckpoint":121.5,"newCheckpoint":30,"oldBest":140}',
      '{"oldCheckpoint":"121","newCheckpoint":30,"oldBest":140}',
      '{"oldCheckpoint":121,"newCheckpoint":null,"oldBest":140}',
      '{"oldCheckpoint":121,"newCheckpoint":30,"oldBest":1e400}',
      `{"oldCheckpoint":121,"newCheckpoint":30,"oldBest":${PARAGON_MAX_FLOOR + 1}}`,
    ];
    for (const literal of bad) {
      const s = withNotice(literal);
      expect(s.towerReworkNotice, String(literal)).toBeNull();
      expect(towerReworkNoticePending(s)).toBeNull();
      fixpoint(s);
    }
  });

  it("„Verstanden“ hält über Laden/Speichern; der Hinweis kommt nicht wieder", () => {
    const s = load(v106With((st) => (st.paragon = { checkpoint: 121, best: 140 })));
    expect(towerReworkNoticePending(s)).not.toBeNull();
    acknowledgeTowerReworkNotice(s);
    expect(towerReworkNoticePending(s)).toBeNull();
    const back = load(serialize(s, AT));
    expect(back.towerReworkNotice).toBeNull();
    expect(back.paragon).toEqual({ checkpoint: 30, best: 140 });
    fixpoint(back);
  });

  it("neues Spiel: kein Hinweis, auch nach Laden/Speichern", () => {
    const s = createGame({ name: "Neu", createdAt: AT }, content, 3);
    expect(s.towerReworkNotice).toBeNull();
    const back = load(serialize(s, AT));
    expect(back.towerReworkNotice).toBeNull();
    fixpoint(back);
  });
});
