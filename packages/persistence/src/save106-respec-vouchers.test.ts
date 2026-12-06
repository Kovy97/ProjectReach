import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { POISON_MAX_STACKS, SAVE_VERSION } from "@hearthforge/shared";
import { createGame, redeemRespecVoucher, startCombat, xpForLevel } from "@hearthforge/engine";
import { deserialize, serialize } from "./index";

/**
 * claude:2026-12-05T10:49:22+01:00 — SAVE 106 (Update 1.5 Begleiter-Umbau, Chef-Entscheide E1b/E1c): Migration < 106 (nur Altstände bekommen
 * die Gutscheine, neue Spiele nie), Härtung von `respecVouchers` und des Begleiter-Anteils an Gegner-Status (`StatusEffect.pet`/`ownMs`),
 * Einlösen genau einmal über Laden/Speichern.
 */
const VAULT_DIR = join(__dirname, "..", "fixtures", "save-compat");
const AT = 1_760_787_601_000;

type Raw = { version: number; savedAt: number; state: Record<string, unknown> & { talents: Record<string, unknown>; combat: Record<string, unknown> } };

function v105With(mutate: (st: Raw["state"]) => void): string {
  const raw = JSON.parse(readFileSync(join(VAULT_DIR, "v105-synthetic-1.5.json"), "utf-8")) as Raw;
  mutate(raw.state);
  return JSON.stringify({ ...raw, savedAt: AT });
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

/** Ein v106-Stand im laufenden Kampf, als rohes JSON zum Verbiegen. */
function v106Fight(): Raw {
  const s = createGame({ name: "Begleiter", createdAt: AT }, content, 7);
  for (const id of ["attack", "power", "defence", "vitality"]) s.skills[id] = { xp: xpForLevel(40) };
  expect(startCombat(s, content, "chicken")).toBe(true);
  return JSON.parse(serialize(s, AT)) as Raw;
}

describe("SAVE 106: Migration < 106", () => {
  it("SAVE_VERSION ist mindestens 106", () => {
    expect(SAVE_VERSION).toBeGreaterThanOrEqual(106); // claude:2026-12-06T11:27:59+01:00 — seit dem 1.5 Spieler-Test v107 (Turm-Startpunkt), der v106-Vertrag gilt weiter
  });

  it("Altstand mit Rängen: beide Gutscheine offen, Hinweis offen; ohne Ränge: Hinweis bestätigt", () => {
    expect(load(v105With(() => undefined)).respecVouchers).toEqual({ prestige: true, slayer: true, acknowledged: false });
    const leer = load(v105With((st) => (st.talents = {})));
    expect(leer.respecVouchers).toEqual({ prestige: true, slayer: true, acknowledged: true });
  });

  it("neues Spiel: kein Gutschein, auch nicht nach Laden/Speichern", () => {
    const s = createGame({ name: "Neu", createdAt: AT }, content, 3);
    expect(s.respecVouchers).toBeNull();
    const back = load(serialize(s, AT));
    expect(back.respecVouchers).toBeNull();
    expect(redeemRespecVoucher(back, content, "prestige")).toMatchObject({ ok: false, reason: "no_voucher" });
    fixpoint(back);
  });

  it("ein Dev-Stand < 106, der das Feld schon trägt, behält es", () => {
    const s = load(v105With((st) => (st.respecVouchers = { prestige: false, slayer: true, acknowledged: true })));
    expect(s.respecVouchers).toEqual({ prestige: false, slayer: true, acknowledged: true });
  });

  // claude:2026-12-05T15:27:08+01:00 — Review R1: Platz 2 nach dem Einlösen online wie nach dem Laden leer (vorher erst beim nächsten Laden).
  it("Jägerkodex einlösen: zweiter Begleiter-Platz sofort leer, nach Speichern/Laden identisch, Begleiter bleibt im Besitz", () => {
    const s = load(v105With((st) => ((st.skills as Record<string, unknown>).slayer = { xp: xpForLevel(85) })));
    expect(s.character.companionPetId2).toBe("cragmaw");
    expect(redeemRespecVoucher(s, content, "slayer").ok).toBe(true);
    expect(s.character.companionPetId2).toBeNull();
    expect(s.character.ownedPets.cragmaw).toBe(true);
    const back = load(serialize(s, AT));
    expect(back.character.companionPetId2).toBeNull();
    expect(back.character.ownedPets.cragmaw).toBe(true);
    fixpoint(back);
  });

  it("eingelöst bleibt eingelöst: kein zweites Einlösen nach Laden/Speichern", () => {
    const s = load(v105With(() => undefined));
    expect(redeemRespecVoucher(s, content, "prestige").ok).toBe(true);
    const back = load(serialize(s, AT));
    expect(back.respecVouchers?.prestige).toBe(false);
    expect(redeemRespecVoucher(back, content, "prestige").ok).toBe(false);
    fixpoint(back);
  });
});

/**
 * claude:2026-12-05T15:27:08+01:00 — Review R1: Reihenfolge der Migrationen bei Ständen < 102. migrateState vergibt die Gutscheine (< 106), die 1.4.2-Rückgabe
 * leert das Narbenbuch erst danach (deserialize, nach dem Offline-Nachholen). Der Hinweis richtet sich nach dem Stand NACH allen Migrationen.
 */
describe("SAVE 106: Gutscheine nach der 1.4.2-Rückgabe (Stände < 102)", () => {
  function v101With(mutate: (st: Raw["state"]) => void): string {
    const raw = JSON.parse(readFileSync(join(VAULT_DIR, "v101-synthetic-1.4.2.json"), "utf-8")) as Raw;
    mutate(raw.state);
    return JSON.stringify({ ...raw, savedAt: AT });
  }

  it("nur Narbenbuch-Ränge: Rückgabe leert den Baum ⇒ Hinweis bestätigt, beide Gutscheine bleiben offen, Narben zurück", () => {
    const json = v101With((st) => delete st.talents.slayer);
    const raw = JSON.parse(json) as Raw;
    const prestigeBefore = raw.state.prestige as { points: number; pointsSpent: number };
    expect(prestigeBefore.pointsSpent).toBeGreaterThan(0);
    const s = load(json);
    expect(s.talents.prestige).toBeUndefined();
    expect(s.prestige.respec142?.refunded).toBe(prestigeBefore.pointsSpent);
    expect(s.respecVouchers).toEqual({ prestige: true, slayer: true, acknowledged: true });
    expect(redeemRespecVoucher(s, content, "prestige")).toMatchObject({ ok: false, reason: "nothing_to_refund" });
    expect(s.respecVouchers?.prestige).toBe(true); // nichts verloren: einlösbar, sobald wieder Ränge gekauft sind
    // Zweites Laden des Rohstands rechnet dasselbe; der gespeicherte Stand bleibt beim Wiederladen gleich.
    expect(load(json).respecVouchers).toEqual(s.respecVouchers);
    fixpoint(s);
  });

  it("mit Jägerkodex-Rängen bleibt der Hinweis offen (dort gibt es etwas einzulösen)", () => {
    const s = load(v101With(() => undefined));
    expect(s.talents.prestige).toBeUndefined();
    expect(Object.keys(s.talents.slayer ?? {}).length).toBeGreaterThan(0);
    expect(s.respecVouchers).toEqual({ prestige: true, slayer: true, acknowledged: false });
  });

  it("ab 102 (keine Rückgabe) bleibt es bei der Migrationsregel: Narbenbuch-Ränge ⇒ Hinweis offen", () => {
    const s = load(v105With((st) => delete st.talents.slayer));
    expect(Object.keys(s.talents.prestige ?? {}).length).toBeGreaterThan(0);
    expect(s.respecVouchers).toEqual({ prestige: true, slayer: true, acknowledged: false });
  });

  it("ein schon gespeicherter Gutschein-Stand wird beim Laden nicht umgeschrieben", () => {
    const s = load(v101With((st) => {
      delete st.talents.slayer;
      st.respecVouchers = { prestige: true, slayer: false, acknowledged: false };
    }));
    expect(s.respecVouchers).toEqual({ prestige: true, slayer: false, acknowledged: false });
  });
});

describe("SAVE 106: Härtung", () => {
  const cur = (vouchers: unknown): GameState => {
    const raw = JSON.parse(serialize(createGame({ name: "H", createdAt: AT }, content, 4), AT)) as Raw;
    raw.state.respecVouchers = vouchers;
    return load(raw);
  };

  it("respecVouchers: nur drei echte Booleans bleiben, sonst null; Zusatzfelder fallen weg", () => {
    expect(cur({ prestige: true, slayer: false, acknowledged: false, extra: 1 }).respecVouchers).toEqual({ prestige: true, slayer: false, acknowledged: false });
    expect(cur({ prestige: "yes", slayer: true, acknowledged: false }).respecVouchers).toBeNull();
    expect(cur({ prestige: true, slayer: true }).respecVouchers).toBeNull();
    expect(cur([true, true, true]).respecVouchers).toBeNull();
    expect(cur(42).respecVouchers).toBeNull();
  });

  it("Begleiter-Anteil am Gegner-Status: gültig bleibt er (Fixpunkt), Stapel geklemmt, an Nicht-DoTs und kaputt fällt er weg", () => {
    const raw = v106Fight();
    raw.state.combat.enemyEffects = [
      { type: "poison", remainingMs: 3000, magnitude: 2, ownMs: 1500, pet: { magnitude: 4.5, remainingMs: 3000, stacks: 99 } },
      { type: "burn", remainingMs: 2000, magnitude: 0, ownMs: 0, pet: { magnitude: 3, remainingMs: 2000, stacks: 1 } },
      { type: "frost", remainingMs: 1000, magnitude: 0, ownMs: 0, pet: { magnitude: 3, remainingMs: 1000, stacks: 1 } },
      { type: "bleed", remainingMs: 1200, magnitude: 5, ownMs: 1200, pet: { magnitude: Number.NaN, remainingMs: 5000, stacks: 1 } },
    ];
    const s = load(raw);
    expect(s.combat.enemyEffects).toEqual([
      { type: "poison", remainingMs: 3000, magnitude: 2, ownMs: 1500, pet: { magnitude: 4.5, remainingMs: 3000, stacks: POISON_MAX_STACKS } },
      { type: "burn", remainingMs: 2000, magnitude: 0, ownMs: 0, pet: { magnitude: 3, remainingMs: 2000, stacks: 1 } },
      { type: "frost", remainingMs: 1000, magnitude: 0 },
      { type: "bleed", remainingMs: 1200, magnitude: 5 },
    ]);
    fixpoint(s);
  });

  it("ohne Begleiter-Anteil bleibt der Status wie bisher (ownMs ohne pet fällt weg)", () => {
    const raw = v106Fight();
    raw.state.combat.enemyEffects = [{ type: "poison", remainingMs: 3000, magnitude: 2, ownMs: 700 }];
    expect(load(raw).combat.enemyEffects).toEqual([{ type: "poison", remainingMs: 3000, magnitude: 2 }]);
  });
});
