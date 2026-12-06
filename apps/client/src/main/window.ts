import { app, BrowserWindow, ipcMain, screen } from "electron";
import type { IpcMainInvokeEvent } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseSavedWindowBounds, resolveStartBounds } from "./windowBounds"; // claude:2026-12-05T08:24:47+01:00 — 1.5 Fenster merken
import type { Rect, SavedWindowBounds } from "./windowBounds";

/**
 * Start-Fenstermodus (Chef-Auftrag 2026-07-23): bestimmt, WIE das Fenster beim nächsten
 * Programmstart erzeugt wird (echtes Vollbild / randloses Fenster / klassisches 1920×1080-
 * Fenster). Muss VOR `new BrowserWindow(...)` bekannt sein — `frame` lässt sich nach der
 * Fenster-Erstellung nicht mehr nachträglich ändern (Electron-Limitierung).
 */
export type WindowMode = "fullscreen" | "borderless" | "windowed";

const WINDOW_MODE_FILENAME = "window-mode.json";

function windowModeFilePath(): string {
  return join(app.getPath("userData"), WINDOW_MODE_FILENAME);
}

/**
 * Liest den gespeicherten Fenstermodus SYNCHRON — `main/index.ts` braucht das Ergebnis, bevor
 * das Fenster erzeugt wird, ein async fs-Read würde die App-Init-Reihenfolge unnötig verkomplizieren
 * für eine einzelne winzige Config-Datei. Fehlt/kaputt die Datei → Default "fullscreen" (Chef-Vorgabe
 * 2026-07-23: Vollbild-Start für maximale Trailer-/Intro-Wirkung). Im Dev (`isDev`) ist der Default
 * stattdessen "windowed" (Chef testet parallel in 1080p-Fenstern) — eine ECHTE, vorhandene
 * Config-Datei gewinnt aber AUCH im Dev, damit eine bewusst gewählte Einstellung nicht überschrieben wird.
 */
export function readWindowModeSync(isDev: boolean): WindowMode {
  try {
    const raw = readFileSync(windowModeFilePath(), "utf-8");
    const parsed = JSON.parse(raw) as { mode?: unknown };
    if (parsed.mode === "fullscreen" || parsed.mode === "borderless" || parsed.mode === "windowed") {
      return parsed.mode;
    }
  } catch {
    // Datei fehlt (Erststart) oder ist kaputt → Default unten.
  }
  return isDev ? "windowed" : "fullscreen";
}

function writeWindowModeSync(mode: WindowMode): void {
  try {
    writeFileSync(windowModeFilePath(), JSON.stringify({ mode }), "utf-8");
  } catch (err) {
    // Best effort — z.B. Datenträger voll/schreibgeschützt. Kein Blocker: die Wahl wirkt dann
    // nur für die laufende Session (fullscreen/windowed), nicht für den nächsten Start.
    console.error("[window] Fenstermodus konnte nicht gespeichert werden:", err);
  }
}

/**
 * Bounds, die ein Display exakt ausfüllen — für den randlosen Fenstermodus (frame:false).
 * claude:2026-12-05T08:24:47+01:00 — 1.5: der Monitor, auf dem das Fenster zuletzt lag (falls noch angeschlossen),
 * sonst wie bisher das PRIMÄRE Display.
 */
export function borderlessBounds(start?: WindowStart | null): { x: number; y: number; width: number; height: number } {
  if (start) return screen.getDisplayMatching(start.bounds).bounds;
  return screen.getPrimaryDisplay().bounds;
}

// ── 1.5: Fenster merken (Monitor, Position, Größe, maximiert) ───────────────────────────────────────
// claude:2026-12-05T08:24:47+01:00 — Spieler-Wunsch: „When I restart the game, it always launches on the first monitor
// and never remembers the custom window size.“ Gespeichert werden die NORMALEN Außenmaße (getNormalBounds) plus
// „maximiert“ in userData/window-bounds.json. Die Prüfung, ob der Monitor noch da ist, steckt in windowBounds.ts.

const WINDOW_BOUNDS_FILENAME = "window-bounds.json";

function windowBoundsFilePath(): string {
  return join(app.getPath("userData"), WINDOW_BOUNDS_FILENAME);
}

export interface WindowStart {
  /** Außenmaße auf einem angeschlossenen Monitor (schon begrenzt/verschoben). */
  bounds: Rect;
  /** Arbeitsfläche dieses Monitors (für das Zentrieren im Vollbildmodus). */
  workArea: Rect;
  maximized: boolean;
}

/** Liest window-bounds.json SYNCHRON (vor der Fenster-Erstellung). Fehlt/kaputt/Monitor weg → null = Start wie bisher. */
export function readWindowStartSync(minSize: { width: number; height: number }): WindowStart | null {
  let saved: SavedWindowBounds | null = null;
  try {
    saved = parseSavedWindowBounds(JSON.parse(readFileSync(windowBoundsFilePath(), "utf-8")));
  } catch {
    return null; // Erststart oder kaputte Datei
  }
  if (!saved) return null;
  const resolved = resolveStartBounds(saved, screen.getAllDisplays().map((d) => d.workArea), minSize);
  if (!resolved) return null;
  return { bounds: resolved.bounds, workArea: resolved.workArea, maximized: saved.maximized };
}

/** Zuletzt gespeicherter (bzw. beim Start gelesener) Zustand. */
let lastSaved: SavedWindowBounds | null = null;

function writeWindowBoundsSync(b: SavedWindowBounds): void {
  lastSaved = b;
  try {
    writeFileSync(windowBoundsFilePath(), JSON.stringify(b), "utf-8");
  } catch (err) {
    // Best effort wie beim Fenstermodus: ohne Datei startet das Fenster beim nächsten Mal wie bisher.
    console.error("[window] Fensterposition konnte nicht gespeichert werden:", err);
  }
}

