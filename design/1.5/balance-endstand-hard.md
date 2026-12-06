# Hardmode 1.5 — Abschluss-Balance-Messung auf dem Endstand (F2)

<!-- claude:2026-12-05T15:57:44+01:00 — F2 (balance-designer), Abschlussmessung Hardmode nach K3 (Wuchtdämpfung) und Review-Fixes; Chef-GO 05.12. „Balance Läufe voll automatisch“ -->

Bezug: `design/1.5/hardmode-konzept.md` (§2 Werte, §4 Aschegebunden, §7 Kalibrierung), `design/1.5/plan-1.5.md` (E8, E9),
Vorbericht `design/1.5/balance-hardmode.md` (B1, vor K3), Methode `design/1.5/balance-wuchtdaempfung.md` §3.
Stand: Arbeitsbaum `update-1.5` am 05.12.2026 nachmittags (H1–H11, K3, R1 im Code). Live-Werte: LP 1,6 / Schaden 1,35 /
Treffsicherheit 1,15, Raid 1,4 / 1,25, Regenerierend 0,3 %/s, Vampirisch 1 %, drei Ausschlusspaare, Raid-Boss genau eine
Eigenschaft. Alle Varianten nur per `vi.mock` (auf `@hearthforge/shared`, für Variante H auf `./hardmode`) im Wegwerf-Harness;
nichts davon ist im Code.

---

## 0. Kurzfassung

| # | Ziel | Ampel | Befund |
|---|---|---|---|
| 1 | Wächter: `KNOWN_CALIBRATION_GAPS` leer, mit Wuchtdämpfung | **erfüllt** | `hardmode.test.ts` 23/23 grün, Liste leer, 0 Lücken. Je-Stil-Nachbildung (strenger): Fernkampf 0, Magie 8 (Doppel-Eigenschaften Turm E7/E8), Nahkampf 14 (alle mit Erhaltung, L103–L247) |
| 2 | M9: Hard L ≈ normal L+12 | **erfüllt** | TTK-Verhältnis Schadens-Build 1,02–1,04, Tank 1,12–1,16 (Vorbericht 1,0 / 1,2–1,3). 0 Tode. Essen ×1,4–1,6 (Vorbericht ×1,7–1,8) |
| 3a | Raids Heroisch-hard: alle Stile ≥ 8/10 in ≤ 60 min (E8) | **erfüllt** | Nahkampf `m12` 10/10 in 50,6 (P0) / 50,9 min (P1), Fernkampf `r27` 10/10 in 40–41 min, Magie `g22` 10/10 in 53 min (P1); ohne Begleiter Magie 0/10 (E9/E-R1 erlaubt `carapace`-Abhängigkeit) |
| 3b | Raids Mythisch-hard: Spitzenleistung, kein Stil 0/10 durch Patt | **verfehlt (Ursache klar)** | Fernkampf 10/10. Nahkampf beste 2/10, Magie 4/10 (P1) bzw. 0/10 (P0). **Alle 30 diagnostizierten Patts sitzen an einem Raid-Boss mit Regenerierend oder Vampirisch.** Raid-Boss ohne Erhaltungs-Zeile: `m12` 10/10, `m13` 7/10 (nur Tode), `g22` 10/10; Erhaltung gedrittelt: 10/10, 6/10, 10/10 |
| 4 | Paragon hard ≈ 10 Etagen früher | **erfüllt** | Δ −5 bis −18, Mittel −11. Im Hardmode liegen die drei Raid-Kits gleichauf (E19 / E21 / E20,5) |
| 5 | Zonen/Elites/Dungeons/Turm: keine neue Wand für einen einzelnen Stil | **knapp** | Früh/Mittel: 0 Tode in allen Stilen. Endgame-Wände (Elites L208+, Dungeons L208+/L295+, Turm E7/E8) treffen alle drei Stile gleich. Stil-Lücken nur selten und eigenschaftsgebunden: Nahkampf gegen Erhaltung auf `highland_wyvern` L228 / `skarn_whelp` L247, Magie mit Doppel-Eigenschaften auf Turm E7/E8 (§1.2) |
| 6 | Eigenschaften: Häufigkeit, Ausschlüsse, keine Patt-Fallen | **erfüllt / verfehlt** | Häufigkeit exakt (34,5–34,9 %, zweite 14,8 %; Elites/Dungeon-Bosse immer 1/2, Raid-Boss 1, Turm 1/2), 0 Ausschlussverletzungen (erfüllt). **Patt-Falle: Regenerierend/Vampirisch auf Gegnern mit langer Kampfdauer (Raid-Bosse, Nahkampf im Endgame)** (verfehlt, §4.3) |
| 7 | Belohnung (Drop ×1,5 ≤ 5 %, Narben +25 %, Farmschutz) | **erfüllt** | Tests grün (`hardmode.test.ts` Beute, `hardmode-ashbound.test.ts` 19/19 inkl. Farmlauf 0 Narben, Vorschau == Gutschrift) |

Zusätzlich gefunden (kein Balance-Wert, Engine-Fehler): **Nach einem Patt gegen einen Champion bleibt
`combat.eliteVariantId` gesetzt**, der Champion lässt sich nicht erneut starten und die Schaltfläche zeigt „beschäftigt“, bis ein
anderer Kampf gestartet oder gestoppt wird (§6.2). Im Hardmode häufiger, weil Champions immer Eigenschaften tragen.

Apply-Liste: §8. Chef-Entscheide: §9. **Nachmessung nach Umsetzung von Option d: §10, aktuelle Ampel §10.5** (alle Ziele
erfüllt, 0 Raid-Patts, Nahkampf-Lücken 0).

---

## 1. Wächter-Lücken

### 1.1 Wächtertest (Release-Blocker)

`pnpm vitest run src/hardmode.test.ts` (Engine, headless): **23/23 grün** in 39 s, darin der Wächter („alle Zonen, alle
Einzel-Eigenschaften, ab Stufe 90 alle Wert-Paare, BiS-Helden, Patt-Erkennung“) in 32 s. `KNOWN_CALIBRATION_GAPS = []`,
`gaps = []`. Mitgelaufen und grün: `heavy-hit.test.ts` 14/14, `hardmode-ashbound.test.ts` 19/19,
`hardmode-ashbound-frozen.test.ts` 3/3. Die Wuchtdämpfung öffnet also keine Lücke.

### 1.2 Nachbildung je Stil (strenger als der Wächter)

Der Wächter verlangt „irgendein Held schlägt den Gegner“. Für Ziel 5 wurde dieselbe Prüfung **je Stil** gefahren (je Stil
die fünf Wächter-Helden: Schaden ohne Raid-Teile ×2 Seeds, Schaden mit Raid-Teilen, Tank ohne/mit Raid-Teilen), dazu
zusätzlich ab L90 jede Wert-Eigenschaft mit jedem Element und mit Unbeirrbar sowie Unbeirrbar gegen Gift/Blutung und
Brand/Schock.

| Stil | Kämpfe | Lücken | Art |
|---|---|---|---|
| Fernkampf | 3 205 | **0** | – |
| Nahkampf | 3 023 | **14** | **alle** mit Regenerierend oder Vampirisch: `highland_wyvern` (L228; Regenerierend allein sowie mit Gepanzert/Wuchtig/Unbeirrbar, Vampirisch+Gepanzert), `skarn_whelp` (L247; Erhaltung + Element, 6 Paare), `tower_roc_storm` (L104) und `tower_highland_wyvern` (L103) mit Erhaltung + Wuchtig |
| Magie | 3 023 | **8** | nur Doppel-Eigenschaften auf `tower_roc_storm` (L104), `tower_abyssal_tide_serpent` (L105), `tower_roc_elder` (L106) |

Magie-Lücken im Einzelnen: Gepanzert+Flink, Verhüllt+Flink (roc_storm); Regenerierend+Gepanzert, Gepanzert+Flink,
Gepanzert+Vampirisch, Flink+Brennend, Flink+Giftig (tide_serpent); Flink+Unbeirrbar (roc_elder). Muster: der
Schadens-Magier stirbt (T), der Tank-Magier schafft es nicht in 10 min (Z) bzw. patt (P, nur bei Erhaltung).

