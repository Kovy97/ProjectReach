import type {
  ActionDef,
  ActionId,
  CampBoostKind,
  CampBuildingId,
  CampRefineSlot,
  CampState,
  ContentDB,
  GameState,
  ItemId,
} from "@hearthforge/shared";
import { CAMP_MAX_BUILDING_LEVEL, campBoostSum } from "@hearthforge/shared";
import { levelFromXp } from "./leveling";
import { itemCount, removeItem, canHold, freeSlots, MAX_STACK } from "./inventory"; // claude:2026-12-05T08:30:46+01:00 — 1.5 P2: Platzprüfung für Mehr-Stück-Ausstoß
import { canDeposit } from "./bank";
import { grantLoot } from "./mail";
import { campBoostCached, campBuildingLevel } from "./camp";

/**
 * Offline-Veredelung (Schmelzofen / Räucherhaus) — Das Lager Phase 1, Task #359, SAVE_VERSION 77.
 *
 * Bindende Grundlage: design/encampment-balance.md §4 (Spezifikation + Raten-Nachweis) und §7
 * (Guards). Die Anlagen veredeln „nebenher" — LIVE wie OFFLINE, weil `tickCampRefine` PRO TICK in
 * der Tick-Schleife von tick.ts `advance()` läuft (seit Task #335) und damit denselben Pfad wie
 * der Offline-Catch-up nimmt.
 *
 * DIE VIER EISERNEN REGELN DIESES MODULS (balance.md §4.3):
 *  1. KEIN RNG-Zug — nichts hier zieht `state.rng`/`state.eliteRng`. Die RNG-Sequenz bleibt
 *     bit-identisch ⇒ alle bestehenden Determinismus-/Sim-Fixtures sind unberührt.
 *  2. KEIN XP und KEIN Mastery-XP — die Anlage ersetzt kein aktives Skilling, sie spart nur Zeit.
 *     Auch `stats.itemsCrafted`/`craftedById` bleiben unberührt: veredelte Barren zählen nicht als
 *     „geschmiedet" (sonst würden Crafting-Quests/Achievements offline durchlaufen).
 *  3. KEINE Preservation, KEIN Doppelertrag — strikt 1 Rezept-Ausstoß je Durchlauf.
 *  4. KEINE Zeit aus dem Nichts — `accMs` sammelt ausschließlich GETICKTE Spielzeit; ohne
 *     gebautes Gebäude (Rate 0) und ohne gewähltes Rezept passiert gar nichts.
 *
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2 (Spieler-Report, Chef-Vorgabe E2): ab
 * Räucherhaus-Stufe III laufen zusätzlich die MEHR-Zutaten-Rezepte aus „Eintöpfe & Festmahle"
 * und „Feldfrüchte & Backwaren" (`REFINE_EXTENSIONS`). Die vier Regeln gelten unverändert: alle
 * Zutaten werden je Durchlauf in exakter Rezeptmenge verbraucht (alles oder nichts), der Ausstoß
 * bleibt der EINE garantierte Rezept-Output (bei Festmahlen 2–4 Stück je Durchlauf, genau wie beim
 * aktiven Kochen), kein RNG, kein XP. Die Rate zählt Durchläufe pro Stunde (20/40/60); für die
 * Erweiterungs-Rezepte ist sie seit Chef-Entscheid E6 (claude:2026-12-05T08:59:57+01:00) an die
 * Rezeptdauer gekoppelt (höchstens 20 % der aktiven Grundrate, `recipeRateFor`). Stufe I/II und
 * alle Basisrezepte verhalten sich exakt wie vorher. Die Stufe ist Spielstand, keine Struktur:
 * `isRefineRecipe` sagt „irgendwann zulässig", die Stufe prüfen die Verben und der Tick
 * (`refineRecipeUnlocked`).
 *
 * DETERMINISMUS offline==online: die Verarbeitung ist reine Akkumulator-Arithmetik
 * (`accMs += dtMs`, dann so viele Durchläufe wie hineinpassen). Bei KONSTANTEM Input/Platz ist sie
 * chunk-invariant (Guard: refine.test.ts „ein 8-h-Sprung == 288 000 Einzel-Ticks"); ändert sich
 * der Bestand IM Fenster (Input entsteht erst aus einer laufenden Aktion), zählt die AUFRUF-Form —
 * darum tickt `advance` die Anlage seit Task #335 PRO TICK statt einmal pro Fenster (Guard:
 * camp-audit-334x.test.ts Test 3, Byte-Gleichheit).
 */

/** Die beiden Veredelungs-Arten. Der Schmelzofen schmilzt, das Räucherhaus räuchert. */
const REFINE_KINDS = ["smeltRate", "smokeRate"] as const;
export type RefineKind = (typeof REFINE_KINDS)[number];

/** Eine Stunde in ms — die Raten aus dem Balance-Doc sind „Stück pro Stunde" (20/40/60). */
const MS_PER_HOUR = 3_600_000;

/**
 * Skill, den ein Gebäude verarbeitet (balance.md §4.1): der Schmelzofen ausschließlich Smithing-
 * Schmelzrezepte, das Räucherhaus ausschließlich 1-Zutat-Kochrezepte.
 */
const REFINE_SKILL: Record<RefineKind, "smithing" | "cooking"> = {
  smeltRate: "smithing",
  smokeRate: "cooking",
};

/**
 * Namens-Präfix der zulässigen Rezepte je Art (balance.md §4.1 wörtlich: „Schmelzofen nur
 * `smelt_*` (Erz→Barren), Räucherhaus nur 1-Zutat-Rezepte (`cook_<fisch/fleisch>`)"). Das Präfix
 * schließt zusätzlich zum Skill-Filter artfremde Rezepte desselben Skills aus (z.B. `forge_*`
 * oder `recycle_*` im Smithing).
 */
const REFINE_PREFIX: Record<RefineKind, string> = {
  smeltRate: "smelt_",
  smokeRate: "cook_",
};

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2 (Chef-Vorgabe E2): Stufen-Erweiterung einer
 * Anlage. Ab `minLevel` dürfen zusätzlich Rezepte der genannten Kategorien mit MEHREREN Zutaten
 * laufen (je Zutat eine eigene Ware, jede Menge > 0). Alle übrigen Bedingungen (fester Einzel-
 * Output, kein `successBase`) bleiben. Rezepte, die schon die Basisform erfüllen (1 Zutat bzw.
 * 1 Hauptstoff + Kohle), bleiben ab Stufe I zulässig, auch in diesen Kategorien — Stufe I/II
 * verhalten sich damit exakt wie vor 1.5. Der Schmelzofen hat keine Erweiterung (Legierungen wie
 * `smelt_bronze` bleiben aktives Handwerk).
 */
