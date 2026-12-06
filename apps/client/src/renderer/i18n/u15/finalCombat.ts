// claude:2026-12-06T12:53:47+01:00 — Abschluss-Prüflauf 1.5 (06.12.): Texte der letzten Korrekturwelle (finalCombat), alle 7 Sprachen.
// claude:2026-12-06T13:31:32+01:00 — 1.5 Chef-Quiz 06.12.: Begleiter-Treffer im Kampflog mit Schadenszahl (damageSuffix/dotSuffix)
import { fragment } from "./define";

export const finalCombat = fragment({
  en: {
    "combat.petLog.damageSuffix": "{text} ({amount} damage)",
    "combat.petLog.dotSuffix": "{text} ({amount} damage per second)",
    "combat.dungeonHardRec": "Hard Mode: enemies are much stronger",
  },
  de: {
    "combat.petLog.damageSuffix": "{text} ({amount} Schaden)",
    "combat.petLog.dotSuffix": "{text} ({amount} Schaden pro Sekunde)",
    "combat.dungeonHardRec": "Schwerer Modus: Gegner deutlich stärker",
  },
  es: {
    "combat.petLog.damageSuffix": "{text} ({amount} de daño)",
    "combat.petLog.dotSuffix": "{text} ({amount} de daño por segundo)",
    "combat.dungeonHardRec": "Modo Difícil: enemigos mucho más fuertes",
  },
  "pt-BR": {
    "combat.petLog.damageSuffix": "{text} ({amount} de dano)",
    "combat.petLog.dotSuffix": "{text} ({amount} de dano por segundo)",
    "combat.dungeonHardRec": "Modo Difícil: inimigos bem mais fortes",
  },
  fr: {
    "combat.petLog.damageSuffix": "{text} ({amount} dégâts)",
    "combat.petLog.dotSuffix": "{text} ({amount} dégâts par seconde)",
    "combat.dungeonHardRec": "Mode Difficile : ennemis bien plus forts",
  },
  ru: {
    "combat.petLog.damageSuffix": "{text} (урон: {amount})",
    "combat.petLog.dotSuffix": "{text} (урон в секунду: {amount})",
    "combat.dungeonHardRec": "Тяжёлый режим: враги заметно сильнее",
  },
  zh: {
    "combat.petLog.damageSuffix": "{text}（{amount}点伤害）",
    "combat.petLog.dotSuffix": "{text}（每秒{amount}点伤害）",
    "combat.dungeonHardRec": "困难模式：敌人强得多",
  },
});
