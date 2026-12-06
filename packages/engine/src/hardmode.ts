import type {
  GameState,
  HardAffixId,
  HardAffixRoll,
  MonsterDef,
  PrestigeForced,
  RngState,
  RunMode,
  StatusType,
} from "@hearthforge/shared";
import {
  HARD_AFFIX_ARMORED_DEFENSE_MULT,
  HARD_AFFIX_BOSS_TWO_FROM_LEVEL,
  HARD_AFFIX_CRUSHING_EVERY,
  HARD_AFFIX_CRUSHING_MULT,
  HARD_AFFIX_EXCLUSIVE_PAIRS,
  HARD_AFFIX_FRENZY_BELOW_HP_PCT,
  HARD_AFFIX_FRENZY_DAMAGE_MULT,
  HARD_AFFIX_INFLICT_CHANCE,
  HARD_AFFIX_INFLICT_DURATION_MS,
  HARD_AFFIX_INFLICT_MAGNITUDE_BASE,
  HARD_AFFIX_INFLICT_MAGNITUDE_PER_LEVEL,
  HARD_AFFIX_INFLICT_TYPE,
  HARD_AFFIX_NORMAL_CHANCE,
  HARD_AFFIX_PARAGON_TWO_EVERY,
  HARD_AFFIX_RAID_BOSS_COUNT,
  HARD_AFFIX_REGEN_PCT_PER_SEC,
  HARD_AFFIX_SECOND_CHANCE,
  HARD_AFFIX_SECOND_FROM_LEVEL,
  HARD_AFFIX_SWIFT_EVASION_MULT,
  HARD_AFFIX_SWIFT_INTERVAL_MULT,
  HARD_AFFIX_UNYIELDING_POOL,
  HARD_AFFIX_UNYIELDING_STATUSES,
  HARD_AFFIX_VAMPIRIC_HEAL_PCT,
  HARD_AFFIX_VEILED_SHIELD_PCT,
  HARDMODE_ACCURACY_MULT,
  HARDMODE_DAMAGE_MULT,
  HARDMODE_HP_MULT,
  HARDMODE_RAID_DAMAGE_MULT,
  HARDMODE_RAID_HP_MULT,
  HARDMODE_RARE_DROP_MAX_BASE_CHANCE,
  HARDMODE_RARE_DROP_MULT,
} from "@hearthforge/shared";
import { nextFloat, nextInt } from "./rng";

/**
 * claude:2026-12-05T09:16:45+01:00 — Hardmode (Update 1.5, Chef-Entscheid E5, design/1.5/hardmode-konzept.md § 2–3).
 *
 * Reines Modul ohne Abhängigkeit auf andere Engine-Module (nur shared + rng), damit combat/dungeon/elites/paragon/raid es ohne
 * Import-Zyklus nutzen. Es liefert:
 *  - die Grundskalierung (`hardmodeScaledMonster`: LP/Ward ×HARDMODE_HP_MULT, Schaden ×HARDMODE_DAMAGE_MULT, Treffsicherheit ×HARDMODE_ACCURACY_MULT;
 *    claude:2026-12-05T12:19:26+01:00 — im Raid eigene Faktoren HARDMODE_RAID_*, s. `HardScaleScope`) als synthetische Instanz
 *    nach dem Muster `eliteScaledMonster`/`paragonScaledMonster` (Identität, XP, Gold und Beutetabelle bleiben);
 *  - den Eigenschaften-Wurf (`rollHardAffixes`) beim Begegnungsbeginn aus `state.rng`, AUSSCHLIESSLICH im Hardmode — im Normalmodus
 *    zieht keine Funktion dieses Moduls RNG, der Normalmodus bleibt bit-gleich;
 *  - die Wirkung der Eigenschaften auf die Gegner-Werte (`applyHardAffixStats`) und die Kampf-Hilfen für die Eigenschaften, die im
 *    Kampf greifen (Vampirisch, Wuchtig, Element-Treffer, Verhüllt);
 *  - die Beute-Regel (`hardmodeDropMult`/`hardmodeDropChance`: ×1,5 auf Würfe mit Grundchance ≤ 5 %).
 * Die effektive Gegner-Instanz des laufenden Kampfs baut combat.ts `effectiveCombatMonster` (Auflösung → Grundskalierung → Bossphase →
 * Eigenschaften); Listen und Vorschauen ohne laufenden Kampf nutzen `hardmodeMonsterPreview`.
 */