Bewertung Magie: Alle Einzel-Eigenschaften sind für die Magie schlagbar. Die Magie-Lücken brauchen eine zweite
Eigenschaft (35 % × 15 % = 5 % der Begegnungen) und dann ein bestimmtes Paar, also etwa 1 von 100–150 Begegnungen auf
diesen drei Gegnern. Ursache ist nicht der Hardmode, sondern dieselbe Stilschere wie im Normalmodus: Magie stirbt auf
E7/E8 schon normal (§5, `tower_abyssal_tide_serpent` 6 Kills / 4 Tode in 10 min) und wurde per Chef-Entscheid E8 bewusst
nicht mit der Wuchtdämpfung versehen. **Keine Änderung empfohlen** (§9 E-F2-2).

Nahkampf-Lücken: Muster wie bei den Raid-Bossen (§4.3). Die Schadens-Builds sterben (T), die Tanks laufen ins Patt (P)
oder in die Zeitgrenze (Z). Der Nahkampf-BiS ohne Raid-Teile braucht im Hardmode-Endgame oft mehr als 5 min je Kill
(164 gewonnene Wächter-Kämpfe ≥ 300 s, Fernkampf und Magie je 1) und liegt damit genau im Bereich, in dem prozentuale
Erhaltung kippt. `highland_wyvern` mit Regenerierend ist die einzige **Einzel**-Eigenschaft, die ein Stil gar nicht
schlägt (etwa 3 % der Begegnungen mit diesem Gegner). Gegenprobe: mit halbierter Erhaltung (F) 2 Lücken, mit
gedrittelter (G) **0**; Magie unter G 6. Optionen: §9 E-F2-1.

---

## 2. M9 — L+12-Äquivalenz

Methode wie Vorbericht: jeder freie Zonen-Gegner ohne Wut/Phasen der Stufe L (5–87, 56 Gegner je Build) im Hardmode
gegen die normalen Zonen-Gegner L+10 … L+14 (bis zu 5), BiS-Held auf CL = L+12 (voller Buff-Stapel, ohne Raid-Teile,
**ohne Begleiter**), 10 Sim-min, Eigenschaften wie im Spiel gewürfelt. Kennzahl TTK hart / TTK normal (Median der
Referenzen). „Mit Schild“ = Tank-Build Nahkampf (Götzen-Aegis, keine Dämpfung); „ohne Schild“ = Schadens-Build Nahkampf
(Zweihand-Hammer, Dämpfung aktiv). Fernkampf trägt nie einen Schild, Magie hat keine Dämpfung.

| Stil | Build | TTK-Verhältnis Median | L5–30 · L31–60 · L61–87 | Tode hart / normal | Essen je 10 min hart / normal | Anteil Begegnungen mit Eigenschaft |
|---|---|---|---|---|---|---|
| Nahkampf | Schaden (ohne Schild) | **1,04** | 1,02 · 1,13 · 1,06 | 0 / 0 | 7,6 / 4,9 (×1,57) | 34 % |
| Nahkampf | Tank (mit Schild) | **1,16** | 1,22 · 1,18 · 1,06 | 0 / 0 | 0 / 0 | 35 % |
| Fernkampf | Schaden | **1,02** | 1,01 · 1,08 · 1,00 | 0 / 0 | 4,2 / 3,1 (×1,36) | 34 % |
| Fernkampf | Tank | **1,12** | 1,09 · 1,23 · 1,04 | 0 / 0 | 0 / 0,2 | 35 % |
| Magie | Schaden | **1,03** | 1,03 · 1,03 · 1,11 | 0 / 0 | 0 / 0,3 | 35 % |
| Magie | Tank | **1,12** | 1,08 · 1,15 · 1,12 | 0 / 0 | 0 / 0 | 35 % |

Vergleich Vorbericht (1,6/1,35, vor K3): Schaden 1,0 / 1,0 / 1,0, Tank 1,3 / 1,3 / 1,2, Essen ×1,7–1,8.

Befund: Ziel „L ≈ L+12 ±20 %“ ist jetzt **für beide Builds und alle Stile erfüllt**; der Tank liegt bei +12 bis +16 %
(vorher +20 bis +30 %). Der Essens-Mehrverbrauch sank auf ×1,4–1,6. Einzelausreißer (L80–86, z. B. `skeleton_pyroclasp`
×2–5, `soul_flayer` ×0,4) sind Artefakte der dünnen Referenzmenge auf L90–100 (dort stehen `forest_hare`,
`void_herald`, `abyssal_devourer` nebeneinander) und gleichen sich im Band-Median aus. **Keine Änderung.**

---

## 3. Paragon im Hardmode

Klettern ab E1, 20 Sim-min je Etage, Heilpause, ohne Begleiter. Kits N = 4 (Seeds 2000–2003), Tank-BiS N = 3.

| Build | normal (Einzelwerte) | hart (Einzelwerte) | Δ | Vorbericht normal → hart |
|---|---|---|---|---|
| Raid-H-Kit Nahkampf `m12` | 29 (29, 29, 29, 34) | 19 (19, 24, 19, 19) | −10 | 28 → 19 |
| Raid-H-Kit Fernkampf `r27` | 39 (39 ×4) | 21 (19, 19, 23, 29) | −18 | 39 → 24 |
| Raid-H-Kit Magie `g22` | 35 (29, 35, 35, 35) | 20,5 (14, 19, 28, 22) | −14,5 | 29 → 24 |
| BiS-Tank Nahkampf (Schild) | 14 | 4 (4, 14, 4) | −10 | 14 → 4 |
| BiS-Tank Fernkampf | 19 (19, 22, 19) | 10 (9, 14, 10) | −9 | 19 → 10 |
| BiS-Tank Magie (Schild) | 14 | 9 (9, 10, 4) | −5 | 14 → 9 |

Endgrund hart: fast immer Patt/Zeitgrenze an einer Boss-Etage (4/9/14/19/24/29), normal bei `g22` Tod. Mittel der
Differenzen −11 (Ziel ~−10), Spanne −5 bis −18. Im Hardmode stehen die drei Raid-Kits fast gleich (E19–E21); der
Fernkampf verliert am meisten, weil er normal am höchsten kommt. **Keine Änderung.**

---

## 4. Raids im Hardmode

Kits Raid-H aus `raid-style-builds`/`raid-mage-builds` (`m12` Zweihand, `m13` Dolch + Turmschild, `m14` Glaskanone,
`r27` Kurzbogen, `r28` Langbogen, `g22` Ägis-Magier, `g24` Glaskanone), N = 10 (Seeds 2000–2009), Essen Idolschuppe +
Auto-Trank. P0 = ohne Begleiter, P1 = `carapace` (+ `ironmaw` im Nahkampf). Heroisch kauft Neustarts automatisch (bis
die Neustarts erschöpft sind), Mythisch endet beim ersten Fehlschlag. „Patt“ = Fehlschlag ohne Tod (Stillstandsregel:
< 1 % Fortschritt in 60 s).

Gegenprobe: Mit P1 reproduziert der Harness die K3-Werte bit-genau (`m12` Heroisch 50,9 min, `m14` 47,5, `r27` 41,1,
`r28` 45,7, `m13` 7/10 86,4; Mythisch `m12` 2/10, `r27` 48,8). K3s „P1 = Standard-Begleiter (kein `carapace`)“ in
`balance-wuchtdaempfung.md` §3 ist demnach ungenau: gemessen wurde mit `carapace` (+ `ironmaw`).

### 4.1 Heroisch-hard (Ziel E8: jeder Stil ≥ 8/10 in ≤ 60 min)

