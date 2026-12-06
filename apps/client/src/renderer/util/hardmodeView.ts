// claude:2026-12-05T10:40:00+01:00 — Hardmode-Oberfläche (Update 1.5, Paket H2): kleine reine Helfer für die Anzeige. Alle Zahlen kommen aus der Engine
// (`effectiveCombatMonster`, `describeHardAffixes`, `hardAffixVeiledShield`, `hardmodeMonsterPreview`); hier steht keine Spielregel.
import { describeHardAffixes, hardAffixVeiledShield, isAshbound, isHardmode, prestigeForcedPending } from "@hearthforge/engine";
import type { HardAffixView } from "@hearthforge/engine";
import type { GameState, HardAffixId, HardAffixRoll, MonsterDef, PrestigeForced, RunMode } from "@hearthforge/shared";

/** Gewürfelte Eigenschaften des laufenden Gegners; nur im Hardmode (Normalmodus: nie). */
export function activeHardAffixes(state: GameState): readonly HardAffixRoll[] | undefined {
  if (!isHardmode(state)) return undefined;
  const a = state.combat.hardAffixes;
  return a && a.length > 0 ? a : undefined;
}

/** Ward-Obergrenze des laufenden Gegners: eigene Kapazität plus Verhüllt-Schild (die Engine startet `enemyWard` genau damit). */
export function enemyWardMax(state: GameState, effective: MonsterDef): number {
  return (effective.wardCapacity ?? 0) + hardAffixVeiledShield(effective, activeHardAffixes(state));
}

/** Anzeige-Werte der Eigenschaften des laufenden Gegners (leer im Normalmodus oder ohne Eigenschaften). */
export function activeAffixViews(state: GameState, effective: MonsterDef): HardAffixView[] {
  const rolls = activeHardAffixes(state);
  return rolls ? describeHardAffixes(effective, rolls) : [];
}

/** Ist die Oberfläche wegen eines ausstehenden erzwungenen Aschesturzes zu sperren (Kampfstart, Aktionen)? */
export function isForcedLocked(state: GameState): boolean {
  return prestigeForcedPending(state) !== null;
}

/** Zustand der Abzeichen: Hardmode und/oder Aschegebunden; null = Normalmodus ohne Aschegebunden (nichts anzeigen). */
export interface RunBadgeInfo {
  hard: boolean;
  ashbound: boolean;
}
export function runBadgeInfo(state: GameState): RunBadgeInfo | null {
  const hard = isHardmode(state);
  const ashbound = isAshbound(state);
  return hard || ashbound ? { hard, ashbound } : null;
}

/** Moduswahl (Bildschirm): Auswahlzustand. */
export interface RunModeChoice {
  runMode: RunMode;
  ashbound: boolean;
}

/** Zeilen der Moduswahl-Tafeln: welche Regeln und Belohnungen eine Tafel nennt (nur Schlüssel + Zahlen-Platzhalter; Zahlen kommen aus shared). */
export const AFFIX_DESC_KEYS: Record<HardAffixId, string> = {
  vampiric: "hardmode.affix.vampiric.desc",
  regenerating: "hardmode.affix.regenerating.desc",
  armored: "hardmode.affix.armored.desc",
  swift: "hardmode.affix.swift.desc",
  frenzied: "hardmode.affix.frenzied.desc",
  crushing: "hardmode.affix.crushing.desc",
  burning: "hardmode.affix.burning.desc",
  venomous: "hardmode.affix.venomous.desc",
  frosty: "hardmode.affix.frosty.desc",
  veiled: "hardmode.affix.veiled.desc",
  unyielding: "hardmode.affix.unyielding.desc",
};

/** Beschreibt, wie der Ort eines erzwungenen Sturzes bezeichnet wird (Schlüssel `hardmode.forced.where.<where>`). */
export function forcedWhereKey(f: PrestigeForced): string {
  return `hardmode.forced.where.${f.where}`;
}
