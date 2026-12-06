# 1.5 · K3: Wuchtdämpfung für Platte und Leder (Nahkampf/Fernkampf stärken, Magier unverändert)

<!-- claude:2026-12-05T15:01:36+01:00 — K3 (Combat-Dev), Branch update-1.5. Chef-Entscheid 05.12.: „Melee/Fernkampf stärken; Magier bleiben, wie sie sind“, Hardmode-Raids für alle Stile schaffbar. -->

Status: **umgesetzt und kalibriert.** Engine `packages/engine/src/heavy-hit.ts` + STEP 5b in `combat.ts`, Konstanten in
`packages/shared/src/index.ts` (bei `ONE_SHOT_CAP`), Anzeige in Kampfwerten, Charakterblatt und Rüstungs-Tooltip.
Kein neues Save-Feld, kein Content geändert.

## 1. Kurzfassung

- **Mechanik:** Getragene Platten- und Lederteile dämpfen schwere Einzeltreffer. Der Teil eines Gegnertreffers über
  **10 % der max. LP** sinkt um **16 % je Plattenteil** bzw. **14 % je Lederteil**, gedeckelt bei **80 %**
  (volle Platte 80 %, volles Leder 70 %, Mischrüstung summiert). Angewandt nach Minderung, Ausweichen, Leder-Boden
  und Block, **vor** dem One-Shot-Deckel. Kein RNG-Zug, keine Wirkung auf DoTs.
- **Wirkt nicht** mit Magiewaffe (Magier bit-gleich, auch in Platte) und nicht mit Schild in der Nebenhand (der Block
  ist schon dessen Antwort auf schwere Treffer). Damit ist die Dämpfung das Gegenstück zum Block für Zweihänder und
  Schützen.
- **Ergebnis:** Nahkampf- und Fernkampf-BiS überleben jetzt L95+-Dungeons (vorher 0–1/5, jetzt 4–5/5), die L295+-Bosse
  (vorher 0 Kills und 12–20 Tode in 10 min, jetzt 2–4 Kills, 0–1 Tod), L208+-Elites und Turm E6–E8 praktisch ohne Tod.
  Mythisch-Raid ohne `carapace` 10/10 in 28–35 min (Nahkampf), Hardmode-Heroisch Nahkampf `m12` **10/10 in 50,9 min**
  (vorher 0/10). Magier-Werte unverändert.
- **Kein Trivialisieren unten:** Auf Stufen-Ausrüstung CL20–99 bleiben Kills und Tode identisch (0 Tode vorher wie
  nachher), nur der Essensverbrauch sinkt (Nahkampf −12 %, Fernkampf −27 %). Dungeons unter L95 unverändert bis auf
  `highland_aerie` Nahkampf (0/5 → 5/5).
- **Paragon:** Raid-H-Kits Nahkampf E28 → E31,5, Fernkampf E39 → E39, Magie E29 → E29. Tank-Wand unverändert
  (E14 / E19 / E14). Kapitel-20-Wand mit Schild bit-gleich E14; legale Zweihand-/Bogen-Varianten ohne Schild
  E9 → E14 bzw. E9 → E10, also bis an die Schild-Wand, nicht darüber.
- **Offener Punkt:** `paragon-corridor.test.ts` §3 bleibt grün, sein „Tod-Risiko auf E10“ hängt aber an einer
  Fernkampf-Referenz mit Bogen **und** Kiteschild, die im Spiel nicht anlegbar ist (Abschnitt 6).

## 2. Mechanik

```
Klasse je Rüstungsteil (helmet/body/legs/gloves/boots): armorRating ⇒ Platte, sonst evasionRating ⇒ Leder, sonst nichts
d = min(0,80; 0,16 · Platte + 0,14 · Leder)            (0 bei Magiewaffe oder Schild in der Nebenhand)
Grenze = 0,10 · maxHp
Treffer > Grenze  ⇒  Treffer = Grenze + (Treffer − Grenze) · (1 − d)
danach unverändert: One-Shot-Deckel 0,5 · maxHp → Ward → HP → Begleiter-Reduktion → Rettungsfaden
```