// ── Modus (claude:2026-12-05T09:16:45+01:00) ────────────────────────────────────────────────────────────────────────────────────────

/** Modus des laufenden Durchgangs (fehlt/unbekannt = normal). */
export function runModeOf(state: GameState): RunMode {
  return state.prestige?.runMode === "hard" ? "hard" : "normal";
}

/** Läuft der Durchgang im Hardmode? */
export function isHardmode(state: GameState): boolean {
  return state.prestige?.runMode === "hard";
}

/** Ist der Durchgang aschegebunden (jeder Tod erzwingt den Aschesturz)? */
export function isAshbound(state: GameState): boolean {
  return state.prestige?.ashbound === true;
}

/**
 * Steht ein erzwungener Aschesturz aus (Aschegebunden, Konzept § 4)? Liefert den auslösenden Tod (Gegner, Ort) oder null. Solange er
 * aussteht, ruht jeder Fortschritt (tick.ts), und `ascend` läuft ohne die Voraussetzungen 4×99/Kapitel 21. Rein lesend.
 */
export function prestigeForcedPending(state: GameState): PrestigeForced | null {
  return state.prestige?.forced ?? null;
}

// ── Grundskalierung (claude:2026-12-05T09:16:45+01:00) ──────────────────────────────────────────────────────────────────────────────

/**
 * claude:2026-12-05T12:19:26+01:00 — Geltungsbereich der Hardmode-Grundskalierung (balance-hardmode.md § 4.3, H5–H7):
 *  - `default`: alle Kampfgegner außerhalb des Raids (Zonen, Slayer, Elite, Dungeons, Paragon-Turm): HARDMODE_HP_MULT/HARDMODE_DAMAGE_MULT;
 *  - `raid`: Gegner eines laufenden Raid-Kampfs (Instanz aus `raidCombatMonster`, schon nach Raid-Stufe skaliert):
 *    HARDMODE_RAID_HP_MULT/HARDMODE_RAID_DAMAGE_MULT, und der Raum-Boss würfelt genau HARD_AFFIX_RAID_BOSS_COUNT Eigenschaften.
 * Treffsicherheit ist in beiden Bereichen HARDMODE_ACCURACY_MULT.
 */
export type HardScaleScope = "default" | "raid";

/**
 * Hardmode-Instanz eines (bereits aufgelösten, ggf. Elite-/Paragon-/Raid-skalierten) Gegners: LP und Ward-Kapazität ×HARDMODE_HP_MULT,
 * Schaden ×HARDMODE_DAMAGE_MULT, Treffsicherheit ×HARDMODE_ACCURACY_MULT. Alles andere (id, Stufe, Rüstung, Ausweichen, Takt, Regen,
 * Status, XP, Gold, Beute) bleibt. Rein, kein RNG.
 * claude:2026-12-05T12:19:26+01:00 — `scope` „raid“ (H6): LP/Ward ×HARDMODE_RAID_HP_MULT, Schaden ×HARDMODE_RAID_DAMAGE_MULT statt der globalen Faktoren.
 */
export function hardmodeScaledMonster(base: MonsterDef, scope: HardScaleScope = "default"): MonsterDef {
  const hpMult = scope === "raid" ? HARDMODE_RAID_HP_MULT : HARDMODE_HP_MULT;
  const damageMult = scope === "raid" ? HARDMODE_RAID_DAMAGE_MULT : HARDMODE_DAMAGE_MULT;
  const scaled: MonsterDef = {
    ...base,
    maxHp: Math.max(1, Math.round(base.maxHp * hpMult)),
    damage: base.damage * damageMult,
    accuracy: base.accuracy * HARDMODE_ACCURACY_MULT,
  };
  if (base.wardCapacity) scaled.wardCapacity = Math.round(base.wardCapacity * hpMult);
  return scaled;
}

