import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { content } from "@hearthforge/content";
import { prestigeAscendPreview, prestigeForcedPending, prestigeRunSummary } from "@hearthforge/engine";
import type { LocalizedString, PrestigeForced } from "@hearthforge/shared";
import { HARDMODE_SCARS_MULT } from "@hearthforge/shared";
import { useGameControl, useGameState } from "../game/GameContext";
import { useI18n } from "../i18n";
import { getMonsterSrc } from "../monsters";
import { ScarGlyph, AscendCarrySection, useAscendCarry } from "../pages/PrestigePage";
import { getZoneBackground } from "../zoneBackgrounds";
import { runAscendWithFade } from "../util/ascendFlow";
import { registerEscCloser } from "../util/escStack";
import { effectiveFxLevel } from "../util/fxLevel";
import { formatNum, formatPct1, formatPlaytime } from "../util/format";
import type { RunModeChoice } from "../util/hardmodeView";
import { RunModeBadge } from "./RunModeBadge";
import { RunModeSelect } from "./RunModeSelect";
import "../styles/hardmode.css";

// claude:2026-12-05T11:38:55+01:00 — Update 1.5 (Hardmode H2, Konzept § 4): der erzwungene Aschesturz (Aschegebunden). Sobald `prestigeForcedPending` gilt, liegt dieser nicht
// wegklickbare Vollbild-Bildschirm über allem (auch direkt nach dem Laden; nach einem Offline-Bericht erst, wenn dieser geschlossen ist). Schritt 1: Rückblick (wo, gegen wen gefallen),
// Narben mit Hardmode-Bonus, Erbstücke und Truhe (dieselben Komponenten wie am Altar). Schritt 2: Moduswahl für den nächsten Durchgang. Dann derselbe Aufstiegspfad wie am Altar
// (`runAscendWithFade` → `ascendRun`: Asche-Überblendung, Speichern, Sicherung). Während er offen ist, ruht die Engine (Tick, Kampfstart) und die Oberfläche dahinter ist verdeckt.

function fill(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return out;
}

/** Ort des Todes als Text (Zone, Dungeon, Raid, Turm-Etage); Namen aus dem Content. */
export function forcedPlaceText(f: PrestigeForced, t: (k: string) => string, tr: (v: LocalizedString) => string): string {
  const monster = f.monsterId ? content.monsters[f.monsterId] : undefined;
  let place = "";
  if (f.where === "dungeon" && f.placeId) {
    const d = content.dungeons.find((x) => x.id === f.placeId);
    place = d ? tr(d.name) : "";
  } else if (f.where === "raid" && f.placeId) {
    const r = content.raids?.find((x) => x.id === f.placeId);
    place = r ? tr(r.name) : "";
  } else if (f.where === "zone" || f.where === "elite") {
    const z = monster?.zone ? content.zones.find((x) => x.id === monster.zone) : undefined;
    place = z ? tr(z.name) : "";
  }
  const key = place || f.where === "paragon" ? `hardmode.forced.where.${f.where}` : `hardmode.forced.where.${f.where}.plain`;
  return fill(t(key), { place, floor: String(f.floor ?? 0) });
}

