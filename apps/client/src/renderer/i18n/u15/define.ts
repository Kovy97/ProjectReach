// claude:2026-12-05T08:18:35+01:00 — Update 1.5: UI-Texte je Arbeitspaket in eigenen Dateien (kein paralleles
// Schreiben in translations.ts). `fragment()` erzwingt beim Kompilieren, dass alle 7 Sprachen exakt dieselben
// Schlüssel tragen. Zusammengeführt wird in ./index.ts, eingehängt in UI_TEXT (translations.ts).
import type { Locale } from "@hearthforge/shared";

export type U15Fragment<K extends string> = { [L in Locale]: Record<K, string> };

export function fragment<K extends string>(f: U15Fragment<K>): U15Fragment<K> {
  return f;
}
