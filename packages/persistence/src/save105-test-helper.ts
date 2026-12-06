import type { GameState, PrestigeState } from "@hearthforge/shared";

/**
 * claude:2026-12-05T09:16:45+01:00 — SAVE 105 (Update 1.5 Hardmode/Aschegebunden): die Fläche, die die Migration < 105 an JEDEM Alt-Stand
 * ergänzt, für die „sonst byte-genau“-Gegenproben der Vault-/Migrationstests (Muster `erwarteSave103Flaechen`). Nur von Tests benutzt.
 *  - `prestige.runMode = "normal"`, `prestige.ashbound = false` (kein erzwungener Sturz, Historien-Einträge unverändert).
 */
export function erwarteSave105Flaechen(state: GameState): void {
  const p = state.prestige as Partial<PrestigeState> | undefined;
  if (!p || typeof p !== "object") return;
  p.runMode = "normal";
  p.ashbound = false;
}