| Kit | P0 Clears · Median min | P0 Neustarts (Tode / Patts) | P1 Clears · Median min | P1 Neustarts (Tode / Patts) | Vorbericht (P1, vor K3) |
|---|---|---|---|---|---|
| `m12` Nahkampf | **10/10 · 50,6** | 7 (3 / 4) | **10/10 · 50,9** | 10 (0 / 10) | 0/5 |
| `m13` Nahkampf (Schild) | 0/10 | 30 (31 / 0) | 7/10 · 86,4 | 22 (5 / 12) | 3/5 · 82 |
| `m14` Nahkampf (Glas) | 0/10 | 30 (39 / 0) | 10/10 · 47,5 | 11 (6 / 5) | – |
| `r27` Fernkampf | **10/10 · 40,2** | 0 | **10/10 · 41,1** | 0 | 5/5 · 42 |
| `r28` Fernkampf (Lang) | 0/10 | 30 (40 / 0) | 10/10 · 45,7 | 4 (4 / 0) | – |
| `g22` Magie | 0/10 | 30 (38 / 0) | **10/10 · 53,3** | 6 (0 / 6) | 5/5 · 58 |
| `g24` Magie (Glas) | 0/10 | 30 (37 / 0) | 9/10 · 40,3 | 11 (8 / 4) | 4/5 · 39 |

Fehlschlag in Heroisch = Neustarts erschöpft (Lauf bleibt in „besiegt“ stehen). Patts sind aus Neustarts minus Toden
gerechnet und bei vielen Toden eine Untergrenze.

Befund: **Ziel E8 erfüllt** mit Begleiter (P1): jeder Stil hat ein Kit mit 10/10 unter 60 min (`m12` 50,9, `r27` 41,1,
`g22` 53,3). Ohne Begleiter schaffen es Nahkampf (`m12` 10/10, 50,6) und Fernkampf (`r27`), **Magie nicht** (alle
Kits 0/10 durch Tod). Das deckt E9/E-R1 („Ward-Magier dürfen im Raid auf `carapace` angewiesen sein“). Der Schildträger
`m13` bleibt ohne Dämpfung (bit-gleich zu K3) der schwächste Nahkampf-Build. Auffällig: Mit P1 kosten Patts `m12`
10 Neustarts in 10 Läufen und `g22` 6 (jeweils 0 Tode); ohne diese Patts sind beide 12–14 min schneller (§4.4).

### 4.2 Mythisch-hard (Ziel: Spitzenleistung, kein Stil 0/10 durch Patt)

| Kit | P0 Clears · Median | P0 Tode / Patts | P1 Clears · Median | P1 Tode / Patts |
|---|---|---|---|---|
| `m12` Nahkampf | 2/10 · 52,5 | 1 / 7 | 2/10 · 52,8 | 0 / 8 |
| `m13` Nahkampf (Schild) | 0/10 | 4 / 6 | 0/10 | 1 / 9 |
| `m14` Nahkampf (Glas) | 0/10 | 9 / 1 | 1/10 · 47,2 | 4 / 5 |
| `r27` Fernkampf | **10/10 · 49,5** | 0 / 0 | **10/10 · 48,8** | 0 / 0 |
| `r28` Fernkampf (Lang) | 0/10 | 10 / 0 | 5/10 · 52,6 | 3 / 2 |
| `g22` Magie | 0/10 | 6 / 4 | 4/10 · 50,6 | 0 / 6 |
| `g24` Magie (Glas) | 0/10 | 9 / 1 | 2/10 · 57,4 | 6 / 2 |

Vorbericht (vor K3, P1): Fernkampf 5/5 in 49 min, Magie 3/10 in 59 min, Nahkampf 0/10 „durch Tod, kein Patt“.

Befund: Die Wuchtdämpfung hat den Nahkampf vom Tod befreit, die Fehlschläge sind jetzt **überwiegend Patts**
(`m12` 15 von 16 Fehlschlägen, `m13` P1 9 von 10, `g22` P1 6 von 6). Formal ist kein Stil 0/10 (P1: Nahkampf 2/10,
Magie 4/10), ohne Begleiter ist Magie aber 0/10. Das Ziel „kein Stil 0/10 durch Patt“ ist damit **im Wortlaut knapp,
in der Sache verfehlt**: Der beste Nahkampf-Build scheitert fast nur noch am Stillstand.

### 4.3 Ursache der Patts: Erhaltung auf Raid-Bossen

Diagnose-Lauf (P1, sekundengenau protokolliert; `m12`/`m13` Mythisch je ×10, `m12` Heroisch ×5, `m13` Heroisch ×3, zusammen
28 Läufe): **30 Patts, alle an einem Raum-Boss mit Regenerierend oder Vampirisch** (0 Patts ohne Erhaltung). Beispiele:

| Lauf | Boss · Phase | Eigenschaft | Boss-LP beim Patt | Gegner-Regeneration |
|---|---|---|---|---|
| `m13` Heroisch | `gk_tallymistress` (R1) · P0 | Regenerierend | 100 % | 44,9 LP/s |
| `m13` Heroisch | `gk_pitmother` (R3) · P0 | Regenerierend | 100 % | 52,4 LP/s |
| `m12` Mythisch | `gk_warking` (R5) · P0 | Regenerierend | 98 % | 92,8 LP/s |
| `m12` Mythisch | `gk_pitmother` (R3) · P2 | Vampirisch | 53–54 % (3×) | – (1 % je Treffer) |
| `m12` Mythisch | `gk_warking` (R5) · P1 | Vampirisch | 84 % | – |

Verteilung: Vampirisch 18, Regenerierend 12; `gk_pitmother` 11, `gk_warking` 6, `gk_tallymistress` 5, `gk_felmagus` 4,
`gk_quartermaster` 4. Ohne Erhaltungs-Eigenschaft: 0 Patts. Die Tode in denselben Läufen lagen dagegen an Flink/Wuchtig.

Mechanik: Beide Eigenschaften heilen einen festen **Anteil der max. LP**. Patt (weniger als 1 % Netto-Fortschritt in
60 s) tritt ein, sobald die Kampfdauer des Gegners **ohne** Heilung über etwa 1 / (0,003 + 1/6000) ≈ 316 s liegt
(Regenerierend); bei Vampirisch hängt die Grenze an Takt und Trefferquote des Gegners und liegt bei ~3–6 min (Bossphasen
mit halbem Angriffsintervall verdoppeln die Heilung). Die Werte des Vorberichts (0,3 %/s, 1 %) sind auf Zonen-Gegner
kalibriert, deren Kampfdauer weit darunter liegt. Raid-Bosse haben im Hardmode ~15–30 k LP (aus der gemessenen
Regeneration zurückgerechnet) und brauchen mit Nahkampf- und Ägis-Magier-Kits mehrere Minuten; genau dort greift die
Grenze, beim schnelleren Fernkampf-Kit `r27` nie. Dasselbe gilt für Champions ab L208
(zwei Eigenschaften): Nahkampf-BiS kam gegen `elite_high_roc` normal auf 225 s je Kill, im Hardmode endete der Kampf
mit Vampirisch+Gepanzert bzw. Regenerierend+Unbeirrbar im Patt (§6.2). Der Wächter prüft nur Zonen-Gegner und sieht das
deshalb nicht.

### 4.4 Varianten (P1, N = 10)

Alle Varianten nur im Raid-Lauf per `vi.mock` (im Raid-Lauf sind nur Raid-Gegner beteiligt, globale Konstanten wirken
daher wie raid-eigene). **H** ist die exakte Option „Raid-Raum-Boss würfelt keine Erhaltungs-Zeile“ (Wrapper um
`beginHardEncounter`: bei `boss`/`raid` neu würfeln, bis weder Regenerierend noch Vampirisch gezogen ist; das ergibt
dieselbe Verteilung wie das Herausfiltern der beiden Zeilen). C ist die gröbere Näherung „Erhaltung im Raid wirkungslos“.
Zelle: Clears · Median min (Tode T / Patts P bei Fehlschlägen); Heroisch-Spalte nur Median, Clears nur wenn < 10/10.

