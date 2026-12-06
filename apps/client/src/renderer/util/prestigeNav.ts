import type { ContentDB, GameState } from "@hearthforge/shared";
import { PRESTIGE_UNLOCK_QUEST_ID, prestigeRegularCount } from "@hearthforge/shared";
import { prestigeUnlock } from "@hearthforge/engine";

/**
 * claude:2026-10-18T14:00:00+02:00 — „Ziel in Sicht" des Scherbenaltars (Prestige „Der Aschesturz").
 * True, sobald Kapitel 21 eingelöst ist (Ende Band 1) ODER schon ein Aufstieg stattfand.
 * claude:2026-12-05T08:26:27+01:00 — Update 1.5 (E3): Der Altar steht seit Spielstart in der Seitenleiste und ist immer
 * anklickbar (Narben-Vorschau und Voraussetzungen sind jederzeit lesbar). Diese Funktion steuert darum NICHT mehr die
 * Sichtbarkeit der Seitenleiste (dafür `prestigeNavLocked`), sondern nur noch die Hub-Karte (erscheint erst ab Kapitel 21).
 * Rein lesend, ein Boolean, daher als `useGameSelector`-Selektor geeignet (kein Re-Render pro Tick).
 */
// claude:2026-12-05T15:32:00+01:00 — 1.5: erzwungene frühe Stürze zählen nicht (`prestigeRegularCount`).
export function prestigeNavVisible(state: GameState): boolean {
  if (prestigeRegularCount(state) > 0) return true;
  return (state.quests?.claimed ?? []).includes(PRESTIGE_UNLOCK_QUEST_ID);
}

/**
 * claude:2026-12-05T08:26:27+01:00 — Update 1.5 (E3): Seitenleisten-Eintrag des Scherbenaltars wird gesperrt dargestellt
 * (grau, Voraussetzung im Tooltip), solange noch kein Aufstieg stattfand und die Engine-Voraussetzungen
 * (`prestigeUnlock().ok`: vier Fertigkeiten auf 99 und das späte Chronik-Kapitel) nicht erfüllt sind. Der Eintrag bleibt dabei
 * anklickbar, damit die Altar-Seite Voraussetzungen und die Narben-Vorschau zeigen kann; ein Aufstieg selbst bleibt durch
 * `prestigeAscendCheck` der Engine unmöglich. Nach dem ersten Aufstieg nie wieder gesperrt dargestellt (Narbenbuch bleibt erreichbar).
 * Ein Boolean, daher als `useGameSelector`-Selektor geeignet.
 */
export function prestigeNavLocked(state: GameState, content: ContentDB): boolean {
  if (prestigeRegularCount(state) > 0) return false;
  return !prestigeUnlock(state, content).ok;
}
