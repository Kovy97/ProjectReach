import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { PRESTIGE_UNLOCK_QUEST_ID } from "@hearthforge/shared";
import { acknowledgeTowerReworkNotice, ascend, createGame, PRESTIGE_STATE_FIELDS, towerReworkNoticePending, xpForLevel } from "./index";

// claude:2026-12-06T11:27:59+01:00 — SAVE 107 (1.5 Spieler-Test, Chef 06.12.): Turm-Hinweis nach dem entschärften Startpunkt. Die Migration selbst prüft
// persistence/save107-tower-rework.test.ts; hier nur die Verben und die Aschesturz-Politik (bleibt, bis bestätigt).

const SKILLS = Object.keys(content.skills);

describe("Turm-Hinweis (SAVE 107)", () => {
  it("neues Spiel: kein Hinweis; Bestätigen ist ein No-op", () => {
    const s = createGame({ name: "Turm", createdAt: 1_760_000_000_000 }, content, 5);
    expect(s.towerReworkNotice).toBeNull();
    expect(towerReworkNoticePending(s)).toBeNull();
    acknowledgeTowerReworkNotice(s);
    expect(s.towerReworkNotice).toBeNull();
  });

  it("offener Hinweis bis „Verstanden“, danach dauerhaft weg", () => {
    const s = createGame({ name: "Turm", createdAt: 1_760_000_000_000 }, content, 5);
    s.towerReworkNotice = { oldCheckpoint: 121, newCheckpoint: 30, oldBest: 140 };
    expect(towerReworkNoticePending(s)).toEqual({ oldCheckpoint: 121, newCheckpoint: 30, oldBest: 140 });
    acknowledgeTowerReworkNotice(s);
    expect(towerReworkNoticePending(s)).toBeNull();
  });

  it("bleibt beim Aschesturz (keep), der Turm selbst beginnt neu", () => {
    expect(PRESTIGE_STATE_FIELDS.towerReworkNotice).toBe("keep");
    const s = createGame({ name: "Turm", createdAt: 1_760_000_000_000 }, content, 7);
    for (const id of SKILLS.slice(0, 4)) s.skills[id] = { xp: xpForLevel(99) };
    s.quests.claimed.push(PRESTIGE_UNLOCK_QUEST_ID);
    s.paragon = { checkpoint: 30, best: 45 };
    s.towerReworkNotice = { oldCheckpoint: 121, newCheckpoint: 30, oldBest: 140 };
    expect(ascend(s, content)).toBe(true);
    expect(s.prestige.count).toBe(1);
    expect(s.paragon).toEqual({ checkpoint: 0, best: 0 });
    expect(towerReworkNoticePending(s)).toEqual({ oldCheckpoint: 121, newCheckpoint: 30, oldBest: 140 });
  });
});