| Variante | Myth. `m12` | Myth. `m13` | Myth. `g22` | Myth. `g24` | Heroisch `m12` · `m13` · `g22` · `g24` |
|---|---|---|---|---|---|
| A live (1 Boss-Eigenschaft, 0,3 %/s / 1 %) | 2/10 · 52,8 (8 P) | 0/10 (1 T, 9 P) | 4/10 · 50,6 (6 P) | 2/10 · 57,4 (6 T, 2 P) | 50,9 · 7/10 86,4 · 53,3 · 9/10 40,3 |
| B Raid-Boss ohne Eigenschaft (`HARD_AFFIX_RAID_BOSS_COUNT` 0) | **10/10 · 47,7** | **10/10 · 83,4** | **10/10 · 48,9** | 5/10 · 40,8 (5 T) | 39,1 · 63,9 · 39,4 · 33,8 |
| C Erhaltung im Raid wirkungslos (Näherung) | **10/10 · 52,0** | **10/10 · 87,3** | **10/10 · 51,1** | 1/10 · 42,0 (9 T) | 40,7 · 71,8 · 41,2 · 34,6 |
| **H** Raid-Boss ohne Erhaltungs-Zeile (exakt) | **10/10 · 51,1** | 7/10 · 87,8 (3 T, 0 P) | **10/10 · 51,1** | 3/10 · 44,2 (7 T) | 41,6 · 81,8 · 42,3 · 36,4 |
| D Raid-LP ×1,25 statt ×1,4 | 6/10 · 46,7 (4 P) | 2/10 · 73,9 (3 T, 5 P) | 0/10 (10 P) | 6/10 · 42,4 | 40,4 · 8/10 84,9 · 9/10 46,3 · 8/10 41,8 |
| F Erhaltung global halbiert (0,15 %/s, 0,5 %) | 9/10 · 53,6 (1 P) | 2/10 · 92,1 (3 T, 5 P) | 10/10 · 53,0 | 2/10 · 47,2 (8 T) | – |
| **G** Erhaltung global gedrittelt (0,1 %/s, 0,3 %) | **10/10 · 53,0** | 6/10 · 91,4 (1 T, 3 P) | **10/10 · 53,8** | 2/10 · 42,7 (8 T) | 43,7 · 80,7 · 43,8 · 36,5 |

Ohne Begleiter (P0, Mythisch): A `m12` 2/10, `g22` 0/10 (6 T, 4 P) · B `m12` 10/10 · 48,7, `g22` 7/10 · 48,8 (3 T) ·
C `m12` 10/10 · 51,5, `g22` 0/10 (10 T) · H `m12` 6/10 · 52,5 (4 T), `g22` 0/10 (10 T).

Befund:
- Erhaltung vom Raid-Boss nehmen (H, B, C) beseitigt **jeden** Raid-Patt. Mit H scheitern danach nur noch Tode (`m13`
  3, Glaskanone `g24` 7), also eigene Zerbrechlichkeit statt Stillstand. Mythisch-hard bleibt mit 51–88 min eine
  Spitzenleistung; Heroisch erreichen alle Kits 10/10 und werden 9–12 min schneller.
- Erhaltung global dritteln (G) wirkt fast ebenso: `m12`/`g22` 10/10, Heroisch alle 10/10; einzig `m13` behält 3 Patts
  in 10 Mythisch-Läufen. Halbieren (F) reicht nicht (`m13` 5 Patts).
- Weniger Raid-LP (D) behebt es nicht: der Patt hängt am Anteil, nicht an der absoluten LP.
- B ist am stärksten, nimmt Raid-Bossen aber jede Eigenschaft.

---

## 5. Zonen, Champions, Dungeons, Slayer-Turm

BiS-Schadens-Held je Band (CL 30 / 70 / 99, ohne Begleiter, ohne Raid-Teile), Zonen und Turm 10 Sim-min, Champions
15 Sim-min (Fenster je Kill neu), Dungeons 3 Läufe. Zelle: Kills/Tode normal → hart, ×TTK-Faktor; Dungeons: Clears und
Median-Minuten, T = Läufe mit Tod.