/**
 * Aktuellen Zustand sichern.
 * - Fenster: normale Außenmaße + „maximiert“.
 * - Vollbild: die selbst gewählte Fenstergröße NICHT mit der Vollbild-Rückfallgröße überschreiben. Gemerkt wird nur ein
 *   Monitorwechsel: liegt das Vollbild auf einem anderen Monitor als der gespeicherte Zustand, wandert der gespeicherte
 *   Zustand (gleiche Größe, zentriert) auf diesen Monitor.
 */
function saveWindowBounds(win: BrowserWindow): void {
  if (win.isDestroyed()) return;
  if (win.isFullScreen()) {
    const display = screen.getDisplayMatching(win.getBounds());
    const prev = lastSaved;
    if (prev && screen.getDisplayMatching(prev).id === display.id) return;
    const base = prev ?? win.getNormalBounds();
    const wa = display.workArea;
    const width = Math.min(base.width, wa.width);
    const height = Math.min(base.height, wa.height);
    writeWindowBoundsSync({
      x: Math.round(wa.x + (wa.width - width) / 2),
      y: Math.round(wa.y + (wa.height - height) / 2),
      width,
      height,
      maximized: prev?.maximized ?? false,
    });
    return;
  }
  const n = win.getNormalBounds();
  if (!(n.width > 0 && n.height > 0)) return;
  // claude:2026-12-05T15:19:14+01:00 — Review 1.5: minimiert meldet Windows isMaximized() = false; dann den zuletzt gesicherten Stand behalten,
  // sonst ginge „maximiert“ verloren, wenn das Spiel aus der Taskleiste geschlossen wird.
  const maximized = win.isMinimized() ? (lastSaved?.maximized ?? false) : win.isMaximized();
  writeWindowBoundsSync({ x: n.x, y: n.y, width: n.width, height: n.height, maximized });
}

/**
 * Hängt die Ereignisse an: Verschieben/Größe/Maximieren sichern gebündelt (500 ms), Schließen sofort. Nicht im randlosen
 * Modus (dort füllt das Fenster den Monitor, das würde die Fenstergröße für den Fenstermodus überschreiben).
 */
export function trackWindowBounds(win: BrowserWindow, start: WindowStart | null, startedFullscreen = false): void {
  lastSaved = start ? { ...start.bounds, maximized: start.maximized } : null;
  // claude:2026-12-05T15:19:14+01:00 — Review 1.5: Startmodus Vollbild. Das Fenster wurde mit der 1920×1080-Rückfallgröße gebaut; verlässt der
  // Spieler das Vollbild (F11/Optionen), stellen wir beim ERSTEN Verlassen seine gespeicherte Fenstergröße/-lage her,
  // statt sie mit der Rückfallgröße zu überschreiben.
  let restoreOnLeave = startedFullscreen && start !== null;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = (): void => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      saveWindowBounds(win);
    }, 500);
  };
  win.on("resize", schedule);
  win.on("move", schedule);
  win.on("maximize", schedule);
  win.on("unmaximize", schedule);
  win.on("enter-full-screen", schedule);
  win.on("leave-full-screen", () => {
    if (restoreOnLeave && start) {
      restoreOnLeave = false; // claude:2026-12-05T15:19:14+01:00
      win.setBounds(start.bounds);
      if (start.maximized) win.maximize();
    }
    schedule();
  });
  win.on("close", () => {
    if (timer) clearTimeout(timer);
    timer = null;
    saveWindowBounds(win);
  });
}

/**
 * Fenster-IPC: Vollbild-Steuerung (bestehend, F11 + Optionen) + der neue Start-Fenstermodus.
 * Die Handler operieren immer auf dem Fenster des aufrufenden WebContents,
 * damit sie auch bei mehreren Fenstern korrekt zielen.
 */
export function registerWindowHandlers(): void {
  const winOf = (event: IpcMainInvokeEvent): BrowserWindow | null =>
    BrowserWindow.fromWebContents(event.sender);

  ipcMain.handle("window:get-fullscreen", (event) => winOf(event)?.isFullScreen() ?? false);

  ipcMain.handle("window:set-fullscreen", (event, flag: unknown) => {
    const win = winOf(event);
    if (!win) return false;
    win.setFullScreen(!!flag);
    return win.isFullScreen();
  });

  ipcMain.handle("window:toggle-fullscreen", (event) => {
    const win = winOf(event);
    if (!win) return false;
    win.setFullScreen(!win.isFullScreen());
    return win.isFullScreen();
  });

  ipcMain.handle("window:get-window-mode", () =>
    readWindowModeSync(!!process.env["ELECTRON_RENDERER_URL"]),
  );

  // Schreibt den Modus fürs NÄCHSTE Startup und wendet an, was zur Laufzeit sicher anwendbar ist:
  // fullscreen↔windowed lassen sich sofort über setFullScreen umschalten. "borderless" ändert
  // `frame`, das ist nach der Fenster-Erstellung nicht mehr live änderbar → wirkt erst ab dem
  // nächsten Start (die Renderer-Seite kommuniziert das entsprechend, s. util/display.ts).
  ipcMain.handle("window:set-window-mode", (event, mode: unknown) => {
    if (mode !== "fullscreen" && mode !== "borderless" && mode !== "windowed") return false;
    writeWindowModeSync(mode);
    const win = winOf(event);
    if (win && mode === "fullscreen") win.setFullScreen(true);
    if (win && mode === "windowed") win.setFullScreen(false);
    return true;
  });
}