interface RefineExtension {
  /** Ausbaustufe, ab der die Erweiterung greift. */
  minLevel: number;
  /** `ActionDef.category`-IDs, deren Mehr-Zutaten-Rezepte ab `minLevel` laufen. */
  categories: readonly string[];
}

const REFINE_EXTENSIONS: Partial<Record<RefineKind, RefineExtension>> = {
  // Stufe III = Endstufe des Räucherhauses (Spieler-Vorschlag, Chef-Vorgabe E2).
  smokeRate: { minLevel: 3, categories: ["cook_feasts", "cook_crops"] },
};

/**
 * claude:2026-12-05T08:59:57+01:00 — Update 1.5 P2, Chef-Entscheid E6: Höchstanteil (in Prozent) an
 * der AKTIVEN Grundrate eines Rezepts, den die Anlage bei Erweiterungs-Rezepten liefern darf.
 * Aktive Grundrate = 3 600 000 / `durationMs` Aktionen pro Stunde (ohne Boosts, Bezug wie
 * encampment-balance.md §4). 20 % = der Höchstwert der bisherigen 1-Zutat-Rezepte (`cook_idolscale`
 * 12 s bei 60/h); die 30-%-Leitplanke aus §4 bleibt damit sicher eingehalten. Basisrezepte sind
 * davon nicht betroffen (Rate unverändert, bit-gleich).
 */
const REFINE_EXTENSION_MAX_SHARE_PCT = 20;

/**
 * Zeigt die Rezeptwahl dieser Anlage Gruppen (je Kategorie)? Das Räucherhaus ja (Fisch, Fleisch,
 * Eintöpfe, Feldfrüchte), der Schmelzofen nein: dort trägt jedes Barren-Rezept seine eigene
 * Kategorie, Gruppen wären lauter Einzeiler.
 */
const REFINE_GROUPED: Record<RefineKind, boolean> = {
  smeltRate: false,
  smokeRate: true,
};

// ── Gebäude-Auflösung ───────────────────────────────────────────────────────────────────────────

/**
 * Cache für `refineBuildingId` — reine Funktion der CONTENT-Identität (der Katalog ist zur
 * Laufzeit unveränderlich; Tests mit eigenem `bare`-Katalog bekommen über die WeakMap-Identität
 * automatisch einen frischen Eintrag). Nötig seit dem per-Tick-Umbau (Task #335): der Katalog-Scan
 * lief sonst bis zu ~2 × 300k-mal pro 8-h-Offline-Catch-up.
 */
const buildingIdCache = new WeakMap<ContentDB, Partial<Record<RefineKind, CampBuildingId | null>>>();

/**
 * Die Gebäude-ID zu einer Veredelungs-Art — KATALOG-getrieben (Muster camp.ts `campKindAtMaxLevel`):
 * gesucht wird das Gebäude, dessen Stufen diese Rate liefern. Kein Hardcoding von `camp_smelter`/
 * `camp_smokehouse`; benennt der Content je um, wandert die Anlage automatisch mit. null ohne
 * Katalog / ohne passendes Gebäude (dann ist das Feature komplett inert).
 */
export function refineBuildingId(content: ContentDB, kind: RefineKind): CampBuildingId | null {
  let entry = buildingIdCache.get(content);
  if (!entry) {
    entry = {};
    buildingIdCache.set(content, entry);
  }
  const cached = entry[kind];
  if (cached !== undefined) return cached;
  let found: CampBuildingId | null = null;
  for (const b of content.campBuildings ?? []) {
    if (b.levels.some((l) => l.boost.kind === (kind as CampBoostKind))) {
      found = b.id;
      break;
    }
  }
  entry[kind] = found;
  return found;
}

/**
 * Die Veredelungs-Art eines Gebäudes (Umkehrung von `refineBuildingId`) — null, wenn das Gebäude
 * gar keine Veredelungs-Anlage ist. Der EINE Zulässigkeits-Test für `camp.refine`-Schlüssel
 * (Engine-Verben UND persistence-Sanitize denken in dieser Funktion).
 */
export function refineKindOf(content: ContentDB, buildingId: CampBuildingId): RefineKind | null {
  for (const kind of REFINE_KINDS) {
    if (refineBuildingId(content, kind) === buildingId) return kind;
  }
  return null;
}

/**
 * Durchsatz-Rate eines Veredelungs-Gebäudes in Stück/h (Summe der gebauten Stufen-Deltas:
 * 20/40/60). 0 ohne gebautes Gebäude ⇒ die Anlage ruht (Guard: ohne Lager passiert NICHTS).
 * Seit Task #335 über den GECACHTEN Boost-Pfad (camp.ts `campBoostCached`, der sanktionierte
 * Per-Tick-Lesepfad laut balance.md §7.1 — sein Doc-Kommentar nennt die Veredelung explizit):
 * dieselben Werte, aber ohne Gebäude-Scan pro Tick. Cache-Vertrag beachten: wer `camp.buildings`
 * direkt mutiert (Tests!), muss `camp.buildSeq` mit anfassen.
 */
export function refineRatePerHour(state: GameState, content: ContentDB, kind: RefineKind): number {
  return Math.max(0, campBoostCached(state, content, kind as CampBoostKind));
}

/**
 * Spielzeit EINES Durchlaufs in ms (`3 600 000 / Rate`, aufgerundet auf ganze ms — der Akkumulator
 * rechnet in ganzen ms und darf nie durch eine 0-Dauer in eine Endlosschleife laufen).
 * `Number.POSITIVE_INFINITY` bei Rate 0 (Anlage ruht) — dann schließt NIE ein Durchlauf ab.
 */
export function refineMsPerRun(rate: number): number {
  if (!(rate > 0) || !Number.isFinite(rate)) return Number.POSITIVE_INFINITY;
  return Math.max(1, Math.ceil(MS_PER_HOUR / rate));
}

/**
 * claude:2026-12-05T08:59:57+01:00 — Update 1.5 P2, Chef-Entscheid E6: Durchläufe pro Stunde für EIN
 * Rezept bei der Gebäude-Rate `buildingRate` (20/40/60).
 *
 *  - Basisrezepte (`minLevel` 1, alles von vor 1.5): exakt `buildingRate` — bit-gleich.
 *  - Erweiterungs-Rezepte (erst ab Stufe III zulässig): an die Rezeptdauer gekoppelt,
 *      min(buildingRate, max(1, floor(3 600 000 × 20 / (100 × durationMs)))),
 *    also höchstens `REFINE_EXTENSION_MAX_SHARE_PCT` (20 %) der aktiven Grundrate, nie schneller als
 *    das Gebäude und nie 0 (mindestens 1 Durchlauf/h). Reine Ganzzahl-Arithmetik auf Katalog-Werten
 *    (Basis-`durationMs`, keine Spielstand-Boosts) ⇒ deterministisch und offline == online.
 *
 * Ungültige Dauer (≤ 0 / nicht endlich) ⇒ keine Kopplung (aktive Grundrate wäre unendlich, der Anteil 0).
 */