| Band | Art | Gegner (Stufe) | Nahkampf | Fernkampf | Magie |
|---|---|---|---|---|---|
| früh | Zone | ash_rat (30) | 104/0 → 105/0 ×0,98 | 219/0 → 213/0 ×1,04 | 122/0 → 119/0 ×1,02 |
| früh | Zone | bull_boss (15) | 79/0 → 74/0 ×1,07 | 217/0 → 119/0 ×1,79 | 86/0 → 89/0 ×0,96 |
| früh | Zone | goblin_butcher (26) | 118/0 → 87/0 ×1,35 | 224/0 → 224/0 ×1,00 | 136/0 → 96/0 ×1,43 |
| früh | Zone | goblin_warlock (30) | 115/0 → 78/0 ×1,48 | 223/0 → 224/0 ×1,00 | 130/0 → 94/0 ×1,39 |
| früh | Turm | bone_stalker (34) | 117/0 → 81/0 ×1,45 | 223/0 → 218/0 ×1,04 | 114/0 → 94/0 ×1,21 |
| früh | Turm | wailing_shade (28) | 112/0 → 78/0 ×1,43 | 225/0 → 221/0 ×1,00 | 132/0 → 97/0 ×1,38 |
| früh | Champion | elite_border_butcher | 92/0 → 57/0 ×1,61 | 119/0 → 75/0 ×1,58 | 105/0 → 63/0 ×1,66 |
| früh | Champion | elite_border_warlock | 90/0 → 56/0 ×1,61 | 120/0 → 85/0 ×1,41 | 108/0 → 73/0 ×1,48 |
| mittel | Zone | bramble_witch (60) | 88/0 → 77/0 ×1,15 | 184/0 → 111/0 ×1,64 | 95/0 → 78/0 ×1,22 |
| mittel | Zone | forest_warden (65) | 61/0 → 43/0 ×1,43 | 83/0 → 59/0 ×1,42 | 70/0 → 50/0 ×1,40 |
| mittel | Zone | rootling_treemonster (62) | 68/0 → 54/0 ×1,26 | 112/0 → 72/0 ×1,54 | 77/0 → 60/0 ×1,28 |
| mittel | Zone | skeleton_spearman (71) | 98/0 → 89/0 ×1,10 | 214/0 → 136/0 ×1,57 | 98/0 → 92/0 ×1,07 |
| mittel | Zone | skeleton_warrior (65) | 88/0 → 81/0 ×1,09 | 194/0 → 125/0 ×1,55 | 98/0 → 90/0 ×1,10 |
| mittel | Turm | sorrow_wraith (72) | 88/0 → 63/0 ×1,40 | 138/0 → 85/0 ×1,65 | 77/0 → 61/0 ×1,26 |
| mittel | Turm | tower_frost_hound (74) | 73/0 → 58/0 ×1,26 | 170/0 → 95/0 ×1,80 | 81/0 → 61/0 ×1,32 |
| mittel | Champion | elite_black_witch | 73/0 → 49/0 ×1,50 | 90/0 → 57/0 ×1,58 | 90/0 → 64/0 ×1,41 |
| mittel | Champion | elite_crypt_butcher | 58/0 → 34/0 ×1,71 | 62/0 → 39/0 ×1,59 | 60/0 → 37/0 ×1,62 |
| mittel | Dungeon | crypt_depths | 3/3 1,0 min → 3/3 1,3 min (T0) | 3/3 0,7 min → 3/3 0,9 min (T0) | 3/3 0,9 min → 3/3 1,2 min (T0) |
| mittel | Dungeon | goblin_warband | 3/3 0,6 min → 3/3 0,8 min (T0) | 3/3 0,5 min → 3/3 0,6 min (T0) | 3/3 0,6 min → 3/3 0,8 min (T0) |
| Endgame | Zone | dire_wolf (112) | 40/0 → 30/0 ×1,33 | 82/0 → 52/0 ×1,58 | 64/0 → 50/0 ×1,28 |
| Endgame | Zone | gray_wolf (97) | 108/0 → 97/0 ×1,11 | 289/0 → 226/0 ×1,29 | 128/0 → 128/0 ×1,00 |
| Endgame | Zone | mud_crab (120) | 68/0 → 48/0 ×1,42 | 124/0 → 93/0 ×1,35 | 90/0 → 63/0 ×1,42 |
| Endgame | Zone | roc (200) | 13/0 → 7/0 ×1,85 | 29/0 → 19/0 ×1,53 | 17/0 → 11/2 ×1,54 |
| Endgame | Zone | siege_idol (266) | 7/0 → 4/0 ×1,75 | 7/0 → 4/1 ×1,75 | 12/0 → 6/0 ×2,00 |
| Endgame | Zone | void_titan (242) | 8/0 → 3/2 ×2,67 | 10/0 → 5/0 ×2,00 | 12/0 → 6/1 ×2,00 |
| Endgame | Zone | wild_stag (104) | 58/0 → 44/0 ×1,32 | 129/0 → 87/0 ×1,47 | 84/0 → 64/0 ×1,32 |
| Endgame | Turm | abyssal_devourer (96) | 70/0 → 52/0 ×1,34 | 109/0 → 70/0 ×1,56 | 94/0 → 68/0 ×1,38 |
| Endgame | Turm | tower_abyssal_tide_serpent (105) | 7/0 → 2/2 ×3,50 | 14/0 → 7/1 ×2,00 | 6/4 → 1/5 ×6,00 |
| Endgame | Turm | tower_charred_doomknight (100) | 16/0 → 11/0 ×1,45 | 18/0 → 10/0 ×1,80 | 27/0 → 16/0 ×1,69 |
| Endgame | Turm | tower_deep_kraken (107) | 6/0 → 3/2 ×2,00 | 15/0 → 9/0 ×1,67 | 11/0 → 5/2 ×2,20 |
| Endgame | Turm | tower_roc_elder (106) | 6/0 → 2/4 ×3,00 | 15/0 → 8/2 ×1,88 | 9/2 → 4/4 ×2,25 |
| Endgame | Turm | tower_roc_storm (104) | 8/1 → 0/4 | 17/0 → 8/2 ×2,12 | 11/3 → 5/5 ×2,20 |
| Endgame | Turm | tower_void_titan (107) | 10/0 → 3/3 ×3,33 | 12/0 → 5/3 ×2,40 | 13/0 → 8/0 ×1,62 |
| Endgame | Champion | elite_coast_siren | 41/0 → 25/0 ×1,64 | 54/0 → 34/0 ×1,59 | 76/0 → 45/0 ×1,69 |
| Endgame | Champion | elite_high_roc | 4/0 → 0 Kills, 2 Patts + Tode (Probe §6.2) | 11/0 → 3/4 ×3,67 | 2/12 → 0/27 |
| Endgame | Champion | elite_high_wyvern | 9/0 → 0/13 | 12/0 → 1/8 ×12,00 | 9/11 → 0/31 |
| Endgame | Champion | elite_idol_wraith | 8/1 → 0/11 | 11/0 → 3/7 ×3,67 | 15/3 → 4/12 ×3,75 |
| Endgame | Champion | elite_slag_hexer | 20/0 → 11/0 ×1,82 | 26/0 → 14/0 ×1,86 | 36/0 → 19/1 ×1,90 |
| Endgame | Champion | elite_wild_stag | 41/0 → 25/0 ×1,64 | 62/0 → 40/0 ×1,55 | 69/0 → 44/0 ×1,58 |
| Endgame | Dungeon | behind_the_throne | 2/3 3,3 min → 0/3 – (T3) | 3/3 3,4 min → 0/3 – (T3) | 3/3 2,3 min → 1/3 7,2 min (T1) |
| Endgame | Dungeon | expunged_chapel | 3/3 5,9 min → 0/3 – (T3) | 2/3 4,9 min → 0/3 – (T3) | 3/3 4,0 min → 1/3 6,8 min (T2) |
| Endgame | Dungeon | highland_aerie | 3/3 4,1 min → 0/3 – (T3) | 3/3 2,1 min → 2/3 3,7 min (T1) | 3/3 2,4 min → 0/3 – (T3) |
| Endgame | Dungeon | idol_sanctum | 3/3 5,0 min → 0/3 – (T3) | 2/3 3,7 min → 0/3 – (T3) | 3/3 3,2 min → 2/3 5,3 min (T1) |
| Endgame | Dungeon | wildwood_hunt | 3/3 0,8 min → 3/3 1,4 min (T0) | 3/3 0,5 min → 3/3 0,8 min (T0) | 3/3 0,6 min → 3/3 0,8 min (T0) |
| Endgame | Dungeon | wyvern_lair | 1/3 4,3 min → 0/3 – (T3) | 3/3 2,5 min → 0/3 – (T3) | 0/3 – → 0/3 – (T3) |

Befund:
- **Früh und Mittel:** 0 Tode in allen 57 Zellen, TTK ×1,0–1,8, Champions ×1,4–1,7 (zwei Eigenschaften nie, eine
  immer). Kein Stil fällt heraus; der Fernkampf ist im frühen Band oft vom Angriffstakt gedeckelt (×1,0).
- **Endgame Zonen L97–120:** 0 Tode, ×1,1–1,6. **L200–266** (`roc`, `void_titan`, `siege_idol`): ×1,5–2,7, vereinzelt
  1–2 Tode in jedem Stil.
- **Turm E7/E8 (L104–107):** im Hardmode Tode in allen drei Stilen (Nahkampf 2–4, Fernkampf 0–3, Magie 0–5 je 10 min).
  Magie stirbt dort auch normal (Ausgangslage E8-Entscheid).
- **Champions L208+ und Dungeons L208+/L295+:** für BiS ohne Raid-Teile und Begleiter im Hardmode eine Wand für **alle**
  Stile (Clears 0–2/3, Champions 0–4 Kills mit 4–31 Toden). `wildwood_hunt` (L97–120) bleibt 3/3 in allen Stilen.
  Das entspricht „L ≈ L+12“ auf Inhalten, die schon normal am Rand liegen; keine Stil-Schere.
- Dungeon-Bosse ab L150 tragen im Hardmode immer zwei Eigenschaften (gemessen 2,2,2), darunter eine.

Gegenprobe Champions L208+ mit der Ausrüstung, die dort realistisch ist (Raid-H-Kits P1, 2 Seeds × 15 Sim-min,
Heilpause zwischen Kills; Harness räumt den Patt-Rest aus §6.2). Zelle: Kills/Tode normal → hart.

| Champion | `m12` Nahkampf | `r27` Fernkampf | `g22` Magie |
|---|---|---|---|
| `elite_high_roc` | 18/0 → 7/0, 1 Patt (Unbeirrbar+Vampirisch) | 33/0 → 17/0 | 25/0 → 12/0 |
| `elite_high_wyvern` | 29/0 → 14/0 | 34/0 → 18/0 | 35/0 → 17/0 |
| `elite_high_specter` | 23/0 → 13/0 | 30/0 → 17/0 | 50/0 → 24/0 |
| `elite_idol_wraith` | 29/0 → 17/0 | 33/0 → 18/0 | 49/0 → 23/0 |

Mit Raid-Ausrüstung sind die L208+-Champions im Hardmode für alle Stile schlagbar (0 Tode, Kill-Rate ×0,4–0,6). Der
Nahkampf ist am langsamsten und trifft als einziger auf einen Erhaltungs-Patt (§4.3).

**Keine Zahlenänderung aus §5 allein**; stilspezifisch sind nur die Wächter-Lücken aus §1.2 (Magie E7/E8, Nahkampf
L228/L247 mit Erhaltung).

---

## 6. Eigenschaften und Belohnung

### 6.1 Häufigkeit und Ausschlüsse (echter Kampfpfad bzw. echter Content)

