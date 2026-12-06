import type { GameState } from "@hearthforge/shared";
import { TALENT_RESPEC_VOUCHER_TREES } from "@hearthforge/shared";

/**
 * claude:2026-12-05T10:49:22+01:00 — SAVE 106 (Update 1.5 Begleiter-Umbau): die Fläche, die die Migration < 106 an JEDEM Alt-Stand ergänzt, für
 * die „sonst byte-genau“-Gegenproben der Vault-/Migrationstests (Muster `erwarteSave105Flaechen`). Nur von Tests benutzt.
 *  - `respecVouchers`: beide Gutscheine offen; der Hinweis gilt als bestätigt, wenn der GELADENE Stand (`geladen`, sonst `state`) in keinem
 *    der beiden Bücher einen Rang hat (die Ränge können erst die Migration selbst entstehen lassen, z. B. der 1.3.0-Jägerkodex).
 */
export function erwarteSave106Flaechen(state: GameState, geladen?: GameState): void {
  const talents = (geladen ?? state).talents ?? {};
  const anyRank = TALENT_RESPEC_VOUCHER_TREES.some((tree) => Object.values(talents[tree] ?? {}).some((r) => Number.isFinite(r) && r > 0));
  state.respecVouchers = { prestige: true, slayer: true, acknowledged: !anyRank };
}
