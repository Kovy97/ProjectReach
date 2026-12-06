import { useState, type ReactNode } from "react";
import { content } from "@hearthforge/content";
import { redeemRespecVoucher, respecVoucherCheck, respecVoucherOpen } from "@hearthforge/engine";
import type { TalentRespecVoucherTree } from "@hearthforge/shared";
import { useGameState } from "../game/GameContext";
import { useI18n } from "../i18n";
import { formatNum } from "../util/format";
import { ConfirmModal, type ConfirmRequest } from "./ConfirmModal";
import { gameAlert } from "./GameAlert";

// claude:2026-12-05T10:49:22+01:00 — Update 1.5 Begleiter-Umbau (SAVE 106, Chef-Entscheid E1c): kostenlose, freiwillige Neuverteilung je Baum.
// Sichtbar nur, solange der Gutschein des Baums offen ist (engine `respecVoucherOpen`). Zahlen und Regeln liefert die Engine
// (`respecVoucherCheck`: Erstattung, Sperre, nichts gekauft); Einlösen nur nach Bestätigung im gemeinsamen ConfirmModal
// (`redeemRespecVoucher`, genau einmal). Optik der 1.4.2-Narben-Rückgabe (`.prestige-respec`, prestige.css), keine neue CSS.
// Eingebunden: Jägerkodex-Reiter der SlayerPage; fürs Narbenbuch bindet der Hauptagent `tree="prestige"` am Altar ein.
export function RespecVoucherBar({ tree, currencyIcon }: { tree: TalentRespecVoucherTree; currencyIcon?: ReactNode }): JSX.Element | null {
  const state = useGameState();
  const { t } = useI18n();
  const [confirm, setConfirm] = useState<ConfirmRequest | null>(null);
  if (!respecVoucherOpen(state, tree)) return null;
  const check = respecVoucherCheck(state, content, tree);
  if (!check.ok && check.reason !== "locked" && check.reason !== "nothing_to_refund") return null;

  const ask = () =>
    setConfirm({
      title: t("petRework.voucher.title"),
      body: t(tree === "prestige" ? "petRework.voucher.confirm.prestige" : "petRework.voucher.confirm.slayer"), // claude:2026-12-06T11:25:44+01:00 — 1.5 Spieler-Test, Chef 06.12.: je Buch ehrlicher Folgetext
      confirmLabel: t("petRework.voucher.yes"),
      danger: true,
      onConfirm: () => {
        if (redeemRespecVoucher(state, content, tree).ok) gameAlert("petRework.voucher.done", undefined, "success");
      },
    });

  return (
    <section className="prestige-respec respec-voucher" role="status" data-tree={tree}>
      <h3 className="prestige-respec-title">{t("petRework.voucher.title")}</h3>
      {check.ok ? (
        <>
          <p className="prestige-respec-text">{t("petRework.voucher.text")}</p>
          <p className="prestige-respec-text prestige-respec-retro">
            {t("petRework.voucher.refund")} {currencyIcon} +{formatNum(check.refund)}
          </p>
          <div className="prestige-respec-actions">
            <button type="button" className="btn-iron" onClick={ask}>{t("petRework.voucher.redeem")}</button>
          </div>
        </>
      ) : (
        <p className="prestige-respec-text">
          {t(check.reason === "locked" ? "petRework.voucher.locked" : "petRework.voucher.empty")}
        </p>
      )}
      <ConfirmModal request={confirm} onClose={() => setConfirm(null)} />
    </section>
  );
}
