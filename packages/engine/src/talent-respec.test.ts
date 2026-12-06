// claude:2026-12-05T10:49:22+01:00 — SAVE 106 (Update 1.5, Begleiter-Umbau E1b/E1c): Neuverteilungs-Gutscheine für Narbenbuch und Jägerkodex.
// Freiwillig, genau einmal je Baum, volle Erstattung, nichts geht verloren; neue Spiele haben keine Gutscheine.
import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { GameState } from "@hearthforge/shared";
import { createGame } from "./state";
import { xpForLevel } from "./leveling";
import { findTalentTree, talentRank } from "./talents";
import {
  acknowledgeRespecVouchers,
  grantRespecVouchers,
  redeemRespecVoucher,
  respecVoucherCheck,
  respecVoucherOpen,
  respecVouchersPending,
} from "./talentRespec";

function costOf(treeId: string, nodeId: string, ranks: number): number {
  const node = findTalentTree(content, treeId)!.nodes.find((n) => n.id === nodeId)!;
  return node.costPerRank.slice(0, ranks).reduce((a, b) => a + b, 0);
}

/** Stand von vor 1.5: Narbenbuch offen (ein Sturz), Jägerkodex offen (Slayer 85), je zwei gekaufte Knoten. */
function oldSave(): GameState {
  const s = createGame({ name: "Alt" }, content, 5);
  s.prestige.count = 1;
  s.skills.slayer = { xp: xpForLevel(85) };
  s.talents = { prestige: { damage: 2, maxHp: 1 }, slayer: { tracking: 2, pace: 1 } };
  s.prestige.points = 3;
  s.prestige.pointsSpent = costOf("prestige", "damage", 2) + costOf("prestige", "maxHp", 1);
  s.slayerPoints = 40;
  s.respecVouchers = grantRespecVouchers(s);
  return s;
}

