# Hardmode 1.5 — Messbericht zur Kalibrierung (Konzept §7)

<!-- claude:2026-12-05T12:14:08+01:00 — B1 (balance-designer), Messbericht laut hardmode-konzept.md §7, Messphase nach P7 -->

Bezug: `design/1.5/hardmode-konzept.md` (§2 Werte, §7 Kalibrierung), Wächtertest `packages/engine/src/hardmode.test.ts`
(„Wächter: kein Zonen-Gegner im Hardmode unschlagbar“), normale Ergebnisse in `design/1.5/rebalancing-results.md`.
Stand des Arbeitsbaums: 05.12.2026, P7 und H1/H2 integriert. Alle Varianten sind per `vi.mock` auf
`@hearthforge/shared` im Wegwerf-Harness gemessen; nichts davon ist im Code.

---

## 0. Kurzfassung

| Ziel (Konzept §7) | Live-Werte | Vorschlag | Ergebnis mit Vorschlag |
|---|---|---|---|
| `KNOWN_CALIBRATION_GAPS` leer (Release-Blocker) | 8 Lücken | Regenerierend 1 % → **0,3 %/s**, Vampirisch 3 % → **1 %** je Treffer, Ausschluss **Flink + Regenerierend** | **0 Lücken** in der vollen Wächter-Nachbildung (112 Gegner, 1 855 Kämpfe), bei beiden Grundskalierungen |
| Hard L ≈ normal L+12 | Schadens-Builds ≈ L+14 (TTK-Verhältnis 1,1–1,2), Tank-Builds 1,2–1,5, Essen ×2,2–2,6 | Grundskalierung LP 1,8 → **1,6**, Schaden 1,5 → **1,35**, Treffsicherheit 1,15 bleibt | TTK-Verhältnis 1,0 (alle Stile, Schadens-Build), Tank 1,2–1,3, Essen ×1,7–1,8 |
| Paragon-Wand ~10 Etagen früher | −9 bis −15 (Kits), −5 bis −11 (Tank) | – | −5 bis −15, Mittel ≈ −10 (unverändert im Rahmen) |
| Raids heroisch mit Hardmode-BiS schaffbar | Nahkampf 0/10, Magie 0–1/10, Fernkampf 4/5 | Raid-eigene Skalierung LP ×**1,4** / Schaden ×**1,25**, Raid-Bosse höchstens **eine** Eigenschaft | Fernkampf 5/5 in 42 min, Magie 9/10 in 49 min, **Nahkampf 3/10** (offen, Chef E-H3) |
| Belohnung Drop ×1,5 / Narben ×1,25 | – | bestätigt | – |

Apply-Liste: §8.

---

## 1. Wächter-Lücken (`KNOWN_CALIBRATION_GAPS`)

### 1.1 Diagnose (Live-Werte)

Die Harness-Nachbildung des Wächters (gleiche Helden, Gegnerliste, Paarregeln, 10 Sim-min, Patt zählt als
Fehlversuch) reproduziert exakt die 8 Einträge der Liste. Alle liegen auf Slayer-Turm E7/E8: `tower_roc_storm` (L104),
`tower_abyssal_tide_serpent` (L105) und `tower_roc_elder` (L106). Im Hardmode haben diese Gegner 2 970–3 330 LP und
treffen mit ~200–230 je Schlag.

- **Schadens-Helden** (BiS-99, 232–488 max. LP) sterben in 3–70 s. Nahkampf-Schaden fällt schon nach zwei bis drei
  Schlägen.
- **Tank-Helden** treffen mit H = 39–73 und kommen nach Ausweichen auf ~7–8 Schaden/s.
- Regenerierend 1 %/s ergibt 30–34 LP/s, also Patt nach ~70 s. Vampirisch 3 % je Treffer ergibt ~90 LP je
  Gegnertreffer, auch das endet im Patt.
- „Flink“ allein schafft der Tank nur knapp: Kill nach 360–565 s von 600 s. Jede Regeneration dazu, selbst 0,15 %/s
  (4,9 LP/s), kippt in Patt oder Zeitüberschreitung. **Flink + Regenerierend lässt sich mit keinem Regen-Wert > 0
  schließen.**

### 1.2 Varianten (3 Gegner, alle Einzel- und Paarwürfe)

