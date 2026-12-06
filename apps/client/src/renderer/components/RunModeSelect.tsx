import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import {
  HARDMODE_ACCURACY_MULT,
  HARDMODE_DAMAGE_MULT,
  HARDMODE_HP_MULT,
  HARDMODE_RAID_DAMAGE_MULT, // claude:2026-12-05T14:15:53+01:00 — Raid-Skalierung in der Moduswahl nennen
  HARDMODE_RAID_HP_MULT,
  HARDMODE_RARE_DROP_MAX_BASE_CHANCE,
  HARDMODE_RARE_DROP_MULT,
  HARDMODE_SCARS_MULT,
  HARD_AFFIX_IDS,
  HARD_AFFIX_NORMAL_CHANCE,
} from "@hearthforge/shared";
import type { RunMode } from "@hearthforge/shared";
import { useI18n } from "../i18n";
import { getZoneBackground } from "../zoneBackgrounds";
import { effectiveFxLevel } from "../util/fxLevel";
import { formatPct1 } from "../util/format";
import { registerEscCloser } from "../util/escStack";
import type { RunModeChoice } from "../util/hardmodeView";
import "../styles/hardmode.css";

// claude:2026-12-05T11:30:00+01:00 — Update 1.5 (Hardmode H2, Konzept § 5): Moduswahl-Bildschirm. Zwei große Tafeln (Normal: Stahl und Pergament, ruhig;
// Hardmode: Glut, Schwarz-Rot, Risse), darunter die Aschegebunden-Wahl mit Warnung, Bestätigen über `.btn-iron`. Eingebunden in die Charaktererstellung,
// den Altar-Aschesturz und den erzwungenen Aschesturz (`context`). Alle Zahlen stammen aus den shared-Konstanten, nichts ist hart codiert. Vorhandene
// Bilder: Zonen-Kulisse (Hallen-Kulisse des Altars) als Hintergrund, `gr_red.webp` als Glut-Textur der Hardmode-Tafel (kachelnd).

export type RunModeContext = "creation" | "altar" | "forced";

export interface RunModeSelectProps {
  context: RunModeContext;
  /** Vorgabe der Auswahl (Modus des laufenden Durchgangs bzw. Normal bei der Erstellung). */
  initial: RunModeChoice;
  /** Beschriftung des Bestätigen-Knopfs (`.btn-iron`). */
  confirmLabel: string;
  /** Währenddessen läuft der Ablauf (Knöpfe gesperrt). */
  busy?: boolean;
  /** Fehlertext (z. B. fehlgeschlagene Sicherung), erscheint über dem Knopf. */
  error?: string | null;
  onConfirm: (choice: RunModeChoice) => void;
  /** Zurück (Erstellung: ins Formular, Altar: zum Altar, erzwungen: zur Übersicht). Fehlt = kein Zurück-Knopf. */
  onBack?: () => void;
}

function fill(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return out;
}

export function runModeLabelKey(mode: RunMode): string {
  return mode === "hard" ? "hardmode.mode.hard" : "hardmode.mode.normal";
}

interface TabletProps {
  mode: RunMode;
  selected: boolean;
  current: boolean;
  onSelect: () => void;
  disabled: boolean;
}

function Tablet({ mode, selected, current, onSelect, disabled }: TabletProps): JSX.Element {
  const { t } = useI18n();
  const hard = mode === "hard";
  const pct = (f: number): string => formatPct1(f);
  const hardVars = {
    hp: pct(HARDMODE_HP_MULT - 1),
    dmg: pct(HARDMODE_DAMAGE_MULT - 1),
    acc: pct(HARDMODE_ACCURACY_MULT - 1),
    chance: pct(HARD_AFFIX_NORMAL_CHANCE),
    max: pct(HARDMODE_RARE_DROP_MAX_BASE_CHANCE),
    drop: pct(HARDMODE_RARE_DROP_MULT - 1),
    scars: pct(HARDMODE_SCARS_MULT - 1),
    n: String(HARD_AFFIX_IDS.length),
    rhp: pct(HARDMODE_RAID_HP_MULT - 1), // claude:2026-12-05T14:15:53+01:00
    rdmg: pct(HARDMODE_RAID_DAMAGE_MULT - 1),
  };
  const rules = hard
    ? [
        fill(t("hardmode.hard.rule1"), hardVars),
        fill(t("hardmode.hard.rule2"), hardVars),
        fill(t("hardmode.hard.rule3"), hardVars), // claude:2026-12-05T14:15:53+01:00 — jetzt mit Raid-Werten
      ]
    : [t("hardmode.normal.rule1"), t("hardmode.normal.rule2"), t("hardmode.normal.rule3")];
  const rewards = hard
    ? [fill(t("hardmode.hard.reward1"), hardVars), fill(t("hardmode.hard.reward2"), hardVars), t("hardmode.hard.reward3")]
    : [t("hardmode.normal.reward1"), t("hardmode.normal.reward2")];
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      disabled={disabled}
      className={`runmode-tablet runmode-tablet--${mode}${selected ? " is-selected" : ""}`}
      onClick={onSelect}
    >
      <span className="runmode-tablet-bg" aria-hidden="true" />
      {hard && <span className="runmode-tablet-cracks" aria-hidden="true" />}
      {hard && <span className="runmode-tablet-embers" aria-hidden="true" />}
      <span className="runmode-tablet-body">
        <span className="runmode-tablet-head">
          <span className="runmode-tablet-name">{t(runModeLabelKey(mode))}</span>
          {current && <span className="runmode-tablet-current">{t("hardmode.mode.current")}</span>}
        </span>
        <span className="runmode-tablet-tag">{t(hard ? "hardmode.hard.tag" : "hardmode.normal.tag")}</span>

        <span className="runmode-tablet-block">
          <span className="runmode-tablet-title">{t("hardmode.rules.title")}</span>
          <ul className="runmode-tablet-list">
            {rules.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </span>
        {hard && (
          <span className="runmode-tablet-traits" aria-label={t("hardmode.affix.listLabel")}>
            {HARD_AFFIX_IDS.map((id) => (
              <span key={id} className="runmode-trait">
                {t(`hardmode.affix.${id}`)}
              </span>
            ))}
          </span>
        )}
        <span className="runmode-tablet-block">
          <span className="runmode-tablet-title">{t("hardmode.rewards.title")}</span>
          <ul className="runmode-tablet-list runmode-tablet-list--rewards">
            {rewards.map((r, i) => (
              <li key={i}>{r}</li>
            ))}
          </ul>
        </span>
        <span className="runmode-tablet-seal" aria-hidden={!selected}>
          {selected ? t("hardmode.mode.selected") : t("hardmode.mode.choose")}
        </span>
      </span>
    </button>
  );
}

