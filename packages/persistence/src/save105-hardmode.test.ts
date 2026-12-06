import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { SAVE_VERSION } from "@hearthforge/shared";
import { createGame, effectiveCombatMonster, startCombat, xpForLevel } from "@hearthforge/engine";
import { HARD_AFFIX_EXCLUSIVE_PAIRS, HARD_AFFIX_SWIFT_EVASION_MULT, HARDMODE_HP_MULT } from "@hearthforge/shared"; // claude:2026-12-05T12:26:21+01:00 — H3
import { deserialize, serialize } from "./index";

/**
 * claude:2026-12-05T09:57:17+01:00 — SAVE 105 (Update 1.5 Hardmode/Aschegebunden, design/1.5/hardmode-konzept.md § 6): Migration < 105
 * (echtes v104-Fixture), Härtung jedes neuen Felds (`prestige.runMode/ashbound/forced`, Historien-Felder, `combat.hardAffixes`),
 * Eigenschaften eines laufenden Hardmode-Kampfs über Laden/Speichern.
 */
const VAULT_DIR = join(__dirname, "..", "fixtures", "save-compat");
const AT = 1_760_787_601_000;

type Raw = { version: number; savedAt: number; state: Record<string, unknown> & { prestige: Record<string, unknown>; combat: Record<string, unknown> } };

function v104With(mutate: (st: Raw["state"]) => void): string {
  const raw = JSON.parse(readFileSync(join(VAULT_DIR, "v104-synthetic-1.4.2.2.json"), "utf-8")) as Raw;
  mutate(raw.state);
  return JSON.stringify(raw);
}

/** Ein v105-Stand im laufenden Hardmode-Kampf, als rohes JSON zum Verbiegen. */
function v105Fight(): Raw {
  const s = createGame({ name: "Hart", createdAt: AT, runMode: "hard", ashbound: true }, content, 77);
  for (const id of ["attack", "power", "defence", "vitality"]) s.skills[id] = { xp: xpForLevel(40) };
  expect(startCombat(s, content, "chicken")).toBe(true);
  return JSON.parse(serialize(s, AT)) as Raw;
}

function load(raw: Raw | string): GameState {
  const json = typeof raw === "string" ? raw : JSON.stringify(raw);
  const r = deserialize(json, content, AT);
  expect(r).not.toBeNull();
  return r!.state;
}

function fixpoint(s: GameState): void {
  const once = serialize(s, AT);
  expect(serialize(load(once), AT)).toBe(once);
}

describe("SAVE 105: Migration < 105", () => {
  // claude:2026-12-05T10:49:22+01:00 — SAVE 106 (Begleiter-Umbau) folgt auf 105; der Hardmode-Stand bleibt die Grundlage.
  it("SAVE_VERSION ist mindestens 105", () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(105);
  });

  it("echtes v104-Fixture: Normalmodus, nicht aschegebunden, kein erzwungener Sturz, Historie ohne neue Felder", () => {
    const s = load(v104With(() => {}));
    expect(s.prestige.runMode).toBe("normal");
    expect(s.prestige.ashbound).toBe(false);
    expect(s.prestige.forced).toBeUndefined();
    for (const r of s.prestige.history) {
      expect(r.runMode).toBeUndefined();
      expect(r.ashbound).toBeUndefined();
      expect(r.endedByDeath).toBeUndefined();
    }
    fixpoint(s);
  });

  it("ein v104-Dev-Stand mit den Feldern verliert sie (vor 105 gab es keinen Hardmode)", () => {
    const s = load(
      v104With((st) => {
        Object.assign(st.prestige, { runMode: "hard", ashbound: true, forced: { monsterId: "goblin", where: "zone" }, forcedEarlyCount: 1 }); // claude:2026-12-05T10:17:08+01:00
        Object.assign(st.combat, { monsterId: "chicken", enemyHp: 3, hardAffixes: [{ id: "veiled" }] });
      }),
    );
    expect(s.prestige.runMode).toBe("normal");
    expect(s.prestige.ashbound).toBe(false);
    expect(s.prestige.forced).toBeUndefined();
    expect(s.prestige.forcedEarlyCount).toBeUndefined(); // claude:2026-12-05T10:17:08+01:00
    expect(s.combat.hardAffixes).toBeUndefined();
  });
});