| Prüfung | Ziel | Messung |
|---|---|---|
| Zonen-Gegner, Kampfstart (je 3 000) | 35 % eine | 34,9 % (L15, L65), 34,5–34,6 % (L97, L200, L266) |
| zweite Eigenschaft ab L90 | 15 % der Fälle mit Eigenschaft | 14,8–14,9 % (unter L90: 0) |
| M9-Dauerkämpfe (alle Builds) | 35 % | 34–35 % von 31 000 Begegnungen |
| Champions, echter Start (1 160) | immer 1, ab L150 2 | 0 Abweichungen |
| Dungeon-Bosse | 1, ab L150 2 | 1 (L60, L90, L120), 2 (L222–310) |
| Raid-Raum-Bosse | genau 1 | Wächtertest „alle Wellen aller Räume“ grün |
| Turm | 1, jede 10. Etage 2 | E1/E5/E9: 1; E10/E20/E30/E40: 2 |
| Ausschlüsse auf echtem Content (Zonen ab L90 mit 2 Würfen, Champions, Dungeon-Bosse, Turm; ~45 000 Würfe) | keine verbotenen Paare, keine Doppelten, Gepanzert nur mit Rüstung, Verhüllt nie mit Ward, Rasend nie mit Wut/Phasen | **0 Verletzungen** |

Patt-Fallen: **ja**, immer mit Regenerierend oder Vampirisch bei langer Kampfdauer: Raid-Bosse (§4.3), Nahkampf auf
`highland_wyvern`/`skarn_whelp`/Turm E7 (§1.2), vereinzelt Champions L208+ (§5). „Verhüllt“ und „Unbeirrbar“ allein erzeugen keine Patts (Unbeirrbar nur zusammen mit
Regenerierend beobachtet).

### 6.2 Engine-Fehler: Champion nach Patt blockiert

Probe `elite_high_roc` im Hardmode, Nahkampf-BiS: Seed 7 (Vampirisch+Gepanzert) und Seed 9 (Regenerierend+Unbeirrbar)
enden im Patt. Danach steht `state.combat.eliteVariantId` weiter auf `elite_high_roc`, `startEliteCombat` lehnt ab
(`if (state.combat.eliteVariantId) return false`), und `CombatPage.tsx` (~Z. 5960, `busy={!!state.combat.eliteVariantId}`)
zeigt den Champion als „beschäftigt“, bis ein anderer Kampf gestartet oder gestoppt wird (`combat-stop.ts` räumt das Feld). Der Todespfad räumt das Feld
(`combat.ts` ~Z. 2513), der Patt-Zweig in `combat.ts` ~Z. 3367–3375 nicht. Der Fehler besteht schon im Normalmodus,
tritt aber im Hardmode häufiger auf (Champions tragen immer Eigenschaften, ab L150 zwei).

### 6.3 Belohnung

| Prüfung | Ergebnis |
|---|---|
| Drop-Faktor ×1,5 nur bei Grundchance ≤ 5 % | `hardmode.test.ts` grün (Grenzen 0,05 / 0,0500001; Kill-Beute 4 % ×1,35–1,65, 6 % ×0,9–1,1). Content: 400 von 781 Kampf-Beute-Einträgen (123 Gegner) liegen ≤ 5 % |
| Narben ×1,25 | `hardmode-ashbound.test.ts` „Vorschau = floor((Durchgang + einmalig) × 1,25); Altar-Vorschau und Gutschrift gleich“ grün |
| Farmschutz früher erzwungener Sturz | grün: 1–2-min-Farmlauf mit Startgold-Talent = 0 Narben, kein Zähler-Fortschritt, Vorschau exakt; zählt nicht für Narbenbuch/„Zeichen der Asche“; echte Fortschritts-Quellen zahlen; einmalige Quellen bleiben einmalig |
| Kills je Stunde am selben Gegner | M9/Zonen: ×0,55–0,75 normal (TTK ×1,3–1,8) → seltene Drops je Stunde ~0,8–1,1× normal; Hardmode lohnt über Narben, nicht über Beute (wie Vorbericht) |

**Keine Änderung.**

---

## 7. Messgrundlage

- Wegwerf-Harness `packages/engine/src/_f2-*.ts` (gemeinsame Kits/Läufer, Raid, Raid-Varianten per `vi.mock`,
  Raid-Diagnose, Paragon, M9, Zonen, Wächter je Stil, Eigenschaften, Champion-Probe), nach der Messung gelöscht.
  Echter Kampfpfad (`advance`), Raids offline mit Auto-Weiter wie `raid-style-builds`.
- Wächter-Original unverändert gelaufen; Nachbildung je Stil mit denselben Helden und Regeln, plus Element-/
  Unbeirrbar-Paare.
- Einzelläufe 0,5–8 min Wandzeit (Wächter je Stil am längsten), parallel zum F1-Agenten auf 16 Kernen. Seeds 2000–2009
  (Raids), 2000–2003 (Paragon), 2000–2001 (Champion-Gegenprobe), 7–9 (Champion-Probe).
- Nicht gemessen: Kapitel-20-Boden im Hardmode, Begleiter-Schadensvarianten (P2), Normal-Raid-Schwierigkeit hart.

---

## 8. Apply-Liste

Nur eindeutige Fehler. Zahlen-/Regeländerungen an den Eigenschaften stehen als Chef-Entscheid in §9, weil sie das
Konzept (§2 „Raid-Bosse höchstens eine Eigenschaft“) auslegen.

| # | Wer | Datei · Stelle | Änderung | Beleg |
|---|---|---|---|---|
| A1 | combat-dev | `packages/engine/src/combat.ts`, `trackStalemate` (~Z. 3367–3376, Zweig `noProgressMs >= STALEMATE_NO_PROGRESS_MS`) | neben `cs.monsterId = null;` zusätzlich `cs.eliteVariantId = undefined;` (wie im Todespfad ~Z. 2513). Regressionstest: Champion im Hardmode in ein Patt führen, danach `startEliteCombat(...) === true` und `combat.eliteVariantId` leer | Probe `elite_high_roc`, Seeds 7 und 9: nach Patt `start=false`, `eliteVariantId=elite_high_roc` (§6.2). Kein neues Save-Feld, keine Save-Version nötig |
| A2 | **erst nach Chef-GO zu E-F2-1** · b: logic-dev (shared-Konstanten) · c: combat-dev (`hardmode.ts`) | b: `packages/shared/src/index.ts` ~Z. 7862 `HARD_AFFIX_VAMPIRIC_HEAL_PCT` 0,01 → 0,003, ~Z. 7864 `HARD_AFFIX_REGEN_PCT_PER_SEC` 0,003 → 0,001; Anzeige-Test `hardmode.test.ts` ~Z. 413–430 (`pctPerSec: 0.003`, `amount: 4.8`, `healPct: 0.01`, `amount: 16`, `regen 1 + 4.8`) mitziehen; Konzept §2 Tabelle. c: in `rollHardAffixes` bei `kind === "boss" && scope === "raid"` `regenerating`/`vampiric` aus `rows` filtern, Konzept §2 „Raid-Bosse höchstens eine Eigenschaft, nie Erhaltung“ | – | §1.2, §4.3, §4.4 (Varianten G, H) |
| A3 | Hauptagent (Doku) | `design/1.5/balance-wuchtdaempfung.md` §3 | „P1 = Standard-Begleiter (kein `carapace`)“ ersetzen durch „P1 = `carapace` (Nahkampf zusätzlich `ironmaw`)“ | Harness reproduziert K3 mit `carapace` bit-genau (§4) |
| A4 | kontrolleur/combat-dev, mit A2 | `packages/engine/src/hardmode.test.ts` | Wächter ergänzen: (1) Raid-Raum-Bosse (je Raum-Boss jede erlaubte Einzel-Eigenschaft, Raid-H-Kit je Stil mit `carapace`, Patt = Lücke); (2) „schlagbar“ zusätzlich **je Stil** prüfen oder Patt eines Stils gesondert melden. Sonst fällt E-F2-1 unbemerkt zurück | Der bestehende Wächter prüft nur Zonen-Gegner mit „irgendein Held“ und war trotz 30 Raid-Patts und 14 Nahkampf-Lücken grün |

---

## 9. Chef-Entscheide

### E-F2-1 Prozentuale Erhaltung bei langen Kämpfen (empfohlen: Option d, sonst b)