function recipeRateFor(buildingRate: number, action: ActionDef, minLevel: number | null): number {
  if (minLevel === null || minLevel <= 1) return buildingRate;
  if (!(buildingRate > 0)) return buildingRate;
  const d = action.durationMs;
  if (typeof d !== "number" || !Number.isFinite(d) || d <= 0) return buildingRate;
  const cap = Math.max(1, Math.floor((MS_PER_HOUR * REFINE_EXTENSION_MAX_SHARE_PCT) / (100 * d)));
  return Math.min(buildingRate, cap);
}

/**
 * claude:2026-12-05T08:59:57+01:00 — E6: Durchläufe pro Stunde für `action` auf der AKTUELLEN Stufe
 * dieser Anlage (dieselbe Zahl, mit der der Tick rechnet). Stück pro Stunde = Wert × `loot[0].min`.
 * 0, wenn die Anlage nicht steht. Für Basisrezepte identisch mit `refineRatePerHour`.
 */
export function refineRecipeRatePerHour(
  state: GameState,
  content: ContentDB,
  action: ActionDef,
  kind: RefineKind,
): number {
  return recipeRateFor(refineRatePerHour(state, content, kind), action, refineRecipeMinLevel(action, kind));
}

/**
 * claude:2026-12-05T08:59:57+01:00 — E6: wie `refineRecipeRatePerHour`, aber für eine angenommene
 * Ausbaustufe `level` (Katalog-Summe der Stufen 1..level) — für die Vorschau eines noch gesperrten
 * Rezepts („ab Stufe III: 30 Durchläufe pro Stunde"). Spielstand-unabhängig.
 */
export function refineRecipeRateAtLevel(
  content: ContentDB,
  action: ActionDef,
  kind: RefineKind,
  level: number,
): number {
  return recipeRateFor(refineRateAtLevel(content, kind, level), action, refineRecipeMinLevel(action, kind));
}

/** Gebäude-Rate einer Anlage für eine angenommene Ausbaustufe (Katalog, ohne Spielstand). */
function refineRateAtLevel(content: ContentDB, kind: RefineKind, level: number): number {
  const id = refineBuildingId(content, kind);
  if (!id) return 0;
  const camp = { buildings: { [id]: level } } as unknown as CampState;
  return Math.max(0, campBoostSum(camp, content.campBuildings, kind as CampBoostKind));
}

/** Ausbaustufe eines Gebäudes direkt aus einem `CampState` (dieselbe Normalisierung wie camp.ts `campBuildingLevel`). */
function campLevelOf(camp: CampState | null | undefined, buildingId: CampBuildingId | null): number {
  if (!buildingId) return 0;
  const raw = camp && typeof camp === "object" ? camp.buildings?.[buildingId] : undefined;
  if (typeof raw !== "number" || !Number.isFinite(raw)) return 0;
  return Math.max(0, Math.min(CAMP_MAX_BUILDING_LEVEL, Math.floor(raw)));
}

/**
 * Cache: das Erweiterungs-Rezept mit der LÄNGSTEN Basisdauer je Anlage (= kleinste gekoppelte Rate,
 * längster Durchlauf). Reine Funktion der Content-Identität, Muster `buildingIdCache`.
 */
const slowestExtensionCache = new WeakMap<ContentDB, Partial<Record<RefineKind, ActionDef | null>>>();

function slowestExtensionAction(content: ContentDB, kind: RefineKind): ActionDef | null {
  let entry = slowestExtensionCache.get(content);
  if (!entry) {
    entry = {};
    slowestExtensionCache.set(content, entry);
  }
  const cached = entry[kind];
  if (cached !== undefined) return cached;
  let found: ActionDef | null = null;
  for (const action of Object.values(content.actions)) {
    const minLevel = refineRecipeMinLevel(action, kind);
    if (minLevel === null || minLevel <= 1) continue;
    const d = action.durationMs;
    if (typeof d !== "number" || !Number.isFinite(d) || d <= 0) continue;
    if (!found || d > found.durationMs) found = action;
  }
  entry[kind] = found;
  return found;
}

/**
 * Die LÄNGSTE Durchlauf-Dauer, die ein Slot laut Katalog je tragen kann — die Rate der ERSTEN
 * (langsamsten) Stufe. Reiner Katalog-Wert, unabhängig vom Spielstand; Rückfall auf eine Stunde,
 * wenn der Katalog die Anlage gar nicht kennt (nie Infinity: der Wert landet als Klemme in einem
 * Save-Feld).
 */
function slowestMsPerRun(content: ContentDB, kind: RefineKind): number {
  const id = refineBuildingId(content, kind);
  const def = (content.campBuildings ?? []).find((b) => b.id === id);
  const first = def?.levels.find((l) => l.boost.kind === (kind as CampBoostKind));
  const rate = first && Number.isFinite(first.boost.value) ? first.boost.value : 0;
  const perRun = refineMsPerRun(rate);
  return Number.isFinite(perRun) ? perRun : MS_PER_HOUR;
}