/**
 * Anzeige ohne laufenden Kampf (Auswahlkarte, Bestiarium, Turm-Vorschau, Prognosen im Renderer): im Hardmode die Grundskalierung,
 * sonst der Gegner unverändert (dieselbe Referenz). Eigenschaften werden erst beim Begegnungsbeginn gewürfelt.
 * claude:2026-12-05T12:19:26+01:00 — `scope` „raid“ für eine Raid-Instanz (z. B. aus `raidCombatMonster`): dieselben Raid-Faktoren wie im Kampf (H6).
 * Für den LAUFENDEN Kampf ist `effectiveCombatMonster` die Quelle (wählt den Bereich selbst).
 */
export function hardmodeMonsterPreview(state: GameState, base: MonsterDef, scope: HardScaleScope = "default"): MonsterDef {
  return isHardmode(state) ? hardmodeScaledMonster(base, scope) : base;
}

// ── Eigenschaften: Wurf (claude:2026-12-05T09:16:45+01:00) ──────────────────────────────────────────────────────────────────────────

/**
 * Art der Begegnung für die Häufigkeit (Konzept § 2): `normal` (Zonen, Slayer, Dungeon-/Raid-Wellen), `boss` (Elite, letzte
 * Dungeon-Welle, Raid-Raum-Boss), `paragon` (Turm-Etage; `floor` nötig).
 */
export type HardEncounterKind = "normal" | "boss" | "paragon";

/** Die Tabellenzeilen des Konzepts (Brennend/Giftig/Frostig = eine Zeile `element`). */
type HardAffixRow = Exclude<HardAffixId, "burning" | "venomous" | "frosty"> | "element";
const HARD_AFFIX_ROWS: readonly HardAffixRow[] = [
  "vampiric",
  "regenerating",
  "armored",
  "swift",
  "frenzied",
  "crushing",
  "element",
  "veiled",
  "unyielding",
];
const ELEMENT_AFFIXES = ["burning", "venomous", "frosty"] as const;

/**
 * claude:2026-12-05T16:14:57+01:00 — E-F2-1 Option d, Teil c (design/1.5/balance-endstand-hard.md § 4.3/§ 4.4 Variante H/§ 9): Raid-Raum-Bosse würfeln keine
 * Erhaltungs-Zeile. Alle 30 Raid-Patts der F2-Messung saßen an einem Raum-Boss mit Regenerierend oder Vampirisch (Kampfdauer mehrere Minuten,
 * prozentuale Heilung kippt ab ~5 min ins Patt). Die Boss-Eigenschaft bleibt (HARD_AFFIX_RAID_BOSS_COUNT), nur aus den übrigen Zeilen.
 * Raid-Wellen, Elite-, Dungeon- und Turm-Bosse sind nicht betroffen.
 */
const RAID_BOSS_EXCLUDED_ROWS: ReadonlySet<HardAffixRow> = new Set<HardAffixRow>(["regenerating", "vampiric"]);

/**
 * claude:2026-12-05T10:17:08+01:00 — Darf die Zeile neben den schon gewürfelten stehen (HARD_AFFIX_EXCLUSIVE_PAIRS: höchstens eine Erhaltungs-Eigenschaft, Flink
 * nie mit Vampirisch)? Die Element-Zeile ist in keinem Paar.
 */
function rowCompatible(row: HardAffixRow, taken: ReadonlySet<HardAffixRow>): boolean {
  for (const [a, b] of HARD_AFFIX_EXCLUSIVE_PAIRS) {
    if ((row === a && taken.has(b as HardAffixRow)) || (row === b && taken.has(a as HardAffixRow))) return false;
  }
  return true;
}