export function RunModeSelect({ context, initial, confirmLabel, busy = false, error = null, onConfirm, onBack }: RunModeSelectProps): JSX.Element {
  const { t } = useI18n();
  const [mode, setMode] = useState<RunMode>(initial.runMode);
  const [ashbound, setAshbound] = useState<boolean>(initial.ashbound);
  const fxOff = useMemo(() => effectiveFxLevel() === "off", []);
  const backdrop = useMemo(() => getZoneBackground("idolhall"), []);

  // Zurück schließt per Escape, solange der Bildschirm offen ist (nicht im Ablauf).
  useEffect(() => {
    if (!onBack || busy) return;
    return registerEscCloser("modal", onBack);
  }, [onBack, busy]);

  const modeText = t(runModeLabelKey(mode));
  const summary = ashbound ? fill(t("hardmode.select.summaryAsh"), { mode: modeText }) : fill(t("hardmode.select.summary"), { mode: modeText });

  const node = (
    <div
      className={`runmode-screen runmode-screen--${context}${fxOff ? " is-still" : ""}${mode === "hard" ? " is-hard" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-label={t(`hardmode.select.title.${context}`)}
    >
      <div className="runmode-backdrop" style={backdrop && context !== "creation" ? { backgroundImage: `url("${backdrop}")` } : undefined} aria-hidden="true" />
      <div className="runmode-veil" aria-hidden="true" />
      <div className="runmode-inner">
        <header className="runmode-head">
          <h1 className="runmode-title">{t(`hardmode.select.title.${context}`)}</h1>
          <p className="runmode-sub">{t(`hardmode.select.sub.${context}`)}</p>
        </header>

        <div className="runmode-tablets" role="radiogroup" aria-label={t(`hardmode.select.title.${context}`)}>
          <Tablet mode="normal" selected={mode === "normal"} current={initial.runMode === "normal" && context !== "creation"} onSelect={() => setMode("normal")} disabled={busy} />
          <Tablet mode="hard" selected={mode === "hard"} current={initial.runMode === "hard" && context !== "creation"} onSelect={() => setMode("hard")} disabled={busy} />
        </div>

        <section className={`runmode-ashbound${ashbound ? " is-on" : ""}`}>
          <label className="runmode-ashbound-check">
            <input type="checkbox" checked={ashbound} disabled={busy} onChange={(e) => setAshbound(e.target.checked)} />
            <span className="runmode-ashbound-box" aria-hidden="true">{ashbound ? "✓" : ""}</span>
            <span className="runmode-ashbound-label">{t("hardmode.ashbound.label")}</span>
            <span className="runmode-ashbound-text">{t("hardmode.ashbound.text")}</span>
            {/* claude:2026-12-06T11:25:44+01:00 — 1.5 Spieler-Test, Chef 06.12.: Hinweis für Neulinge */}
            <span className="runmode-ashbound-recommend">{t("hardmode.ashbound.recommend")}</span>
          </label>
          <p className="runmode-ashbound-warn" role={ashbound ? "alert" : undefined}>
            <span className="runmode-ashbound-warn-mark" aria-hidden="true">!</span>
            {t("hardmode.ashbound.warn")}
          </p>
        </section>

        <footer className="runmode-foot">
          {error && <p className="runmode-error" role="alert">{error}</p>}
          <span className="runmode-summary">{summary}</span>
          <div className="runmode-actions">
            {onBack && (
              <button type="button" className="shop-citadel-btn" disabled={busy} onClick={onBack}>
                {t("hardmode.select.back")}
              </button>
            )}
            <button type="button" className="btn-iron runmode-confirm" disabled={busy} onClick={() => onConfirm({ runMode: mode, ashbound })}>
              {confirmLabel}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
  return createPortal(node, document.body);
}