/**
 * Obergrenze des Fortschritts-Akkumulators (`CampRefineSlot.accMs`) für die TATSÄCHLICHE
 * Ausbaustufe der Anlage in DIESEM Lager — die Klemme, die persistence-Sanitize auf einen
 * geladenen `accMs` anwendet.
 *
 * Maßgeblich ist `msPerRun` der real gebauten Stufen (Stufe I 20/h ⇒ 180 000 ms, II 40/h ⇒
 * 90 000 ms, III 60/h ⇒ 60 000 ms), NICHT die Bestmarke des Katalogs: die Engine lädt den
 * Akkumulator bis auf GENAU EINEN Durchlauf der eigenen Stufe auf (tickOneRefinery, „verlustfreie
 * Klemme"), ein Stufe-I-Schmelzofen trägt also legitim bis zu 180 000 ms. Gegen die 60 000 ms der
 * Endstufe zu klemmen (Stand vor Task #364) hat genau diesen legitimen Fortschritt bei JEDEM Laden
 * abgeschnitten — bis zu 120 000 ms Spielzeit pro Slot (Audit #363, Befund „Veredelungs-
 * Fortschritt geht beim Laden verloren").
 *
 * Ohne gebaute Anlage (Rate 0, `msPerRun` = Infinity) tickt der Slot gar nicht — statt ihn auf
 * einen willkürlichen Wert zu stutzen, gilt dann die längste je legitime Dauer (`slowestMsPerRun`).
 *
 * claude:2026-12-05T08:59:57+01:00 — Update 1.5 P2, E6: Erweiterungs-Rezepte laufen langsamer als
 * die Gebäude-Rate (an die Rezeptdauer gekoppelt, `recipeRateFor`); ihr Akkumulator lädt legitim bis
 * auf IHREN längeren Durchlauf auf (Räucherhaus III, Soulfire-Bankett 30/h ⇒ 120 000 ms). Damit der
 * Load diesen Fortschritt nicht abschneidet (derselbe Fehler wie Audit #363), ist die Klemme ab der
 * Erweiterungs-Stufe der längste Durchlauf, den IRGENDEIN dort laufendes Rezept haben kann. Ohne
 * Erweiterung bzw. unterhalb ihrer Stufe (Schmelzofen, Räucherhaus I/II) bleibt der Wert bit-gleich.
 * Die Signatur bleibt rezeptunabhängig: persistence-Sanitize ruft sie unverändert auf.
 */
export function refineAccCapMs(
  camp: CampState | null | undefined,
  content: ContentDB,
  kind: RefineKind,
): number {
  const buildingRate = campBoostSum(camp, content.campBuildings, kind as CampBoostKind);
  const perRun = refineMsPerRun(buildingRate);
  if (!Number.isFinite(perRun)) return slowestMsPerRun(content, kind);
  const ext = REFINE_EXTENSIONS[kind];
  if (!ext || !tierAllows(campLevelOf(camp, refineBuildingId(content, kind)), ext.minLevel)) return perRun;
  const slowest = slowestExtensionAction(content, kind);
  if (!slowest) return perRun;
  return Math.max(perRun, refineMsPerRun(recipeRateFor(buildingRate, slowest, ext.minLevel)));
}

// ── Rezept-Eligibility („beherrschte Basisrezepte" + Stufen-Erweiterung) ─────────────────────────

/**
 * Ab welcher Ausbaustufe darf `action` in der Anlage `kind` laufen? `null` = nie (unzulässig).
 * Die Basis-Bedingungen kommen 1:1 aus balance.md §4.1/§4.2 — sie halten Balance UND Determinismus
 * sauber:
 *
 *  (a) richtiger Skill (Schmelzofen Smithing / Räucherhaus Cooking) und richtiges ID-Präfix,
 *  (b) GENAU EIN Haupt-Input („1-Input-Basisrezepte") — mehrzutatige Legierungen (`smelt_bronze`)
 *      bleiben bewusst aktives Handwerk — PLUS optional `coal` als zweiter, vollständig
 *      verbrauchter Input (Sim-Report §2.1, Task #366 P1: ab `smelt_steel` braucht JEDE
 *      Schmelzrezept-Stufe zusätzlich Kohle; ohne diese Ausnahme qualifizierten nur 2 von 14
 *      `smelt_*`-Rezepten für den 65 000-Gold-Schmelzofen). Zwei Nicht-Kohle-Zutaten oder zwei
 *      Kohle-Einträge bleiben in der Basisform unzulässig — nur GENAU „1 Hauptstoff + optional
 *      Kohle". Diese Rezepte laufen ab Stufe I (Rückgabe 1).
 *  (c) GENAU EIN garantierter, deterministischer Output: ein Loot-Roll mit `chance >= 1` und
 *      `min === max`. Alles andere bräuchte einen RNG-Zug — verboten (Regel 1).
 *  (d) KEINE Erfolgs-/Fehlschlag-Mechanik (`successBase`): auch die bräuchte einen Wurf.
 *
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: erfüllt ein Rezept (a), (c) und (d), aber nicht
 * die Basisform (b), greift die Stufen-Erweiterung der Anlage (`REFINE_EXTENSIONS`): liegt es in
 * einer Erweiterungs-Kategorie und hat es mehrere verschiedene Zutaten mit Menge > 0, ist es ab
 * `minLevel` zulässig (Räucherhaus: Eintöpfe & Festmahle, Feldfrüchte & Backwaren ab Stufe III).
 *
 * Reine Content-Aussage (kein Spielstand): Skill-Level (`refineRecipeKnown`) und Ausbaustufe
 * (`refineRecipeUnlocked`) prüfen Verben und Tick separat.
 */
export function refineRecipeMinLevel(action: ActionDef | undefined, kind: RefineKind): number | null {
  if (!action) return null;
  if (action.skill !== REFINE_SKILL[kind]) return null;
  if (!action.id.startsWith(REFINE_PREFIX[kind])) return null;
  if (!action.inputs || !hasDeterministicOutput(action)) return null;
  if (hasEligibleInputShape(action.inputs)) return 1;
  const ext = REFINE_EXTENSIONS[kind];
  if (
    ext &&
    typeof action.category === "string" &&
    ext.categories.includes(action.category) &&
    hasExtendedInputShape(action.inputs)
  ) {
    return ext.minLevel;
  }
  return null;
}

/**
 * Ist `action` ein für `kind` zulässiges Veredelungs-Rezept — auf IRGENDEINER Ausbaustufe?
 * Der strukturelle Zulässigkeits-Test, den auch persistence-Sanitize für `camp.refine` nutzt:
 * ein gewähltes Stufe-III-Rezept übersteht so jedes Laden (die Stufe ist Spielstand, genau wie
 * das Skill-Level, und wird nie beim Laden geprüft). Vor 1.5 hieß „zulässig" nur Basisform; für
 * den Schmelzofen und alle Basisrezepte ist das Ergebnis unverändert.
 */
export function isRefineRecipe(action: ActionDef | undefined, kind: RefineKind): boolean {
  return refineRecipeMinLevel(action, kind) !== null;
}

/** Bedingungen (c) und (d): genau ein fester, garantierter Ausstoß ohne Erfolgswurf. */
function hasDeterministicOutput(action: ActionDef): boolean {
  if (action.successBase !== undefined) return false;
  if (!Array.isArray(action.loot) || action.loot.length !== 1) return false;
  const out = action.loot[0]!;
  return !!out.itemId && out.chance >= 1 && out.min === out.max && out.min > 0;
}

