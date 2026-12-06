# Update 1.5 — Arbeitsplan

claude:2026-12-05T08:18:35+01:00 · Chef-Auftrag 05.12.: „Das kommt alles in ein großes 1.5 Update. Arbeite daran!“ und
„Bitte arbeite gründlich, nichts übersehen, das Spiel ist in Produktion und wird live bespielt.“

Branch `update-1.5` (abgezweigt von `update-1.4.2` inkl. des nie hochgeladenen 1.4.2.3-Stands). Kein Commit, Push, Tag
oder Upload ohne Chef-GO. Der alte „Plan 1.5 Online“ (Memory, auf Eis) bekommt später eine andere Nummer.

## Pakete

| # | Paket | Quelle | Besitzer | Status |
|---|---|---|---|---|
| P1 | Status-Tooltips (Gegner + Spieler) aus Engine-`statusPreview.ts` (14 Tests gegen echten combatStep), `StatusEffectBadge.tsx` | Spieler | A1 | fertig |
| P1b | Begleiter-Spur: Warnzeile bei voller Spur + falschem Stil (PetGalleryPage) | Spieler (RU) | A1 | fertig |
| P1c | Skill-Karten-Zähler = Inventar + Bank/Lager (`stockCount`), Auto-Trank-Knopf ebenso; dazu E4 in DungeonLootPreview/LootChip | Spieler | A1 | fertig (E4-Teil noch ohne Bot-Sicht) |
| P2 | Räucherhaus Stufe III: +19 Rezepte (50 statt 31), neue Gruppen an Rezeptdauer gekoppelt (alle ≤ 20 % der aktiven Grundrate, `refineRecipeRatePerHour`), kein SAVE-Bump; 66 + 40 Tests | Spieler | A2 | fertig |
| P3 | Beute vorab sichtbar (`util/lootView.ts`, `MonsterLoot.tsx`, Bestiarium): volle Tabelle, ✓/✗-Anforderungen, ungefunden gedämpft; keine Freischalt-Mechanik gefunden | Spieler | A3 | fertig |
| P3b | Scherbenaltar ab Start anklickbar (grau bis `prestigeUnlock().ok`, `prestigeNavLocked`), „Aschesturz jetzt +X Narben“ immer sichtbar | Chef | A3 | fertig |
| P4 | Fehlende Texte: Guard `apps/client/src/renderer/i18n-dynamic-keys.test.ts` (106 dynamische Familien, ~1.500 statische Schlüssel, Content-Texte ×7); Lücke `newhaven.boost.tavernPerks` in `u15/misc.ts` geschlossen | Chef-Screenshot | A4 | fertig (Guard wartet nur noch auf `newhaven.refineReason.tier_locked` von A2) |
| P5 | Balance: `design/1.5/balance-regen.md` (Tonika 0,1–0,3 → 0,5–3,0 LP/s, Risotto 1 → 2, Bloodmend 6 → 14 nur gerechnet) und `design/1.5/balance-pets.md` (live Ø 45 % Begleiter-Anteil; Variante-A-Koeffizienten gemessen Ø 22 %) | Chef | B1 | fertig |
| P6 | Fenster: Monitor, Position, Größe und Maximiert merken (`main/windowBounds.ts`, 12 Tests) | Spieler | Hauptagent | fertig, Sichtprüfung mit 2 Monitoren nur beim Chef möglich |
| P7 | Begleiter-Umbau: Basis H (Rüstung zählt, Pierce ignoriert), Krit-Arten mit Krit-Treffer, eigene Begleiter-DoTs (keine Narbenfaust/gutter, Gift eigene Stapel), charnel-Heilung getrennt, neue Caps, Regen (Bloodmend 14 per Simulation), Gutscheine Narbenbuch/Jägerkodex + Hinweis (SAVE 106, eingehängt an Altar/Sidebar/Hub/Slayer), Texte ×7; Stichprobe Ø 19,7 % | Chef | P7 (combat-dev) + Hauptagent (Einhängen) | fertig |
| P8 | Äxte als Werkzeug per Holzfällen (aus 1.4.2.3) | Spieler | erledigt (im Baum) | fertig |
| P10 | Hardmode (Key-Feature): Engine + SAVE 105 nach `design/1.5/hardmode-konzept.md`; Ausschlüsse (8 Restlücken auf 3 Turm-Gegnern = Release-Blocker bis Kalibrierung), Narben-Farmschutz (`prestigeForcedEarly`, `prestigeRegularCount`, `forcedEarlyCount`); Engine 2487 / Persistence 726 grün | Chef | H1 (combat-dev) | fertig |
| P11 | Hardmode-UI: effektive Gegnerwerte im Renderer, Eigenschafts-Chips, Moduswahl (Erstellung, Altar, erzwungen), erzwungener Aschesturz (`inert` auf #root), Abzeichen, Warnungen Raid/Turm/Auto-Turm, „Einbehalten“-Stempel; Client 365 Tests, Build grün | Chef | H2 (ui-dev) | fertig, Restprüfung P9 |
| P12 | Rebalancing nach Messung: Hardmode-Kalibrierung (1,6/1,35, Raid 1,4/1,25, Regen 0,3 %, Vampir 1 %, Wächter 0 Lücken), Mythisch-Raid-Schaden 1,7 → 1,4, witherling 0,02, Paragon-Erfolge 35/40 + Truhe E40 | Chef | K1 (combat-dev), K2 (content-dev) | fertig |
| P13 | „Wuchtdämpfung“ (EN „Impact damping“): Treffer-Anteil über 10 % maxHP −16 %/Platte, −14 %/Leder (max. 80 %), nicht mit Magiewaffe/Schild; Magier bit-gleich; Ziele erfüllt (Bosse L295+, Elite L208+, Turm E6–E8, Dungeons L95+, Mythisch ohne carapace, Hardmode-Heroisch NK 10/10 in 51 min) | Chef | K3 (combat-dev) | fertig |
| P9 | Integration, Save-Vault, Bot-Durchlauf (1366×768 + 1920×1080, ru/de), unabhängiges Review, Patchnotes ×7 | — | Hauptagent + kontrolleur | am Ende |

Der 150×-Deckel aus 1.4.2.3 (`PET_PCT_HP_CAP_PER_MAX_HIT`) wird durch P7 ersetzt, nicht ausgeliefert.

## Dateireviere (ein Schreiber je Datei)

- A1: `pages/CombatPage.tsx` (nur Status-Chips/Tooltip-Bereich), Begleiter-Karte (`CompanionsPage`/Pet-Karten-Komponente),
  `pages/SkillPage.tsx` (Zähler), neue Komponenten unter `components/`, zugehörige Seiten-CSS, `i18n/u15/combatUi.ts`.
- A2: `packages/engine/src/refine.ts`, refine-Tests, ggf. persistence-Sanitize von `camp.refine` (nur mit Meldung),
  Räucherhaus-UI (New-Haven-Gebäudekarte/Rezeptwahl), `i18n/u15/smokehouse.ts`.
- A3: `pages/BestiaryPage.tsx` und deren Komponenten, `pages/PrestigePage.tsx`, `util/prestigeNav.ts`, Seitenleisten-Eintrag,
  `i18n/u15/drops.ts`, `i18n/u15/altar.ts`. **Nicht** `CombatPage.tsx` (gehört A1) — Stellen dort melden.
- A4: neue Guard-Tests unter `apps/client/src/renderer/`, `i18n/u15/misc.ts`. Bestehende Texte in translations.ts/locales
  nur lesen; Korrekturen bestehender falscher Texte melden statt ändern.
- B1: nur `design/1.5/balance-*.md` und Wegwerf-Testdateien (danach löschen). Kein Content-Edit.
- Hauptagent: `apps/client/src/main/**`, `translations.ts` (Einhängung), `i18n/u15/index.ts`, `design/1.5/**`, Patchnotes.
- Hot Files ohne Besitzer in dieser Welle: `packages/shared/src/index.ts`, `packages/content/src/index.ts`,
  `packages/persistence/src/index.ts`, `GameContext.tsx`, `App.tsx`, globale Styles. Bedarf → melden, Hauptagent entscheidet.

## Regeln für alle

- Keine Git-Mutation (kein commit/stash/reset/checkout/add). Keine Electron-/Dev-Spielstarts, keine echten Spielstände,
  keine Läufe über ~10 Minuten. Bot nur headless nach `apps/client/ui-audit/BOT-GUIDE.md` mit eigenem Port und
  eigenem Fixture-Präfix (A1 5341/`a1_`, A3 5343/`a3_`, A4 5344/`a4_`, Hauptagent 5340).
- Jede neue/geänderte Logikstelle: Kommentar `claude:<ISO>` mit Zeit aus `date -Iseconds` (nie schätzen).
- Engine deterministisch (kein Math.random/Date.now/I/O). Neue persistierte Felder oder IDs: erst melden (SAVE_VERSION
  koordiniert der Hauptagent), nie Fortschritt wegnehmen.
- UI-Texte nur über die eigene Datei in `i18n/u15/` (alle 7 Sprachen, `fragment()` erzwingt Vollständigkeit; Platzhalter
  wörtlich gleich). Natürliche Spieltexte, höchstens ein Gedankenstrich je Text. Begriffe wie in den bestehenden Locales.
- Bestehende Komponenten wiederverwenden (`.btn-iron`, `.shop-citadel-btn`, vorhandene Tooltip-Komponenten, Iron-Frames).
  CSS-`url()` immer in Anführungszeichen. Kein Glühen auf Ausrüstung. UI nie steril machen.
- Tests direkt im Paket: `node_modules/.bin/vitest run <dateien>`, Typecheck `node_modules/.bin/tsc --noEmit -p .`
  (nicht `pnpm test` über turbo, Cache-Falle).
- Läuft beim Chef ein Dev-Spiel: Import-Edits vor der Verwendung (HMR).
- Rückmeldung: geänderte Dateien, ausgeführte Tests mit Ergebnis, offene Fragen, Risiken. Knapp und ehrlich.

## Offene Chef-Entscheide

- E1 Begleiter-Umbau — **entschieden 05.12.**: Variante A „aus deinem Schaden“ (jede Schadens-Fähigkeit rechnet vom
  Durchschnittstreffer des Spielers, nie von Gegner-LP; Sonderfähigkeiten behalten ihre Bedingung), Zielanteil am
  Gesamtschaden **15–25 %** im Schnitt, Talente/Knoten, die Begleiter-Schaden verstärken, werden **kostenlos erstattet**
  (wie die Narben-Rückgabe 1.4.2; braucht SAVE-Version + Migration, koordiniert der Hauptagent).
- E1b **Chef 05.12.:** Die Erstattung braucht einen Hinweis im Spiel, dass Punkte wegen Änderungen im Patch erstattet
  wurden. Umsetzung nach dem 1.4.2-Muster (`PrestigeRespecRibbon` an der Seitenleiste, Hinweis im Hub, `RespecNotice`
  mit „Verstanden“): einmaliger Hinweis nach dem ersten Laden mit 1.5 (was sich geändert hat, wie viele Punkte in
  welchem Buch erstattet wurden, Knopf direkt zum Buch), Markierung am betroffenen Seitenleisten-Eintrag bis zur
  Bestätigung, alle 7 Sprachen, nur für Spieler, die tatsächlich Punkte zurückbekommen. Steht zusätzlich in den Patchnotes.
- E2 Räucherhaus: Freischaltung der zwei neuen Gruppen mit Stufe III (Spieler-Vorschlag) — Vorgabe, bis der Chef anders sagt.
- E3 Scherbenaltar: ab Spielstart sichtbar (gesperrt) — Vorgabe.
- E4 Beute: alle Drops aller Gegner sofort sichtbar (Begleiter bleiben „???“) — Vorgabe.
- E5 **Key-Feature Hardmode — Chef 05.12.:** Schwerpunkt schwerere Gegner. Gewählt:
  - stärkere Gegner allgemein + **Gegner-Eigenschaften** (Affixe wie vampirisch, Dornen, gepanzert, regenerierend, früh
    wütend; vorhandene Kampfmechaniken neu gemischt), Chef: „gefällt mir sehr gut“;
  - **erhöhte Dropchancen** (und mehr Narben) als Anreiz;
  - Modus wird **je Durchgang** gewählt: bei der Charaktererstellung und **nach jedem Aschesturz** mit eigenem, „coolen“
    Auswahl-UI Normal ↔ Hardmode für den nächsten Run (auch wer normal angefangen hat, kann beim Aschesturz wechseln);
  - **optionale Checkbox bei der Erstellung**: Tod erzwingt einen Aschesturz aus dem aktuellen Stand (nichts geht
    darüber hinaus verloren), danach dieselbe Modus-Wahl für den nächsten Run.
  - **Abgelehnt:** Gold-/Wundenstrafe beim Tod, Boss-Wutgrenze, Selbstversorger-Shop, Farm-Sperre unter Stufe,
    knappere Heilung, Ruhm-Paket (Abzeichen/Ruhmeshalle), permanenter Tod.
  - Offen fürs Konzept: Erzwungener Aschesturz ohne erfüllte Voraussetzungen (Narben nach aktuellem Stand), Ablauf bei
    Tod im Offline-Nachholen, Erbstück-/Truhenwahl im erzwungenen Ablauf, Checkbox nur im Hardmode oder in beiden Modi.
- Discord-Teaser: `patchnotes/1.5/discord-teaser.txt` (EN + DE, 05.12.).

- Integrations-Notizen (05.12.): Skill-Tooltip sagt „Rezepte“ auch bei Sammel-Aktionen (Text prüfen); Status-Tooltip-Summe gilt bei
  gleichbleibenden Faktoren; Bot-Sicht für DungeonLootPreview/LootChip fehlt; Wegwerf-Dateien von A3 (`ui-audit/a3-gen-fixtures.mjs`,
  `public/ui-audit-fixtures/a3_*.json`) und B1 (`packages/engine/src/_b1-*.test.ts`) vor dem Commit entfernen; volle Engine-Suite im
  Integrationslauf; PrestigePage rechnet `prestigeAscendPreview` pro Tick (schon vor 1.5, ggf. drosseln).
- E6 Räucherhaus-Balance (A2-Messung): Rate ist pro Durchlauf fest (60/h auf Stufe III); Festmahle brauchen aktiv 20–24 s,
  daher liefern 7 von 19 neuen Rezepten > 30 % der aktiven Grundrate (Leitplanke `design/encampment-balance.md` §4), Spitze 40 %
  (bisher höchstens 20 %). **Entschieden 05.12.** (Chef: „kümmere dich um den Rest“): Rate der neuen Gruppen an die
  Rezeptdauer koppeln, Ziel höchstens 20 % wie bisher; A2 setzt um.
  Textnacharbeit bei der Integration: `newhaven.boost.smokeRate` („Mahlzeiten pro Stunde“ → Durchläufe), veralteter Text
  `newhaven.refineReason.ineligible_recipe`, Vermerk E2 in `design/encampment-balance.md` §4.1 und shared-Kommentar ~Z. 538.
- E7 Rangliste: **abgelehnt** (Chef 05.12.: „dann lieber kein Leaderboard“). Grund: steamworks.js 0.4.0 ohne Leaderboards,
  ohne Server nicht fälschungssicher.
- Reihenfolge Engine: H1 (Hardmode, SAVE 105) → P7 Begleiter-Umbau + Erstattung (SAVE 106), weil beide `combat.ts`,
  shared und persistence brauchen (ein Schreiber je Datei).
- E1c **Folgeentscheide 05.12. (Hauptagent, Chef-Vollmacht „kümmere dich um den Rest“, Veto jederzeit):**
  - Paragon-Turm: Kurve bleibt; das Maximum fällt von live bis ~399 (Begleiter tragen) auf ~33–46, nahe der Design-Wand
    E20–25 (`design/balance-paragon-calibration.md`). Rekord `best` bleibt, nichts wird weggenommen; steht in den Patchnotes.
  - Raids: MÜSSEN mit allen drei Stilen schaffbar bleiben (B1: Nahkampf mit Schadens-Begleiter schafft Heroisch nur mit
    2/12, Mythisch nicht; Magie/Fernkampf ×1,9–2,2 Laufzeit). P7 misst nach (inkl. `ironmaw`) und kalibriert die Raid-
    Gegner auf die 1.4.0-Zielzeiten ohne Begleiter-Abhängigkeit. Ebenso Hardmode-Raids.
  - `hemlock` im Fernkampf-Raid 60–70 %: Ursache klären (Verdacht Gift-Stapel des Raid-Sets) und beheben.
  - Narbenfaust (`prestige.damage`) nicht doppelt auf Begleiter-DoTs anrechnen.
  - Tanks bei L99 28–34 %: hingenommen (absoluter Begleiter-Schaden bleibt niedrig, weil er vom Spielertreffer kommt).
  - `PET_ABILITY_CAP` anheben; 150×-Deckel (`PET_PCT_HP_CAP_PER_MAX_HIT`, Text `pet.ability.pctCap`) entfernen.
  - Erstattung: Liste im engen Sinn leer (kein Knoten verstärkt Begleiter-Kampfschaden direkt). Stattdessen erhalten alle
    Spieler je einen **kostenlosen Neuverteilungs-Gutschein** für Narbenbuch und Jägerkodex (freiwillig einlösbar, keine
    Zwangs-Rücksetzung) mit dem vom Chef verlangten Hinweis im Spiel (E1b).
  - Regen: Werte aus `balance-regen.md` übernehmen, Risotto 2,0; Bloodmend erst nach Simulation im Auto-Trank-Pfad.
  - Nebenbefund One-Shot-Deckel vor Ward-Abzug (mehr max. LP → verwundbarer): in P7 prüfen; nur beheben, wenn eindeutig
    Fehler, mit Test.
- E1d **Chef 05.12.:** „Super ja, auch das Rebalancing ins Ziel nehmen! Begleiter haben uns viele Schwierigkeiten
  eingebrockt. Zeit, alles zu fixen.“ → P7 umfasst den kompletten Begleiter-Umbau plus Rebalancing ALLER Kampfinhalte,
  die live auf Begleiter-Schaden kalibriert waren (Raids, Dungeons, Elite, Bosse, Slayer-/Paragon-Turm, Kampf-Erfolge),
  und alle weiteren Begleiter-Baustellen (Texte, Tooltips, Caps, Anzeige). Vorbereitung `design/1.5/rebalancing-plan.md` (B1).
- Integrations-Notizen Räucherhaus (A2, 05.12.): `refineAccCapMs` Räucherhaus III = 120 000 ms für alle Rezepte (bei
  bisherigen Rezepten nur nach Handbearbeitung oder Speichern exakt zwischen Ausbau II→III und Tick relevant; kein Verlust,
  höchstens ein sofortiger Durchlauf) — exakt je Rezept wäre eine Zeile in persistence (nach H1/P7 entscheiden);
  veralteter Kommentar persistence ~Z. 866; `newhaven.boost.smokeRate` → „bis zu {v} …“ (translations.ts ×7);
  Ausstoß-Vorschau kann im 3-Spalten-Raster umbrechen (Bot P9).
- E1e **Entscheide zum Rebalancing-Plan (`design/1.5/rebalancing-plan.md`, Hauptagent mit Chef-Vollmacht, Veto jederzeit):**
  - Raid-Zielzeiten = Stand §15/§16 (Normal 13–35, Heroisch 24–60, Mythisch ≤ 45 min, ≥ 80 % Abschlüsse) für alle drei Stile;
    Nahkampf-Lücke (1.4.0-Rescale nur mit Magie gemessen) wird geschlossen.
  - Turm-Erfolge E50/E100: Entscheidung nach Messung M7; bevorzugt Option A (Stufen neu auf 40/50, neue Namen ×7, IDs
    bleiben, Erhaltenes bleibt). Turm-Narben pro Lauf sinken von bis zu 10 auf ~2–4 (Referenz 3): nur Patchnotes-Hinweis.
  - Krit- und Durchschlags-Begleiter bekommen eigenes Verhalten (Krit = mit deinem Krit-Multiplikator; Durchschlag =
    ignoriert Gegner-Rüstung, passt zur Hardmode-Eigenschaft „Gepanzert“).
  - `gutter` (Gift-/DoT-Waffenbonus) verstärkt Begleiter-DoTs NICHT (kein Doppelbonus; der Spielertreffer enthält die Waffe schon).
  - `charnel`-Heilung bekommt ein eigenes Feld mit dem Live-Wert 0,035 (sonst 36 % max. LP alle 5 s).
  - Reihenfolge: H1 → P7 (Engine-Umbau + alle Begleiter-Baustellen aus §4) → Messblöcke M1–M9 inkl. Hardmode → Content-Anpassung → P9.
- Integrations-Notizen Hardmode-UI (H2, 05.12.): Bot hat die Moduswahl in der **Charaktererstellung** und den echten
  **Aufstieg** aus dem erzwungenen Bildschirm (nur Fehlerpfad „kein aktiver Spielstand“, Fixtures ohne Slot) NICHT belegt →
  P9: Bot-Lauf mit echtem Slot im Web-Build/Testprofil bzw. Chef-Test. Screenshot Moduswahl 1366 ru zeigte den
  erzwungenen Bildschirm durchscheinend (vermutlich Aufnahme während des 0,45-s-Einblendens) → P9 nachprüfen. Risse der
  Hardmode-Tafel per Randmaske aus dem Textbereich genommen (Hauptagent, `styles/hardmode.css`). `App.tsx`: ForcedAscendScreen
  in MainLayout + RunModeBadge in HeaderCharacterInfo + effectiveCombatMonster für die Kopfleiste.
- Messphase (05.12.): B1 fährt M1–M9 (Begleiter-Anteil, Raids alle Stile, Dungeons/Elite/Bosse/Türme, Turm-Erfolge,
  Hardmode-Kalibrierung inkl. leerer `KNOWN_CALIBRATION_GAPS`, E11) → `design/1.5/rebalancing-results.md` +
  `balance-hardmode.md` mit Apply-Liste → content-dev/combat-dev setzt um → P9.
- Hauptagent 05.12.: 31 Zukunfts-Marker (H2, bis 13:10) auf echte Zeit korrigiert.
- E8 **Chef 05.12. (AskUserQuestion):** Stilschere im Endgame (Magier überleben L95+/L208+/L295+/Mythisch, weil der
  One-Shot-Deckel vor dem Ward greift) → **„Melee/Fernkampf stärken“**: Magier bleiben unverändert, Nahkampf/Fernkampf
  bekommen eine eigene Überlebenshilfe (Entwurf Hauptagent: „Wuchtdämpfung“ über Platte/Leder, K3 kalibriert).
  Hardmode-Raids: **„alle Stile schaffbar“** (Nahkampf Heroisch-hard ≥ 8/10 in ≤ 60 min). (claude:2026-12-05T14:15:33+01:00)
- E9 Hauptagent mit Vollmacht: E-R1 Nahkampf/Ward-Magier dürfen im Raid auf `carapace` angewiesen sein (Kalibrierung
  1.4.0 lief so; K3 versucht es ohne); E-P1 Paragon-Erfolge A′ (35/40), Truhenstufe E50 → E40 (nicht rückwirkend,
  greift ab der nächsten Boss-Etage ≥ 40); E-H1/E-H2 wie B1 empfohlen. (claude:2026-12-05T14:15:33+01:00)
- Endphase 05.12.: Bot-Sichtprüfung S1, Kontrolleur-Review, Patchnotes-Übersetzungen ×6 + Discord, Turm-Korridor-Guard auf
  legale Referenz (B1) laufen parallel. Version `apps/client/package.json` 1.5.0 / displayVersion „1.5“ (JSON ohne Marker).
  `statdesc.block` ×7 korrigiert („nur mit Einhandwaffe“, Engine blockt mit jeder Einhandwaffe). Hardmode-Mythisch bleibt
  Spitzenleistung für alle Stile (Magie 3/10, Nahkampf 2/10, Fernkampf 5/5) — Chef-Ziel betraf Heroisch.
- Kontrolleur-Review 05.12.: **freigabefähig nach 5 Korrekturen, keine Blocker** (Save 104→106, Determinismus, Tod-Pfade,
  Begleiter, Wuchtdämpfung, i18n ohne Befund). Verteilung: Beete reifen offline nach Tod (R1, engine) · Softlock bei
  Fehler im Aufstieg, Hardmode-Chancen in Wiki/Toasts, Jägerkodex-Knopf, Axt-Tooltip, prestigeNav, Räucherhaus-Beschriftung
  (S1, renderer) · Vollbild-Start überschreibt Fenstergröße + „maximiert“ bei minimiertem Schließen (Hauptagent, main;
  `trackWindowBounds(…, startedFullscreen)` stellt beim ersten Verlassen des Vollbilds die eigene Größe her) ·
  Gutschein-Reihenfolge vor SAVE 102 + talentRespec-Kommentar (R1).
- R1 (05.12., Review-Fixes Engine/Persistence, SAVE bleibt 106): Beete ruhen bei ausstehendem erzwungenem Sturz
  (`pauseFarmPlots`, offline == online, Tests `hardmode-ashbound-frozen.test.ts`, `ashbound-offline-farm.test.ts`);
  Gutschein-Hinweis nach `applyPrestigeRespec142` neu geprüft; Kodex-Gutschein leert `companionPetId2` sofort.
  Engine 2543 grün, Persistence 746 grün. **Offen (Chef-Entscheid, nicht geändert, betrifft schon 1.4.2):** ein durch
  Narbenbuch-Sperre gesperrtes Beet behält seine Pflanze und erntet beim Neukauf des Rangs die gesperrte Zeit nach.
- Patchnotes 1.5: 7 Sprachen + discord.txt fertig (`patchnotes/1.5/`); Quelle korrigiert (Gobkha'raz, BBCode-Absatz,
  Gold-Narben beim frühen Sturz). Turm-Korridor-Guard auf legale Referenzen umgestellt (§12 rebalancing-results).
- Chef-GO 05.12. nachmittags: „Starte dann nach alle dem nochmal Balance Läufe. Voll automatisch“ (4 h abwesend).
  F1 Normalmodus → `balance-endstand-normal.md`, F2 Hardmode → `balance-endstand-hard.md`.
- S1 Bot-Sichtprüfung (05.12.): alle 1.5-Flächen 1920 de, Auswahl 1366 ru/zh; echter Aufstieg (Altar + erzwungen)
  im Web-Build mit Slot. Behoben: Affix-Chips hinter Namensschild (combat.css), Räucherhaus-Überlappungen (newhaven.css),
  Turm-Warntext (hardmode.css) + Review-Renderer-Punkte 1–7 (ascendFlow/screenFade try/finally, hardmodeDropChance in
  Wiki/Toasts, `util/slayerNav.ts` Kodex-Reiter, Axt `meetsToolRequirements`, `prestigeRegularCount`, Schlüssel
  `newhaven.refine.runsRate`, Bestiarium-Raid-Skalierung). A3-Wegwerf-Fixtures gelöscht. Offen/klein: doppeltes
  „Verbleibend“ im Räucherhaus-Tooltip, Beutezeile „Wildwald-Jagd“ am Kartenrand (Bestand), Risse berühren minimal Text.
- F2 Hardmode-Endmessung: Erhaltung (Regenerierend/Vampirisch) kippt ab ~5 min Kampfdauer ins Patt (30/30 Raid-Patts,
  14 Nahkampf-Lücken). Entscheid Hauptagent: **Option d** (0,003→0,001 / 0,01→0,003 + Raid-Bosse ohne Erhaltung) +
  Patt-Fix Champion (`eliteVariantId`, auch Normalmodus) → K4 (combat-dev), danach Nachmessung.
- F1 Normalmodus-Endmessung (`balance-endstand-normal.md`): **Apply-Liste leer.** Begleiter Ø 21,8 %, Mythisch alle Stile
  10/10 ohne Schadens-Begleiter (32–35 min), Paragon Median E31,5/E39/E32, Simulation 0 Auffälligkeiten/0 Walls,
  Parität ohne Warnung, Guards grün. Chef-Entscheide (vorläufig Empfehlung a, nichts geändert): **C1** Stoff-Magier ist
  seit K3 der verwundbare Stil (Roc-Bosse, Highland-Elites L208+, wyvern_lair, Raid Ushka) — Magier in Platte/Ägis
  schaffen alles; **C2** Regen-Tonika sparen im Fernkampf mehr Essen als vorhergesagt; C3 E40 nur als Ausdauerkampf.
- K4 (combat-dev) Option d umgesetzt: `HARD_AFFIX_REGEN_PCT_PER_SEC` 0,001, `HARD_AFFIX_VAMPIRIC_HEAL_PCT` 0,003, Raid-Raum-Bosse
  ohne Erhaltung (`rollHardAffixes`), Patt räumt `eliteVariantId`/`hardAffixes`/`hardAttackCount` (`elite-stalemate.test.ts`),
  Wächter um Nahkampf-Regressionen erweitert. **F2-Nachmessung (§10 balance-endstand-hard.md): alle Ziele erfüllt** —
  0 Patts in 200 Raid-Läufen, Heroisch-hard alle Kits 10/10 (mit Begleiter), Mythisch m12 10/10, m13 9/10, g22 10/10,
  r27 10/10, g24 5/10 (nur Tode); Wächter je Stil Nahkampf 0 / Magie 6 (E7/E8-Doppelwürfe, E-F2-2 hinnehmen) / Fernkampf 0.
- Build 1.5: `pnpm run package:steam` (ohne ASSET_LAB/SYNTY_UI); altes, nie hochgeladenes 1.4.2.3-Paket gesichert unter
  `apps/client/release/win-unpacked-1.4.2.3`.
- **Build 1.5 fertig (2026-12-05T21:26):** `apps/client/release/win-unpacked` + `Grim Reach-1.5.0-win.zip` (466 MB), Version 1.5.0 / Anzeige „1.5“,
  ohne Synty/Fixtures. Prüfungen: tsc 5/5, Engine 2547 (24 übersprungen), Persistence 746, Content 488, Client 368 grün;
  keine Quelldatei nach dem Build geändert. Nicht committet, nicht hochgeladen — wartet auf Chef-GO.
- **Spieler-Test 06.12. (Chef-GO „starte den Test“):** 5 Spieler-Agenten (Opus, bot.mjs headless) T1 Bestandsspieler-Update,
  T2 Neuling Hard+Ashbound, T3 Veteran wechselt in Hardmode, T4 Nahkampf/Fernkampf, T5 Feedback-Fixes + 1366; Sprachen en + fr/es/pt-BR/zh/ru.
  Berichte `scratchpad/sweep15/t1..t5/REPORT.md` (Sitzungs-Scratchpad), Urteil Fable (kontrolleur): kein Save-/Engine-Blocker,
  9 Release-Fixes (Altar-Hardmode-Zeile, Drop-Hervorhebung CSS, Axt-Anforderung Regression S1, Affix „(0)“, Ashbound-Narbenvorschau,
  Dungeon-Beutezeile Umbruch, Erfolgs-Alert-Farbe, Neuverteilungs-Warnung, Turm-Narben in Patchnotes).
- **Chef-Entscheide 06.12. (Turm-Ausgleich, Sorge um Spieler mit sehr hohen Turmrekorden):**
  - Belohnungen ziehen mit: `PRESTIGE_PARAGON_FLOOR_STEP` 10 → 4 (volle 10 Narben ab E40), Truhenstufe E100 → E50 (Beute gleich).
  - Startpunkt entschärfen: Checkpoints > E40 → E30 per Migration (SAVE 107), aktiver Turmkampf darüber wird beendet (kein Tod).
  - Turm-Hinweis (Chef-Wunsch): beim ersten Turm-Besuch blockierendes Fenster ×7, erklärt Umbau, Startpunkt alt → neu, Rekord,
    Erfolge 35/40, Truhen 40/50, Narben 1 je 4 Etagen (`towerReworkNotice`, nur wenn alter Bestwert > E40).
  - Abgelehnt/verschoben: Ehrenplatz alter Rekord, Entschädigung per Post.
  - Ashbound-Haken nach Sturz immer aus; Ashbound-Text erklärt Sturz-Kosten + frühen Tod; Hinweis „für erfahrene Spieler“.
  - Patchnotes ×7 + discord.txt: Turm-Abschnitt neu (ehrlicher Absatz für Turm-Spieler).
- **Abschluss-Prüflauf 06.12. (Chef: „such nach Bugs, Fehler im Design, Quick-Fixes“):** 3 Fable-Agenten (Code, UX-Bot inkl.
  Classic-Stil, Texte ×7). Code-Review: freigabefähig, kein Blocker. Umgesetzt: 32 Textkorrekturen ×7 + Patchnotes (Halbsatz
  „including elite uniques“ gestrichen, da nur 1 von 29 Elite-Unikaten ≤ 5 %; Witherling-Zeile gestrichen, gegen live ein Nerf),
  Renderer-Welle A (CombatPage: Auto-Turm-Warnung, Dungeon-Empfehlung Hardmode, Affix-Zeile fest, Champion-Fenster, Zonen-Scroll,
  Abzeichen-Stapel) und B (Bilanz-Hardmode-Zeile, Toast ohne __hfDebug, Zeichen der Asche, Status-Tooltip, Classic Werte/Kopfleiste,
  Altar-Bonus-Label, Bestiarium-Rundung, Legende Orange, Altar-Raster). Texte der Welle in `i18n/u15/finalCombat.ts`/`finalMisc.ts`.
- **Später (1.5.1-Kandidaten, bewusst nicht in 1.5):** Kampfprognose/Essens-Reichweite ohne Wuchtdämpfung und Block; Dämpfung in
  Log/Details; Begleiter-Log ohne Schadenszahl; Status-Chips + Kampflog bei 1366; Silbentrennung („HEALT H“); Champion-Name im
  Sturz-Bildschirm (Save-Feld); Raidstart während Turmkampf; Queue-Vorlage mit Raid ohne Ashbound-Rückfrage; Ashbound-Warnung vor
  Elite/Dungeon (Konzept §4 nur Raid/Turm/Auto); „STRONG/STARK“-Prognose-Label missverständlich; Turm-Migration ohne Stoppgrund im
  Rückkehr-Bericht (Sonderfall E41/Rekord 40); Schutz gegen Laden neuerer Saves im alten Client; Fenster-Randfälle (F11 nach
  Monitorwechsel, Andocken); `inert`-Zähler bei überlappenden Sperrfenstern; tote Helfer `hardmodeView.ts`.
  Chef-Fragen: „Regenerating“ im Mittelspiel kaum spürbar (0,11/s bei 107 LP); Elite-Unikate im Hardmode ×1,5 (jetzt nicht).
- **Chef-Quiz 06.12. mittags:** Elite-Unikate bleiben ohne ×1,5; „Regenerating“ bleibt; Stoff-Magier akzeptiert; Regen-Tonika
  akzeptiert; Beet-Nachernte bleibt; Titel **„Ashbound“** (alle 7 Sprachen + Discord); noch in 1.5 umgesetzt: Prognose-Label
  „Easy/Leicht“, Kampfprotokoll bei 1366 sichtbar, Begleiter-Treffer mit Schadenszahl im Log. Release: erst Chef-Selbsttest, dann GO.
  Patchnotes: neuer Abschnitt Fixes ×7. Kapsel-Prompts + Referenzbilder in `patchnotes/1.5/ChatGPT/` (Aschtyrann, Aasschwinge,
  Held char_1, Aschefelder, Pinselführung Hauptmenü, Logo); Logo/Titel setzt Claude nach Lieferung der Rohbilder.
  Build 13:43 (release/win-unpacked + Zip), Client 370 Tests grün. <!-- claude:2026-12-06T13:43:36+01:00 -->