function isElementAffix(id: HardAffixId): id is (typeof ELEMENT_AFFIXES)[number] {
  return id === "burning" || id === "venomous" || id === "frosty";
}

/** Statusarten, die der Gegner (einschließlich aller Bossphasen) bei Treffer schon selbst anwendet. */
function ownInflictTypes(m: MonsterDef): Set<StatusType> {
  const out = new Set<StatusType>();
  if (m.inflict) out.add(m.inflict.type);
  for (const ph of m.phases ?? []) if (ph.inflict) out.add(ph.inflict.type);
  return out;
}

/** Element-Eigenschaften, die dieser Gegner tragen darf (nicht die Statusart, die er schon selbst zufügt). */
function elementCandidates(m: MonsterDef): Array<(typeof ELEMENT_AFFIXES)[number]> {
  const own = ownInflictTypes(m);
  return ELEMENT_AFFIXES.filter((id) => !own.has(HARD_AFFIX_INFLICT_TYPE[id]));
}

/** Statusarten des Spielers, gegen die der Gegner noch nicht immun ist („Unbeirrbar“). */
function unyieldingCandidates(m: MonsterDef): StatusType[] {
  const resist = new Set(m.resist ?? []);
  return HARD_AFFIX_UNYIELDING_POOL.filter((t) => !resist.has(t));
}

/**
 * Darf die Zeile auf diesem Gegner erscheinen? Konzept-Ausschlüsse: Verhüllt nicht auf Gegnern mit Ward, Unbeirrbar nur mit noch offenen
 * Statusarten. Technisch nötige Ausschlüsse (sonst wirkungslos oder im Widerspruch zu einer Regel): Gepanzert nicht ohne Rüstung,
 * Rasend nicht auf Gegnern mit eigener Wut oder Bossphasen (Phasen-Gegner haben keine Wut, Raid-Spec § 3 Regel 6), Wuchtig nicht, wenn
 * eine Bossphase schon „jeder n-te Angriff“ trägt (gemeinsamer Zähler), Element nur mit einer Statusart, die der Gegner nicht schon zufügt.
 */
function rowEligible(row: HardAffixRow, m: MonsterDef): boolean {
  switch (row) {
    case "armored":
      return m.defense > 0;
    case "frenzied":
      return !m.enrage && !(m.phases && m.phases.length > 0);
    case "crushing":
      return !(m.phases ?? []).some((ph) => !!ph.everyNth);
    case "element":
      return elementCandidates(m).length > 0;
    case "veiled":
      return !((m.wardCapacity ?? 0) > 0);
    case "unyielding":
      return unyieldingCandidates(m).length > 0;
    default:
      return true;
  }
}

/**
 * Zahl der Eigenschaften (Konzept § 2). `normal` zieht 1–2 Würfe, `boss`/`paragon` keinen.
 * claude:2026-12-05T12:19:26+01:00 — H7: ein Raid-Raum-Boss (`boss` im Bereich `raid`) trägt genau HARD_AFFIX_RAID_BOSS_COUNT, unabhängig von der Stufe
 * (HARD_AFFIX_BOSS_TWO_FROM_LEVEL gilt nicht im Raid). Kein zusätzlicher RNG-Zug.
 */
function rollAffixCount(rng: RngState, m: MonsterDef, kind: HardEncounterKind, floor: number | undefined, scope: HardScaleScope): number {
  if (kind === "paragon") {
    const f = Math.max(1, Math.floor(floor ?? 1));
    return f % HARD_AFFIX_PARAGON_TWO_EVERY === 0 ? 2 : 1;
  }
  if (kind === "boss") {
    if (scope === "raid") return HARD_AFFIX_RAID_BOSS_COUNT;
    return m.level >= HARD_AFFIX_BOSS_TWO_FROM_LEVEL ? 2 : 1;
  }
  if (!(nextFloat(rng) < HARD_AFFIX_NORMAL_CHANCE)) return 0;
  if (m.level >= HARD_AFFIX_SECOND_FROM_LEVEL && nextFloat(rng) < HARD_AFFIX_SECOND_CHANCE) return 2;
  return 1;
}

