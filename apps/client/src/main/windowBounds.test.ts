// claude:2026-12-05T08:24:47+01:00 — Update 1.5: Fenster merken. Belegt: gültige Datei wird gelesen, Unsinn verworfen,
// zweiter Monitor wird wiedergefunden, abgesteckter Monitor fällt auf den Standardstart zurück, Größe/Lage werden auf die
// Arbeitsfläche begrenzt, die Mindestgröße bleibt erhalten.
import { describe, expect, it } from "vitest";
import { parseSavedWindowBounds, resolveStartBounds } from "./windowBounds";

const PRIMARY = { x: 0, y: 0, width: 1920, height: 1040 }; // 1080p mit Taskleiste
const SECOND = { x: 1920, y: 0, width: 2560, height: 1400 }; // rechts daneben, 1440p
const MIN = { width: 1360, height: 720 };

describe("parseSavedWindowBounds", () => {
  it("liest gültige Werte und rundet", () => {
    expect(parseSavedWindowBounds({ x: 2000.4, y: 50, width: 1600, height: 900.6, maximized: true })).toEqual({
      x: 2000,
      y: 50,
      width: 1600,
      height: 901,
      maximized: true,
    });
  });

  it("maximized fehlt oder ist kein true → false", () => {
    expect(parseSavedWindowBounds({ x: 0, y: 0, width: 1400, height: 800 })?.maximized).toBe(false);
    expect(parseSavedWindowBounds({ x: 0, y: 0, width: 1400, height: 800, maximized: "yes" })?.maximized).toBe(false);
  });

  it("verwirft Unsinn", () => {
    for (const bad of [
      null,
      "x",
      42,
      {},
      { x: 0, y: 0, width: 0, height: 800 },
      { x: 0, y: 0, width: 1400, height: -1 },
      { x: Number.NaN, y: 0, width: 1400, height: 800 },
      { x: 0, y: 0, width: "1400", height: 800 },
      { x: 0, y: 0, width: 1e9, height: 800 },
      { x: 5e7, y: 0, width: 1400, height: 800 },
    ]) {
      expect(parseSavedWindowBounds(bad)).toBeNull();
    }
  });
});

describe("resolveStartBounds", () => {
  it("Fenster auf dem zweiten Monitor bleibt dort, in der gespeicherten Größe", () => {
    const saved = { x: 2100, y: 100, width: 1700, height: 1000, maximized: false };
    expect(resolveStartBounds(saved, [PRIMARY, SECOND], MIN)).toEqual({
      bounds: { x: 2100, y: 100, width: 1700, height: 1000 },
      workArea: SECOND,
    });
  });

  it("zweiter Monitor abgesteckt → null (Start wie bisher auf dem Hauptmonitor)", () => {
    const saved = { x: 2100, y: 100, width: 1700, height: 1000, maximized: false };
    expect(resolveStartBounds(saved, [PRIMARY], MIN)).toBeNull();
  });

  it("nur ein schmaler Streifen sichtbar → null", () => {
    const saved = { x: 1850, y: 100, width: 1700, height: 1000, maximized: false }; // 70 px auf PRIMARY
    expect(resolveStartBounds(saved, [PRIMARY], MIN)).toBeNull();
  });

  it("über die Kante ragendes Fenster wird vollständig auf den Monitor geschoben", () => {
    const saved = { x: 1000, y: -50, width: 1600, height: 900, maximized: false };
    expect(resolveStartBounds(saved, [PRIMARY], MIN)?.bounds).toEqual({ x: 320, y: 0, width: 1600, height: 900 });
  });

  it("über zwei Monitore gespannt → der Monitor mit der größten Überdeckung gewinnt", () => {
    const saved = { x: 1500, y: 100, width: 1400, height: 900, maximized: false }; // 420 px links, 980 px rechts
    const r = resolveStartBounds(saved, [PRIMARY, SECOND], MIN);
    expect(r?.workArea).toEqual(SECOND);
    expect(r?.bounds).toEqual({ x: 1920, y: 100, width: 1400, height: 900 });
  });

  it("Auflösung kleiner geworden → Größe auf die Arbeitsfläche begrenzt", () => {
    const small = { x: 0, y: 0, width: 1366, height: 728 };
    const saved = { x: 100, y: 50, width: 1900, height: 1000, maximized: true };
    expect(resolveStartBounds(saved, [small], MIN)?.bounds).toEqual({ x: 0, y: 0, width: 1366, height: 728 });
  });

  it("zu kleine gespeicherte Größe wird auf die Mindestgröße angehoben (soweit der Monitor reicht)", () => {
    const saved = { x: 100, y: 100, width: 800, height: 500, maximized: false };
    expect(resolveStartBounds(saved, [PRIMARY], MIN)?.bounds).toEqual({ x: 100, y: 100, width: 1360, height: 720 });
  });

  it("Monitor links vom Hauptmonitor (negative Koordinaten) funktioniert", () => {
    const left = { x: -1920, y: 0, width: 1920, height: 1040 };
    const saved = { x: -1700, y: 80, width: 1500, height: 850, maximized: false };
    expect(resolveStartBounds(saved, [PRIMARY, left], MIN)).toEqual({
      bounds: { x: -1700, y: 80, width: 1500, height: 850 },
      workArea: left,
    });
  });

  it("keine Monitore gemeldet → null", () => {
    expect(resolveStartBounds({ x: 0, y: 0, width: 1400, height: 800, maximized: false }, [], MIN)).toBeNull();
  });
});