- Klassenregel wie `itemTypeTags` (shared). Der Katalog trägt nie zwei Trinity-Felder auf einem Teil. Schilde,
  Schmuck und Umhang zählen nicht (Schmuck mit Ausweichwert ist keine Rüstung).
- **Reihenfolge vor dem Deckel:** Riesige Treffer enden weiter genau am Deckel; die Dämpfung wirkt im Band zwischen
  10 % und rund 210 % der max. LP Rohtreffer. Läge sie nach dem Deckel, würde sie auch die Deckel-Treffer
  (Magier-Vorteil) kopieren, das war nicht gewollt.
- **DoTs:** nicht gedämpft. Die Messung zeigt, dass Nahkampf/Fernkampf im Endgame an Dauerschaden aus Direkttreffern
  von 0,27–0,30 maxHp sterben, nicht an DoTs; alle Ziele wurden ohne DoT-Dämpfung erreicht.
- **Ausweich-Variante (Leder per Dodge) verworfen:** Leder hat schon Dodge (Deckel 40 %). Eine zusätzliche
  Vermeidungs-Chance hätte Varianz (Pechsträhnen töten trotzdem), zöge zusätzliche RNG-Werte (andere Seeds und
  Referenzläufe wären nicht mehr bit-gleich) und verschiebt nichts am eigentlichen Problem, der Treffergröße. Die
  deterministische Dämpfung trifft genau das und lässt den RNG-Pfad unberührt.
- **Schild-Ausschluss:** Ohne ihn stapelten Block (−85 % auf bis zu 50 % der Treffer) und Dämpfung; das suffixlose
  Kapitel-20-Platten-Loadout mit Kiteschild kam dann von Paragon E14 auf E22–24 und brach den Korridor-Guard
  (E20 = Wand). Mit Ausschluss bleibt jeder Schildträger bit-gleich (Tank-BiS, Raid-Kit `m13`, Kapitel 20).

## 3. Methode

- Wegwerf-Harness `packages/engine/src/_k3-measure.test.ts` (nach der Messung gelöscht), echter Kampfpfad
  (`startCombat`/`step` in 100-ms-Ticks, Dungeons/Raids/Turm über die echten Starter). Varianten per `vi.mock` der
  shared-Konstanten im selben Lauf; „aus“ = 0 je Teil.
- Charaktere nach Methode B1: `buildBisCharacter(content, stil, 99, "damage" | "tank", { allBuffs: true, excludeRaid: true })`,
  Essen `cooked_idolscale` mit Auto-Essen Stufe 3. Raids und Paragon mit den Kits aus `raid-style-builds.test.ts`
  (`m12`–`m14`, `r27`–`r29`, `g22`, `g24`), Begleiter P0 = ohne, P1 = mit `carapace` (+ `ironmaw` auf Platz 2, Nahkampf); die K3-Werte
  sind damit gemessen. <!-- claude:2026-12-05T16:18:49+01:00 — Befund A3 (balance-endstand-hard.md § 4/§ 8): korrigiert, vorher „P1 = Standard-Begleiter
  (kein `carapace`)“; die F2-Harness reproduziert die K3-Werte mit `carapace` bit-genau. -->
  Hinweis: Die Angaben „ohne `carapace`“ in § 1 und unter § 5.5 beziehen sich auf dieselben P1-Läufe, also mit `carapace`.
  Kapitel-20-Boden wörtlich aus `paragon-corridor.test.ts`, zusätzlich legal mit Großschwert bzw. Kurzbogen ohne Schild.
- Bosse 10 min, Elites 15 min, Turm-Gegner 10 min je Stil; Dungeons und Raids je 5 bzw. 10 Seeds; Paragon 3–4 Seeds.
- Jede Einzelmessung lief unter 10 min.

## 4. Varianten (Schwelle : Platte : Leder : Deckel)