| Regenerierend %/s | Vampirisch % je Treffer | zusätzl. Ausschluss | verbleibende Lücken |
|---|---|---|---|
| 1,0 (live) | 3,0 (live) | – | 8 |
| 0,5 | 3,0 | – | 7 |
| 0,5 | 2,0 | – | 6 |
| 0,4 | 1,5 | – | 6 |
| 0,3 | 2,0 | – | 4 (2× Regen+Flink, Vamp+Rasend, Vamp+Wuchtig) |
| 0,25 | 1,5 | – | 4 |
| **0,3** | **1,0** | – | **2** (Regen+Flink auf `roc_storm` und `abyssal_tide_serpent`) |
| 0,2 | 1,0 | – | 2 |
| 0,15 | 0,8 | – | 2 |
| **0,3** | **1,0** | **Flink + Regenerierend** | **0** |

Volle Nachbildung mit dem Vorschlag (alle 112 frei wählbaren Gegner, alle Einzel-Eigenschaften, ab L90 alle
Wert-Paare, 1 855 Kämpfe):

| Grundskalierung | Lücken |
|---|---|
| 1,8 / 1,5 / 1,15 (live) | 0 |
| 1,6 / 1,35 / 1,15 (Vorschlag §2) | 0 |

### 1.3 Vorschlag

- Regenerierend 0,01 → **0,003** und Vampirisch 0,03 → **0,01**. Beide Erhaltungs-Eigenschaften liegen damit bei
  ~0,3 % der max. LP je Sekunde. Ein Gegner mit 60 s Kampfzeit holt so ~18 % zurück: spürbar, aber nicht
  unbesiegbar. Die Anzeige rechnet mit `formatPct1` und zeigt „0,3 %“ korrekt.
- **Ausschluss Flink + Regenerierend.** Das ist das Gegenstück zum bestehenden Ausschluss Flink + Vampirisch: Flink
  steht nie mit einer Erhaltungs-Eigenschaft. Der Wächter verlangt für neue Ausschlüsse einen Chef-Entscheid
  (**E-H1**). Ohne ihn bleiben die 2 Lücken, und eine Lösung bräuchte eine neue Kampfregel (z. B. Regeneration
  pausiert nach erlittenem Treffer), die hier nicht gemessen ist.

---

## 2. L+12-Äquivalenz (M9)

Methode: jeder freie Zonen-Gegner ohne Wut/Phasen der Stufe L (5–87) im Hardmode gegen alle normalen Zonen-Gegner der
Stufen L+10 … L+14. Beide Seiten kämpft derselbe BiS-Held auf CL = L+12, 10 Sim-min, ohne Begleiter. Die
Eigenschaften würfelt der Hardmode wie im Spiel (35 % eine). Kennzahl ist das Verhältnis TTK hart / TTK normal
(Median der Referenzen), dazu Essen je 10 min.

| Grundskalierung | Build | TTK-Verhältnis Median Nah / Fern / Magie | L1–30 · L31–60 · L61–87 (Nah) | Essen hart / normal (Nah, Fern) | eff. LP hart / normal |
|---|---|---|---|---|---|
| 1,8 / 1,5 (live) | damage | 1,2 / 1,1 / 1,1 | 1,0 · 1,4 · 1,2 | 8,8 / 3,4 · 6,3 / 2,9 | 1,45 · 1,42 · 1,14 |
| 1,8 / 1,5 (live) | tank | 1,5 / 1,4 / 1,2 | 1,5 · 1,6 · 1,2 | 0 / 0 | – |
| **1,6 / 1,35** | damage | **1,0 / 1,0 / 1,0** | 1,0 · 1,2 · 1,0 | 5,9 / 3,4 · 5,1 / 2,9 | 1,28 · 1,24 · 0,99 |
| **1,6 / 1,35** | tank | 1,3 / 1,3 / 1,2 | 1,3 · 1,4 · 1,0 | 0 / 0 | – |

Tode: 0 in allen Zellen beider Skalierungen. Bei L1–30 ist das TTK-Verhältnis beim Schadens-Build durch den
Angriffstakt gequantelt (zwei Schläge hier wie dort); aussagekräftig sind L31–87 und der Tank.

