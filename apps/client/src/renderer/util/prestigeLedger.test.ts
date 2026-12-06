import { describe, expect, it } from "vitest";
import type { PrestigePointsLedger } from "@hearthforge/engine";
import { buildLedgerRows } from "./prestigeLedger";

// claude:2026-12-06T13:06:38+01:00 — Abschluss-Prüflauf 1.5, 06.12.: Aschesturz-Bilanz nennt den Hardmode-Zuschlag, sodass die Zeilen zur Summe aufgehen.
function ledger(fromHardmode: number): PrestigePointsLedger {
  return {
    lines: [
      { key: "base", points: 10 },
      { key: "gold", points: 8 },
    ],
    runSubtotal: 18,
    mult: 0,
    fromMult: 0,
    fromHardmode,
    total: 18 + fromHardmode,
  } as unknown as PrestigePointsLedger;
}

const t = (key: string): string => key;

describe("buildLedgerRows (Hardmode-Zuschlag)", () => {
  it("fügt vor der Summe eine Zuschlagszeile ein und die Zeilen gehen auf", () => {
    const rows = buildLedgerRows(ledger(4), t);
    const sumLines = rows.filter((r) => r.kind === "line").reduce((n, r) => n + r.value, 0);
    expect(rows.map((r) => r.key)).toEqual(["base", "gold", "hardmode", "total"]);
    expect(sumLines).toBe(rows[rows.length - 1]!.value);
  });

  it("zeigt ohne Hardmode keine Zuschlagszeile", () => {
    expect(buildLedgerRows(ledger(0), t).some((r) => r.key === "hardmode")).toBe(false);
  });
});
