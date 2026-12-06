// claude:2026-12-05T14:56:12+01:00 — Update 1.5: UI-Texte des Pakets „survival“ (Wuchtdämpfung, engine/heavy-hit.ts; alle 7 Sprachen,
// s. define.ts). Platzhalter {threshold}/{plate}/{leather}/{max} füllt EquipmentOverview.tsx aus den shared-Konstanten (HEAVY_HIT_*),
// damit die Texte bei einer Nachkalibrierung stimmen. Leder-/Platten-/Stoff-Begriffe wie statdesc.mitigation/dodge/wardPool.
import { fragment } from "./define";

export const survival = fragment({
  en: {
    "stat.heavyHit": "Impact damping",
    "statdesc.heavyHit":
      "Plate and leather armor pieces soften heavy blows. The part of a single enemy hit above {threshold}% of your max HP is reduced by this share. Each plate piece adds {plate}%, each leather piece {leather}%, up to {max}%. Bleeding, burning and poison are not affected.",
    "statdesc.heavyHitShield": "Inactive while you carry a shield, because blocking already handles heavy blows.",
    "statdesc.heavyHitMagic": "Inactive with a magic weapon.",
  },
  de: {
    "stat.heavyHit": "Wuchtdämpfung",
    "statdesc.heavyHit":
      "Platten- und Lederteile federn schwere Schläge ab. Der Teil eines einzelnen Gegnertreffers über {threshold} % deiner maximalen HP sinkt um diesen Anteil. Jedes Plattenteil gibt {plate} %, jedes Lederteil {leather} %, höchstens {max} %. Blutung, Brand und Gift sind nicht betroffen.",
    "statdesc.heavyHitShield": "Inaktiv, solange du einen Schild trägst, denn der Block fängt schwere Schläge schon ab.",
    "statdesc.heavyHitMagic": "Inaktiv mit einer Magiewaffe.",
  },
  es: {
    "stat.heavyHit": "Amortiguación de impactos",
    "statdesc.heavyHit":
      "Las piezas de armadura de placas y de cuero amortiguan los golpes fuertes. La parte de un golpe enemigo que supera el {threshold}% de tu vida máxima se reduce en esta proporción. Cada pieza de placas aporta un {plate}% y cada pieza de cuero un {leather}%, hasta un {max}%. No afecta al sangrado, la quemadura ni el veneno.",
    "statdesc.heavyHitShield": "Inactiva mientras llevas un escudo, porque el bloqueo ya se encarga de los golpes fuertes.",
    "statdesc.heavyHitMagic": "Inactiva con un arma mágica.",
  },
  "pt-BR": {
    "stat.heavyHit": "Amortecimento de impacto",
    "statdesc.heavyHit":
      "Peças de armadura de Placa e de Couro amortecem golpes pesados. A parte de um golpe inimigo acima de {threshold}% da sua vida máxima é reduzida nessa proporção. Cada peça de Placa dá {plate}% e cada peça de Couro {leather}%, até {max}%. Sangramento, queimadura e veneno não são afetados.",
    "statdesc.heavyHitShield": "Inativo enquanto você usa um escudo, porque o bloqueio já cuida dos golpes pesados.",
    "statdesc.heavyHitMagic": "Inativo com uma arma mágica.",
  },
  fr: {
    "stat.heavyHit": "Amortissement des impacts",
    "statdesc.heavyHit":
      "Les pièces d'armure de plaques et de cuir amortissent les coups lourds. La part d'un coup ennemi qui dépasse {threshold} % de tes PV max est réduite de cette proportion. Chaque pièce de plaques apporte {plate} %, chaque pièce de cuir {leather} %, jusqu'à {max} %. Le saignement, la brûlure et le poison ne sont pas concernés.",
    "statdesc.heavyHitShield": "Inactif tant que tu portes un bouclier, car le blocage gère déjà les coups lourds.",
    "statdesc.heavyHitMagic": "Inactif avec une arme magique.",
  },
  ru: {
    "stat.heavyHit": "Смягчение ударов",
    "statdesc.heavyHit":
      "Латные и кожаные части доспеха смягчают тяжёлые удары. Часть одного вражеского удара сверх {threshold}% твоего максимального здоровья снижается на эту долю. Каждая латная часть даёт {plate}%, каждая кожаная {leather}%, но не больше {max}%. Кровотечение, горение и яд не затрагиваются.",
    "statdesc.heavyHitShield": "Не действует, пока у тебя щит: тяжёлые удары он и так блокирует.",
    "statdesc.heavyHitMagic": "Не действует с магическим оружием.",
  },
  zh: {
    "stat.heavyHit": "重击缓冲",
    "statdesc.heavyHit":
      "板甲和皮甲部件能缓冲重击。单次敌方攻击中超过你最大生命值 {threshold}% 的部分会按此比例降低。每件板甲提供 {plate}%，每件皮甲提供 {leather}%，最多 {max}%。流血、灼烧和中毒不受影响。",
    "statdesc.heavyHitShield": "装备盾牌时无效，格挡本身已能应对重击。",
    "statdesc.heavyHitMagic": "使用法系武器时无效。",
  },
});
