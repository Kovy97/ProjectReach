// claude:2026-12-05T08:18:35+01:00 — Update 1.5: Paket-Texte dürfen weder untereinander noch mit den Basis-Texten
// kollidieren (ein Spread würde sonst still überschreiben). Vollständigkeit/Platzhalter prüft qa2-ui-i18n.test.ts.
import { describe, expect, it } from "vitest";
import { UI_TEXT_BASE_KEYS } from "../translations";
import { U15_FRAGMENTS } from "./index";

describe("1.5-Paket-Texte", () => {
  it("kein Schlüssel doppelt (zwischen Paketen oder mit translations.ts)", () => {
    const base = new Set(UI_TEXT_BASE_KEYS);
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const [pkg, f] of Object.entries(U15_FRAGMENTS)) {
      for (const k of Object.keys(f.en)) {
        if (base.has(k)) dupes.push(`${pkg}:${k} (Basis)`);
        const prev = seen.get(k);
        if (prev) dupes.push(`${pkg}:${k} (auch in ${prev})`);
        seen.set(k, pkg);
      }
    }
    expect(dupes).toEqual([]);
  });
});