**Befund:** Mit 1,8/1,5 fühlt sich Hardmode L eher wie normal L+14 bis L+15 an, beim Tank wie L+16 oder mehr. Der
Essensverbrauch liegt beim 2,2- bis 2,6-Fachen. Mit 1,6/1,35 trifft der Schadens-Build L+12 genau (1,0), der Tank
liegt +20–30 % darüber, Essen beim 1,7- bis 1,8-Fachen.

**Vorschlag:** LP 1,8 → **1,6**, Schaden 1,5 → **1,35**, Treffsicherheit 1,15 bleibt. Ziel „L ≈ L+12 ±20 %“ ist damit
für den Schadens-Build erfüllt und für den Tank knapp verfehlt; mit der Live-Skalierung verfehlen beide.

---

## 3. Paragon-Wand im Hardmode (neue Eigenschafts-Werte, ohne Begleiter)

Klettern ab E1, 20 Sim-min je Etage. Kits N = 7 (Seeds 2000–2002, 2010–2013), Tank N = 3. Wände liegen wegen der
Boss-Etagen (jede 5.) auf 4/9/14/19/24/…

| Build | normal | hart 1,8 / 1,5 | Δ | hart 1,6 / 1,35 | Δ |
|---|---|---|---|---|---|
| Raid-H-Kit Nahkampf (m12) | 28 | 19 | −9 | 19 | −9 |
| Raid-H-Kit Fernkampf (r27) | 39 | 24 | −15 | 24 | −15 |
| Raid-H-Kit Magie (g22) | 29 | 19 | −10 | 24 | −5 |
| BiS-Tank Nahkampf | 14 | 3 | −11 | 4 | −10 |
| BiS-Tank Fernkampf | 19 | 14 | −5 | 10 | −9 |
| BiS-Tank Magie | 14 | 4 | −10 | 9 | −5 |

Ziel „etwa 10 Etagen früher“: beide Skalierungen liegen im Mittel bei −10 (Spanne −5 bis −15). Die Wand wird im Turm
vor allem von der Etagen-Skalierung (LP ×1,12 je Etage, Bosse ×2) und den Eigenschaften je Etage bestimmt; der
Unterschied 1,8 gegen 1,6 entspricht nur ~1 Etage. **Keine eigene Turm-Änderung nötig.**

---

## 4. Raids im Hardmode

Kits Raid-H (Mythisch-Ausrüstung, Runen, Suffixe) mit `carapace` (+ `ironmaw` im Nahkampf), N = 5 je Kit. Heroisch
mit 3 Auto-Neustarts. Ziel (Plan M2): Heroisch-hard ≥ 8/10 in ≤ 60 min.

### 4.1 Heroisch-hard

| Skalierung im Raid (LP / Schaden) | Eigenschafts-Werte | Boss-Eigenschaften | Nahkampf m12 · m13 | Fernkampf r27 | Magie g22 · g24 |
|---|---|---|---|---|---|
| 1,8 / 1,5 (live) | live | 2 (Stufe ≥ 150) | 0/5 · 0/5 | 4/5, 70 min | 0/5 · 0/5 |
| 1,8 / 1,5 | neu (§1) | 2 | 0/5 · 0/5 | 4/5, 58 | 0/5 · 1/5 |
| 1,8 / 1,5 | neu | 1 | 0/5 · 0/5 | 5/5, 49 | 2/5 · 1/5 |
| **1,4 / 1,25** | neu | **1** | 0/5 · 3/5, 82 | **5/5, 42** | **5/5, 58 · 4/5, 39** |
| 1,25 / 1,15 | neu | 1 | 0/5 · 3/5, 78 | 5/5, 36 (ohne Begleiter) | 5/5, 48 · 5/5, 42 |
| 1,4 / 1,0 | neu | 1 | 2/5, 64 · 5/5, 100 | – | 5/5, 58 · 4/5, 43 |
| 1,4 / 1,0, Treffsicherheit 1,0 | neu | 1 | 3/5, 50 · 5/5, 85 | – | – |

Raid-Bosse stehen auf Stufe 318+ und tragen im Hardmode deshalb immer zwei Eigenschaften. Zusammen mit den
Bossphasen ist das der größte Einzelhebel: Bei unveränderter Skalierung hebt „eine statt zwei“ die Magie von 1/10 auf
3/10 und den Fernkampf auf 5/5.

