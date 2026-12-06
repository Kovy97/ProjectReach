// claude:2026-12-06T12:40:20+01:00 — Abschluss-Textprüfung 1.5 (Fable, 06.12.): Korrekturen aus TEXT-FIXES.md
// claude:2026-12-06T12:20:40+01:00 — Sichtprüfung: Schlüssel tower.notice.keptHistory (Rekord nur noch in der Historie), de „etwa auf Etage“.
// claude:2026-12-06T11:36:15+01:00 — Hauptagent: Begleiter-Schaden wächst mit dem Treffer des HELDEN (nicht dem eigenen), Spanne „Etage 30 bis 40“, „beste Truhen“.
// claude:2026-12-06T11:25:44+01:00 — 1.5 Spieler-Test, Chef 06.12.: Turm-Hinweis (Paragon-Umbau), alle 7 Sprachen. Platzhalter in allen Sprachen wörtlich gleich; Zahlen kommen aus Notice und Konstanten.
import { fragment } from "./define";

export const tower = fragment({
  en: {
    "tower.notice.title": "The Tower Has Changed",
    "tower.notice.changed": "Companions used to strike for a share of the enemy's life, and in the Tower they hit far harder than the hero did. That is over: their damage now grows with your own hit. Strong heroes now reach roughly floors {from} to {to}.",
    "tower.notice.moved": "Your saved floor {old} was moved to floor {new}, so you do not walk straight into a fight you cannot win.",
    "tower.notice.kept": "Your record of floor {best} stays until your next Cinderfall, and your history keeps it. Tower achievements you already unlocked remain; the rest now ask for floor {a1} and floor {a2}.",
    "tower.notice.keptHistory": "Your old record of floor {best} stays in your history. Tower achievements you already unlocked remain; the rest now ask for floor {a1} and floor {a2}.",
    "tower.notice.rewards": "Rewards moved with it: the best chests now come at floor {c1} and floor {c2}, Tower scars pay 1 for every {step} floors, and the full {cap} at floor {full}.",
    "tower.notice.ok": "Understood",
  },
  de: {
    "tower.notice.title": "Der Turm hat sich verändert",
    "tower.notice.changed": "Begleiter trafen bisher mit einem Anteil am Leben des Gegners und schlugen im Turm weit härter zu als der Held selbst. Das ist vorbei: Ihr Schaden wächst jetzt mit deinem eigenen Treffer. Starke Helden kommen nun etwa auf Etage {from} bis {to}.",
    "tower.notice.moved": "Deine gespeicherte Etage {old} wurde auf Etage {new} gesetzt, damit du nicht geradewegs in einen Kampf läufst, den du nicht gewinnen kannst.",
    "tower.notice.kept": "Dein Rekord von Etage {best} bleibt bis zu deinem nächsten Aschesturz erhalten, und deine Historie behält ihn. Bereits freigeschaltete Turm-Erfolge bleiben; die übrigen verlangen jetzt Etage {a1} und Etage {a2}.",
    "tower.notice.keptHistory": "Dein alter Rekord von Etage {best} bleibt in deiner Historie erhalten. Bereits freigeschaltete Turm-Erfolge bleiben; die übrigen verlangen jetzt Etage {a1} und Etage {a2}.",
    "tower.notice.rewards": "Die Belohnungen sind mitgezogen: Die besten Truhen gibt es nun ab Etage {c1} und Etage {c2}, Turm-Narben zahlen 1 je {step} Etagen und die vollen {cap} ab Etage {full}.",
    "tower.notice.ok": "Verstanden",
  },
  es: {
    "tower.notice.title": "La Torre ha cambiado",
    "tower.notice.changed": "Antes los compañeros golpeaban con una parte de la vida del enemigo y en la Torre pegaban mucho más fuerte que el héroe. Eso se acabó: ahora su daño crece con tu propio golpe. Los héroes fuertes llegan más o menos a los pisos {from} a {to}.",
    "tower.notice.moved": "Tu piso guardado {old} se movió al piso {new}, para que no entres directo en un combate que no puedes ganar.",
    "tower.notice.kept": "Tu récord del piso {best} se mantiene hasta tu próxima Caída de Ceniza y tu historial lo conserva. Los logros de la Torre ya desbloqueados se quedan; el resto pide ahora el piso {a1} y el piso {a2}.",
    "tower.notice.keptHistory": "Tu antiguo récord del piso {best} se conserva en tu historial. Los logros de la Torre ya desbloqueados se quedan; el resto pide ahora el piso {a1} y el piso {a2}.",
    "tower.notice.rewards": "Las recompensas se ajustaron: los mejores cofres llegan en el piso {c1} y el piso {c2}, las cicatrices de la Torre dan 1 por cada {step} pisos y las {cap} completas en el piso {full}.",
    "tower.notice.ok": "Entendido",
  },
  "pt-BR": {
    "tower.notice.title": "A Torre mudou",
    "tower.notice.changed": "Antes os companheiros atacavam com uma fração da vida do inimigo e, na Torre, batiam muito mais forte que o herói. Isso acabou: agora o dano deles cresce com o seu próprio golpe. Heróis fortes chegam mais ou menos aos andares {from} a {to}.",
    "tower.notice.moved": "Seu andar salvo {old} foi movido para o andar {new}, para você não entrar direto numa luta que não pode vencer.",
    "tower.notice.kept": "Seu recorde do andar {best} permanece até a sua próxima Queda das Cinzas, e o histórico o mantém. As conquistas da Torre já desbloqueadas ficam; as demais agora pedem o andar {a1} e o andar {a2}.",
    "tower.notice.keptHistory": "Seu antigo recorde do andar {best} continua no seu histórico. As conquistas da Torre já desbloqueadas ficam; as demais agora pedem o andar {a1} e o andar {a2}.",
    "tower.notice.rewards": "As recompensas acompanharam: os melhores baús vêm no andar {c1} e no andar {c2}, as cicatrizes da Torre pagam 1 a cada {step} andares e as {cap} completas no andar {full}.",
    "tower.notice.ok": "Entendi",
  },
  fr: {
    "tower.notice.title": "La Tour a changé",
    "tower.notice.changed": "Les compagnons frappaient jusqu'ici d'une part de la vie de l'ennemi, et dans la Tour ils tapaient bien plus fort que le héros. C'est fini : leurs dégâts grandissent désormais avec ton propre coup. Les héros puissants atteignent maintenant à peu près les étages {from} à {to}.",
    "tower.notice.moved": "Ton étage enregistré {old} a été déplacé à l'étage {new}, pour que tu ne marches pas droit vers un combat que tu ne peux pas gagner.",
    "tower.notice.kept": "Ton record de l'étage {best} reste jusqu'à ta prochaine Chute des Cendres, et ton historique le conserve. Les succès de la Tour déjà débloqués restent ; les autres exigent maintenant l'étage {a1} et l'étage {a2}.",
    "tower.notice.keptHistory": "Ton ancien record de l'étage {best} reste dans ton historique. Les succès de la Tour déjà débloqués restent ; les autres exigent maintenant l'étage {a1} et l'étage {a2}.",
    "tower.notice.rewards": "Les récompenses ont suivi : les meilleurs coffres arrivent aux étages {c1} et {c2}, les cicatrices de la Tour rapportent 1 par tranche de {step} étages, et les {cap} complètes à l'étage {full}.",
    "tower.notice.ok": "Compris",
  },
  ru: {
    "tower.notice.title": "Башня изменилась",
    "tower.notice.changed": "Раньше спутники били долей здоровья врага и в Башне наносили куда больше урона, чем сам герой. С этим покончено: теперь их урон растёт вместе с твоим собственным ударом. Сильные герои теперь доходят примерно до этажей с {from} по {to}.",
    "tower.notice.moved": "Твой сохранённый этаж {old} перенесён на этаж {new}, чтобы ты не шагнул прямо в бой, который не выиграть.",
    "tower.notice.kept": "Твой рекорд (этаж {best}) сохраняется до следующего Пеплопада, а история его хранит. Уже открытые достижения Башни остаются; остальные теперь требуют этаж {a1} и этаж {a2}.",
    "tower.notice.keptHistory": "Твой прежний рекорд (этаж {best}) остаётся в истории. Уже открытые достижения Башни остаются; остальные теперь требуют этаж {a1} и этаж {a2}.",
    "tower.notice.rewards": "Награды сдвинулись вместе с этим: лучшие сундуки теперь на этажах {c1} и {c2}, шрамы Башни дают 1 за каждую группу из {step} этажей, а полные {cap} на этаже {full}.",
    "tower.notice.ok": "Понятно",
  },
  zh: {
    "tower.notice.title": "塔变了",
    "tower.notice.changed": "以前伙伴按敌人生命的一部分造成伤害，在塔里打得比英雄本人还要狠。这一点已成过去：他们的伤害现在随你自己的攻击成长。强大的英雄现在大约能走到第 {from} 至 {to} 层。",
    "tower.notice.moved": "你保存的第 {old} 层已被移到第 {new} 层，免得你直接走进一场打不赢的战斗。",
    "tower.notice.kept": "你的第 {best} 层纪录会保留到下一次烬落，历史记录也会保存它。已解锁的塔成就保持不变；其余成就现在需要第 {a1} 层和第 {a2} 层。",
    "tower.notice.keptHistory": "你以前的第 {best} 层纪录保留在历史记录中。已解锁的塔成就保持不变；其余成就现在需要第 {a1} 层和第 {a2} 层。",
    "tower.notice.rewards": "奖励也随之调整：最好的宝箱现在出现在第 {c1} 层和第 {c2} 层，塔伤痕每 {step} 层得 1 点，第 {full} 层时拿满 {cap} 点。",
    "tower.notice.ok": "明白了",
  },
});
