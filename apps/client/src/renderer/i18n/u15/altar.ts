// claude:2026-12-06T12:40:20+01:00 — Abschluss-Textprüfung 1.5 (Fable, 06.12.): Korrekturen aus TEXT-FIXES.md
// claude:2026-12-05T08:18:35+01:00 — Update 1.5: UI-Texte des Pakets „altar“ (alle 7 Sprachen, s. define.ts).
// claude:2026-12-05T08:26:27+01:00 — P3b: Narben-Vorschau „Aschesturz jetzt“ in der Altar-Szene (Zahl kommt aus der Engine).
import { fragment } from "./define";

export const altar = fragment({
  en: {
    "altar.now.label": "Cinderfall now",
    "altar.now.locked": "Still locked. The requirements are listed below.",
    "altar.now.ashbound": "Ashbound: if you fall before the altar wakes, only your progress counts. Base and gold scars are withheld.",
  },
  de: {
    "altar.now.label": "Aschesturz jetzt",
    "altar.now.locked": "Noch gesperrt. Die Voraussetzungen stehen weiter unten.",
    "altar.now.ashbound": "Aschegebunden: Fällst du, bevor der Altar erwacht, zählt nur dein Fortschritt. Grund- und Gold-Narben werden einbehalten.",
  },
  es: {
    "altar.now.label": "Caída de Ceniza ahora",
    "altar.now.locked": "Aún bloqueada. Los requisitos están más abajo.",
    "altar.now.ashbound": "Ligado a la Ceniza: si caes antes de que el altar despierte, solo cuenta tu progreso. Las cicatrices base y de oro quedan retenidas.",
  },
  "pt-BR": {
    "altar.now.label": "Queda das Cinzas agora",
    "altar.now.locked": "Ainda bloqueada. Os requisitos estão logo abaixo.",
    "altar.now.ashbound": "Atado às Cinzas: se você cair antes de o altar despertar, só o progresso conta. As cicatrizes base e de ouro ficam retidas.",
  },
  fr: {
    "altar.now.label": "Chute des Cendres maintenant",
    "altar.now.locked": "Encore verrouillée. Les conditions sont listées plus bas.",
    "altar.now.ashbound": "Lié aux Cendres : si tu tombes avant l'éveil de l'autel, seule ta progression compte. Les cicatrices de base et d'or sont retenues.",
  },
  ru: {
    "altar.now.label": "Пеплопад сейчас",
    "altar.now.locked": "Пока закрыт. Условия перечислены ниже.",
    "altar.now.ashbound": "Связан пеплом: если ты падёшь до пробуждения алтаря, засчитывается только прогресс. Базовые шрамы и шрамы за золото удерживаются.",
  },
  zh: {
    "altar.now.label": "此刻烬落",
    "altar.now.locked": "尚未解锁，条件见下方。",
    "altar.now.ashbound": "烬缚：若在祭坛苏醒前倒下，只计算进度。基础伤痕和金币伤痕将被扣留。",
  },
});
