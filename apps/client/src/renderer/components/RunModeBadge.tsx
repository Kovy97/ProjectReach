import { HARDMODE_DAMAGE_MULT, HARDMODE_HP_MULT, HARDMODE_RARE_DROP_MULT, HARDMODE_SCARS_MULT } from "@hearthforge/shared";
import { isAshbound, isHardmode } from "@hearthforge/engine";
import { tupleEquals, useGameSelector } from "../game/GameContext";
import { useI18n } from "../i18n";
import { formatPct1 } from "../util/format";
import { runBadgeInfo } from "../util/hardmodeView";
import type { RunBadgeInfo } from "../util/hardmodeView";
import { useGameState } from "../game/GameContext";
import { HoverTip } from "./CitadelTip";
import "../styles/hardmode.css";

// claude:2026-12-05T10:50:00+01:00 — Update 1.5 (Hardmode H2): Abzeichen für den laufenden Durchgang (Schwerer Modus / Aschegebunden) mit Citadel-Tooltip.
// Zeigt nichts im Normalmodus ohne Aschegebunden. Sitzt an der Kopfleiste, am Charakterbogen und klein im Kampf.

function fill(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return out;
}

/** Reine Darstellung (ohne Spielzustand), damit Moduswahl und Historie dieselben Chips nutzen können. */
export function RunModeBadgeView({ info, size = "md", className }: { info: RunBadgeInfo; size?: "sm" | "md"; className?: string }): JSX.Element {
  const { t } = useI18n();
  const tip = (
    <>
      {info.hard && (
        <>
          <span className="ct-tip-title">{t("hardmode.badge.hard")}</span>
          <span className="ct-tip-desc">
            {fill(t("hardmode.badge.hard.tip"), {
              hp: formatPct1(HARDMODE_HP_MULT - 1),
              dmg: formatPct1(HARDMODE_DAMAGE_MULT - 1),
              drop: formatPct1(HARDMODE_RARE_DROP_MULT - 1),
              scars: formatPct1(HARDMODE_SCARS_MULT - 1),
            })}
          </span>
        </>
      )}
      {info.ashbound && (
        <>
          <span className="ct-tip-title">{t("hardmode.badge.ashbound")}</span>
          <span className="ct-tip-desc">{t("hardmode.badge.ashbound.tip")}</span>
        </>
      )}
    </>
  );
  return (
    <HoverTip className={`run-badge-wrap run-badge-wrap--${size}${className ? ` ${className}` : ""}`} content={tip}>
      {info.hard && <span className="run-badge run-badge--hard">{t("hardmode.badge.hard")}</span>}
      {info.ashbound && <span className="run-badge run-badge--ashbound">{t("hardmode.badge.ashbound")}</span>}
    </HoverTip>
  );
}

/** Abzeichen des laufenden Durchgangs; null im Normalmodus ohne Aschegebunden. */
export function RunModeBadge({ size = "md", className }: { size?: "sm" | "md"; className?: string }): JSX.Element | null {
  // Selector statt `useGameState`: rendert nur bei einer Änderung des Modus neu (der Modus wechselt nie mitten im Durchgang).
  const [hard, ashbound] = useGameSelector((s) => [isHardmode(s), isAshbound(s)] as const, tupleEquals);
  if (!hard && !ashbound) return null;
  return <RunModeBadgeView info={{ hard, ashbound }} size={size} className={className} />;
}

/** Hinweiszeile im Hardmode (Gegnerauswahl, Bestiarium): „Gegner stärker, Eigenschaften möglich“. Rendert nichts im Normalmodus. */
export function HardModeNote({ className }: { className?: string }): JSX.Element | null {
  const state = useGameState();
  const { t } = useI18n();
  if (!runBadgeInfo(state)?.hard) return null;
  return <p className={`hard-hint${className ? ` ${className}` : ""}`}>{t("hardmode.hint.select")}</p>;
}
