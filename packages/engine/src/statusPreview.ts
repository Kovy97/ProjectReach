import type { ContentDB, GameState, StatusEffect, StatusType } from "@hearthforge/shared";
import {
  BOSS_FROST_SLOW_MULT,
  BURN_VULNERABILITY,
  FROST_FREEZE_STACKS,
  FROST_SLOW,
  POISON_MAX_STACKS,
  POISON_REGEN_MULT,
  SHOCK_DELAY_CAP_MS,
  SHOCK_DELAY_MS,
  TICK_MS,
  VOID_WEAKEN,
  WIS_FROST_EXTRA_STACK_RESIST,
} from "@hearthforge/shared";
import { computeStats } from "./character";
import {
  burnVulnMult,
  combatMods,
  combatMonsterView,
  enemyDotCtx,
  enemyDotRate,
  enemyDotShares, // claude:2026-12-05T10:49:22+01:00 — 1.5 P7 (E9)
  fightingRunBoss,
  collectSpecialEffects,
  poisonStacksOf,
} from "./combat";
import { petCombatAbility } from "./pets";
import { talentDamageMult } from "./prestige-effects";

// claude:2026-12-05T08:27:15+01:00 — Update 1.5 P1: Status-Tooltips im Kampf. Reine Vorschau (rein lesend, kein RNG, keine Mutation)
// auf die Zahlen, die `combatStep` für einen aktiven Statuseffekt tatsächlich verwendet. Die DoT-Rate kommt aus derselben
// Engine-Funktion wie der Tick (`enemyDotCtx` + `enemyDotRate`, Spielerseite: dieselbe Formel wie `tickPlayerEffects`), nie
// aus einer Nachbildung im Renderer.

export type StatusSide = "player" | "enemy";

/** Anzeige-Werte eines aktiven Statuseffekts (alle Zahlen stammen aus den Engine-Formeln des Ticks). */
export interface StatusPreview {
  side: StatusSide;
  type: StatusType;
  remainingMs: number;
  /** Länge eines Engine-Ticks; der Schaden fällt je Tick (`perTick`), die Log-Zeile erscheint einmal je Sekunde. */
  tickMs: number;
  /** Tatsächlicher Schaden je Sekunde (alle Faktoren, bei der Spielerseite vor dem Ward-Abzug); null bei Nicht-Schadenseffekten. */
  perSec: number | null;
  perTick: number | null;
  /** Gesamtschaden bis zum Ablauf bei unveränderten Faktoren (Ticks bis zum Ablauf × perTick). */
  totalRemaining: number | null;
  /** Anzahl der noch folgenden Schadens-Ticks. */
  ticksLeft: number;
  /** Aktuelle Stapel (Gift immer ≥ 1; Blutung nur mit Offene-Wunden-Set; sonst 1). */
  stacks: number;
  /** Stapel-Deckel; null, wenn der Effekt nicht stapelt. */
  maxStacks: number | null;
  /** Spielerseite: aktueller Ward-Pool, der Status-Schaden zuerst aufnimmt (0 = keiner). */
  wardPool: number;
  /** Gegnerseite: Status gegen Ward-Gegner (STATUS_VS_WARD_MULT), 1 = nicht aktiv. */
  vsWardMult: number;
  /** Brand: Mehrschaden des Ziels aus allen Quellen (BURN_VULNERABILITY), sonst null. */
  vulnPct: number | null;
  /** Frost: Verlangsamung der Angriffe in Prozent (0..1), sonst null. */
  slowPct: number | null;
  /** Frost: Zähler bis zum Einfrieren. */
  freeze: { count: number; max: number; frozen: boolean } | null;
  /** Schock: Verzögerung je Anwendung, Ketten-Deckel und bisher aufgelaufene Verzögerung (ms). */
  shock: { delayMs: number; capMs: number; accruedMs: number } | null;
  /** Entzug: Schadensminderung des Ziels (0..1), sonst null. */
  weakenPct: number | null;
  /** Gift: Faktor auf Regeneration und Lebensraub des Ziels, sonst null. */
  regenMult: number | null;
  /**
   * claude:2026-12-05T10:49:22+01:00 — 1.5 P7 (E9): Gegnerseite: Anteil deines Begleiters an diesem Status (eigene Rate, Dauer und Gift-Stapel;
   * in `perSec`/`totalRemaining` schon enthalten), sonst null.
   */
  pet: { perSec: number; remainingMs: number; stacks: number } | null;
}

function base(side: StatusSide, e: StatusEffect): StatusPreview {
  return {
    side,
    type: e.type,
    remainingMs: Math.max(0, e.remainingMs),
    tickMs: TICK_MS,
    perSec: null,
    perTick: null,
    totalRemaining: null,
    ticksLeft: Math.max(0, Math.ceil(Math.max(0, e.remainingMs) / TICK_MS)),
    stacks: 1,
    maxStacks: null,
    wardPool: 0,
    vsWardMult: 1,
    vulnPct: null,
    slowPct: null,
    freeze: null,
    shock: null,
    weakenPct: null,
    regenMult: null,
    pet: null, // claude:2026-12-05T10:49:22+01:00 — 1.5 P7
  };
}

function withDamage(p: StatusPreview, perSec: number): void {
  p.perSec = perSec;
  p.perTick = perSec * (TICK_MS / 1000);
  p.totalRemaining = p.perTick * p.ticksLeft;
}