/**
 * Würfelt die Eigenschaften eines Hardmode-Gegners (`m` = Hardmode-Instanz ohne Bossphase). Deterministisch aus `rng`: Anzahl nach
 * Begegnungsart, dann je Eigenschaft eine gleichverteilte Zeile aus den noch erlaubten (keine doppelt), bei der Element-Zeile eine der
 * erlaubten Statusarten, bei Unbeirrbar bis zu HARD_AFFIX_UNYIELDING_STATUSES noch offene Statusarten (ohne Zurücklegen). Bleibt keine
 * Zeile übrig, endet der Wurf früher. Wird nur im Hardmode aufgerufen (`beginHardEncounter`).
 * claude:2026-12-05T12:19:26+01:00 — `scope` „raid“: Raid-Raum-Boss mit genau HARD_AFFIX_RAID_BOSS_COUNT Eigenschaften (H7); sonst wie `default`.
 * claude:2026-12-05T16:14:57+01:00 — E-F2-1 c: der Raid-Raum-Boss würfelt dabei nie Regenerierend oder Vampirisch (RAID_BOSS_EXCLUDED_ROWS).
 */
export function rollHardAffixes(
  rng: RngState,
  m: MonsterDef,
  kind: HardEncounterKind,
  floor?: number,
  scope: HardScaleScope = "default",
): HardAffixRoll[] {
  const count = rollAffixCount(rng, m, kind, floor, scope);
  const out: HardAffixRoll[] = [];
  const taken = new Set<HardAffixRow>();
  // claude:2026-12-05T16:14:57+01:00 — E-F2-1 c: nur der Raid-Raum-Boss verliert die Erhaltungs-Zeilen; jede andere Begegnung filtert exakt wie vorher (gleiche Zeilen, gleiche RNG-Folge).
  const raidBoss = kind === "boss" && scope === "raid";
  for (let i = 0; i < count; i++) {
    const rows = HARD_AFFIX_ROWS.filter(
      (r) => !taken.has(r) && rowEligible(r, m) && rowCompatible(r, taken) && !(raidBoss && RAID_BOSS_EXCLUDED_ROWS.has(r)),
    ); // claude:2026-12-05T10:17:08+01:00 — Ausschluss-Paare
    if (rows.length === 0) break;
    const row = rows[nextInt(rng, 0, rows.length - 1)]!;
    taken.add(row);
    if (row === "element") {
      const cands = elementCandidates(m);
      out.push({ id: cands[nextInt(rng, 0, cands.length - 1)]! });
    } else if (row === "unyielding") {
      const pool = unyieldingCandidates(m);
      const statuses: StatusType[] = [];
      while (statuses.length < HARD_AFFIX_UNYIELDING_STATUSES && pool.length > 0) {
        statuses.push(pool.splice(nextInt(rng, 0, pool.length - 1), 1)[0]!);
      }
      out.push({ id: "unyielding", statuses });
    } else {
      out.push({ id: row });
    }
  }
  return out;
}

// ── Eigenschaften: Wirkung (claude:2026-12-05T09:16:45+01:00) ───────────────────────────────────────────────────────────────────────

function hasAffix(affixes: readonly HardAffixRoll[] | undefined, id: HardAffixId): boolean {
  return !!affixes && affixes.some((a) => a.id === id);
}

/**
 * Gegner-Werte mit den Eigenschaften, die Werte ändern (Regenerierend, Gepanzert, Flink, Rasend, Unbeirrbar). Wird NACH der Bossphase
 * angewandt (Phasen ersetzen Rüstung/Regen/Immunitäten absolut; die Eigenschaft gilt in jeder Phase). Ohne wert-ändernde Eigenschaft
 * dieselbe Referenz. Rein, kein RNG.
 */