| Variante | Bosse Nahkampf (Kills/Tode last_idol, expunger, drazhan) | Bosse Fernkampf | Kap.-20 mit Schild, ohne Ausschluss | Bewertung |
|---|---|---|---|---|
| aus (live 1.4.2.2) | 0/12, 0/18, 0/20 | 0/12, 0/15, 0/19 | E14 | Ausgangslage |
| 0,25 : 0,12 : 0,08 : 0,6 (Brief-Start) | 0/9, 0/14, 0/16 | 1/9, 0/9, 0/11 | – | wirkt kaum, Treffer liegen unter 25 % |
| 0,25 : 0,16 : 0,12 : 0,8 | 1/8, 0/13, 0/15 | 0/7, 1/4, 0/8 | – | zu schwach |
| 0,15 : 0,12 : 0,08 : 0,6 | 2/4, 0/7, 0/10 | 0/9, 1/5, 0/8 | – | zu schwach |
| 0,10 : 0,12 : 0,08 : 0,6 | 1/3, 0/4, 0/6 | 0/7, 2/3, 0/10 | E14 | zu schwach |
| 0,10 : 0,14 : 0,10 : 0,7 | 4/0, 2/1, 1/3 | 2/5, 3/1, 0/5 | – | Fernkampf zu schwach |
| 0,15 : 0,16 : 0,14 : 0,8 | 3/1, 0/4, 0/5 | 4/1, 3/1, 1/2 | E14 | Nahkampf scheitert an expunger/drazhan |
| 0,15 : 0,18 : 0,16 : 0,9 | 4/0, 3/0, 2/2 | 5/0, 4/0, 2/0 | E16 | knapp, Deckel 0,9 fast Immunität |
| 0,12 : 0,16 : 0,14 : 0,8 | 4/0, 3/0, 2/1 | 4/1, 3/1, 2/1 | E22 | brauchbar, etwas schwächer |
| **0,10 : 0,16 : 0,14 : 0,8 (final)** | **4/0, 3/0, 2/0** | **4/1, 4/0, 2/0** | E22–24 ohne, **E14 mit Schild-Ausschluss** | gewählt |

Die Kapitel-20-Spalte zeigt, warum der Schild-Ausschluss nötig war: Jede Variante, die die Bosse schafft, hebt den
Schildträger sonst über die E20-Wand.

## 5. Vorher/Nachher bei den Endwerten

### 5.1 Bosse L295+ (Schadens-BiS L99, 10 min, Kills/Tode, TTK)

| Boss | Nahkampf vorher | Nahkampf nachher | Fernkampf vorher | Fernkampf nachher | Magie (unverändert) |
|---|---|---|---|---|---|
| last_idol | 0/12 | 4/0, 150 s | 0/12 | 4/1, 150 s | 7/0, 86 s |
| the_expunger | 0/18 | 3/0, 200 s | 0/15 | 4/0, 150 s | 4/0, 150 s |
| drazhan | 0/20 | 2/0, 300 s | 0/19 | 2/0, 300 s | 4/0, 150 s |
| void_titan (Referenz) | 1/8 | 8/0, 75 s | 5/10 | 11/0, 55 s | 12/0, 50 s |

### 5.2 Elites L208+ (15 min, Kills/Tode)

| Elite | Nahkampf vorher → nachher | Fernkampf vorher → nachher | Magie (unverändert) |
|---|---|---|---|
| elite_high_roc | 0/15 → 4/0 | 3/16 → 11/0 | 5/4 |
| elite_high_wyvern | 0/25 → 8/2 | 1/19 → 12/0 | 9/8 |
| elite_high_specter | 0/20 → 10/0 | 3/19 → 12/0 | 16/7 |
| elite_ossric | 0/22 → 11/0 | 1/17 → 12/0 | 17/3 |
| elite_idol_warden | 1/15 → 10/0 | 3/15 → 12/0 | 14/0 |
| elite_idol_wraith | 0/30 → 9/0 | 0/28 → 11/0 | 17/0 |

### 5.3 Slayer-Turm E6–E8 (10 min, Tode vorher → nachher)

| Etage | Nahkampf | Fernkampf |
|---|---|---|
| E6 (5 Gegner) | 1 → 0 | 5 → 0 |
| E7 (4 Gegner) | 29 → 0 | 20 → 0 |
| E8 (4 Gegner) | 34 → 0 | 33 → 0 |