Problem: Regenerierend (0,3 % max. LP/s) und Vampirisch (1 % max. LP je Treffer) kippen ab etwa 5 min Kampfdauer in ein
Patt. Betroffen sind die Raid-Bosse (30 von 30 Raid-Patts, §4.3; Mythisch-hard Nahkampf 2/10, Magie 4/10 fast nur durch
Patt) und im Endgame der Nahkampf ohne Raid-Teile (14 Wächter-Lücken, alle mit Erhaltung, darunter `highland_wyvern`
L228 mit Regenerierend allein, §1.2). Fernkampf ist schnell genug und nie betroffen.

| Option | Änderung | Raid Mythisch-hard P1 (`m12` · `m13` · `g22` · `g24`) | Zonen-Wächter je Stil (Nahkampf / Magie / Fernkampf) | Nachteil |
|---|---|---|---|---|
| a | hinnehmen | 2/10 · 0/10 · 4/10 · 2/10 | 14 / 8 / 0 | Ziel 3b in der Sache verfehlt; Heroisch kostet Patt-Neustarts |
| b | Erhaltung global dritteln: `HARD_AFFIX_REGEN_PCT_PER_SEC` 0,003 → 0,001 und `HARD_AFFIX_VAMPIRIC_HEAL_PCT` 0,01 → 0,003 in `packages/shared/src/index.ts` (~Z. 7862/7864) | 10/10 · 6/10 (3 P) · 10/10 · 2/10 (T) | **0** / 6 / 0 | zwei Konstanten; Regenerierend/Vampirisch wirken auf kurze Kämpfe kaum noch (Zonen-Kill unter 1 min: +≤ 6 % LP) |
| c | Raid-Raum-Bosse würfeln keine Erhaltungs-Zeile: `packages/engine/src/hardmode.ts`, `rollHardAffixes`: bei `kind === "boss" && scope === "raid"` die Zeilen `regenerating` und `vampiric` aus `rows` filtern | 10/10 · 7/10 (3 T, 0 P) · 10/10 · 3/10 (T) | 14 / 8 / 0 (unverändert) | Engine-Änderung (eine Bedingung + Test); Zonen-Lücken bleiben |
| **d** | b **und** c | wie c (Raid-Bosse ohne Erhaltung, Wellen mit gedrittelter; nicht getrennt gemessen) | **0** / 6 / 0 | beides oben |
| e | `HARD_AFFIX_RAID_BOSS_COUNT` 1 → 0 (~Z. 7857) | 10/10 · 10/10 · 10/10 · 5/10 | 14 / 8 / 0 | Raid-Bosse verlieren jede Eigenschaft |

Heroisch-hard P1 unter b, c und e (gemessen; d entspricht im Raid c): alle vier Kits 10/10, 34–82 min (A: `m13` 7/10,
`g24` 9/10).

Empfehlung **d**: Raids patt-frei bei erhaltener Raid-Boss-Eigenschaft, Nahkampf-Lücken im Endgame geschlossen. Ist
keine Engine-Änderung mehr gewünscht, **b** allein (nur Konstanten; einziger Rest: der Schild-Nahkampf `m13` kann im
Mythisch-hard noch an einem Erhaltungs-Boss hängen bleiben). Grundsätzlich wäre eine Erhaltung, die an den erlittenen
Schaden statt an die max. LP gekoppelt ist, die saubere Mechanik; das ist eine Kampfregel-Änderung und nicht Teil dieser
Messung.

### E-F2-2 Magie-Paarlücken auf Turm E7/E8 (empfohlen: hinnehmen)

8 Doppel-Eigenschaften auf drei Turmgegnern (L104–106), überwiegend mit Flink; unter E-F2-1 b noch 6. Etwa 1 von
100–150 Begegnungen auf diesen Gegnern. Dieselbe Stilschere besteht im Normalmodus (Magie stirbt dort schon normal) und
blieb mit E8 bewusst ohne Dämpfung. Eine Alternative wäre ein Ausschluss „Flink ab L100 nur als einzige Eigenschaft“;
nicht gemessen und nicht empfohlen.

### Hinweise ohne Entscheidungsbedarf

- Heroisch-hard **ohne** Begleiter: Magie 0/10 (alle Kits, durch Tod), Nahkampf nur `m12`. Gedeckt durch E9/E-R1
  (`carapace`-Abhängigkeit im Raid erlaubt). Mythisch-hard ohne Begleiter bleibt für Magie unter b/c 0/10 (Tod); nur
  ganz ohne Raid-Boss-Eigenschaft (e) 7/10.
- Champions ab L150 tragen zwei Eigenschaften; mit Raid-Kits nur 1 Patt in 24 Hardmode-Fenstern à 15 min (§5). Nach A1
  blockiert ein solches Patt den Champion nicht mehr.

---

## 10. Nachmessung Option d

<!-- claude:2026-12-05T21:13:56+01:00 — F2 Nachmessung auf dem Stand nach K4 (Option d umgesetzt), nur Messung, Harness `_f2-*` danach gelöscht -->

Stand: K4 hat E-F2-1 d und A1 umgesetzt. `HARD_AFFIX_REGEN_PCT_PER_SEC` = 0,001, `HARD_AFFIX_VAMPIRIC_HEAL_PCT` = 0,003
(`packages/shared/src/index.ts` Z. 7867/7873); Raid-Raum-Bosse ohne Erhaltungs-Zeile (`hardmode.ts` `rollHardAffixes`,
Z. 257–260); Patt-Zweig räumt `eliteVariantId`, `hardAffixes`, `hardAttackCount` (`combat.ts` Z. 3375–3381). Gemessen
auf Live-Werten **ohne** Mock (Ausnahme: Vergleich „alt“ in §10.4 und die erzwungene Patt-Probe in §10.3).

Offizielle Tests: `hardmode.test.ts` 25/25 und `elite-stalemate.test.ts` 2/2 grün (headless, 27/27).

### 10.1 Raids hard (N = 10, Seeds 2000–2009)

| Kit | Mythisch P1 | Mythisch P0 | Heroisch P1 | Heroisch P0 |
|---|---|---|---|---|
| `m12` Nahkampf | **10/10 · 51,7** (vorher 2/10) | 7/10 · 51,1 (3 T) | **10/10 · 41,7**, 0 Neustarts (vorher 50,9) | 10/10 · 44,8 (4 Neustarts, Tode) |
| `m13` Nahkampf (Schild) | **9/10 · 88,9** (1 T; vorher 0/10) | 0/10 (10 T) | **10/10 · 82,9** (11 T; vorher 7/10) | 0/10 (40 T) |
| `r27` Fernkampf | **10/10 · 46,3** | 10/10 · 47,0 | **10/10 · 39,2** | 10/10 · 38,7 |
| `g22` Magie | **10/10 · 52,1** (vorher 4/10) | 3/10 · 52,1 (7 T) | **10/10 · 42,8** (5 T; vorher 53,3) | 2/10 · 54,1 (35 T) |
| `g24` Magie (Glas) | 5/10 · 42,1 (5 T; vorher 2/10) | 0/10 (10 T) | **10/10 · 35,7** (8 T) | 1/10 · 51,7 (39 T) |

**Patts: 0** in allen 200 Läufen (vorher 30 von 30 Fehlschlägen im Diagnose-Lauf, Mythisch P1 `m12` 8, `m13` 9,
`g22` 6). Jeder verbleibende Fehlschlag ist ein Tod. Die Ergebnisse liegen leicht über der Vorhersage von Variante H
(`m13` 9/10 statt 7/10, `g24` 5/10 statt 3/10), weil die Raid-Wellen jetzt auch die gedrittelte Erhaltung tragen.

Ziele: Heroisch-hard mit Begleiter für alle Stile 10/10 in 36–83 min (E8 erfüllt). Ohne Begleiter schafft die Magie
Heroisch 1–2/10 (vorher 0/10), gedeckt durch E9/E-R1. Mythisch ohne Patts: **erfüllt**.

### 10.2 Zonen-Wächter je Stil (Nachbildung §1.2)