export function applyHardAffixStats(m: MonsterDef, affixes: readonly HardAffixRoll[] | undefined): MonsterDef {
  if (!affixes || affixes.length === 0) return m;
  let out: MonsterDef | null = null;
  const edit = (): MonsterDef => (out ??= { ...m });
  for (const a of affixes) {
    switch (a.id) {
      case "regenerating":
        edit().regen = (m.regen ?? 0) + HARD_AFFIX_REGEN_PCT_PER_SEC * m.maxHp;
        break;
      case "armored":
        edit().defense = Math.round(m.defense * HARD_AFFIX_ARMORED_DEFENSE_MULT);
        break;
      case "swift":
        edit().evasion = Math.round(m.evasion * HARD_AFFIX_SWIFT_EVASION_MULT);
        edit().attackIntervalMs = m.attackIntervalMs * HARD_AFFIX_SWIFT_INTERVAL_MULT;
        break;
      case "frenzied":
        if (!m.enrage && !(m.phases && m.phases.length > 0)) {
          edit().enrage = { belowHpPct: HARD_AFFIX_FRENZY_BELOW_HP_PCT, damageMult: HARD_AFFIX_FRENZY_DAMAGE_MULT };
        }
        break;
      case "unyielding": {
        const add = (a.statuses ?? []).filter((t) => !(m.resist ?? []).includes(t));
        if (add.length > 0) edit().resist = [...(m.resist ?? []), ...add];
        break;
      }
      default:
        break;
    }
  }
  return out ?? m;
}

/** Status-Treffer der Element-Eigenschaft (Brennend/Giftig/Frostig) mit Stärke nach Gegnerstufe; null ohne Element-Eigenschaft. */
export function hardAffixInflict(
  m: MonsterDef,
  affixes: readonly HardAffixRoll[] | undefined,
): { type: StatusType; chance: number; magnitude: number; durationMs: number } | null {
  const a = affixes?.find((x) => isElementAffix(x.id));
  if (!a || !isElementAffix(a.id)) return null;
  const level = Number.isFinite(m.level) ? Math.max(0, m.level) : 0;
  return {
    type: HARD_AFFIX_INFLICT_TYPE[a.id],
    chance: HARD_AFFIX_INFLICT_CHANCE,
    magnitude: Math.round((HARD_AFFIX_INFLICT_MAGNITUDE_BASE + level * HARD_AFFIX_INFLICT_MAGNITUDE_PER_LEVEL) * 100) / 100,
    durationMs: HARD_AFFIX_INFLICT_DURATION_MS[a.id],
  };
}

/** Vampirisch: Heilanteil der max. LP je gelandetem Treffer (0 ohne). */
export function hardAffixHealPerHitPct(affixes: readonly HardAffixRoll[] | undefined): number {
  return hasAffix(affixes, "vampiric") ? HARD_AFFIX_VAMPIRIC_HEAL_PCT : 0;
}

/** Wuchtig: jeder n-te Angriff × mult; null ohne. */
export function hardAffixEveryNth(affixes: readonly HardAffixRoll[] | undefined): { n: number; mult: number } | null {
  return hasAffix(affixes, "crushing") ? { n: HARD_AFFIX_CRUSHING_EVERY, mult: HARD_AFFIX_CRUSHING_MULT } : null;
}

/** Verhüllt: Ward-Schild zu Begegnungsbeginn (gerundet, Anteil der max. LP der Hardmode-Instanz); 0 ohne. */
export function hardAffixVeiledShield(m: MonsterDef, affixes: readonly HardAffixRoll[] | undefined): number {
  return hasAffix(affixes, "veiled") ? Math.round(HARD_AFFIX_VEILED_SHIELD_PCT * m.maxHp) : 0;
}