Nahkampf-TTK auf E8 jetzt 60–100 s; `roc_elder`/`deep_kraken` mit 100 s liegen über dem 92-s-Band. Das ist Schaden,
nicht Überleben, und nicht Teil dieser Mechanik.

### 5.4 Dungeons (Schadens-BiS, 5 Seeds, Clears)

| Dungeon | Nahkampf | Fernkampf | Magie (unverändert) |
|---|---|---|---|
| wyvern_lair | 0/5 → 4/5 (4,9 min) | 1/5 → 5/5 (2,7 min) | 1/5 |
| idol_sanctum | 0/5 → 5/5 (4,9 min) | 0/5 → 5/5 (3,9 min) | 5/5 |
| behind_the_throne | 0/5 → 5/5 (3,6 min) | 0/5 → 5/5 (3,5 min) | 5/5 |
| expunged_chapel | 0/5 → 5/5 (5,8 min) | 0/5 → 4/5 (5,0 min) | 5/5 |
| goblin_warband, crypt_depths, wildwood_hunt | 5/5 = 5/5 | 5/5 = 5/5 | – |
| highland_aerie | 0/5 → 5/5 (4,1 min) | 3/5 → 5/5 | – |

Kapitel-20-Leder-Fernkampf (Leerenhaut + Langbogen, ohne Suffixe) auf L95+: 0/5 → 1–4/5 bei 12–19 min, bleibt also
eine Wand für reines Handwerksgerät.

### 5.5 Raids (10 Seeds, Clears und Median-Zeit)

| Lauf | Kit | vorher | nachher |
|---|---|---|---|
| Mythisch P0 | m12 (Nahkampf) | 0/10 | 10/10, 35,2 min |
| Mythisch P0 | m13 (Nahkampf, Schild) | 9/10, 56,0 min | 9/10, 56,0 min (bit-gleich) |
| Mythisch P0 | m14 (Nahkampf, Glas) | 0/10 | 10/10, 28,1 min |
| Mythisch P0 | r27 (Fernkampf) | 10/10, 32,3 min | 10/10, 32,3 min |
| Mythisch P0 | r28 / r29 (Fernkampf, Glas) | 0/10 / 0/10 | 9/10, 36,2 min / 9/10, 21,1 min |
| Mythisch P0 | g22 / g24 (Magie) | 10/10, 34,9 min / 1/10 | unverändert |
| Mythisch P1 | m12 | 10/10, 33,8 min | 10/10, 33,8 min |
| Mythisch P1 | m14 | 0/10 | 10/10, 27,6 min |
| Mythisch P1 | r27 / r28 / r29 | 10/10, 32,2 min / 1/10 / 0/10 | 10/10, 32,2 / 10/10, 36,4 / 10/10, 21,2 min |
| Heroisch P1 | m12 / m13 / r27 | 10/10, 28,4 / 44,5 / 26,5 min | unverändert (m12 28,2 min) |
| Heroisch P1 | r28 | 0/10 | 10/10, 29,8 min |
| **Hardmode Heroisch P1** | **m12** | **0/10** | **10/10, 50,9 min** |
| Hardmode Heroisch P1 | m13 (Schild) | 7/10, 86,4 min | 7/10, 86,4 min (bit-gleich) |
| Hardmode Heroisch P1 | m14 | 0/10 | 10/10, 47,5 min |
| Hardmode Heroisch P1 | r27 / r28 | 10/10, 39,9 min / 0/10 | 10/10, 41,1 min / 10/10, 45,7 min |
| Hardmode Mythisch P1 | m12 / m13 / r27 | 0/10 / 0/10 / 10/10, 48,8 min | 2/10 / 0/10 / 10/10, 48,8 min |

Alle Läufe ohne `carapace`. Ziel „Mythisch ≤ 45 min, ≥ 80 %“ und „Hardmode-Heroisch Nahkampf ≥ 8/10 in ≤ 60 min“
erfüllt.

### 5.6 Paragon (Median der erreichten Etage)