/**
 * Prüft die Input-Form (b) oben: entweder genau 1 Eintrag (jede Ware, inkl. Kohle selbst — ein
 * reines Kohle-Rezept ist erlaubt), oder genau 2 Einträge, von denen GENAU EINER `coal` ist und
 * der ANDERE nicht — beide mit `qty > 0`. Alles andere (0, ≥3, zwei Kohle-, zwei Nicht-Kohle-
 * Einträge) ist unzulässig.
 */
function hasEligibleInputShape(inputs: { itemId: ItemId; qty: number }[]): boolean {
  if (inputs.length === 1) {
    const only = inputs[0]!;
    return !!only.itemId && only.qty > 0;
  }
  if (inputs.length === 2) {
    const coalEntries = inputs.filter((i) => i.itemId === "coal");
    const otherEntries = inputs.filter((i) => i.itemId !== "coal");
    if (coalEntries.length !== 1 || otherEntries.length !== 1) return false;
    return inputs.every((i) => !!i.itemId && i.qty > 0);
  }
  return false;
}

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: Input-Form der Stufen-Erweiterung. Mindestens
 * zwei Einträge, jeder mit Ware und endlicher Menge > 0, und KEINE Ware doppelt: nur so ist die
 * Vorab-Prüfung „reicht jede Zutat?" in `tickOneRefinery` exakt (zwei Einträge derselben Ware
 * könnten einzeln reichen und zusammen nicht — dann gäbe es eine Teilabbuchung). Ohne Allokation,
 * weil der Tick diese Prüfung bei gesetztem Rezept pro Spiel-Tick durchläuft.
 */
function hasExtendedInputShape(inputs: { itemId: ItemId; qty: number }[]): boolean {
  if (inputs.length < 2) return false;
  for (let i = 0; i < inputs.length; i++) {
    const input = inputs[i]!;
    if (!input.itemId || !(input.qty > 0) || !Number.isFinite(input.qty)) return false;
    for (let j = 0; j < i; j++) if (inputs[j]!.itemId === input.itemId) return false;
  }
  return true;
}

/** Beherrscht der Spieler das Rezept? (Skill-Level ≥ `levelRequired`, balance.md §4.2.) */
export function refineRecipeKnown(state: GameState, action: ActionDef): boolean {
  const required = action.levelRequired ?? 1;
  return levelFromXp(state.skills[action.skill]?.xp ?? 0) >= required;
}

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: die Stufen-Freischaltung als reine Zahlenfrage.
 * Basisrezepte (`minLevel` 1) gelten unabhängig von der Stufe als freigeschaltet (ob die Anlage
 * überhaupt steht, prüfen die Verben separat als `not_built`, der Tick über Rate 0) — damit bleibt
 * jeder bisherige Pfad bit-identisch.
 */
function tierAllows(buildingLevel: number, minLevel: number): boolean {
  return minLevel <= 1 || buildingLevel >= minLevel;
}

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: Läuft `action` auf der AKTUELLEN Ausbaustufe
 * dieser Anlage? false für unzulässige Rezepte. Das Skill-Level prüft `refineRecipeKnown`.
 */
export function refineRecipeUnlocked(
  state: GameState,
  content: ContentDB,
  action: ActionDef | undefined,
  kind: RefineKind,
): boolean {
  const minLevel = refineRecipeMinLevel(action, kind);
  if (minLevel === null) return false;
  const buildingId = refineBuildingId(content, kind);
  if (!buildingId) return false;
  return tierAllows(campBuildingLevel(state, buildingId), minLevel);
}

/**
 * Alle für dieses Gebäude WÄHLBAREN Rezepte (zulässig + beherrscht + auf der aktuellen Stufe
 * freigeschaltet), in Katalog-Reihenfolge. Gruppierte Anzeige inkl. gesperrter Rezepte:
 * `refineRecipeGroups`.
 */
export function availableRefineRecipes(
  state: GameState,
  content: ContentDB,
  buildingId: CampBuildingId,
): ActionDef[] {
  const kind = refineKindOf(content, buildingId);
  if (!kind) return [];
  const level = campBuildingLevel(state, buildingId);
  const out: ActionDef[] = [];
  for (const action of Object.values(content.actions)) {
    const minLevel = refineRecipeMinLevel(action, kind);
    if (minLevel === null || !tierAllows(level, minLevel)) continue;
    if (refineRecipeKnown(state, action)) out.push(action);
  }
  return out;
}

// ── Rezeptwahl-Übersicht (UI-Datenquelle, Update 1.5 P2) ────────────────────────────────────────

/**
 * Warum verarbeitet eine Anlage ein Rezept ihrer Gruppe NIE? Vertrag für die UI-Texte
 * (`newhaven.refine.excluded.<grund>`).
 *  - `success_roll`: das Rezept kann misslingen (`successBase`) — bräuchte einen Wurf.
 *  - `random_output`: Ertrag nicht fest (mehrere Produkte, Chance < 1 oder Spanne min ≠ max).
 *  - `input_shape`: die Zutatenliste passt nicht (z.B. eine Ware doppelt, oder mehrere Zutaten
 *    außerhalb einer Erweiterungs-Kategorie).
 */
export type RefineExclusionReason = "success_roll" | "random_output" | "input_shape";

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: Grund der Unzulässigkeit (null = zulässig, ggf.
 * nur stufengesperrt). Gedacht für Rezepte, die Skill und Präfix der Anlage schon tragen (die
 * Gruppen-Übersicht ruft es nur für solche auf).
 */
export function refineRecipeExclusion(action: ActionDef, kind: RefineKind): RefineExclusionReason | null {
  if (refineRecipeMinLevel(action, kind) !== null) return null;
  if (action.successBase !== undefined) return "success_roll";
  if (!hasDeterministicOutput(action)) return "random_output";
  return "input_shape";
}

/** Zustand eines Rezepts in der Rezeptwahl. */
export type RefineRecipeStatus = "ok" | "tier_locked" | "excluded";

/** Ein Rezept der Rezeptwahl-Übersicht. */
export interface RefineRecipeEntry {
  action: ActionDef;
  /** `ok` = jetzt wählbar, `tier_locked` = erst ab `minLevel`, `excluded` = nie (s. `exclusion`). */
  status: RefineRecipeStatus;
  /** Ausbaustufe, ab der das Rezept läuft (null bei `excluded`). */
  minLevel: number | null;
  /** Nur bei `excluded`: warum die Anlage das Rezept nie verarbeitet. */
  exclusion: RefineExclusionReason | null;
}