/**
 * Beginn einer Begegnung (Kampfstart, Dungeon-/Raid-Welle, Respawn, Elite, Turm-Etage): Aufrufer haben `state.combat` schon auf den
 * neuen Gegner gestellt (`monsterId`, `enemyHp`, `enemyWard` mit den Werten von `base`). Im Normalmodus räumt die Funktion nur alte
 * Eigenschaften (ohne RNG; ein Normalmodus-Kampf trägt nie welche) und liefert null. Im Hardmode: Grundskalierung von `base`,
 * Eigenschaften würfeln (`state.rng`), `enemyHp`/`enemyWard` auf die Hardmode-Werte (+ Verhüllt-Schild), Wuchtig-Zähler auf 0;
 * Rückgabe = effektive Instanz ohne Bossphase (für overkillCarry/plaguebearer des Aufrufers).
 * claude:2026-12-05T12:19:26+01:00 — `scope` „raid“ (H6/H7): Aufrufer im laufenden Raid-Kampf (raid.ts Raumeintritt, combat.ts Wellenwechsel) übergeben ihn mit
 * der Raid-Instanz als `base`; Skalierung und Wurf entsprechen dann exakt dem, was `effectiveCombatMonster` im Raid zeigt.
 */
export function beginHardEncounter(
  state: GameState,
  base: MonsterDef | undefined,
  kind: HardEncounterKind,
  floor?: number,
  scope: HardScaleScope = "default",
): MonsterDef | null {
  const cs = state.combat;
  if (!isHardmode(state) || !base || cs.monsterId === null) {
    if (cs.hardAffixes !== undefined) delete cs.hardAffixes;
    if (cs.hardAttackCount !== undefined) delete cs.hardAttackCount;
    return null;
  }
  const scaled = hardmodeScaledMonster(base, scope);
  const affixes = rollHardAffixes(state.rng, scaled, kind, floor, scope);
  if (affixes.length > 0) cs.hardAffixes = affixes;
  else delete cs.hardAffixes;
  if (cs.hardAttackCount !== undefined) delete cs.hardAttackCount;
  cs.enemyHp = scaled.maxHp;
  cs.enemyWard = (scaled.wardCapacity ?? 0) + hardAffixVeiledShield(scaled, affixes);
  return applyHardAffixStats(scaled, affixes);
}

// ── Eigenschaften: Anzeige (claude:2026-12-05T09:16:45+01:00) ───────────────────────────────────────────────────────────────────────

/**
 * Eine Eigenschaft mit ihren Zahlen für Chips und Tooltips (Konzept § 2 „Anzeige“). Nur die zur Eigenschaft passenden Felder sind gesetzt:
 *  - vampiric: `healPct` (Anteil max. LP je Treffer), `amount` (LP je Treffer, 2 Nachkommastellen; claude:2026-12-06T11:27:59+01:00)
 *  - regenerating: `pctPerSec`, `amount` (LP je Sekunde, zusätzlich zur eigenen Regeneration; 2 Nachkommastellen)
 *  - armored: `mult` (Rüstung ×)
 *  - swift: `evasionMult`, `intervalMult`
 *  - frenzied: `belowHpPct`, `mult` (Schaden ×)
 *  - crushing: `every`, `mult`
 *  - burning/venomous/frosty: `inflict` (Statusart, Chance, Stärke je Sekunde, Dauer)
 *  - veiled: `shieldPct`, `amount` (Schild zu Begegnungsbeginn)
 *  - unyielding: `statuses` (zusätzliche Immunitäten)
 */
export interface HardAffixView {
  id: HardAffixId;
  healPct?: number;
  pctPerSec?: number;
  amount?: number;
  mult?: number;
  evasionMult?: number;
  intervalMult?: number;
  belowHpPct?: number;
  every?: number;
  shieldPct?: number;
  inflict?: { type: StatusType; chance: number; magnitude: number; durationMs: number };
  statuses?: StatusType[];
}

/** claude:2026-12-06T11:27:59+01:00 — Anzeige-Rundung auf 2 Nachkommastellen (Vampirisch/Regenerierend in `describeHardAffixes`). */
function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

