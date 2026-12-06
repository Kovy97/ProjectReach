// claude:2026-12-06T12:40:20+01:00 — Abschluss-Textprüfung 1.5 (Fable, 06.12.): Korrekturen aus TEXT-FIXES.md
// claude:2026-12-05T08:18:35+01:00 — Update 1.5: UI-Texte des Pakets „drops“ (alle 7 Sprachen, s. define.ts).
// claude:2026-12-05T08:27:32+01:00 — P3: Beute vorab sichtbar. Platzhalter {skill} {level} {have} wörtlich in allen Sprachen.
import { fragment } from "./define";

export const drops = fragment({
  en: {
    "drops.notFound": "Not found yet",
    "drops.notFound.tip": "Not found yet. It joins your collection with the first drop.",
    "drops.req.tip": "Requires {skill} {level}. Your level: {have}.",
    "drops.req.tool": "Works as a {skill} tool, so you can use it now.",
    "drops.legend": "Green: you can use it now. Red: your level is still too low.",
  },
  de: {
    "drops.notFound": "Noch nicht gefunden",
    "drops.notFound.tip": "Noch nicht gefunden. Mit dem ersten Drop kommt es in deine Sammlung.",
    "drops.req.tip": "Benötigt {skill} {level}. Dein Level: {have}.",
    "drops.req.tool": "Wirkt als Werkzeug für {skill}, du kannst es jetzt benutzen.",
    "drops.legend": "Grün: jetzt benutzbar. Rot: dein Level reicht noch nicht.",
  },
  es: {
    "drops.notFound": "Aún sin encontrar",
    "drops.notFound.tip": "Aún sin encontrar. Con el primer botín entra en tu colección.",
    "drops.req.tip": "Requiere {skill} {level}. Tu nivel: {have}.",
    "drops.req.tool": "Funciona como herramienta de {skill}, así que ya puedes usarlo.",
    "drops.legend": "Verde: ya puedes usarlo. Rojo: tu nivel aún no basta.",
  },
  "pt-BR": {
    "drops.notFound": "Ainda não encontrado",
    "drops.notFound.tip": "Ainda não encontrado. Com o primeiro drop ele entra na sua coleção.",
    "drops.req.tip": "Requer {skill} {level}. Seu nível: {have}.",
    "drops.req.tool": "Funciona como ferramenta de {skill}, então você já pode usá-lo.",
    "drops.legend": "Verde: você já pode usar. Vermelho: seu nível ainda não basta.",
  },
  fr: {
    "drops.notFound": "Pas encore trouvé",
    "drops.notFound.tip": "Pas encore trouvé. Il rejoint ta collection dès le premier butin.",
    "drops.req.tip": "Requiert {skill} {level}. Ton niveau : {have}.",
    "drops.req.tool": "Sert d'outil de {skill}, tu peux donc l'utiliser dès maintenant.",
    "drops.legend": "Vert : utilisable maintenant. Rouge : ton niveau ne suffit pas encore.",
  },
  ru: {
    "drops.notFound": "Ещё не найдено",
    "drops.notFound.tip": "Ещё не найдено. С первой добычей предмет попадёт в твою коллекцию.",
    "drops.req.tip": "Требуется: {skill} {level}. Твой уровень: {have}.",
    "drops.req.tool": "Работает как инструмент для навыка «{skill}», так что его можно использовать сейчас.",
    "drops.legend": "Зелёный: можно использовать сейчас. Красный: уровня пока не хватает.",
  },
  zh: {
    "drops.notFound": "尚未获得",
    "drops.notFound.tip": "尚未获得。首次掉落后会加入你的收藏。",
    "drops.req.tip": "需要 {skill} {level} 级。你的等级：{have}。",
    "drops.req.tool": "可作为{skill}工具使用，现在就能用。",
    "drops.legend": "绿色：现在可以使用。红色：等级仍不足。",
  },
});