/** Eine Gruppe der Rezeptwahl-Übersicht. */
export interface RefineRecipeGroup {
  /** `ActionDef.category` (Anzeigename aus `content.categories`); null = flache Liste/ohne Kategorie. */
  category: string | null;
  /** Ab dieser Ausbaustufe ist die Gruppe nutzbar (1 = sofort, Räucherhaus-Erweiterung 3). */
  minLevel: number;
  /** Beherrschte Rezepte der Gruppe, nach Rezept-Level (bei Gleichstand Katalog-Reihenfolge). */
  entries: RefineRecipeEntry[];
}

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: Datenquelle der Rezeptwahl in New Haven.
 *
 * Räucherhaus (gruppiert): eine Gruppe je Kategorie, die ein zulässiges Rezept enthält, plus die
 * Erweiterungs-Kategorien — in `content.categories`-Reihenfolge (heute Fisch & Meeresgetier,
 * Fleisch & Wildbret, Eintöpfe & Festmahle, Feldfrüchte & Backwaren). Gezeigt werden BEHERRSCHTE
 * Rezepte (wie bisher); stufengesperrte mit `tier_locked`, in Erweiterungs-Gruppen auch
 * unzulässige mit `excluded` und Grund. Unzulässige Rezepte der Basis-Gruppen bleiben wie bisher
 * unsichtbar.
 *
 * Schmelzofen (flach): genau eine Gruppe ohne Kategorie mit `availableRefineRecipes` — die Liste
 * von vor 1.5, unverändert.
 *
 * Rein lesend, kein RNG, mutiert nichts.
 */
export function refineRecipeGroups(
  state: GameState,
  content: ContentDB,
  buildingId: CampBuildingId,
): RefineRecipeGroup[] {
  const kind = refineKindOf(content, buildingId);
  if (!kind) return [];
  if (!REFINE_GROUPED[kind]) {
    const entries = availableRefineRecipes(state, content, buildingId).map(
      (action): RefineRecipeEntry => ({
        action,
        status: "ok",
        minLevel: refineRecipeMinLevel(action, kind),
        exclusion: null,
      }),
    );
    return [{ category: null, minLevel: 1, entries }];
  }

  const level = campBuildingLevel(state, buildingId);
  const ext = REFINE_EXTENSIONS[kind];
  const extCategories: readonly string[] = ext?.categories ?? [];
  const candidates = Object.values(content.actions).filter(
    (a) => a.skill === REFINE_SKILL[kind] && a.id.startsWith(REFINE_PREFIX[kind]),
  );
  // Gruppen-Schlüssel "" = Rezept ohne Kategorie (heute keins; Content-Drift landet hinten).
  const groupKeys = new Set<string>();
  for (const a of candidates) if (isRefineRecipe(a, kind)) groupKeys.add(a.category ?? "");
  for (const c of extCategories) groupKeys.add(c);
  const order = (content.categories ?? []).map((c) => c.id).filter((id) => groupKeys.has(id));
  for (const key of groupKeys) if (!order.includes(key)) order.push(key);

  const groups: RefineRecipeGroup[] = [];
  for (const key of order) {
    const isExt = extCategories.includes(key);
    const entries: RefineRecipeEntry[] = [];
    for (const action of candidates) {
      if ((action.category ?? "") !== key || !refineRecipeKnown(state, action)) continue;
      const minLevel = refineRecipeMinLevel(action, kind);
      if (minLevel === null) {
        if (isExt) {
          entries.push({ action, status: "excluded", minLevel: null, exclusion: refineRecipeExclusion(action, kind) });
        }
        continue;
      }
      entries.push({ action, status: tierAllows(level, minLevel) ? "ok" : "tier_locked", minLevel, exclusion: null });
    }
    // Stabile Sortierung nach Rezept-Level (Muster Skill-Seite), Katalog-Reihenfolge bei Gleichstand.
    entries.sort((a, b) => (a.action.levelRequired ?? 1) - (b.action.levelRequired ?? 1));
    groups.push({ category: key === "" ? null : key, minLevel: isExt && ext ? ext.minLevel : 1, entries });
  }
  return groups;
}

// ── Rezeptwahl (das EINE Schreib-Verb für `camp.refine`) ────────────────────────────────────────

/** Maschinenlesbare Ablehnungsgründe von `setCampRefineRecipe` (Vertrag für die UI-Welle). */
export type CampRefineSetReason =
  | "ok"
  | "not_a_refinery" // Gebäude existiert nicht oder ist keine Veredelungs-Anlage
  | "not_built" // Anlage steht noch nicht (Stufe 0)
  | "unknown_recipe" // ActionId nicht im Katalog
  | "ineligible_recipe" // auf keiner Stufe ein Rezept dieser Anlage
  | "recipe_not_known" // Skill-Level zu niedrig
  | "tier_locked"; // claude:2026-12-05T08:30:46+01:00 — 1.5 P2: erst ab höherer Ausbaustufe (Räucherhaus III)

/**
 * Setzt (oder löscht, mit `recipeId = null`) das aktive Rezept einer Veredelungs-Anlage. Das EINE
 * Schreib-Verb für `camp.refine` — die UI mutiert den Slot NIE direkt.
 *
 * REZEPTWECHSEL nullt `accMs` (angefangener Durchlauf verfällt — verhindert „Fortschritt auf
 * teurem Rezept sammeln, kurz vor Abschluss auf billiges umschalten"), lässt `produced` aber
 * stehen: der Zähler ist die Lebenszeit-Bilanz DIESER Anlage und die Diff-Basis des
 * Offline-Reports. `recipeId = null` löscht den Slot komplett (Anlage ruht, `produced` verfällt).
 */
export function setCampRefineRecipe(
  state: GameState,
  content: ContentDB,
  buildingId: CampBuildingId,
  recipeId: ActionId | null,
): CampRefineSetReason {
  const kind = refineKindOf(content, buildingId);
  if (!kind) return "not_a_refinery";
  const camp = state.camp;
  if (!camp || typeof camp !== "object") return "not_a_refinery";
  if (!camp.refine || typeof camp.refine !== "object") camp.refine = {};

  if (recipeId === null) {
    delete camp.refine[buildingId];
    return "ok";
  }
  if (campBuildingLevel(state, buildingId) < 1) return "not_built";
  const action = content.actions[recipeId];
  if (!action) return "unknown_recipe";
  const minLevel = refineRecipeMinLevel(action, kind);
  if (minLevel === null) return "ineligible_recipe";
  if (!refineRecipeKnown(state, action)) return "recipe_not_known";
  // claude:2026-12-05T08:30:46+01:00 — 1.5 P2: Stufen-Erweiterung (Räucherhaus III). Zuletzt
  // geprüft, damit die Reihenfolge der bisherigen Gründe unverändert bleibt.
  if (!tierAllows(campBuildingLevel(state, buildingId), minLevel)) return "tier_locked";

  const prev = camp.refine[buildingId];
  camp.refine[buildingId] = {
    recipeId,
    // Wechsel auf ein ANDERES Rezept nullt den Fortschritt; dasselbe Rezept erneut zu setzen ist
    // ein No-op (kein stiller Fortschritts-Verlust durch versehentliches Doppel-Klicken).
    accMs: prev && prev.recipeId === recipeId ? prev.accMs : 0,
    produced: prev?.produced ?? 0,
  };
  return "ok";
}