/**
 * Anzeige-Werte der Eigenschaften `affixes` für die Hardmode-Instanz `m` (Grundskalierung ohne Phase und Eigenschaften, z. B. aus
 * `hardmodeScaledMonster`). Reihenfolge wie gewürfelt. Rein, kein RNG.
 */
export function describeHardAffixes(m: MonsterDef, affixes: readonly HardAffixRoll[] | undefined): HardAffixView[] {
  const out: HardAffixView[] = [];
  for (const a of affixes ?? []) {
    switch (a.id) {
      // claude:2026-12-06T11:27:59+01:00 — 1.5 Spieler-Test, Chef 06.12.: Vampirisch rundete auf ganze LP („(0)“ unter 167 LP), Regenerierend auf 0,1;
      // beide jetzt auf 2 Nachkommastellen (die Formatierung macht der Renderer).
      case "vampiric":
        out.push({ id: a.id, healPct: HARD_AFFIX_VAMPIRIC_HEAL_PCT, amount: round2(HARD_AFFIX_VAMPIRIC_HEAL_PCT * m.maxHp) });
        break;
      case "regenerating":
        out.push({ id: a.id, pctPerSec: HARD_AFFIX_REGEN_PCT_PER_SEC, amount: round2(HARD_AFFIX_REGEN_PCT_PER_SEC * m.maxHp) });
        break;
      case "armored":
        out.push({ id: a.id, mult: HARD_AFFIX_ARMORED_DEFENSE_MULT });
        break;
      case "swift":
        out.push({ id: a.id, evasionMult: HARD_AFFIX_SWIFT_EVASION_MULT, intervalMult: HARD_AFFIX_SWIFT_INTERVAL_MULT });
        break;
      case "frenzied":
        out.push({ id: a.id, belowHpPct: HARD_AFFIX_FRENZY_BELOW_HP_PCT, mult: HARD_AFFIX_FRENZY_DAMAGE_MULT });
        break;
      case "crushing":
        out.push({ id: a.id, every: HARD_AFFIX_CRUSHING_EVERY, mult: HARD_AFFIX_CRUSHING_MULT });
        break;
      case "veiled":
        out.push({ id: a.id, shieldPct: HARD_AFFIX_VEILED_SHIELD_PCT, amount: hardAffixVeiledShield(m, [a]) });
        break;
      case "unyielding":
        out.push({ id: a.id, statuses: [...(a.statuses ?? [])] });
        break;
      default: {
        const inflict = hardAffixInflict(m, [a]);
        if (inflict) out.push({ id: a.id, inflict });
      }
    }
  }
  return out;
}

// ── Beute (claude:2026-12-05T09:16:45+01:00) ────────────────────────────────────────────────────────────────────────────────────────

/**
 * Faktor auf einen Beute-Wurf (Konzept § 3): im Hardmode HARDMODE_RARE_DROP_MULT für Würfe mit GRUNDchance in (0, 5 %], sonst exakt 1
 * (Normalmodus: immer 1 ⇒ `x * 1 === x`, bit-gleich). Gilt für die Kampf-Beute (Kill-Tabelle, Dungeon-Truhe/-Abschluss, Turm-Truhe,
 * Raid-Wellen/-Nebenbeute/-Teil-Chance, Elite-Unikat/-Zusatzbeute); nicht für Begleiter-Drops und Sammel-/Handwerks-Würfe.
 */
export function hardmodeDropMult(state: GameState, baseChance: number): number {
  return isHardmode(state) && baseChance > 0 && baseChance <= HARDMODE_RARE_DROP_MAX_BASE_CHANCE ? HARDMODE_RARE_DROP_MULT : 1;
}

/** Effektive Grundchance eines Beute-Eintrags im aktuellen Modus (für die Beute-Anzeige, P3 `lootView.ts`), auf 1 gedeckelt. */
export function hardmodeDropChance(state: GameState, baseChance: number): number {
  const c = Number.isFinite(baseChance) ? Math.max(0, baseChance) : 0;
  return Math.min(1, c * hardmodeDropMult(state, c));
}
