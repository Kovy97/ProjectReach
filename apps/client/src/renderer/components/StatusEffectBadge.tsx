import { useRef, useState } from "react";
import { content } from "@hearthforge/content";
import { previewStatusEffect } from "@hearthforge/engine";
import type { StatusPreview, StatusSide } from "@hearthforge/engine";
import type { StatusEffect } from "@hearthforge/shared";
import { useGetGameState } from "../game/GameContext";
import { useI18n } from "../i18n";
import { renderEffectIcon } from "../statIcons";
import { formatNum, formatPct1, formatSeconds1, formatStat } from "../util/format";
import { CitadelTip } from "./CitadelTip";

// claude:2026-12-05T08:43:10+01:00 — Update 1.5 P1 (Spieler-Wunsch „Mouseover auf den Debuff des Gegners soll Details zeigen“): Status-Chip der
// Kampfszene mit Citadel-Tooltip. Alle Zahlen kommen aus `previewStatusEffect` (Engine, dieselben Faktoren wie der Tick); hier wird nur formatiert.
// Der Tooltip hängt per Portal an document.body (kein overflow-Clipping der Szene) und liest den Chip bei jedem Tick-Render neu aus: bleibt der Chip
// stehen, ändert sich nur der Text (feste Breite, tabellarische Ziffern), springt ein Nachbar-Chip nach, folgt der Tooltip.

function fill(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return out;
}

/** Bis zu 2 Nachkommastellen (Tick-Schaden kann unter 1 liegen), ohne Nullen-Schwanz, locale-abhängig. */
function fmtSmall(n: number): string {
  return formatNum(Math.round(n * 100) / 100);
}

function tipLines(p: StatusPreview, t: (key: string) => string): string[] {
  const lines: string[] = [];
  const pct = (f: number): string => formatPct1(f);
  if (p.perSec !== null && p.perTick !== null && p.totalRemaining !== null) {
    lines.push(fill(t("combat.fx.dps"), { perSec: fmtSmall(p.perSec), perTick: fmtSmall(p.perTick), ms: String(p.tickMs) }));
    lines.push(fill(t("combat.fx.total"), { total: formatStat(p.totalRemaining), seconds: formatSeconds1(p.remainingMs / 1000) }));
    if (p.vsWardMult > 1) lines.push(fill(t("combat.fx.vsWard"), { pct: pct(p.vsWardMult - 1) }));
    if (p.side === "player" && p.wardPool > 0) lines.push(fill(t("combat.fx.wardFirst"), { ward: formatStat(p.wardPool) }));
  }
  if (p.maxStacks !== null) lines.push(fill(t("combat.fx.stacks"), { n: String(p.stacks), max: String(p.maxStacks) }));
  if (p.vulnPct !== null) lines.push(fill(t("combat.fx.burnVuln"), { pct: pct(p.vulnPct) }));
  if (p.regenMult !== null) lines.push(fill(t("combat.fx.poisonSustain"), { pct: pct(1 - p.regenMult) }));
  if (p.slowPct !== null) lines.push(fill(t("combat.fx.slow"), { pct: pct(p.slowPct) }));
  if (p.freeze) {
    lines.push(
      p.freeze.frozen
        ? t("combat.tooltip.frostFrozen")
        : fill(t("combat.fx.freeze"), { max: String(p.freeze.max), n: String(p.freeze.count) }),
    );
  }
  if (p.shock) {
    lines.push(fill(t("combat.fx.shock"), { seconds: formatSeconds1(p.shock.delayMs / 1000), cap: formatSeconds1(p.shock.capMs / 1000) }));
    if (p.shock.accruedMs > 0) {
      lines.push(fill(t("combat.tooltip.shockDelay"), { seconds: formatSeconds1(p.shock.accruedMs / 1000), cap: formatSeconds1(p.shock.capMs / 1000) }));
    }
  }
  if (p.weakenPct !== null) lines.push(fill(t("combat.fx.weaken"), { pct: pct(p.weakenPct) }));
  // claude:2026-12-06T12:55:23+01:00 — Abschluss-Prüflauf 1.5, 06.12.: Restdauer-Zeile nur, wenn der Gesamtschaden-Satz sie nicht schon nennt (Frost u. a. ohne Schaden behalten sie).
  if (!(p.perSec !== null && p.perTick !== null && p.totalRemaining !== null)) {
    lines.push(fill(t("combat.fx.remaining"), { seconds: formatSeconds1(p.remainingMs / 1000) }));
  }
  return lines;
}

/**
 * Ein Status-Chip (Icon + Restsekunden) mit Hover-/Fokus-Tooltip. `side` sagt, auf wem der Effekt liegt
 * ("enemy" = vom Spieler verursacht, "player" = vom Gegner verursacht).
 */
export function StatusEffectBadge({ effect, side }: { effect: StatusEffect; side: StatusSide }): JSX.Element {
  const { t } = useI18n();
  const getState = useGetGameState();
  const ref = useRef<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);
  const state = open ? getState() : null;
  const rect = open && ref.current ? ref.current.getBoundingClientRect() : null;
  const preview = state ? previewStatusEffect(state, content, side, effect) : null;
  return (
    <span
      ref={ref}
      className="effect-badge effect-badge-tip"
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      {renderEffectIcon(effect.type)} {Math.ceil(effect.remainingMs / 1000)}s
      {preview && rect && (
        <CitadelTip rect={rect} className="status-tip">
          <span className="ct-tip-title">{t(`status.${effect.type}`)}</span>
          {tipLines(preview, t).map((line, i) => (
            <span key={i} className="ct-tip-desc">
              {line}
            </span>
          ))}
        </CitadelTip>
      )}
    </span>
  );
}