// ── Verarbeitung ────────────────────────────────────────────────────────────────────────────────

/** Gesamtbestand eines Materials über Inventar UND Bank (Craft-Semantik, Muster tick.ts `hasInputs`). */
function totalAvailable(state: GameState, itemId: ItemId): number {
  return itemCount(state.inventory, itemId) + (state.bank[itemId] ?? 0);
}

/**
 * Verbraucht `qty` eines Materials: ZUERST aus dem Inventar, der Rest aus der Bank — exakt die
 * Craft-Kosten-Semantik von tick.ts `consumeInput`/camp.ts `consumeCampInput`. Der Spieler muss
 * sein Erz also nicht erst manuell abheben, damit die Anlage es findet.
 */
function consumeRefineInput(state: GameState, itemId: ItemId, qty: number): void {
  const fromInv = Math.min(qty, itemCount(state.inventory, itemId));
  if (fromInv > 0) removeItem(state.inventory, itemId, fromInv);
  const rest = qty - fromInv;
  if (rest > 0) {
    const inBank = state.bank[itemId] ?? 0;
    const take = Math.min(rest, inBank);
    if (take > 0) {
      state.bank[itemId] = inBank - take;
      if (state.bank[itemId]! <= 0) delete state.bank[itemId];
    }
  }
}

/**
 * Ist für den Ausstoß Platz? Inventar (freier Slot ODER Stack mit Luft) ODER — bei aktivem
 * Auto-Bank — eine Bank-Zelle. VOR dem Input-Verbrauch geprüft: die Anlage soll bei vollem Ziel
 * SAUBER STOPPEN (Material bleibt liegen), nicht ins Überlauf-Postfach spammen. Genau deshalb
 * fasst dieser Pfad `grantLoot` erst an, nachdem hier grünes Licht kam.
 */
function hasOutputRoom(state: GameState, content: ContentDB, itemId: ItemId, qty: number): boolean {
  if (canHoldQty(state, content, itemId, qty)) return true;
  // Auto-Bank nimmt den Rest vollständig: eine Bank-Zelle fasst beliebig viele Stück einer Art
  // (addItemOrBank bucht den Inventar-Überlauf dorthin).
  return state.settings.autoBank && canDeposit(state, content, itemId);
}

/**
 * claude:2026-12-05T08:30:46+01:00 — Update 1.5 P2: passt der KOMPLETTE Ausstoß eines Durchlaufs
 * (Festmahle: 2–4 Stück) ins Inventar? `canHold` beantwortet nur „passt mindestens EIN Stück";
 * bei einem fast vollen Stapel und vollem Inventar wäre der Rest ins Überlauf-Postfach gewandert.
 * Für 1 Stück exakt der bisherige Pfad (`canHold`), also bit-identisch für alle Basisrezepte.
 *
 * Für mehr Stück: Luft in den vorhandenen Stapeln reicht → ja. Sonst braucht es einen NEUEN Stapel
 * (fasst `MAX_STACK`, weit mehr als jede Rezeptmenge): ohne Stapel mit Luft fragt `canHold` genau
 * das; mit Stapel mit Luft zählt ein freies Fach (`freeSlots`). Im Zweifel eher Nein (sauberer
 * Stopp, Material bleibt liegen) als Postfach.
 */
function canHoldQty(state: GameState, content: ContentDB, itemId: ItemId, qty: number): boolean {
  const inv = state.inventory;
  if (qty <= 1) return canHold(inv, content, itemId);
  let room = 0;
  let stackWithRoom = false;
  for (const s of inv.slots) {
    if (s !== null && s.itemId === itemId && !s.instance && s.qty < MAX_STACK) {
      stackWithRoom = true;
      room += MAX_STACK - s.qty;
      if (room >= qty) return true;
    }
  }
  if (qty > MAX_STACK) return false;
  return stackWithRoom ? freeSlots(inv) > 0 : canHold(inv, content, itemId);
}

/**
 * Ein Verarbeitungs-Schritt für EINE Anlage. Gibt zurück, wie viele Durchläufe wirklich fertig
 * wurden (für den Offline-Report / die Tests).
 *
 * Ablauf je Durchlauf: Platz prüfen → Input prüfen → Input verbrauchen → Output gutschreiben.
 * Bricht die Schleife ab (leerer Input oder volles Ziel), bleibt `accMs` verlustfrei auf GENAU
 * EINEM Durchlauf stehen (`msPerRun`): der Spieler verliert keine gesammelte Zeit, kann aber auch
 * keinen unbegrenzten Zeitvorrat horten und nach dem Nachfüllen schlagartig einlösen.
 */
