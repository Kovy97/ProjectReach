import { content } from "@hearthforge/content";
import { hardmodeDropChance, isItemDiscovered, levelFromXp, meetsRequirements, meetsToolRequirements } from "@hearthforge/engine"; // claude:2026-12-05T11:05:00+01:00 — Hardmode (1.5)
import type { GameState, ItemDef, ItemId, LootRoll, SkillId } from "@hearthforge/shared";

/**
 * claude:2026-12-05T08:26:27+01:00 — Update 1.5 (P3, E4): Ansichtslogik der Beutetabellen. Die Beute eines Gegners ist vorab
 * vollständig lesbar (Icon, Name, Chance, Menge, Anforderungen); `seenDrops`/`discoveredItems` bleiben reiner Sammelfortschritt
 * (Erfolge, Narbenquelle Bestiarium) und steuern hier nur noch die dezente „noch nicht gefunden“-Markierung.
 * Rein lesend, keine eigene Spielregel: „tragbar/benutzbar“ ist die Engine-Prüfung (`meetsRequirements`,
 * für Werkzeuge `meetsToolRequirements`), je Fertigkeit wird nur die Stufe gegen die Anforderung gehalten (wie `RequirementsSection`).
 */

export interface LootRequirementChip {
  skillId: SkillId;
  level: number;
  /** Eigene Stufe in dieser Fertigkeit (für den Tooltip). */
  have: number;
  met: boolean;
}

export interface LootRequirementStatus {
  chips: LootRequirementChip[];
  /** Alle Anforderungen erfüllt, ODER (Werkzeuge) die Werkzeug-Stufe genügt. Ohne Anforderungen immer true. */
  usable: boolean;
  /** Nur als Werkzeug benutzbar (z.B. Axt: Angriff zu niedrig, Holzfällen reicht). */
  toolOnly: boolean;
}

export function lootRequirementStatus(state: GameState, item: ItemDef | undefined): LootRequirementStatus {
  if (!item?.requirements) return { chips: [], usable: true, toolOnly: false };
  const chips: LootRequirementChip[] = [];
  for (const [skillId, level] of Object.entries(item.requirements)) {
    if (level === undefined || level <= 0) continue;
    const have = levelFromXp(state.skills[skillId]?.xp ?? 0);
    chips.push({ skillId, level, have, met: have >= level });
  }
  const wearable = meetsRequirements(state, item);
  const usable = wearable || meetsToolRequirements(state, item);
  return { chips, usable, toolOnly: usable && !wearable };
}

/** Eine Ziffer je Eintrag für memo()-Vergleiche: 0 = nicht gefunden, 1 = gefunden; dahinter 1 = benutzbar, 0 = (noch) nicht. */
export function lootViewKey(state: GameState, rolls: readonly Pick<LootRoll, "itemId">[]): string {
  let out = "";
  for (const roll of rolls) {
    out += isItemDiscovered(state, roll.itemId as ItemId) ? "1" : "0";
    out += lootRequirementStatus(state, content.items[roll.itemId]).usable ? "1" : "0";
  }
  return out;
}

/**
 * claude:2026-12-05T11:05:00+01:00 — Hardmode (1.5): die im aktuellen Modus geltende Chance eines Beute-Eintrags (Engine `hardmodeDropChance`:
 * seltene Würfe ×HARDMODE_RARE_DROP_MULT, sonst unverändert; Normalmodus immer die Grundchance). `boosted` markiert die erhöhte Anzeige.
 */
export function lootDisplayChance(state: GameState, roll: Pick<LootRoll, "chance">): { chance: number; boosted: boolean } {
  const chance = hardmodeDropChance(state, roll.chance);
  return { chance, boosted: chance > roll.chance };
}
