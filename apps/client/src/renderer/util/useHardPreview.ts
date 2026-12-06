import { useMemo } from "react";
import { hardmodeMonsterPreview, isHardmode } from "@hearthforge/engine";
import type { MonsterDef } from "@hearthforge/shared";
import { useGetGameState } from "../game/GameContext";

// claude:2026-12-05T11:00:00+01:00 — Hardmode (1.5): Anzeige-Instanz eines Gegners ohne laufenden Kampf (Auswahlkarten, Bestiarium, Vorschauen).
// Im Normalmodus kommt dieselbe Referenz zurück (keine Zahl ändert sich); im Hardmode die Grundskalierung der Engine. Der Modus wechselt nie
// mitten im Durchgang (der Aschesturz baut den Spielbaum neu auf), deshalb genügt `useMemo` auf dem Gegner.
export function useHardPreview(m: MonsterDef, raid = false): MonsterDef {
  // claude:2026-12-05T15:35:00+01:00 — `raid`: Raid-Gegner tragen die Raid-Faktoren der Engine (`hardmodeMonsterPreview(..., "raid")`, ×1,4 statt ×1,6).
  const getState = useGetGameState();
  const state = getState();
  const hard = state ? isHardmode(state) : false;
  return useMemo(() => (state && hard ? hardmodeMonsterPreview(state, m, raid ? "raid" : "default") : m), [m, hard, raid]); // eslint-disable-line react-hooks/exhaustive-deps
}

/** Läuft der Durchgang im Hardmode? (für Hinweise in Auswahl und Bestiarium) */
export function useIsHardmode(): boolean {
  const getState = useGetGameState();
  const state = getState();
  return state ? isHardmode(state) : false;
}
