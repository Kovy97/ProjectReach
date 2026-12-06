import { content } from "@hearthforge/content";
import { acknowledgeRespecVouchers, respecVoucherOpen, respecVouchersPending } from "@hearthforge/engine";
import { TALENT_RESPEC_VOUCHER_TREES } from "@hearthforge/shared";
import type { TalentRespecVoucherTree } from "@hearthforge/shared";
import { useGameState } from "../game/GameContext";
import { useI18n } from "../i18n";
import { effectiveFxLevel } from "../util/fxLevel";

// claude:2026-12-05T10:49:22+01:00 — Update 1.5 Begleiter-Umbau (SAVE 106, Chef-Entscheid E1b): Hinweis zum Umbau und zu den zwei
// Neuverteilungs-Gutscheinen, Muster der 1.4.2-Narben-Rückgabe (RespecNotice am Altar + Glut-Band an der Seitenleiste). Sichtbar, solange
// engine `respecVouchersPending` gilt (Gutscheine vergeben, unbestätigt; Altstände ohne gekaufte Ränge gelten von Anfang an als bestätigt).
// „Verstanden“ setzt `acknowledgeRespecVouchers`; die Gutscheine selbst bleiben danach einlösbar (RespecVoucherBar).
// Einbindung (Hauptagent): Notice am Altar/Hub, Ribbon an der Seitenleiste. `onOpenTree` ist optional: ohne ihn entfallen die Sprungknöpfe.

/** Navigationsziel je Baum (navigation.ts): Narbenbuch am Scherbenaltar, Jägerkodex auf der Slayer-Seite. */
export const RESPEC_VOUCHER_NAV: Record<TalentRespecVoucherTree, string> = { prestige: "prestige", slayer: "slayer" };

export function PetPatchNotice({ onOpenTree }: { onOpenTree?: (tree: TalentRespecVoucherTree) => void }): JSX.Element | null {
  const state = useGameState();
  const { t, tr } = useI18n();
  if (!respecVouchersPending(state)) return null;
  const open = TALENT_RESPEC_VOUCHER_TREES.filter((tree) => respecVoucherOpen(state, tree));
  return (
    <section className="prestige-respec pet-patch-notice" role="status" aria-live="polite">
      <h3 className="prestige-respec-title">{t("petRework.notice.title")}</h3>
      <p className="prestige-respec-text">{t("petRework.notice.body")}</p>
      {open.length > 0 && <p className="prestige-respec-text prestige-respec-retro">{t("petRework.notice.voucher")}</p>}
      <div className="prestige-respec-actions">
        {onOpenTree &&
          open.map((tree) => {
            const def = (content.talentTrees ?? []).find((x) => x.id === tree);
            return def ? (
              <button key={tree} type="button" className="btn-iron" onClick={() => onOpenTree(tree)}>
                {tr(def.name)}
              </button>
            ) : null;
          })}
        <button type="button" className="shop-citadel-btn" onClick={() => acknowledgeRespecVouchers(state)}>
          {t("petRework.notice.ok")}
        </button>
      </div>
    </section>
  );
}

/**
 * claude:2026-12-05T10:49:22+01:00 — Glut-Band wie `PrestigeRespecRibbon` (gleiche Klassen `sb-respec-ribbon`, sidebar.css/classic-skin.css),
 * Text „Begleiter überarbeitet“. Der Aufrufer rendert es nur, solange `respecVouchersPending(state)` gilt, und wählt das Ziel (Default: Altar).
 */
export function PetPatchRibbon({ onNavigate, target = "prestige" }: { onNavigate: (id: string) => void; target?: string }): JSX.Element {
  const { t } = useI18n();
  const label = t("petRework.ribbon");
  return (
    <button
      type="button"
      className="sb-respec-ribbon pet-patch-ribbon"
      data-fx={effectiveFxLevel()}
      onClick={() => onNavigate(target)}
      title={label}
      aria-label={label}
    >
      <span className="sb-respec-ribbon-text">{label}</span>
      <span className="sb-respec-ribbon-mark" aria-hidden="true">!</span>
    </button>
  );
}
