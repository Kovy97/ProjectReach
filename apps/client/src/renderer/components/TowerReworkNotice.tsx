import { useEffect } from "react";
import { createPortal } from "react-dom";
import { towerReworkNoticePending, acknowledgeTowerReworkNotice } from "@hearthforge/engine";
import { PARAGON_REWORK_CHECKPOINT_LIMIT, PARAGON_REWORK_CHECKPOINT_TARGET, PRESTIGE_PARAGON_FLOOR_STEP, PRESTIGE_PARAGON_POINTS_CAP } from "@hearthforge/shared";
import { useGameState } from "../game/GameContext";
import { useI18n } from "../i18n";
import { registerEscCloser } from "../util/escStack";
import "../styles/tower-notice.css";

// claude:2026-12-06T11:25:44+01:00 — 1.5 Spieler-Test, Chef 06.12.: einmaliges, blockierendes Fenster beim ersten Betreten des Paragon-Turms nach dem Update.
// Erklärt den Umbau (Begleiter-Schaden) und warum die Etage niedriger steht. Nicht wegklickbar (kein Esc, kein Klick daneben); die Oberfläche dahinter ist `inert`,
// die Simulation läuft weiter. „Verstanden“ → `acknowledgeTowerReworkNotice`. Zahlen: Notice (alt/neu/Rekord) und Konstanten; Truhen-/Erfolgsetagen stehen nur hier.
const REWORK_CHEST_FLOORS = [40, 50] as const; // Patchnotes 1.5: Truhen ab Etage 40 und 50 (statt 50 und 100)
const REWORK_ACHIEVEMENT_FLOORS = [35, 40] as const; // Turm-Erfolge verlangen jetzt Etage 35 und 40

function fill(text: string, vars: Record<string, string>): string {
  let out = text;
  for (const [k, v] of Object.entries(vars)) out = out.split(`{${k}}`).join(v);
  return out;
}

/** Wächter: rendert nur, solange der Hinweis aussteht; im ParagonPanel eingehängt (= sobald der Turm geöffnet wird). */
export function TowerReworkNotice(): JSX.Element | null {
  const state = useGameState();
  const notice = towerReworkNoticePending(state);
  const open = notice != null;
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return;
    const unreg = registerEscCloser("modal", () => undefined); // Esc tut nichts, schließt aber nichts dahinter
    const root = document.getElementById("root");
    root?.setAttribute("inert", "");
    return () => {
      unreg();
      root?.removeAttribute("inert");
    };
  }, [open]);

  if (!notice) return null;
  const vars = {
    from: String(PARAGON_REWORK_CHECKPOINT_TARGET),
    to: String(PARAGON_REWORK_CHECKPOINT_LIMIT),
    old: String(notice.oldCheckpoint),
    new: String(notice.newCheckpoint),
    best: String(notice.oldBest),
    a1: String(REWORK_ACHIEVEMENT_FLOORS[0]),
    a2: String(REWORK_ACHIEVEMENT_FLOORS[1]),
    c1: String(REWORK_CHEST_FLOORS[0]),
    c2: String(REWORK_CHEST_FLOORS[1]),
    step: String(PRESTIGE_PARAGON_FLOOR_STEP),
    cap: String(PRESTIGE_PARAGON_POINTS_CAP),
    full: String(PRESTIGE_PARAGON_FLOOR_STEP * PRESTIGE_PARAGON_POINTS_CAP),
  };

  return createPortal(
    <div className="tower-notice" role="alertdialog" aria-modal="true" aria-labelledby="tower-notice-title" data-testid="tower-rework-notice">
      <div className="tower-notice-panel">
        <h2 id="tower-notice-title" className="tower-notice-title">{t("tower.notice.title")}</h2>
        <div className="tower-notice-body">
          <p>{fill(t("tower.notice.changed"), vars)}</p>
          {notice.oldCheckpoint !== notice.newCheckpoint && <p className="tower-notice-moved">{fill(t("tower.notice.moved"), vars)}</p>}
          {/* claude:2026-12-06T12:20:40+01:00 — Sichtprüfung: Liegt der alte Rekord nur noch in der Historie (Aschesturz seit dem Rekord), nicht „bleibt bis zum nächsten Aschesturz“ behaupten. */}
          <p>{fill(t((state.paragon?.best ?? 0) < notice.oldBest ? "tower.notice.keptHistory" : "tower.notice.kept"), vars)}</p>
          <p>{fill(t("tower.notice.rewards"), vars)}</p>
        </div>
        <div className="tower-notice-actions">
          <button type="button" className="btn-iron" autoFocus onClick={() => acknowledgeTowerReworkNotice(state)}>
            {t("tower.notice.ok")}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
