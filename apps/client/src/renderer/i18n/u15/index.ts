// claude:2026-12-05T08:18:35+01:00 — Update 1.5: führt die Paket-Texte zusammen. Doppelte Schlüssel (untereinander
// oder mit translations.ts) prüft u15.test.ts.
import type { Locale } from "@hearthforge/shared";
import { LOCALES } from "@hearthforge/shared";
import { altar } from "./altar";
import { combatUi } from "./combatUi";
import { drops } from "./drops";
import { finalCombat } from "./finalCombat"; // claude:2026-12-06T12:53:47+01:00 — Abschluss-Prüflauf
import { finalMisc } from "./finalMisc"; // claude:2026-12-06T12:53:47+01:00 — Abschluss-Prüflauf
import { hardmode } from "./hardmode"; // claude:2026-12-05T10:14:56+01:00
import { misc } from "./misc";
import { pets } from "./pets";
import { smokehouse } from "./smokehouse";
import { tower } from "./tower"; // claude:2026-12-06T11:25:44+01:00 — Turm-Hinweis
import { survival } from "./survival"; // claude:2026-12-05T14:56:12+01:00 — Wuchtdämpfung (K3)

export const U15_FRAGMENTS: Record<string, { [L in Locale]: Record<string, string> }> = {
  altar,
  combatUi,
  drops,
  finalCombat,
  finalMisc,
  hardmode,
  misc,
  pets,
  smokehouse,
  survival,
  tower,
};

function merge(): Record<Locale, Record<string, string>> {
  const out = Object.fromEntries(LOCALES.map((l) => [l, {} as Record<string, string>])) as Record<Locale, Record<string, string>>;
  for (const f of Object.values(U15_FRAGMENTS)) {
    for (const l of LOCALES) Object.assign(out[l], f[l]);
  }
  return out;
}

export const U15_TEXT: Record<Locale, Record<string, string>> = merge();