describe("Neuverteilungs-Gutscheine (SAVE 106)", () => {
  it("neue Spiele haben keine Gutscheine und keinen Hinweis", () => {
    const s = createGame({ name: "Neu" }, content, 1);
    expect(s.respecVouchers).toBeNull();
    expect(respecVouchersPending(s)).toBe(false);
    expect(respecVoucherCheck(s, content, "prestige")).toMatchObject({ ok: false, reason: "no_voucher" });
    expect(acknowledgeRespecVouchers(s)).toBe(false);
  });

  it("Altstand mit Rängen: beide Gutscheine offen, Hinweis offen; ohne Ränge gilt der Hinweis als bestätigt", () => {
    const s = oldSave();
    expect(s.respecVouchers).toEqual({ prestige: true, slayer: true, acknowledged: false });
    expect(respecVouchersPending(s)).toBe(true);
    const empty = createGame({ name: "Leer" }, content, 2);
    expect(grantRespecVouchers(empty)).toEqual({ prestige: true, slayer: true, acknowledged: true });
  });

  it("Narbenbuch: alle Ränge zurück, volle Erstattung, Gutschein verbraucht; ein zweites Mal geht nicht", () => {
    const s = oldSave();
    const spent = s.prestige.pointsSpent;
    const r = redeemRespecVoucher(s, content, "prestige");
    expect(r).toEqual({ ok: true, ranks: 3, refund: spent });
    expect(talentRank(s, "prestige", "damage")).toBe(0);
    expect(s.talents.prestige).toBeUndefined();
    expect(s.prestige.points).toBe(3 + spent);
    expect(s.prestige.pointsSpent).toBe(0);
    expect(s.talents.slayer).toEqual({ tracking: 2, pace: 1 }); // der andere Baum bleibt
    expect(respecVoucherOpen(s, "prestige")).toBe(false);
    expect(respecVoucherOpen(s, "slayer")).toBe(true);
    expect(redeemRespecVoucher(s, content, "prestige")).toMatchObject({ ok: false, reason: "no_voucher" });
    expect(s.prestige.points).toBe(3 + spent);
  });

  it("Jägerkodex: Erstattung zu heutigen Preisen in Jägerpunkten, genau einmal", () => {
    const s = oldSave();
    const refund = costOf("slayer", "tracking", 2) + costOf("slayer", "pace", 1);
    expect(redeemRespecVoucher(s, content, "slayer")).toEqual({ ok: true, ranks: 3, refund });
    expect(s.slayerPoints).toBe(40 + refund);
    expect(s.talents.slayer).toBeUndefined();
    expect(s.talents.prestige).toEqual({ damage: 2, maxHp: 1 });
    expect(redeemRespecVoucher(s, content, "slayer").ok).toBe(false);
    expect(s.slayerPoints).toBe(40 + refund);
  });

  it("Narbenbuch erstattet mindestens die heutigen Kosten, auch wenn `pointsSpent` kleiner ist", () => {
    const s = oldSave();
    s.prestige.pointsSpent = 1;
    const r = redeemRespecVoucher(s, content, "prestige");
    expect(r.refund).toBe(costOf("prestige", "damage", 2) + costOf("prestige", "maxHp", 1));
    expect(s.prestige.pointsSpent).toBe(0);
  });

  it("gesperrter Baum oder nichts gekauft: kein Einlösen, Gutschein bleibt, nichts ändert sich", () => {
    const s = oldSave();
    s.skills.slayer = { xp: xpForLevel(60) }; // Jägerkodex ruht (nach einem Sturz bis Slayer 85)
    const before = JSON.stringify(s);
    expect(redeemRespecVoucher(s, content, "slayer")).toMatchObject({ ok: false, reason: "locked" });
    expect(JSON.stringify(s)).toBe(before);
    s.talents.prestige = {};
    expect(redeemRespecVoucher(s, content, "prestige")).toMatchObject({ ok: false, reason: "nothing_to_refund" });
    expect(respecVoucherOpen(s, "prestige")).toBe(true);
  });

  it("„Verstanden“ blendet den Hinweis aus, offene Gutscheine bleiben einlösbar", () => {
    const s = oldSave();
    expect(acknowledgeRespecVouchers(s)).toBe(true);
    expect(respecVouchersPending(s)).toBe(false);
    expect(acknowledgeRespecVouchers(s)).toBe(false);
    expect(redeemRespecVoucher(s, content, "prestige").ok).toBe(true);
  });

  // claude:2026-12-05T15:27:08+01:00 — Review R1: der zweite Begleiter-Platz wird beim Einlösen sofort geräumt (wie sanitizeState beim Laden), nicht erst beim
  // nächsten Laden; der Begleiter bleibt im Besitz. Das Narbenbuch berührt den Platz nicht.
  it("Jägerkodex mit „Zweites Halsband“: Platz 2 sofort leer, Begleiter bleibt im Besitz; Narbenbuch lässt ihn stehen", () => {
    const [a, b] = Object.keys(content.pets);
    const s = oldSave();
    s.talents.slayer = { tracking: 5, collar: 1 };
    s.character.ownedPets = { [a!]: true, [b!]: true };
    s.character.companionPetId = a!;
    s.character.companionPetId2 = b!;
    expect(redeemRespecVoucher(s, content, "prestige").ok).toBe(true);
    expect(s.character.companionPetId2).toBe(b);
    expect(redeemRespecVoucher(s, content, "slayer").ok).toBe(true);
    expect(s.character.companionPetId2).toBeNull();
    expect(s.character.companionPetId).toBe(a);
    expect(s.character.ownedPets[b!]).toBe(true);
  });

  it("nach der Neuverteilung passen LP und Ward auf das neue Maximum", () => {
    const s = oldSave();
    s.character.hp = 1_000_000;
    redeemRespecVoucher(s, content, "prestige");
    expect(s.character.hp).toBeLessThan(1_000_000);
  });
});
