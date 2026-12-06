import type { ContentDB, GameState, WeaponStyle } from "@hearthforge/shared";
import {
  HEAVY_HIT_ARMOR_SLOTS,
  HEAVY_HIT_DAMPING_MAX,
  HEAVY_HIT_DAMPING_PER_LEATHER,
  HEAVY_HIT_DAMPING_PER_PLATE,
  HEAVY_HIT_THRESHOLD,
} from "@hearthforge/shared";

/**
 * claude:2026-12-05T14:21:56+01:00 — Update 1.5 „Wuchtdämpfung“ (design/1.5/balance-wuchtdaempfung.md, Konstanten in shared bei
 * ONE_SHOT_CAP). Getragene Platten- und Lederteile dämpfen den Teil eines einzelnen Gegnertreffers, der über
 * HEAVY_HIT_THRESHOLD × max. LP liegt. Rein lesend, kein RNG, deterministisch.
 *
 * Klasse je Teil wie `itemTypeTags` (shared): `armorRating` ⇒ Platte, sonst `evasionRating` ⇒ Leder, sonst Stoff/klassenlos.
 * Der Katalog trägt nie zwei Trinity-Felder auf einem Teil; Runen-Overlays ändern die Klasse nicht (das Klassen-Gate hält sie
 * auf passenden Teilen). Gezählt werden nur die fünf Rüstungsplätze (HEAVY_HIT_ARMOR_SLOTS): Schilde haben Block als eigene
 * Identität, Schmuck mit Ausweich-/Ward-Wert ist keine Rüstung. Mischrüstung summiert je Teil bis HEAVY_HIT_DAMPING_MAX.
 *
 * Nur mit Nahkampf- oder Fernkampfwaffe (Chef 05.12.: „Magier bleiben, wie sie sind“): Ein Magier in Platte bleibt bit-gleich.
 *
 * claude:2026-12-05T14:47:33+01:00 — Nicht zusammen mit einem Schild (Nebenhand mit `blockChance`): Der Block (−85 % auf bis zu 50 % der
 * Treffer) ist schon die Schild-Antwort auf schwere Treffer. Beides gestapelt trug in der Messung das suffixlose Kapitel-20-Platten-
 * Loadout mit Kiteschild durch die Paragon-Wand E20 (paragon-corridor.test.ts §3); ohne Schild-Stapel bleibt diese Referenz bit-gleich.
 * Die Wuchtdämpfung ist damit das Gegenstück zum Block für Zweihänder und Schützen.
 */
export interface HeavyHitDamping {
  /** Getragene Plattenteile auf den Rüstungsplätzen (0–5). */
  plate: number;
  /** Getragene Lederteile auf den Rüstungsplätzen (0–5). */
  leather: number;
  /** claude:2026-12-05T14:47:33+01:00 — Ein Schild in der Nebenhand (Block) schließt die Wuchtdämpfung aus. */
  shield: boolean;
  /** Dämpfungsanteil 0..HEAVY_HIT_DAMPING_MAX; 0 = keine Wirkung (Magie, Stoff, ohne Rüstung). */
  damping: number;
  /** Schwelle als Anteil der max. LP (HEAVY_HIT_THRESHOLD). */
  threshold: number;
}

/** Zählt Platten- und Lederteile auf den Rüstungsplätzen. */
export function heavyHitArmorCounts(state: GameState, content: ContentDB): { plate: number; leather: number } {
  let plate = 0;
  let leather = 0;
  const eq = state.character.equipment;
  for (const slot of HEAVY_HIT_ARMOR_SLOTS) {
    const id = eq[slot];
    const item = id ? content.items[id] : undefined;
    if (!item) continue;
    if (item.armorRating) plate++;
    else if (item.evasionRating) leather++;
  }
  return { plate, leather };
}

/** Dämpfungsanteil aus Teilzahlen (Formel ohne Stil-Prüfung; für Anzeige und Tests). */
export function heavyHitDampingFromCounts(plate: number, leather: number): number {
  const raw = plate * HEAVY_HIT_DAMPING_PER_PLATE + leather * HEAVY_HIT_DAMPING_PER_LEATHER;
  return Math.max(0, Math.min(HEAVY_HIT_DAMPING_MAX, raw));
}

/** claude:2026-12-05T14:47:33+01:00 — Trägt der Spieler einen Schild (Nebenhand-Teil mit Block-Chance)? */
export function heavyHitShieldEquipped(state: GameState, content: ContentDB): boolean {
  const id = state.character.equipment.offhand;
  const item = id ? content.items[id] : undefined;
  return !!item && (item.blockChance ?? 0) > 0;
}

/**
 * Wuchtdämpfung des Spielers. `style` = Waffenstil aus computeStats (`stats.style`); Magie oder Schild ⇒ Dämpfung 0 (Teilzahlen
 * bleiben für die Anzeige gefüllt).
 */
export function heavyHitDamping(state: GameState, content: ContentDB, style: WeaponStyle): HeavyHitDamping {
  const { plate, leather } = heavyHitArmorCounts(state, content);
  const shield = heavyHitShieldEquipped(state, content);
  const damping = style === "magic" || shield ? 0 : heavyHitDampingFromCounts(plate, leather);
  return { plate, leather, shield, damping, threshold: HEAVY_HIT_THRESHOLD };
}

/**
 * Wendet die Dämpfung auf einen Einzeltreffer an: Teil über `threshold × maxHp` × (1 − damping). Treffer bis zur Schwelle und
 * Dämpfung 0 geben den Eingangswert unverändert zurück (bit-gleich).
 */
export function dampHeavyHit(damage: number, maxHp: number, damping: number, threshold: number = HEAVY_HIT_THRESHOLD): number {
  if (!(damping > 0) || !(maxHp > 0)) return damage;
  const limit = threshold * maxHp;
  if (!(damage > limit)) return damage;
  return limit + (damage - limit) * (1 - damping);
}
