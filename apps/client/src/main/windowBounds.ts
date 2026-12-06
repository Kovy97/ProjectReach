// claude:2026-12-05T08:24:47+01:00 — Update 1.5 (Spieler-Wunsch): Fenster merkt sich Monitor, Position, Größe und
// „maximiert“ über Neustarts. Diese Datei ist bewusst frei von Electron-Importen, damit die Prüflogik testbar bleibt
// (windowBounds.test.ts). Lesen/Schreiben und die Fenster-Ereignisse hängen in window.ts.

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Gespeicherter Fensterzustand: die NORMALEN Außenmaße (nicht maximiert, nicht Vollbild) plus „maximiert“. */
export interface SavedWindowBounds extends Rect {
  maximized: boolean;
}

/** Mindestfläche (px), die vom gespeicherten Fenster auf einem Monitor liegen muss, damit es dort wieder aufgeht. */
const MIN_VISIBLE_W = 160;
const MIN_VISIBLE_H = 120;

const finite = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);

/**
 * Prüft eine gelesene Datei. Unsinn (fehlende Felder, NaN, Größe ≤ 0, absurd groß) → null, dann startet das Fenster wie
 * bisher. Die Datei liegt im userData-Ordner und kann von Hand verändert worden sein.
 */
export function parseSavedWindowBounds(raw: unknown): SavedWindowBounds | null {
  if (!raw || typeof raw !== "object") return null;
  const o = raw as Record<string, unknown>;
  if (!finite(o.x) || !finite(o.y) || !finite(o.width) || !finite(o.height)) return null;
  if (o.width <= 0 || o.height <= 0 || o.width > 100_000 || o.height > 100_000) return null;
  if (Math.abs(o.x) > 1_000_000 || Math.abs(o.y) > 1_000_000) return null;
  return {
    x: Math.round(o.x),
    y: Math.round(o.y),
    width: Math.round(o.width),
    height: Math.round(o.height),
    maximized: o.maximized === true,
  };
}

function overlapArea(a: Rect, b: Rect): number {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * Wo das Fenster beim Start aufgehen soll, aus den gespeicherten Maßen und den AKTUELL angeschlossenen Monitoren
 * (Arbeitsflächen ohne Taskleiste). Gewählt wird der Monitor mit der größten Überdeckung. Liegt zu wenig des Fensters
 * auf irgendeinem Monitor (z. B. zweiter Bildschirm abgesteckt, Auflösung kleiner geworden), kommt null zurück und das
 * Fenster startet wie bisher auf dem Hauptmonitor. Sonst wird die Größe auf die Arbeitsfläche begrenzt (nicht unter die
 * Mindestgröße, soweit der Monitor sie hergibt) und das Fenster vollständig auf diesen Monitor geschoben, damit die
 * Titelleiste immer greifbar ist.
 */
export function resolveStartBounds(
  saved: SavedWindowBounds,
  workAreas: readonly Rect[],
  minSize: { width: number; height: number },
): { bounds: Rect; workArea: Rect } | null {
  let best: Rect | null = null;
  let bestArea = 0;
  for (const wa of workAreas) {
    const a = overlapArea(saved, wa);
    if (a > bestArea) {
      bestArea = a;
      best = wa;
    }
  }
  if (!best) return null;
  const visW = Math.min(saved.x + saved.width, best.x + best.width) - Math.max(saved.x, best.x);
  const visH = Math.min(saved.y + saved.height, best.y + best.height) - Math.max(saved.y, best.y);
  if (visW < Math.min(MIN_VISIBLE_W, saved.width) || visH < Math.min(MIN_VISIBLE_H, saved.height)) return null;

  const width = Math.min(best.width, Math.max(saved.width, Math.min(minSize.width, best.width)));
  const height = Math.min(best.height, Math.max(saved.height, Math.min(minSize.height, best.height)));
  const x = Math.min(Math.max(saved.x, best.x), best.x + best.width - width);
  const y = Math.min(Math.max(saved.y, best.y), best.y + best.height - height);
  return { bounds: { x, y, width, height }, workArea: best };
}