### 4.2 Mythisch-hard (Raid-Skalierung 1,4 / 1,25, Mythisch-Schaden 1,4, eine Boss-Eigenschaft)

Fernkampf r27 5/5 in 49 min. Magie 3/10 in 59 min (g22 2/5, g24 1/5). Nahkampf 0/10, jeweils durch Tod, kein Patt.
Ziel „ohne Untergrenze, kein Stil mit 0/10 durch Patt“: erfüllt.

### 4.3 Befund und Vorschlag

- Raid-eigene Hardmode-Skalierung **LP ×1,4, Schaden ×1,25** (Treffsicherheit wie global 1,15). Raid-Bosse würfeln
  im Hardmode **höchstens eine** Eigenschaft (die Bossphasen sind die zweite Schicht).
- Damit erreichen Fernkampf (5/5, 42 min) und Magie (9/10, 49 min) das Ziel.
- **Nahkampf erreicht es mit keiner Raid-Skalierung:** Selbst bei Hardmode-Schaden ×1,0 kommt der Tank m13 nur auf
  85–100 min und m12 auf 2–3/5. Das ist dieselbe Ursache wie im Normalmodus: Nahkampf liegt schon in Mythisch
  (Schaden 1,4) am Rand und hängt an `carapace` (rebalancing-results §3.4).
- **Chef-Entscheid E-H3:**
  - (a) Ziel für Nahkampf auf „Tank-Kit schafft es“ senken (m13 3/10 → nicht erfüllt), oder
  - (b) den Nahkampf-Raid-Auftrag aus E-R1(b) vorziehen, oder
  - (c) Hardmode-Raid für alle Stile nur als Herausforderung ohne Abschlussziel führen.
  - B1 empfiehlt (b), nach E11 nachgemessen.
- Raid-Werte im Normalmodus bleiben davon unberührt.

---

## 5. Belohnung

- Seltene Drops ×1,5 (Grundchance ≤ 5 %) und Narben ×1,25: **bestätigt**.
- Gegner haben bei 1,6/1,35 ~1,6× LP. Kills je Stunde fallen am selben Gegner geschätzt um ~25–35 % (Schätzung aus
  den LP, nicht gemessen), seltene Drops je Stunde liegen also bei ~1,0–1,1× normal. Der Hardmode lohnt sich über die Narben und den Prestige-Wert, nicht über
  Beute-Inflation.
- Kein Messbefund spricht für eine Änderung.

---

## 6. Häufigkeit der Eigenschaften

Normale Gegner 35 %, ab L90 +15 % eine zweite, Elite/Dungeon-Bosse immer eine (ab L150 zwei), Paragon jede Etage
eine (jede 10. zwei): **unverändert bestätigt**. Mit den Werten aus §1 sind alle Einzel- und Paarwürfe schlagbar.
Einzige Änderung ist die Raid-Ausnahme aus §4.3.

---

## 7. Messgrundlage

- Wächter-Nachbildung: 10 BiS-99-Helden wie im Test (Schaden/Tank × mit/ohne Raid-Teile × Stil, zweiter Seed für
  Schaden ohne Raid), Idolschuppe ×1 000, Auto-Essen 3, voller Buff-Stapel. Validiert durch exakte Reproduktion
  der 8 Live-Lücken.
- M9: 34 Hardmode-Gegner je Stil, gegen 1–5 Referenzen je Gegner.
- Raids: Kits aus `raid-style-builds`/`raid-mage-builds`. Raid-Skalierung per globaler Konstante im Raid-Lauf
  gemessen; das ist gleichwertig, weil nur Raid-Gegner beteiligt sind.

---

## 8. Apply-Liste Hardmode

