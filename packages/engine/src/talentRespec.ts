// claude:2026-12-05T10:49:22+01:00 — SAVE 106 (Update 1.5, Begleiter-Umbau, Chef-Entscheide E1b/E1c): Neuverteilungs-Gutscheine.
// Jeder Spielstand von vor 1.5 bekommt je EINE kostenlose Neuverteilung für das Narbenbuch und den Jägerkodex (Migration < 106 in
// persistence). Einlösen ist freiwillig: alle Ränge des Baums fallen weg, die Kosten kommen voll zurück, danach kann der Spieler neu
// kaufen. Ohne Einlösen ändert sich nichts. Einen Neuverteilen-Knopf gibt es sonst nicht (heute ist jeder Kauf endgültig).
// Rein und deterministisch, kein RNG.
import type { ContentDB, GameState, TalentRespecVoucherTree, TalentRespecVouchers, TalentTreeDef } from "@hearthforge/shared";
import { PRESTIGE_TALENT_TREE_ID, TALENT_RESPEC_VOUCHER_TREES, defaultPrestigeState } from "@hearthforge/shared";
import { findTalentTree, talentEffect, talentRank, talentTreeUnlocked } from "./talents";
import { isDungeonUnlocked } from "./dungeon";
import { computeStats } from "./character";
import { secondPetSlotOwned } from "./pets"; // claude:2026-12-05T15:27:08+01:00 — Review R1

/**
 * Stabile Fehlschlag-Codes (UI: `t("u15.pets.voucher.reason." + code)`).
 *  - `no_voucher`         kein offener Gutschein für diesen Baum (neues Spiel oder schon eingelöst).
 *  - `not_found`          Baum fehlt im Content.
 *  - `locked`             Baum gerade nicht freigeschaltet (der Jägerkodex ruht nach einem Sturz bis Slayer 85).
 *  - `nothing_to_refund`  kein gekaufter Rang im Baum (der Gutschein bleibt offen).
 */
export type RespecVoucherReason = "no_voucher" | "not_found" | "locked" | "nothing_to_refund";

export interface RespecVoucherCheck {
  ok: boolean;
  reason?: RespecVoucherReason;
  /** Gekaufte Ränge im Baum (Summe über alle Knoten). */
  ranks: number;
  /** Erstattung in der Baum-Währung (Narben bzw. Jägerpunkte). */
  refund: number;
}

/** Ist der Gutschein für `tree` offen (noch nicht eingelöst)? */
export function respecVoucherOpen(state: GameState, tree: TalentRespecVoucherTree): boolean {
  return state.respecVouchers?.[tree] === true;
}

/** Gekaufte Ränge eines Baums (nur Knoten, die der Content kennt). */
function treeRanks(state: GameState, tree: TalentTreeDef): number {
  let n = 0;
  for (const node of tree.nodes) n += Math.min(node.maxRank, talentRank(state, tree.id, node.id));
  return n;
}

/** Kosten aller gekauften Ränge zu den heutigen Preisen. */
function treeCostOfRanks(state: GameState, tree: TalentTreeDef): number {
  let sum = 0;
  for (const node of tree.nodes) {
    const rank = Math.min(node.maxRank, talentRank(state, tree.id, node.id));
    for (let r = 0; r < rank; r++) {
      const c = node.costPerRank[r];
      if (typeof c === "number" && Number.isFinite(c) && c > 0) sum += c;
    }
  }
  return Math.round(sum);
}

/**
 * Erstattung einer Neuverteilung. Narbenbuch: das tatsächlich Bezahlte (`prestige.pointsSpent`, seit 1.4.2 genau die Summe der Ränge),
 * mindestens die heutigen Kosten der Ränge. Jägerkodex: die heutigen Kosten der Ränge (die Halbierung 1.4.1 ist schon gutgeschrieben).
 */
export function respecVoucherRefund(state: GameState, content: ContentDB, tree: TalentRespecVoucherTree): number {
  const def = findTalentTree(content, tree);
  if (!def) return 0;
  const cost = treeCostOfRanks(state, def);
  if (tree === "prestige") {
    const spent = state.prestige?.pointsSpent ?? 0;
    return Math.max(cost, Number.isFinite(spent) && spent > 0 ? Math.floor(spent) : 0);
  }
  return cost;
}

/** Prüft das Einlösen ohne State-Änderung. */
export function respecVoucherCheck(state: GameState, content: ContentDB, tree: TalentRespecVoucherTree): RespecVoucherCheck {
  const def = findTalentTree(content, tree);
  const ranks = def ? treeRanks(state, def) : 0;
  const refund = def && ranks > 0 ? respecVoucherRefund(state, content, tree) : 0;
  if (!respecVoucherOpen(state, tree)) return { ok: false, reason: "no_voucher", ranks, refund };
  if (!def) return { ok: false, reason: "not_found", ranks, refund };
  if (!talentTreeUnlocked(state, def)) return { ok: false, reason: "locked", ranks, refund };
  if (ranks <= 0) return { ok: false, reason: "nothing_to_refund", ranks, refund };
  return { ok: true, ranks, refund };
}