describe("SAVE 105: Härtung", () => {
  it("runMode/ashbound: Unbekanntes ⇒ normal/false; gültig bleibt", () => {
    for (const [runMode, want] of [["hard", "hard"], ["normal", "normal"], ["nightmare", "normal"], [5, "normal"], [null, "normal"]] as const) {
      const raw = v105Fight();
      raw.state.prestige.runMode = runMode;
      expect(load(raw).prestige.runMode).toBe(want);
    }
    for (const [ashbound, want] of [[true, true], [false, false], ["true", false], [1, false]] as const) {
      const raw = v105Fight();
      raw.state.prestige.ashbound = ashbound;
      expect(load(raw).prestige.ashbound).toBe(want);
    }
    const raw = v105Fight();
    delete raw.state.prestige.runMode;
    delete raw.state.prestige.ashbound;
    const s = load(raw);
    expect(s.prestige.runMode).toBe("normal");
    expect(s.prestige.ashbound).toBe(false);
  });

  it("forced: nur mit Aschegebunden und gültigem Ort; unbekannter Gegner ⇒ null; Etage/Ort-Id gehärtet", () => {
    const withForced = (forced: unknown, ashbound = true): GameState => {
      const raw = v105Fight();
      raw.state.prestige.ashbound = ashbound;
      raw.state.prestige.forced = forced;
      raw.state.combat.monsterId = null;
      return load(raw);
    };
    expect(withForced({ monsterId: "goblin", where: "zone" }).prestige.forced).toEqual({ monsterId: "goblin", where: "zone" });
    expect(withForced({ monsterId: "goblin", where: "zone" }, false).prestige.forced).toBeUndefined();
    expect(withForced({ monsterId: "goblin", where: "volcano" }).prestige.forced).toBeUndefined();
    expect(withForced("zone").prestige.forced).toBeUndefined();
    expect(withForced({ monsterId: "no_such_monster", where: "elite" }).prestige.forced).toEqual({ monsterId: null, where: "elite" });
    expect(withForced({ monsterId: "goblin", where: "paragon", floor: 12 }).prestige.forced).toEqual({ monsterId: "goblin", where: "paragon", floor: 12 });
    for (const floor of [0, -3, 1.5, "7"]) {
      expect(withForced({ monsterId: "goblin", where: "paragon", floor }).prestige.forced).toEqual({ monsterId: "goblin", where: "paragon" });
    }
    expect(withForced({ monsterId: "goblin", where: "dungeon", placeId: "crypt_depths" }).prestige.forced).toEqual({ monsterId: "goblin", where: "dungeon", placeId: "crypt_depths" });
    expect(withForced({ monsterId: "goblin", where: "raid", placeId: "x".repeat(65) }).prestige.forced).toEqual({ monsterId: "goblin", where: "raid" });
    fixpoint(withForced({ monsterId: "goblin", where: "paragon", floor: 3 }));
  });

  it("Historien-Felder nur, wenn gültig", () => {
    const raw = v105Fight();
    raw.state.prestige.count = 3;
    raw.state.prestige.history = [
      { count: 1, points: 10, totalLevel: 100, skills99: 0, activePlayMs: 1000, runMode: "hard", ashbound: true, endedByDeath: true },
      { count: 2, points: 10, totalLevel: 100, skills99: 0, activePlayMs: 2000, runMode: "chaos", ashbound: "yes", endedByDeath: 1 },
      { count: 3, points: 10, totalLevel: 100, skills99: 0, activePlayMs: 3000, runMode: "normal", ashbound: false, endedByDeath: false },
    ];
    const h = load(raw).prestige.history;
    expect(h[0]).toMatchObject({ runMode: "hard", ashbound: true, endedByDeath: true });
    expect(h[1]!.runMode).toBeUndefined();
    expect(h[1]!.ashbound).toBeUndefined();
    expect(h[1]!.endedByDeath).toBeUndefined();
    expect(h[2]).toMatchObject({ runMode: "normal", ashbound: false, endedByDeath: false });
  });

  it("combat.hardAffixes: bekannte Ids, keine Zeile doppelt, ein Element, Unbeirrbar gehärtet; Zähler fällt weg", () => {
    const raw = v105Fight();
    raw.state.combat.hardAffixes = [
      { id: "vampiric" },
      { id: "dragonborn" },
      "armored",
      { id: "vampiric" },
      { id: "burning", statuses: ["frost"] },
      { id: "frosty" },
      { id: "unyielding", statuses: ["shock", "nope", "shock", "void", "burn"] },
    ];
    raw.state.combat.hardAttackCount = 3;
    const s = load(raw);
    expect(s.combat.hardAffixes).toEqual([{ id: "vampiric" }, { id: "burning" }, { id: "unyielding", statuses: ["shock", "void"] }]);
    expect(s.combat.hardAttackCount).toBeUndefined();
    fixpoint(s);
    const empty = v105Fight();
    empty.state.combat.hardAffixes = [{ id: "unyielding", statuses: ["nope"] }, { id: 7 }];
    expect(load(empty).combat.hardAffixes).toBeUndefined();
  });

  // claude:2026-12-05T10:17:08+01:00 — Chef-Entscheid 05.12.: erzwungene Stürze vor der Freischaltung (Zähler + Historien-Marke) und Ausschluss-Paare.
  it("forcedEarlyCount: Ganzzahl 0..count, 0/Müll ⇒ Feld weg; Historien-Marke forcedEarly nur „wahr“", () => {
    for (const [v, want] of [[2, 2], [3, 3], [9, 3], [1.7, 1], [0, undefined], [-2, undefined], ["2", undefined], [null, undefined]] as const) {
      const raw = v105Fight();
      raw.state.prestige.count = 3;
      raw.state.prestige.forcedEarlyCount = v;
      expect(load(raw).prestige.forcedEarlyCount).toBe(want);
    }
    const raw = v105Fight();
    raw.state.prestige.count = 2;
    raw.state.prestige.forcedEarlyCount = 1;
    raw.state.prestige.history = [
      { count: 1, points: 0, totalLevel: 30, skills99: 0, activePlayMs: 1000, runMode: "hard", ashbound: true, endedByDeath: true, forcedEarly: true },
      { count: 2, points: 10, totalLevel: 900, skills99: 4, activePlayMs: 2000, forcedEarly: false },
    ];
    const s = load(raw);
    expect(s.prestige.forcedEarlyCount).toBe(1);
    expect(s.prestige.history[0]!.forcedEarly).toBe(true);
    expect(s.prestige.history[1]!.forcedEarly).toBeUndefined();
    fixpoint(s);
  });

  // claude:2026-12-05T12:26:21+01:00 — H3 (Chef-Entscheid E-H1): auch Flink+Regenerierend ist ein Ausschluss-Paar.
  it("combat.hardAffixes: Ausschluss-Paare (Vampirisch+Regenerierend, Flink+Vampirisch, Flink+Regenerierend) ⇒ der spätere Eintrag fällt weg", () => {
    const a = v105Fight();
    a.state.combat.hardAffixes = [{ id: "regenerating" }, { id: "vampiric" }];
    expect(load(a).combat.hardAffixes).toEqual([{ id: "regenerating" }]);
    const b = v105Fight();
    b.state.combat.hardAffixes = [{ id: "vampiric" }, { id: "swift" }, { id: "regenerating" }, { id: "armored" }];
    expect(load(b).combat.hardAffixes).toEqual([{ id: "vampiric" }, { id: "armored" }]);
    const c = v105Fight();
    c.state.combat.hardAffixes = [{ id: "swift" }, { id: "regenerating" }];
    expect(load(c).combat.hardAffixes).toEqual([{ id: "swift" }]); // claude:2026-12-05T12:26:21+01:00 — H3
    const d = v105Fight();
    d.state.combat.hardAffixes = [{ id: "swift" }, { id: "armored" }];
    expect(load(d).combat.hardAffixes).toEqual([{ id: "swift" }, { id: "armored" }]); // Flink bleibt mit nicht erhaltenden Eigenschaften
    fixpoint(load(b));
  });

  // claude:2026-12-05T12:26:21+01:00 — H3-Hinweis (balance-hardmode.md § 8): ein vor H3 gespeicherter Hardmode-Kampf mit Flink + Regenerierend, gebaut aus dem echten
  // v106-Vault-Fixture (aktueller SAVE-Stand, keine neue Version), verliert beim Laden die zweite Eigenschaft. Der Kampf läuft danach mit
  // der verbliebenen Eigenschaft weiter; der Stand ist ein Sanitize-Fixpunkt.
  // claude:2026-12-06T11:27:59+01:00 — SAVE 107: Basis ist jetzt das v107-Fixture (der aktuelle Stand; die Härtung soll ohne Migration greifen, wie bisher mit v106).
  it("v107-Vault-Fixture mit laufendem Hardmode-Kampf Flink + Regenerierend: die zweite Eigenschaft fällt beim Laden weg", () => {
    expect(HARD_AFFIX_EXCLUSIVE_PAIRS.some(([a, b]) => (a === "swift" && b === "regenerating") || (a === "regenerating" && b === "swift"))).toBe(true);
    const chicken = content.monsters.chicken!;
    const fight = (affixes: unknown[]): string => {
      const raw = JSON.parse(readFileSync(join(VAULT_DIR, "v107-synthetic-1.5.json"), "utf-8")) as Raw;
      expect(raw.version).toBe(SAVE_VERSION);
      Object.assign(raw.state.prestige, { runMode: "hard", ashbound: false });
      delete raw.state.prestige.forced;
      Object.assign(raw.state.combat, { monsterId: "chicken", enemyHp: Math.round(chicken.maxHp * HARDMODE_HP_MULT), hardAffixes: affixes });
      return JSON.stringify(raw);
    };
    const a = load(fight([{ id: "swift" }, { id: "regenerating" }]));
    expect(a.prestige.runMode).toBe("hard");
    expect(a.combat.monsterId).toBe("chicken");
    expect(a.combat.hardAffixes).toEqual([{ id: "swift" }]);
    const eff = effectiveCombatMonster(a, content)!;
    expect(eff.evasion).toBe(Math.round(chicken.evasion * HARD_AFFIX_SWIFT_EVASION_MULT));
    expect(eff.regen ?? 0).toBe(chicken.regen ?? 0); // keine Regenerierend-Regeneration mehr
    fixpoint(a);
    const b = load(fight([{ id: "regenerating" }, { id: "swift" }]));
    expect(b.combat.hardAffixes).toEqual([{ id: "regenerating" }]);
    fixpoint(b);
  });

  it("combat.hardAffixes fällt weg im Normalmodus und ohne laufenden Kampf", () => {
    const normal = v105Fight();
    normal.state.prestige.runMode = "normal";
    normal.state.combat.hardAffixes = [{ id: "armored" }];
    expect(load(normal).combat.hardAffixes).toBeUndefined();
    const idle = v105Fight();
    idle.state.combat.monsterId = null;
    idle.state.combat.hardAffixes = [{ id: "armored" }];
    expect(load(idle).combat.hardAffixes).toBeUndefined();
  });
});

describe("SAVE 105: laufender Hardmode-Kampf über Laden/Speichern", () => {
  it("Eigenschaften, LP und effektiver Gegner bleiben; Round-Trip ist Fixpunkt", () => {
    const raw = v105Fight();
    raw.state.combat.hardAffixes = [{ id: "armored" }, { id: "unyielding", statuses: ["burn", "bleed"] }];
    const s = load(raw);
    expect(s.combat.hardAffixes).toEqual([{ id: "armored" }, { id: "unyielding", statuses: ["burn", "bleed"] }]);
    const again = load(serialize(s, AT));
    expect(again.combat.hardAffixes).toEqual(s.combat.hardAffixes);
    expect(again.combat.enemyHp).toBe(s.combat.enemyHp);
    expect(effectiveCombatMonster(again, content)).toEqual(effectiveCombatMonster(s, content));
    fixpoint(again);
  });
});
