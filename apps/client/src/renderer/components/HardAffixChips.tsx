import { useRef, useState } from "react";
import type { HardAffixView } from "@hearthforge/engine";
import { useI18n } from "../i18n";
import { formatNum, formatPct1, formatSeconds1, formatSmallStat } from "../util/format";
import { CitadelTip } from "./CitadelTip";
import "../styles/hardmode.css";

// claude:2026-12-05T10:45:00+01:00 — Update 1.5 (Hardmode H2): Eigenschafts-Chips am Gegner. Kein Namenspräfix (Grammatik in 7 Sprachen), sondern kleine Chips mit
// Citadel-Tooltip im Look der Status-Tooltips (`StatusEffectBadge`). Alle Zahlen liefert die Engine (`describeHardAffixes` → `HardAffixView`); hier wird nur formatiert.

// claude:2026-12-06T11:25:44+01:00 — 1.5 Spieler-Test: amount-Werte mit formatSmallStat (kein „(0)“ mehr).
function fill(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return out;
}

/** Beschreibungstext einer Eigenschaft mit den Anzeigezahlen der Engine. Exportiert für Tests. */
export function affixDescription(v: HardAffixView, t: (key: string) => string): string {
  const desc = t(`hardmode.affix.${v.id}.desc`);
  const pct = (f: number | undefined): string => formatPct1(f ?? 0);
  switch (v.id) {
    case "vampiric":
      return fill(desc, { pct: pct(v.healPct), amount: formatSmallStat(v.amount ?? 0) });
    case "regenerating":
      return fill(desc, { pct: pct(v.pctPerSec), amount: formatSmallStat(v.amount ?? 0) });
    case "armored":
      return fill(desc, { pct: pct((v.mult ?? 1) - 1) });
    case "swift":
      return fill(desc, { eva: pct((v.evasionMult ?? 1) - 1), spd: pct(1 - (v.intervalMult ?? 1)) });
    case "frenzied":
      return fill(desc, { pct: pct(v.belowHpPct), mult: pct((v.mult ?? 1) - 1) });
    case "crushing":
      return fill(desc, { n: String(v.every ?? 0), mult: formatNum(v.mult ?? 1) });
    case "veiled":
      return fill(desc, { pct: pct(v.shieldPct), amount: formatSmallStat(v.amount ?? 0) });
    case "unyielding":
      return fill(desc, { statuses: (v.statuses ?? []).map((s) => t(`status.${s}`)).join(", ") });
    default:
      return v.inflict
        ? fill(desc, {
            status: t(`status.${v.inflict.type}`),
            chance: pct(v.inflict.chance),
            seconds: formatSeconds1(v.inflict.durationMs / 1000),
          })
        : desc;
  }
}

function AffixChip({ view }: { view: HardAffixView }): JSX.Element {
  const { t } = useI18n();
  const ref = useRef<HTMLSpanElement | null>(null);
  const [open, setOpen] = useState(false);
  const rect = open && ref.current ? ref.current.getBoundingClientRect() : null;
  return (
    <span
      ref={ref}
      className={`hard-affix-chip hard-affix-chip--${view.id}`}
      tabIndex={0}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
    >
      <span className="hard-affix-rune" aria-hidden="true" />
      {t(`hardmode.affix.${view.id}`)}
      {rect && (
        <CitadelTip rect={rect} className="status-tip hard-affix-tip">
          <span className="ct-tip-title">{t(`hardmode.affix.${view.id}`)}</span>
          <span className="ct-tip-desc">{affixDescription(view, t)}</span>
          <span className="ct-tip-desc">{t("hardmode.affix.tipFoot")}</span>
        </CitadelTip>
      )}
    </span>
  );
}

/** Zeile mit den Eigenschafts-Chips des Gegners; rendert nichts, wenn er keine trägt. */
export function HardAffixChips({ views, className }: { views: readonly HardAffixView[]; className?: string }): JSX.Element | null {
  const { t } = useI18n();
  if (views.length === 0) return null;
  return (
    <div className={`hard-affix-row${className ? ` ${className}` : ""}`} role="list" aria-label={t("hardmode.affix.listLabel")}>
      {views.map((v) => (
        <span key={v.id} role="listitem">
          <AffixChip view={v} />
        </span>
      ))}
    </div>
  );
}