| # | Datei | Konstante / ID | alt → neu | Umsetzer | Freigabe |
|---|---|---|---|---|---|
| H1 | `packages/shared/src/index.ts` (~Z. 7831) | `HARD_AFFIX_REGEN_PCT_PER_SEC` | 0,01 → **0,003** | logic-dev | B1, gemessen |
| H2 | `packages/shared/src/index.ts` (~Z. 7829) | `HARD_AFFIX_VAMPIRIC_HEAL_PCT` | 0,03 → **0,01** | logic-dev | B1, gemessen |
| H3 | `packages/shared/src/index.ts` (~Z. 7862) | `HARD_AFFIX_EXCLUSIVE_PAIRS` | + `["swift", "regenerating"]` (dritter Eintrag) | logic-dev | **Chef E-H1** |
| H4 | `packages/shared/src/index.ts` (Hardmode-Grundskalierung) | `HARDMODE_HP_MULT` / `HARDMODE_DAMAGE_MULT` | 1,8 → **1,6** / 1,5 → **1,35** (`HARDMODE_ACCURACY_MULT` 1,15 bleibt) | logic-dev | **Chef E-H2** (Konzept-Startwert) |
| H5 | `packages/shared/src/index.ts` (neu, neben H4) | `HARDMODE_RAID_HP_MULT`, `HARDMODE_RAID_DAMAGE_MULT` | neu **1,4** / **1,25** | logic-dev | B1, gemessen |
| H6 | `packages/engine/src/combat.ts` `resolveHardBase` (~Z. 1496) + `engine/src/hardmode.ts` `hardmodeScaledMonster` | Raid-Gegner (`raidCombatMonster` aktiv) mit H5 statt H4 skalieren | neu | combat-dev | B1 |
| H7 | `packages/engine/src/hardmode.ts` (Wurf für Raid-Bosse) | Raid-Bosse: höchstens 1 Eigenschaft (`HARD_AFFIX_BOSS_TWO_FROM_LEVEL` gilt nicht im Raid) | neu | combat-dev | B1 |
| H8 | `packages/engine/src/hardmode.test.ts` (~Z. 395) | `KNOWN_CALIBRATION_GAPS` | 8 Einträge → **`[]`** | Umsetzer von H1–H3 | nach Wächter grün |
| H9 | `packages/engine/src/hardmode.test.ts` (~Z. 278–297) | Ausschluss-Paare-Test | Erwartung um `["swift", "regenerating"]` erweitern; `pairs.has("regenerating+swift")` → `false`; als erlaubtes Beispiel bleibt `crushing+vampiric` | Umsetzer H3 | – |
| H10 | `packages/engine/src/hardmode.test.ts` (~Z. 307–318) und weitere Tests, die 1,8/1,5/0,01/0,03 pinnen | Erwartungswerte (z. B. Regen `1 + 18`, Vampirisch `0,03`/`54`, Verhüllt `450`) | nachziehen auf H1/H2/H4 | Umsetzer H1–H4 | – |
| H11 | `design/1.5/hardmode-konzept.md` §2 | Wertetabelle und Ausschlussregel | auf H1–H5/H7 nachziehen | Hauptagent | – |

Hinweise für die Umsetzer:
- Keine neuen persistierten Felder. Die Härtung in `packages/persistence/src/index.ts` (~Z. 4484) liest
  `HARD_AFFIX_EXCLUSIVE_PAIRS`; ein gespeicherter Kampf mit Flink + Regenerierend verliert nach H3 beim Laden die
  zweite Eigenschaft. Das ist erwünscht, sollte aber mit einem Fixture-Test belegt werden (logic-dev).
- Die Moduswahl (`RunModeSelect.tsx`) zeigt die Prozente aus H4 automatisch. Raid-Werte (H5) zeigt sie nicht; falls
  gewünscht, braucht es einen Satz „in Raids schwächer skaliert“ in allen 7 Sprachen (ui-dev).
- Reihenfolge: H1–H4 mit H8–H10 in einem Zug, damit der Wächter grün und die Liste leer ist. H5–H7 getrennt, danach
  Raid-Hardmode-Stichprobe (Heroisch, 3 Stile).

---

## 9. Offene Chef-Entscheide

| ID | Frage | B1-Empfehlung |
|---|---|---|
| E-H1 | Ausschluss Flink + Regenerierend (analog Flink + Vampirisch) | ja; einzige gemessene Lösung ohne neue Kampfregel |
| E-H2 | Grundskalierung 1,8/1,5 → 1,6/1,35 | ja; trifft L+12 beim Schadens-Build, halbiert den Essens-Mehrverbrauch |
| E-H3 | Nahkampf im Hardmode-Heroisch-Raid | Nahkampf-Raid-Auftrag (E-R1 b) nach E11; bis dahin Ziel für Nahkampf offen |
