import type { PrestigeAscendChoice } from "@hearthforge/engine";
import type { AscendRunResult } from "../game/GameContext";
import { runWithScreenFade } from "./screenFade";

// claude:2026-12-05T11:38:55+01:00 — Hardmode (1.5): EIN Aufstiegspfad für den Altar und den erzwungenen Aschesturz (Asche-Überblendung, danach `ascendRun` aus GameContext:
// Speichern, Sicherung, `ascend`, Speichern, Remount). Bei Erfolg ist der Spielbaum danach neu aufgebaut; bei einem Fehler bleibt alles unverändert.
export async function runAscendWithFade(
  ascendRun: (choice: PrestigeAscendChoice) => Promise<AscendRunResult>,
  choice: PrestigeAscendChoice,
): Promise<AscendRunResult> {
  let result: AscendRunResult = { ok: false, reason: "busy" };
  // claude:2026-12-05T15:20:00+01:00 — Wirft der Ablauf, hellt die Blende trotzdem auf (screenFade) und der Aufrufer bekommt einen Fehlergrund statt eines hängenden Knopfs.
  try {
    await runWithScreenFade(async () => {
      result = await ascendRun(choice);
    }, { tone: "ash" });
  } catch {
    result = { ok: false, reason: "write_failed" };
  }
  return result;
}
