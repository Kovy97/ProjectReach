import type { GameState } from "@hearthforge/shared";
import { PARAGON_REWORK_CHECKPOINT_LIMIT } from "@hearthforge/shared";

/**
 * claude:2026-12-06T11:27:59+01:00 — SAVE 107 (1.5 Spieler-Test, Chef 06.12.: Turm-Startpunkt entschärft): die Fläche, die die Migration < 107 an
 * JEDEM Alt-Stand OHNE Turm-Fortschritt über Etage PARAGON_REWORK_CHECKPOINT_LIMIT ergänzt, für die „sonst byte-genau“-Gegenproben der Vault-/
 * Migrationstests (Muster `erwarteSave106Flaechen`). Nur von Tests benutzt.
 *  - `towerReworkNotice`: null; `paragon` bleibt unverändert.
 * Liegt der Stand (Startpunkt, Rekord oder Historie) über dem Limit, wirft der Helfer: dann gehören Startpunkt und Hinweis ausdrücklich in den
 * Test (s. save107-tower-rework.test.ts), statt hier still nachgerechnet zu werden.
 */
export function erwarteSave107Flaechen(state: GameState): void {
  const tallies = (state.prestige?.history ?? []).map((r) => r?.tally?.paragonBest ?? 0);
  const top = Math.max(state.paragon?.checkpoint ?? 0, state.paragon?.best ?? 0, ...tallies);
  if (top > PARAGON_REWORK_CHECKPOINT_LIMIT) {
    throw new Error(`erwarteSave107Flaechen: Turm-Fortschritt ${top} über dem Limit, Startpunkt und Hinweis gehören in den Test`);
  }
  state.towerReworkNotice = null;
}