| Kit | vorher | nachher |
|---|---|---|
| m12 (Raid-H Nahkampf) | 28 | 31,5 (29–34) |
| r27 (Raid-H Fernkampf) | 39 | 39 |
| g22 (Raid-H Magie) | 29 | 29 |
| Tank-BiS Nahkampf (Schild) / Fernkampf / Magie | 14 / 19 / 14 | 14 / 19 / 14 |
| Kapitel 20 Nahkampf mit Kiteschild | 14 | 14 (bit-gleich) |
| Kapitel 20 Großschwert ohne Schild | 9 | 14 |
| Kapitel 20 Kurzbogen ohne Schild | 9 | 10 |

### 5.7 Untere Bänder (Stufen-Ausrüstung CL20–99, Kills/Tode/Essen summiert)

Kills und Tode in allen 18 Zellen identisch (0 Tode vorher und nachher). Essen Nahkampf 247 → 217 (−12 %), Fernkampf
190 → 139 (−27 %). Zum Vergleich Schwelle 0,12: −5 % / −16 %.

## 6. Offene Punkte

1. **Korridor-Guard und illegale Referenz.** `paragon-corridor.test.ts` §3 verlangt auf E10 mindestens einen Tod über
   alle Stile. Getragen wird das nur vom Fernkampf-Loadout „Kurzbogen + Kiteschild“, das im Spiel nicht anlegbar ist
   (`offhandFitsMain`: Zweihänder verdrängt die Nebenhand). Mit legalem Gerät ohne Schild stirbt auf E10 nach der
   Dämpfung niemand mehr (Großschwert 6/6 → 0/6, Kurzbogen 6/6 → 0/6), die Wand liegt dann bei E11–14. Der Guard ist
   grün, sollte aber vom Balance-Designer auf eine legale Referenz umgestellt und neu gepinnt werden. Nicht von K3
   geändert.
2. **Hardmode-Mythisch Nahkampf** bleibt eine Wand (`m12` 0/10 → 2/10). Kein Ziel dieses Pakets.
3. **Nahkampf-Schaden auf E8** (`roc_elder`, `deep_kraken` 100 s TTK) liegt über dem Band; das ist ein Schadens- und
   kein Überlebensthema.
4. **Statustext Block** (`statdesc.block`) sagt „nur Einhand-Nahkampf“, die Engine blockt mit jeder Einhandwaffe.
   Unverändert, nur bemerkt.

## 7. Tests

- Neu `packages/engine/src/heavy-hit.test.ts` (14 Tests): Formel und Schwelle, Teile-Summe und Deckel, Mischrüstung,
  Schild und Schmuck zählen nicht, Feld-Guard gegen den echten Katalog, Stil- und Schild-Gate, Magier bit-gleich in
  Platte/Leder/Stoff (gleicher Seed, Dämpfung an/aus, kompletter Zustand inkl. RNG), Schildträger bit-gleich, Treffer
  unter der Schwelle bit-gleich, Einzeltreffer-Formel im Kampf, Reihenfolge vor dem One-Shot-Deckel.
- Paket-Suiten (05.12.): Engine 223 Dateien grün, 3 per Umgebungsvariable übersprungen (raid-style-builds,
  raid-mage-builds, raid-measure; der Wegwerf-Harness war dabei ebenfalls übersprungen und ist danach gelöscht), 2538 Tests grün, darin `hardmode.test.ts` 23/23
  (`KNOWN_CALIBRATION_GAPS` leer), `paragon-corridor.test.ts` 3/3, `armor-trinity-combat.test.ts` 8/8 und der
  Sim-Report mit `AUFFÄLLIGKEITEN (0)`. Persistence 60 Dateien, 740 Tests grün. Client 35 Dateien, 368 Tests grün
  (inkl. `i18n-dynamic-keys`, `u15`, `qa2-ui-i18n`). Typecheck shared, engine, persistence, content, client ohne Fehler.
- Nicht gelaufen: `raid-mage-builds` (RAID_MAGE, Langläufer). Magier sind per Konstruktion und per Test bit-gleich.