| Stil | Kämpfe | Lücken vorher → jetzt | gewonnene Kämpfe ≥ 300 s |
|---|---|---|---|
| Nahkampf | 3 023 | 14 → **0** | 177 |
| Magie | 3 023 | 8 → **6** | 1 |
| Fernkampf | 3 205 | 0 → 0 | 0 |

Magie-Rest: Gepanzert+Flink und Verhüllt+Flink (`tower_roc_storm` L104), Gepanzert+Flink, Flink+Brennend,
Flink+Giftig (`tower_abyssal_tide_serpent` L105), Flink+Unbeirrbar (`tower_roc_elder` L106), alle ohne Erhaltung, wie in
E-F2-2 vorhergesagt. **Ziel erfüllt** (Nahkampf 0, Magie ≤ 6). Der Nahkampf bleibt der langsamste Stil im
Hardmode-Endgame (177 Kämpfe über 5 min), patt aber nicht mehr.

### 10.3 Champions ab L208 im Hardmode

Alle sechs Champions ab L208 (`elite_high_roc` L208, `elite_high_wyvern` L228, `elite_high_specter` L237,
`elite_ossric` L237, `elite_idol_warden` L244, `elite_idol_wraith` L253), je 15 Sim-min mit Heilpause, Neustart ohne
Eingriff des Harness (der Fix wird mitgemessen):

| Held | Fenster | Kills | Tode | Patts |
|---|---|---|---|---|
| Raid-H-Kits P1 (`m12`, `r27`, `g22`, je 2 Seeds) | 36 | 314 | 0 | **0** (vorher 1) |
| BiS ohne Raid-Teile und Begleiter (3 Stile, je 3 Seeds) | 54 | 86 | 686 | **0** (vorher 2 in der Probe) |

Mit Raid-Ausrüstung je Kit und Champion 8–27 Kills in 30 min, 0 Tode. Ohne Raid-Teile bleiben die L208+-Champions im
Hardmode eine Wand für alle Stile (Tode, keine Patts), wie in §5.

Erzwungene Patt-Probe (Regenerierend per `vi.mock` auf 5 %/s, Tank-Nahkampf gegen `elite_high_roc` und
`elite_idol_warden`, je drei Starts hintereinander): jedes Mal Patt nach 61–63 s, danach `eliteVariantId`,
`hardAffixes`, `hardAttackCount` leer und der nächste `startEliteCombat` gelingt (6/6). **A1 bestätigt.**

### 10.4 Gegenprobe: Erhaltung in Zonenkämpfen

Jeder dritte freie Zonengegner (22 Gegner L1–257, ohne Turm/Wut/Phasen) plus `highland_wyvern`/`skarn_whelp`, je Stil
BiS-Held auf der Gegnerstufe (höchstens 99), je 3 Kämpfe ohne Eigenschaft, mit Regenerierend und mit Vampirisch.
Vergleich „alt“ = 0,3 %/s / 1 % per Mock. Zelle: TTK-Faktor gegenüber „ohne Eigenschaft“ (Median); Patt = echter
Stillstand (`stopReason`), nicht Zeitgrenze.

| Held · Kampfdauer ohne Eigenschaft | alt: Regen / Vamp | jetzt: Regen / Vamp | Patts jetzt |
|---|---|---|---|
| Schaden, L1–199 (2–15 s) | ×1,00 / ×1,00 (vereinzelt ×1,08–1,10) | ×1,00 / ×1,00 | 0 |
| Schaden, L200+ (55–77 s) | ×1,02–1,30 / ×1,08–1,28 | ×1,02–1,08 / ×1,03–1,07 (max ×1,20) | 0 |
| Tank, L1–99 (7–18 s) | ×1,00 (max ×1,07–1,25) | ×1,00 (max ×1,00) | 0 |
| Tank, L100–199 (47–75 s) | ×1,14–1,19 / ×1,04–1,19 | ×1,04–1,07 / ×1,01–1,04 (max ×1,14) | 0 |
| Tank, L200+ (4–11 min) | Fernkampf ×2,5–3,5 oder Patt, Nahkampf und Magie **immer Patt** (je 24/24) | Fernkampf ×1,22–1,52; Nahkampf/Magie ×1,1–2,9 | **14 von 72** (Nahkampf 10/24, Magie 4/24, Fernkampf 0/24) |

Befund:
- **Kein Patt in kurzen und mittleren Kämpfen:** kein einziges, solange die Grund-TTK unter ~7 min liegt (alle
  Schadens-Builds, alle Tanks bis L199, Fernkampf-Tank auch L200+). Erfüllt.
- **Spürbar erst ab ~1 min Kampfdauer:** bei 45–75 s +1–7 % TTK (max +14 %), bei 4–5 min +20–50 %. In Kämpfen unter
  20 s ändert Erhaltung die Trefferzahl nicht. Das galt mit den alten Werten im Median auch schon (×1,00); verloren gehen
  nur die vereinzelten +7–25 % in sehr kurzen Kämpfen.
- **Rest-Patts nur bei extrem langsamen Builds:** Tank ohne Raid-Teile gegen L200+-Gegner mit 8–11 min Grund-TTK
  (`skarn_whelp` Nahkampf 6/6, `roc_elder` Nahkampf 3/6 und Magie 4/6, `prayer_eater` Nahkampf 1/6). Die Kippgrenze
  liegt jetzt bei etwa 8 min Grund-TTK statt 5 min.
  Ein Schadens-Build desselben Stils schlägt diese Gegner in 1–2 min (Wächter 0 Lücken), deshalb kein Handlungsbedarf.

Wer mehr Spürbarkeit in kurzen Kämpfen will, kommt mit einer reinen Zahlenanhebung nicht hin: schon halbierte statt
gedrittelte Werte (Variante F, §4.4) lassen 2 Nahkampf-Lücken (`skarn_whelp` Erhaltung + Frostig) und 5 Mythisch-Patts
bei `m13` zurück. Dafür bräuchte es eine andere Mechanik, etwa Heilung relativ zum erlittenen Schaden statt zur max. LP.
Das ist eine Kampfregel-Änderung (Chef-Entscheid, nicht gemessen).

### 10.5 Ampel nach Option d

| # | Ziel | vorher | jetzt |
|---|---|---|---|
| 1 | Wächter leer, je Stil | erfüllt (je Stil: Nahkampf 14, Magie 8) | **erfüllt** (25/25; je Stil Nahkampf 0, Magie 6, Fernkampf 0) |
| 2 | M9 L+12 | erfüllt | erfüllt (nicht neu gemessen; Erhaltung ändert Kämpfe unter 1 min nicht messbar) |
| 3a | Heroisch-hard alle Stile | erfüllt | **erfüllt** (P1 alle Kits 10/10, 36–83 min) |
| 3b | Mythisch-hard ohne Patt | verfehlt | **erfüllt** (0 Patts; P1 `m12` 10/10, `m13` 9/10, `g22` 10/10, `r27` 10/10) |
| 4 | Paragon hard | erfüllt | erfüllt (nicht neu gemessen; Turm-Erhaltung schwächer, eher etwas leichter) |
| 5 | keine Wand für einen Stil | knapp | **erfüllt** (Nahkampf-Lücken geschlossen; Magie-Rest auf E7/E8 wie Normalmodus) |
| 6 | Eigenschaften ohne Patt-Fallen | erfüllt / verfehlt | **erfüllt** (Rest nur bei Grund-TTK über ~8 min, §10.4) |
| 7 | Belohnung | erfüllt | erfüllt (unverändert) |
| – | Engine-Fehler Champion nach Patt | offen | **behoben** (§10.3) |

Keine neue Apply-Position. Offene Punkte: E-F2-2 (Magie E7/E8, empfohlen hinnehmen) bleibt Chef-Entscheid. A3
(K3-Doku zu P1) ist hier nicht geprüft. Der Wächter deckt Raid-Bosse jetzt über einen Wurf-Test ab („nie Erhaltung“)
statt über Raid-Läufe; das reicht, solange die Regel im Wurf steckt.