function ForcedAscendInner({ forced }: { forced: PrestigeForced }): JSX.Element {
  const state = useGameState();
  const { ascendRun } = useGameControl();
  const { t, tr } = useI18n();
  // Der Spielstand ruht, solange der Sturz aussteht: Vorschau und Bilanz einmal berechnen (statt bei jedem Render der Oberfläche).
  const [preview] = useState(() => prestigeAscendPreview(state, content));
  const [summary] = useState(() => prestigeRunSummary(state, content));
  const carry = useAscendCarry(preview);
  const [step, setStep] = useState<"review" | "mode">("review");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fxOff = useMemo(() => effectiveFxLevel() === "off", []);
  const backdrop = useMemo(() => getZoneBackground("idolhall"), []);

  // Nicht wegklickbar: Escape tut nichts, schließt aber auch keine Fenster dahinter und sperrt die Zifferntasten-Navigation (`hasOpenModal`).
  useEffect(() => registerEscCloser("modal", () => undefined), []);
  // Die Oberfläche dahinter ist währenddessen unbedienbar (auch per Tastatur): `inert` auf der React-Wurzel; das Portal liegt außerhalb davon.
  useEffect(() => {
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    return () => root?.removeAttribute("inert");
  }, []);

  const monster = forced.monsterId ? content.monsters[forced.monsterId] : undefined;
  const art = forced.monsterId ? getMonsterSrc(forced.monsterId) : null;
  const points = preview.points;
  const paying = points.sources.filter((s) => s.scars > 0);

  async function ascend(choice: RunModeChoice): Promise<void> {
    if (busy) return;
    setBusy(true);
    setError(null);
    const { heirlooms, stash } = carry.toChoice();
    const result = await runAscendWithFade(ascendRun, { heirlooms, stash, runMode: choice.runMode, ashbound: choice.ashbound });
    if (!result.ok) {
      setBusy(false);
      setError(t(`prestige.reason.${result.reason}`));
    }
    // Bei Erfolg ist der Spielbaum neu aufgebaut; dieser Bildschirm ist dann weg.
  }

  const screen = (
    <div className={`forced-screen${fxOff ? " is-still" : ""}`} role="dialog" aria-modal="true" aria-label={t("hardmode.forced.title")}>
      <div className="runmode-backdrop" style={backdrop ? { backgroundImage: `url("${backdrop}")` } : undefined} aria-hidden="true" />
      <div className="runmode-veil" aria-hidden="true" />
      <div className="forced-inner">
        <h1 className="forced-title">{t("hardmode.forced.title")}</h1>
        <p className="forced-lead">{t("hardmode.forced.lead")}</p>

        <div className="forced-card">
          {art ? <img className="forced-card-art" src={art} alt="" /> : <span className="forced-card-art forced-card-art--ph" aria-hidden="true">☠</span>}
          <div className="forced-card-text">
            <span className="forced-card-kicker">{t("hardmode.forced.fellTo")}</span>
            <span className="forced-card-name">{monster ? tr(monster.name) : t("hardmode.forced.unknown")}</span>
            <span className="forced-card-where">{forcedPlaceText(forced, t, tr)}</span>
            <RunModeBadge />
          </div>
        </div>

        <ul className="forced-facts">
          <li>
            <span className="forced-facts-label">{t("hardmode.forced.facts.level")}</span>
            <span className="forced-facts-value">{formatNum(summary.totalLevel)}</span>
          </li>
          <li>
            <span className="forced-facts-label">{t("hardmode.forced.facts.kills")}</span>
            <span className="forced-facts-value">{formatNum(summary.kills)}</span>
          </li>
          <li>
            <span className="forced-facts-label">{t("hardmode.forced.facts.dungeons")}</span>
            <span className="forced-facts-value">{formatNum(summary.dungeons)}</span>
          </li>
          <li>
            <span className="forced-facts-label">{t("hardmode.forced.facts.time")}</span>
            <span className="forced-facts-value">{formatPlaytime(summary.playMs, t)}</span>
          </li>
          {summary.paragonBest > 0 && (
            <li>
              <span className="forced-facts-label">{t("hardmode.forced.facts.tower")}</span>
              <span className="forced-facts-value">{formatNum(summary.paragonBest)}</span>
            </li>
          )}
        </ul>

        <section className="forced-scars" aria-label={t("prestige.scars")}>
          <span className="forced-scars-amount">
            <ScarGlyph size={26} /> +{formatNum(points.total)} {t("prestige.scars")}
          </span>
          <span className="forced-scars-note">
            {paying.length > 0
              ? paying.map((s) => `${t(`prestige.src.name.${s.id}`)} +${formatNum(s.scars)}`).join(" · ")
              : t("hardmode.forced.scars.none")}
          </span>
          {points.hardmode && points.fromHardmode > 0 && (
            <span className="forced-scars-note">
              {fill(t("hardmode.forced.scars.hard"), { n: formatNum(points.fromHardmode), pct: formatPct1(HARDMODE_SCARS_MULT - 1) })}
            </span>
          )}
          {points.forcedEarly && <span className="forced-scars-note">{t("hardmode.forced.early")}</span>}
          {points.sources.some((s) => s.withheld) && (
            <span className="forced-scars-note" title={t("hardmode.withheld.tip")}>
              {points.sources.filter((s) => s.withheld).map((s) => `${t(`prestige.src.name.${s.id}`)}: ${t("hardmode.withheld.stamp")}`).join(" · ")}
            </span>
          )}
          {preview.ashSignAfter > 0 && <span className="forced-scars-note">{t("hardmode.ashSignAfter").replace("{pct}", formatPct1(preview.ashSignAfter))}</span>}
        </section>

        <div className="forced-block">
          <AscendCarrySection preview={preview} carry={carry} />
        </div>

        <div className="forced-actions">
          <span className="forced-scars-note">{t("hardmode.forced.nextHint")}</span>
          <button type="button" className="btn-iron" disabled={busy} onClick={() => setStep("mode")}>
            {t("hardmode.forced.continue")}
          </button>
        </div>
      </div>
      {step === "mode" && (
        <RunModeSelect
          context="forced"
          initial={{ runMode: preview.runMode, ashbound: false /* claude:2026-12-06T11:25:44+01:00 — Chef 06.12.: Aschegebunden nie vorbelegt */ }}
          confirmLabel={busy ? t("prestige.confirm.busy") : t("hardmode.confirm.forced")}
          busy={busy}
          error={error}
          onBack={() => { setStep("review"); setError(null); }}
          onConfirm={(choice) => void ascend(choice)}
        />
      )}
    </div>
  );
  return createPortal(screen, document.body);
}

/**
 * Wächter des Bildschirms: nur sichtbar, solange ein erzwungener Aschesturz aussteht UND weder die Offline-Rückkehr (Bericht, Nachholen) noch ein anderer
 * Ablauf läuft. Wird in `MainLayout` (App.tsx) eingehängt.
 */
export function ForcedAscendScreen(): JSX.Element | null {
  const state = useGameState();
  const { offlineSummary, catchUp } = useGameControl();
  const forced = prestigeForcedPending(state);
  if (!forced || offlineSummary || catchUp) return null;
  return <ForcedAscendInner forced={forced} />;
}