function tickOneRefinery(
  state: GameState,
  content: ContentDB,
  kind: RefineKind,
  dtMs: number,
): number {
  const buildingId = refineBuildingId(content, kind);
  if (!buildingId) return 0;
  const camp = state.camp;
  if (!camp || typeof camp !== "object" || !camp.refine) return 0;
  const slot: CampRefineSlot | undefined = camp.refine[buildingId];
  if (!slot) return 0; // kein Rezept gewählt → Anlage ruht

  const rate = refineRatePerHour(state, content, kind);
  if (!Number.isFinite(refineMsPerRun(rate))) return 0; // Anlage nicht gebaut (Rate 0)

  const action = content.actions[slot.recipeId];
  // Content-Drift (Rezept entfernt) oder nachträglich unzulässig geworden: Slot ruht still — der
  // Load-Sanitize räumt ihn beim nächsten Speichern weg, hier wird nichts kaputt gemacht.
  // claude:2026-12-05T08:30:46+01:00 — 1.5 P2: dasselbe stille Ruhen, wenn die Ausbaustufe für das
  // Rezept (noch) nicht reicht (Stufe-III-Rezept auf Stufe I/II). Kein Zeit-Aufladen, kein
  // Verbrauch; der Slot bleibt erhalten und läuft ab der passenden Stufe von selbst an.
  if (!action) return 0;
  const minLevel = refineRecipeMinLevel(action, kind);
  if (minLevel === null || !refineRecipeKnown(state, action)) return 0;
  if (!tierAllows(campBuildingLevel(state, buildingId), minLevel)) return 0;
  // claude:2026-12-05T08:59:57+01:00 — E6: Dauer EINES Durchlaufs je Rezept. Basisrezepte: exakt die
  // Gebäude-Rate wie vorher (bit-gleich); Erweiterungs-Rezepte an ihre Rezeptdauer gekoppelt.
  const msPerRun = refineMsPerRun(recipeRateFor(rate, action, minLevel));

  const inputs = action.inputs!;
  const out = action.loot[0]!;

  slot.accMs += dtMs;
  let runs = 0;
  while (slot.accMs >= msPerRun) {
    // claude:2026-12-05T08:30:46+01:00 — 1.5 P2: Platz für den GANZEN Ausstoß (Festmahle 2–4 Stück).
    if (!hasOutputRoom(state, content, out.itemId, out.min)) break; // volles Ziel → sauberer Stopp
    // ALLE deklarierten Inputs müssen reichen (Task #366: Haupt-Erz UND — falls im Rezept — die
    // Kohle; seit 1.5 P2 auch alle 2–4 Zutaten eines Festmahls) — reicht auch nur EINER nicht,
    // stoppt der Durchlauf sauber, ohne irgendetwas anzutasten (kein Teil-Verbrauch der anderen
    // Zutaten). Exakt, weil jede Ware im Rezept nur einmal vorkommt (Basisform bzw.
    // `hasExtendedInputShape`).
    if (inputs.some((input) => totalAvailable(state, input.itemId) < input.qty)) break;
    slot.accMs -= msPerRun;
    for (const input of inputs) consumeRefineInput(state, input.itemId, input.qty);
    // `min === max` ist per Eligibility garantiert ⇒ deterministische Menge, KEIN nextInt.
    // grantLoot ist hier die reine Ablage-Primitive (Inventar → Auto-Bank); der Postfach-Zweig
    // ist durch die `hasOutputRoom`-Vorprüfung praktisch unerreichbar und bleibt nur als
    // Nichts-geht-verloren-Garantie stehen.
    grantLoot(state, content, out.itemId, out.min);
    slot.produced += 1;
    runs++;
  }
  // Verlustfreie Klemme: höchstens EIN Durchlauf bleibt „aufgeladen".
  if (slot.accMs > msPerRun) slot.accMs = msPerRun;
  return runs;
}

/**
 * Tick-Integration der Offline-Veredelung — aufgerufen PRO TICK aus der Tick-Schleife von tick.ts
 * `advance` (direkt nach `step()`, mit `TICK_MS`). Live UND Offline-Catch-up sehen so exakt
 * dieselbe Abfolge (offline==online bit-identisch, Task #335): die frühere 1×-pro-advance-Form
 * mit dem Gesamtfenster lief auseinander, sobald der Rezept-Input erst IM Fenster entstand
 * (Audit-Befund 334x-1 — der Catch-up verrechnete das ganze Fenster gegen den END-Bestand, der
 * Live-Loop verbrauchte die Aufladung beim ERSTEN Erz). Die per-Fenster-Signatur (`dtMs`) bleibt
 * bewusst erhalten — refine.test.ts nutzt sie weiterhin direkt, denn die reine Akkumulator-
 * Arithmetik ist bei KONSTANTEM Input/Platz chunk-invariant.
 *
 * Reine Arithmetik + Bestandsbuchungen: KEIN RNG, KEIN XP, KEIN `Date.now`. Ohne gebaute Anlagen
 * bzw. ohne gewähltes Rezept ein vollständiger No-op ⇒ bestehende Sim-/Determinismus-Fixtures
 * bleiben bit-identisch (Guard camp-envelope.test.ts).
 */
export function tickCampRefine(state: GameState, content: ContentDB, dtMs: number): void {
  if (!Number.isFinite(dtMs) || dtMs <= 0) return;
  const camp = state.camp;
  if (!camp || typeof camp !== "object") return;
  if (!camp.refine || typeof camp.refine !== "object") return;
  // Early-Out für den Normalfall (Task #335, Perf-Pflicht des per-Tick-Umbaus): KEIN Rezept-Slot
  // gesetzt → sofort raus, BEVOR die Katalog-Scans in `refineBuildingId` laufen. `for..in` mit
  // sofortigem break statt `Object.keys(...)` — keine Array-Allokation auf dem heißen Pfad
  // (bis zu ~300k Aufrufe in einem 8-h-Offline-Catch-up).
  let hasSlot = false;
  for (const _key in camp.refine) {
    hasSlot = true;
    break;
  }
  if (!hasSlot) return;
  for (const kind of REFINE_KINDS) tickOneRefinery(state, content, kind, dtMs);
}

/**
 * Lese-Helfer für UI/Report: Fortschritt der Anlage als 0..1 (Anteil des laufenden Durchlaufs).
 * 0, wenn die Anlage ruht (nicht gebaut / kein Rezept). Teilt DIESELBE `msPerRun`-Quelle wie die
 * Verarbeitung — die Anzeige läuft also nie gegen eine andere Uhr als die Engine (Muster
 * `effectiveActionDurationMs`/`plotProgress`).
 */
export function campRefineProgress(
  state: GameState,
  content: ContentDB,
  buildingId: CampBuildingId,
): number {
  const kind = refineKindOf(content, buildingId);
  if (!kind) return 0;
  const slot = state.camp?.refine?.[buildingId];
  if (!slot) return 0;
  // claude:2026-12-05T08:59:57+01:00 — E6: dieselbe rezeptabhängige Durchlauf-Dauer wie der Tick.
  const rate = refineRatePerHour(state, content, kind);
  const action = content.actions[slot.recipeId];
  const msPerRun = refineMsPerRun(action ? recipeRateFor(rate, action, refineRecipeMinLevel(action, kind)) : rate);
  if (!Number.isFinite(msPerRun)) return 0;
  return Math.max(0, Math.min(1, slot.accMs / msPerRun));
}

/**
 * Lese-Helfer für die Karten-UI: die Ausbaustufe einer Veredelungs-Anlage (0 = ungebaut), geklemmt
 * auf `CAMP_MAX_BUILDING_LEVEL`. Dünner Wrapper um `campBuildingLevel`, damit die UI-Welle nicht
 * zwei Module importieren muss.
 */
export function refineryLevel(
  state: GameState,
  content: ContentDB,
  kind: RefineKind,
): number {
  const id = refineBuildingId(content, kind);
  if (!id) return 0;
  return Math.min(CAMP_MAX_BUILDING_LEVEL, campBuildingLevel(state, id));
}