/**
 * Löst den Gutschein für `tree` ein, IN PLACE: alle Ränge des Baums fallen weg, die Erstattung geht auf das Guthaben der Baum-Währung,
 * der Gutschein ist danach verbraucht. Seiteneffekte wie bei der Rückgabe 1.4.2 (`applyPrestigeRespec142`): Dungeons, die gerade nur über
 * „Alte Pfade“ offen sind, bleiben für den laufenden Durchgang offen; LP und Ward werden auf das neue Maximum geklemmt.
 * claude:2026-12-05T15:27:08+01:00 — Review R1 (Kommentar korrigiert, Verhalten angeglichen): Der zweite Begleiter-Platz wird geleert, sobald sein
 * Kodex-Rang (`secondPetSlot`) nicht mehr gekauft ist, und zwar sofort statt erst beim nächsten Laden (sanitizeState räumt ihn dort ohne Rang
 * ebenso); der Begleiter bleibt im Besitz und kann nach dem Neukauf wieder eingesetzt werden. Einen anderen Weg, Kodex-Ränge abzugeben, gibt es
 * nicht; nach einem Aschesturz ruht der Kodex nur (Rang bleibt gekauft, der Platz bleibt belegt). Zusätzliche Beete und Fallenplätze
 * (Narbenbuch) behalten ihren Inhalt, sind ohne Rang gesperrt (Tick überspringt sie) und wirken wieder nach dem Neukauf; ein dort wachsendes Beet
 * rechnet dann die gesperrte Zeit nach, weil Beete gegen die Sim-Uhr reifen (Fallen zählen ihre Restzeit herunter und ruhen). Begleiter-Zähler bleiben.
 */
export function redeemRespecVoucher(state: GameState, content: ContentDB, tree: TalentRespecVoucherTree): RespecVoucherCheck {
  const check = respecVoucherCheck(state, content, tree);
  if (!check.ok) return check;
  const openBefore =
    tree === PRESTIGE_TALENT_TREE_ID && talentEffect(state, content, "prestigeDungeonRecall") > 0
      ? content.dungeons.filter((d) => !d.raidOnly && isDungeonUnlocked(state, content, d.id)).map((d) => d.id)
      : [];
  if (state.talents && tree in state.talents) delete state.talents[tree];
  // claude:2026-12-05T15:27:08+01:00 — Review R1: Platz 2 ohne gekauften Rang sofort räumen (wie sanitizeState beim Laden), Begleiter bleibt im Besitz.
  if (state.character.companionPetId2 !== null && !secondPetSlotOwned(state, content)) state.character.companionPetId2 = null;
  for (const id of openBefore) {
    if (!isDungeonUnlocked(state, content, id)) (state.dungeonsUnlocked ??= {})[id] = true;
  }
  if (tree === "prestige") {
    const p = (state.prestige ??= defaultPrestigeState());
    p.points = Math.max(0, Math.floor(p.points)) + check.refund;
    p.pointsSpent = Math.max(0, Math.floor(p.pointsSpent) - check.refund);
  } else {
    state.slayerPoints = Math.max(0, Math.floor(state.slayerPoints)) + check.refund;
  }
  state.respecVouchers![tree] = false;
  const stats = computeStats(state, content);
  if (Number.isFinite(stats.maxHp) && state.character.hp > stats.maxHp) state.character.hp = stats.maxHp;
  if (Number.isFinite(stats.maxWard) && state.character.ward > stats.maxWard) state.character.ward = stats.maxWard;
  return check;
}

/** Zeigt die UI den Hinweis zum Begleiter-Umbau (Band und Kasten)? Nur mit Gutscheinen und unbestätigt. Rein lesend. */
export function respecVouchersPending(state: GameState): boolean {
  const v = state.respecVouchers;
  return !!v && !v.acknowledged;
}

/** „Verstanden“ am Hinweis: setzt `acknowledged`. false ohne Gutscheine oder wenn schon bestätigt. Offene Gutscheine bleiben einlösbar. */
export function acknowledgeRespecVouchers(state: GameState): boolean {
  const v = state.respecVouchers;
  if (!v || v.acknowledged) return false;
  v.acknowledged = true;
  return true;
}

/** Gutscheine, die ein Stand von vor 1.5 bekommt (Migration < 106); bestätigt, wenn in keinem Buch ein Rang gekauft ist. */
export function grantRespecVouchers(state: GameState): TalentRespecVouchers {
  const anyRank = TALENT_RESPEC_VOUCHER_TREES.some((tree) =>
    Object.values(state.talents?.[tree] ?? {}).some((r) => Number.isFinite(r) && r > 0),
  );
  return { prestige: true, slayer: true, acknowledged: !anyRank };
}
