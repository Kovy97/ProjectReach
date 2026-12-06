// claude:2026-12-05T08:18:35+01:00 — Update 1.5: UI-Texte des Pakets „misc“ (alle 7 Sprachen, s. define.ts).
// claude:2026-12-05T08:36:00+01:00 — P4: Lücken, die i18n-dynamic-keys.test.ts gefunden hat.
//  - newhaven.boost.tavernPerks: Stufen-Marker-Boost des Taverne-Gebäudes (CampBoostKind), von campBoostLine() als
//    `newhaven.boost.${kind}` gelesen. Heute durch TAVERN_ENABLED=false verdeckt; ohne Text würde der Rohschlüssel
//    erscheinen, sobald die Taverne freigeschaltet wird. Wortlaut wie `tavern.level.label`.
import { fragment } from "./define";

export const misc = fragment({
  en: {
    "newhaven.boost.tavernPerks": "Tavern level {v}",
  },
  de: {
    "newhaven.boost.tavernPerks": "Taverne Stufe {v}",
  },
  es: {
    "newhaven.boost.tavernPerks": "Taberna nivel {v}",
  },
  "pt-BR": {
    "newhaven.boost.tavernPerks": "Taverna nível {v}",
  },
  fr: {
    "newhaven.boost.tavernPerks": "Taverne niveau {v}",
  },
  ru: {
    "newhaven.boost.tavernPerks": "Таверна, уровень {v}",
  },
  zh: {
    "newhaven.boost.tavernPerks": "酒馆 {v} 级",
  },
});
