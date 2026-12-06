import { useState } from "react";
import { isAshbound } from "@hearthforge/engine";
import { useGetGameState, useGameState } from "../game/GameContext";
import { useI18n } from "../i18n";
import { ConfirmModal } from "./ConfirmModal";
import type { ConfirmRequest } from "./ConfirmModal";
import "../styles/hardmode.css";

// claude:2026-12-05T11:38:55+01:00 — Update 1.5 (Hardmode H2, Konzept § 4): Warnungen bei Aschegebunden. Eine stehende Warnzeile in den Panels von Raid und Paragon-Turm, dazu eine
// Rückfrage beim Betreten und beim Einschalten von „Turm automatisch weiter“. Ohne Aschegebunden bleibt alles unsichtbar und der Aufruf läuft sofort durch.

export type AshboundWarnKind = "raid" | "tower" | "auto";

/** Stehende Warnzeile; rendert nichts ohne Aschegebunden. */
export function AshboundWarningLine({ kind }: { kind: AshboundWarnKind }): JSX.Element | null {
  const state = useGameState();
  const { t } = useI18n();
  if (!isAshbound(state)) return null;
  return (
    <p className="ashbound-warning" role="note">
      <strong>{t("hardmode.badge.ashbound")}</strong>
      <span>{t(`hardmode.warn.${kind}`)}</span>
    </p>
  );
}

/**
 * Rückfrage-Wächter: `guard(kind, go)` führt `go` sofort aus (kein Aschegebunden) oder fragt vorher nach. `modal` muss irgendwo im Baum gerendert werden.
 */
export function useAshboundGuard(): { guard: (kind: AshboundWarnKind, go: () => void) => void; modal: JSX.Element } {
  const getState = useGetGameState();
  const { t } = useI18n();
  const [req, setReq] = useState<ConfirmRequest | null>(null);
  const guard = (kind: AshboundWarnKind, go: () => void): void => {
    const s = getState();
    if (!s || !isAshbound(s)) {
      go();
      return;
    }
    setReq({
      title: t("hardmode.badge.ashbound"),
      body: t(`hardmode.warn.${kind}`),
      confirmLabel: t(kind === "auto" ? "hardmode.warn.enable" : "hardmode.warn.enter"),
      danger: true,
      onConfirm: go,
    });
  };
  return { guard, modal: <ConfirmModal request={req} onClose={() => setReq(null)} /> };
}