/**
 * Vorschau eines aktiven Statuseffekts (`effect` = ein Eintrag aus `combat.enemyEffects` bzw. `combat.playerEffects`).
 * Gegnerseite: Rate = `enemyDotRate` mit dem Kontext des Ticks (Glut, Gift-Stapel, Begleiter, gutter/Narbenbuch, Status gegen
 * Ward, Set/Raid) — dieselben Faktoren und dieselbe Reihenfolge wie `tickEnemyEffects`. Spielerseite: Magnitude × Gift-Stapel ×
 * Glut (`tickPlayerEffects`); der Ward-Pool nimmt den Schaden zuerst auf (`wardPool`).
 */
export function previewStatusEffect(state: GameState, content: ContentDB, side: StatusSide, effect: StatusEffect): StatusPreview {
  const cs = state.combat;
  const p = base(side, effect);
  const type = effect.type;
  if (side === "enemy") {
    const monster = combatMonsterView(state, content);
    const cm = combatMods(state, content);
    const fx = collectSpecialEffects(state, content);
    const ctx = enemyDotCtx(state, fx, monster, petCombatAbility(state, content)?.kind, talentDamageMult(state, content), cm);
    const rate = enemyDotRate(cs, ctx, effect);
    if (rate) {
      withDamage(p, rate.total);
      p.vsWardMult = ctx.statusVsWardMult;
    }
    // claude:2026-12-05T10:49:22+01:00 — 1.5 P7 (E9): mit Begleiter-Anteil laufen beide Anteile verschieden lange; der Gesamtrest ist die Summe
    // je Anteil (Rate × eigene Ticks), die Stapel sind die eigenen (sonst die des Begleiters, wenn er den Status allein trägt).
    const shares = enemyDotShares(cs, ctx, effect);
    if (shares.pet) {
      const ticks = (ms: number) => Math.max(0, Math.ceil(Math.max(0, ms) / TICK_MS));
      p.totalRemaining =
        (shares.own ? shares.own.total * (TICK_MS / 1000) * ticks(shares.own.remainingMs) : 0) +
        shares.pet.total * (TICK_MS / 1000) * ticks(shares.pet.remainingMs);
      p.pet = { perSec: shares.pet.total, remainingMs: shares.pet.remainingMs, stacks: shares.pet.stacks };
    }
    if (type === "poison") {
      p.stacks = shares.pet && !shares.own ? shares.pet.stacks : ctx.poisonStacks;
      p.maxStacks = cm.poisonMaxStacks;
      p.regenMult = POISON_REGEN_MULT;
    } else if (type === "bleed" && cm.bleedMaxStacks > 0) {
      p.stacks = Math.max(1, cs.effectCounters?.bleedStacks ?? 0);
      p.maxStacks = cm.bleedMaxStacks;
    }
    const ec = cs.elemental?.enemy;
    if (type === "frost") {
      p.slowPct = FROST_SLOW * (fightingRunBoss(state, content) ? BOSS_FROST_SLOW_MULT : 1);
      p.freeze = { count: ec?.frostStacks ?? 0, max: FROST_FREEZE_STACKS, frozen: ec?.frozen ?? false };
    } else if (type === "shock") {
      p.shock = { delayMs: SHOCK_DELAY_MS, capMs: SHOCK_DELAY_CAP_MS, accruedMs: ec?.shockDelayMs ?? 0 };
    }
  } else {
    const vuln = burnVulnMult(cs.playerEffects);
    if (type === "poison" || type === "burn" || type === "bleed") {
      const stacks = type === "poison" ? poisonStacksOf(cs, "player") : 1;
      withDamage(p, effect.magnitude * stacks * vuln);
      p.wardPool = Math.max(0, state.character.ward);
      if (type === "poison") {
        p.stacks = stacks;
        p.maxStacks = POISON_MAX_STACKS;
        p.regenMult = POISON_REGEN_MULT;
      }
    }
    const ec = cs.elemental?.player;
    if (type === "frost" || type === "shock") {
      const resist = Math.min(1, Math.max(0, computeStats(state, content).statusResist));
      if (type === "frost") {
        p.slowPct = FROST_SLOW;
        p.freeze = {
          count: ec?.frostStacks ?? 0,
          max: FROST_FREEZE_STACKS + (resist >= WIS_FROST_EXTRA_STACK_RESIST ? 1 : 0),
          frozen: ec?.frozen ?? false,
        };
      } else {
        const scale = 1 - resist;
        p.shock = { delayMs: Math.round(SHOCK_DELAY_MS * scale), capMs: Math.round(SHOCK_DELAY_CAP_MS * scale), accruedMs: ec?.shockDelayMs ?? 0 };
      }
    }
  }
  if (type === "burn") p.vulnPct = BURN_VULNERABILITY;
  else if (type === "void") p.weakenPct = VOID_WEAKEN;
  return p;
}

/** Vorschau aller Effekte einer Seite in Listenreihenfolge (Konvenienz; baut den Kontext je Effekt neu auf). */
export function previewStatusEffects(state: GameState, content: ContentDB, side: StatusSide): StatusPreview[] {
  const list = side === "enemy" ? state.combat.enemyEffects : state.combat.playerEffects;
  return list.map((e) => previewStatusEffect(state, content, side, e));
}
