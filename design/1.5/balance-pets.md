# 1.5 · P5 Teil B: Begleiter-Schaden, Ist-Messung und Koeffizienten für Variante A (Grundlage P7)

<!-- claude:2026-12-05T09:00:29+01:00 — B1 (Balance-Designer), Paket P5, Branch update-1.5. Chef-Entscheid: Variante A „aus deinem Schaden“, Zielanteil 15–25 % im Schnitt, verstärkende Knoten werden erstattet. -->

Status: **gemessen, Empfehlung für P7.** Keine Änderung an Content, Engine oder UI.

## 1. Kurzfassung

- **Ist live (1.4.2.2, ohne Deckel):** Im Schnitt der aussagekräftigen Kämpfe macht der Begleiter **45 %** des
  Gesamtschadens. Bei Schadens-Builds L60–L99 sind es 32 %, bei L99-Boss und -Elite 46–62 %, im Raid 56–59 %, im Turm
  ab Etage 20 bis zu 100 %. Live tragen die Begleiter den Paragon-Turm: Magier kommen mit einem Prozent-Begleiter auf
  Etage 297 (Median), ohne Fähigkeit auf Etage 39.
- **Baum (150-fach-Deckel, 1.4.2.3, nie ausgeliefert):** Außerhalb des Turms ändert der Deckel praktisch nichts
  (45 % → 45 %), er greift erst ab etwa Etage 40. Das Turm-Maximum fällt damit auf 34–62.
- **Empfehlung Variante A:** Koeffizient je Fähigkeit × durchschnittlicher Spielertreffer `H`, Tabelle in Abschnitt 4.
  **Bei genau diesen Werten gemessen: Ø 22 %** (n = 588 kalibrierbare Kämpfe, alle Zellen 21 %). Schadens-Builds
  L60–L99 liegen bei 17–23 %, Raid bei 18–19 %, Turm bei 20–26 %. Ausreißer sind Tanks bei L99 (28–34 %) und
  `hemlock` mit dem Fernkampf-Raid-Kit (60–70 %).
- **Erstattung:** Kein Talent, kein Knoten und kein Dienst verstärkt heute direkt den Kampfschaden der Begleiter.
  Grenzfälle mit IDs und Kosten stehen in Abschnitt 6, die Erstattungsliste im engen Sinn ist **leer**.
- **Größte Risiken:** Der Paragon-Turm fällt auf Etage 33–46. Raid-Läufe dauern mit Magie und Fernkampf ×1,9–2,2 so
  lange wie live, Nahkampf schafft den Raid mit Schadens-Begleiter nicht mehr. Abschnitt 7.

## 2. Methode

- Harness: Wegwerf-Vitest `packages/engine/src/_b1-sim.test.ts` (nach der Messung gelöscht), echter Kampfpfad
  `startCombat`/`combatStep`. Raid über `startRaid(…, "gobkharaz", Stufe)` und den echten Tick `step(…, offline)`.
  Turm über `startParagonFloor`, 20 min je Etage.
- Charaktere: `buildBisCharacter(content, stil, L, "damage" | "tank", { allBuffs: true, excludeRaid: true, seed: 7 })`
  für L40/60/80/99. Raid und Turm mit dem BiS-Raid-Kit aus `raid-measure.test.ts` (Heroisch `raidN`, Mythisch und Turm
  `raidH`), zweiter Platz `carapace`. Essen und Auto-Trank der Stufe wie in Teil A.
- Ziele: L40 pitch_beetle / ash_tyrant, L60 spectral_stag / forest_warden, L80 skeleton_icemage / skeleton_nekro,
  L99 frost_hound / void_titan / last_idol, Raid Heroisch und Mythisch, Turm-Etagen 20, 30, 40, 50, 80, 106.
  Die Etagen-LP folgen 900 × 1,12^(E−1): E20 7,8 Tsd., E50 232 Tsd., E80 7,0 Mio., E106 132 Mio.
- Alle 12 Begleiter mit Schadens-Fähigkeit, je Kampf fünf Modi: ohne Fähigkeit (Basis), mit Deckel (Baum), ohne Deckel
  (live, Deckel per Mock neutralisiert), Variante A an zwei Stützstellen, danach Verifikation bei den Empfehlungswerten.
- **Anteil** = 1 − DPS(Basis) / DPS(mit Fähigkeit). DPS heißt netto entfernte Gegner-LP plus Ward je Kampfsekunde,
  ohne Kill-Pausen. Die Basis ist **derselbe Begleiter ohne Kampf-Fähigkeit**, sein Fertigkeits-Effekt bleibt. Damit
  zählen auch Begleiter-DoTs und Verwundbarkeit, die sich im Log nicht dem Begleiter zuordnen lassen.
- **Variante A im Test:** `petPctHpBase` per `vi.mock` so ersetzt, dass die Fähigkeit statt Prozent der Gegner-LP
  `Koeffizient × H` wirkt. Alle nachgelagerten Faktoren der Engine bleiben (Brand-Verwundbarkeit, Rüstungsbruch,
  Gift-Stapel, Blutung ×2 unter 50 %, Glut-Stapelbonus, `dotMult`, Rudelführer-Takt). Definition:
  `H = (minHit + maxHit) / 2 × (1 + critChance × (min(critDamage, 2.5) − 1))` aus `computeStats`, ohne Gegner-Rüstung
  und ohne Ausweichen.
- Kalibrierung nur auf Kämpfen mit Basis-TTK ≥ 8 s, dazu Raid und Turm. Einschlag-Kämpfe (L40/L60-Schadens-Builds,
  TTK 3–5 s) sättigen: Der Gegner ist tot, bevor die Fähigkeit auslöst. Sie stehen in den Tabellen, zählen aber nicht in
  die Koeffizienten. Immunitäten (Anteil 0 in allen Modi) sind aus allen Mittelwerten herausgenommen (Abschnitt 7).
- Seeds: Aufbau und Kampf Seed 7 (`buildBisCharacter`). Jede Zelle ist reproduzierbar. Jeder Einzellauf unter 3 min.
- Grenzen: nur BiS-Builds (ein schwächer ausgerüsteter Spieler hat ein kleineres `H`, der Anteil bleibt unter A aber
  etwa gleich). Turm-Maximum per Binärsuche 1–400 unter Monotonie-Annahme; einzelne Etagen sind nicht monoton
  (Etagen-Mutatoren), die Werte sind also Näherungen. Nahkampf-Raid ohne `ironmaw` (Abschnitt 5).

## 3. Ist: Anteil des Begleiters am Gesamtschaden

Mittel über die 12 Schadens-Begleiter und drei Stile, Immunitäten herausgenommen.

| Szenario | Basis-TTK (Median) | live Ø | live max | mit Deckel Ø | Deckel max |
|---|---|---|---|---|---|
| L40 Zone, Schaden | 3,0 s | 2 % | 10 % | 2 % | 10 % |
| L40 Boss, Schaden | 4,3 s | 3 % | 11 % | 3 % | 11 % |
| L40 Zone, Tank | 5,8 s | 9 % | 23 % | 9 % | 23 % |
| L40 Boss, Tank | 11,5 s | 18 % | 29 % | 18 % | 29 % |
| L60 Zone, Schaden | 5,0 s | 5 % | 25 % | 5 % | 25 % |
| L60 Boss, Schaden | 8,0 s | 10 % | 19 % | 10 % | 19 % |
| L60 Zone, Tank | 8,2 s | 24 % | 40 % | 24 % | 40 % |
| L60 Boss, Tank | 16,8 s | 24 % | 32 % | 24 % | 32 % |
| L80 Zone, Schaden | 5,9 s | 3 % | 13 % | 3 % | 13 % |
| L80 Boss, Schaden | 8,7 s | 7 % | 12 % | 7 % | 12 % |
| L80 Zone, Tank | 17,6 s | 22 % | 32 % | 22 % | 32 % |
| L80 Boss, Tank | 26,5 s | 28 % | 40 % | 28 % | 40 % |
| L99 Zone (frost_hound), Schaden | 16,8 s | 23 % | 38 % | 23 % | 38 % |
| L99 Elite (void_titan), Schaden | 75 s | 46 % | 56 % | 46 % | 56 % |
| L99 Boss (last_idol), Schaden | 84 s | 62 % | 73 % | 62 % | 73 % |
| L99 Zone, Tank | 118 s | 63 % | 77 % | 63 % | 77 % |
| L99 Elite, Tank | 448 s | 85 % | 92 % | 85 % | 92 % |
| L99 Boss, Tank | 598 s | 89 % | 95 % | 89 % | 94 % |
| Raid Heroisch | 66 s | 56 % | 77 % | 56 % | 77 % |
| Raid Mythisch | 77 s | 59 % | 80 % | 59 % | 80 % |
| Turm E20 | 189 s | 76 % | 90 % | 76 % | 90 % |
| Turm E30 | 10–14 min (Nahkampf schafft es nicht) | 92 % | | | |
| Turm E40 | Basis schafft es nicht | 97 % | | | |
| Turm E50 | Basis schafft es nicht | 99 % | 100 % | 84 % | 96 % |
| Turm E80 / E106 | Basis schafft es nicht | 100 % | 100 % | 79–80 % | 97 % |

Je Begleiter (kalibrierbare Kämpfe ohne Turm ab E50): `cragmaw`, `quillshrike`, `gemwraith`, `carrionwing` je 49 %,
`gillrot` 48 %, `slagfiend` 47 %, `pyreling` 46 %, `witherling` 45 %, `gorehound` 52 %, `hemlock` 36 %,
`booted_tomcat` 34 %, `charnel` 33 %. Mit Deckel identisch bis auf ±1 Pp.

Folgen im Spiel (live):

| | ohne Fähigkeit | live | Deckel (Baum) |
|---|---|---|---|
| Raid Heroisch Magie / Fernkampf (Laufzeit) | 29,0 / 28,9 min | 11,9–17,8 / 7,6–18,3 min | wie live |
| Raid Mythisch Magie / Fernkampf | 33,5 / 32,9 min | 12,5–19,4 / 7,6–20,4 min | wie live |
| Raid Nahkampf Heroisch / Mythisch | Zeitlimit / Niederlage | 11 von 12 / 7 von 12 Begleitern schaffen es | wie live |
| Turm-Maximum Magie (Median über 12 Begleiter) | 39 | 297 (53–399) | 53 (39–62) |
| Turm-Maximum Fernkampf | 39 | 57 (46–380) | 47 (39–53) |
| Turm-Maximum Nahkampf | 33 | 35 (34–118) | 39 (34–46) |

## 4. Empfehlung Variante A: Koeffizienten für Zielanteil 15–25 % (Hauptempfehlung)

Formel: **Wirkung = Koeffizient × H**. H wie in Abschnitt 2. Der Koeffizient ersetzt das heutige `value` (Anteil der
Gegner-LP), alle Bonusbedingungen bleiben. Direkt-Fähigkeiten: Wirkung je Auslösung. DoT-Fähigkeiten: Magnitude je
Sekunde und Stapel, Stapel und Dauer wie heute.

| Begleiter | Art | Takt | `value` heute | **Koeffizient neu** | Bonusbedingung (bleibt) | gemessen Ø | min | max |
|---|---|---|---|---|---|---|---|---|
| `cragmaw` | burstDamage | 4,0 s | 0,08 der max LP | **0,28** | – | 22 % | 12 % | 41 % |
| `gillrot` | currentHpStrike | 4,0 s | 0,16 der aktuellen LP | **0,48 × (aktuelle LP / max LP)** (Ø ≈ 0,24) | stärker gegen gesunde Ziele | 21 % | 10 % | 38 % |
| `witherling` | delayedDot (Gift) | 5,0 s | 0,0065 | **0,014 je s und Stapel** | Gift-Stapel | 19 % | 4 % | 45 % |
| `slagfiend` | emberBrand (Brand, 5 s) | 4,0 s | 0,012 | **0,044 je s** | +10 % je Glut-Stapel | 22 % | 8 % | 40 % |
| `quillshrike` | multiHit (3 Treffer) | 4,5 s | 3 × 0,03 | **0,11 je Treffer** (0,32 gesamt) | – | 22 % | 11 % | 41 % |
| `gemwraith` | guaranteedCrit | 4,5 s | 0,09 | **0,32** | – | 22 % | 12 % | 40 % |
| `gorehound` | executeBleed | 4,5 s | 0,020 | **0,073 je s** | ×2 unter 50 % LP | 22 % | 8 % | 40 % |
| `carrionwing` | armorPierceHit | 4,5 s | 0,09 | **0,31** | – | 22 % | 12 % | 40 % |
| `pyreling` | emberDetonate | 6,0 s | 0,035 je Stapel, Brand 0,006 | **0,13 je Glut-Stapel**, Brand **0,022 je s** | zündet Glut-Stapel | 21 % | 12 % | 37 % |
| `hemlock` | cripplingPoison | 5,0 s | 0,0133 | **0,10 je s und Stapel** (Regel unten) | Gift-Stapel, Verkrüppeln | 27 % | 10 % | 70 % |
| `booted_tomcat` | crippleStrike | 6,0 s | 0,05 | **0,44** | Verkrüppeln | 23 % | 13 % | 40 % |
| `charnel` | lifestealBurst | 5,0 s | 0,035 | **0,36** | Lebensraub | 23 % | 12 % | 44 % |

„gemessen“ = echte Verifikationsläufe bei genau diesen Koeffizienten, kalibrierbare Kämpfe. Für die Spielerseite heißt
das: Ein Direkt-Begleiter macht je Sekunde etwa 16 % des nominellen Spieler-DPS (H / Angriffstakt). Weil der Begleiter
Rüstung und Ausweichen umgeht, sind das real rund 22 % des Gesamtschadens.

Verifikation je Szenario (Anteil bei den Empfehlungswerten; Kills pro Kampfzeit: A / live / ohne Fähigkeit):

| Szenario | Ø | min | max | Nah / Fern / Magie | live Ø |
|---|---|---|---|---|---|
| L40 Zone, Schaden (Einschlag) | 8 % | −6 % | 23 % | 3 / 16 / 2 | 2 % |
| L40 Boss, Schaden (Einschlag) | 13 % | 1 % | 31 % | 18 / 17 / 5 | 3 % |
| L40 Zone / Boss, Tank | 16 / 15 % | −1 % | 27 % | | 10 / 18 % |
| L60 Zone, Schaden | 22 % | 1 % | 33 % | 28 / 8 / 28 | 5 % |
| L60 Boss, Schaden | 20 % | 5 % | 27 % | 20 / 19 / 21 | 10 % |
| L60 Zone / Boss, Tank | 28 / 17 % | 10 % | 40 % | | 24 / 24 % |
| L80 Zone, Schaden | 23 % | 12 % | 29 % | 27 / 16 / 25 | 3 % |
| L80 Boss, Schaden | 17 % | 12 % | 25 % | 21 / 14 / 17 | 7 % |
| L80 Zone / Boss, Tank | 20 / 18 % | 11 % | 28 % | | 22 / 28 % |
| L99 Zone, Schaden | 23 % | 4 % | 35 % | 28 / 14 / 26 | 23 % |
| L99 Elite, Schaden | 21 % | 10 % | 29 % | 25 / 18 / 20 | 46 % |
| L99 Boss, Schaden | 21 % | 8 % | 33 % | 29 / 17 / 18 | 62 % |
| L99 Zone / Elite / Boss, Tank | 32 / 34 / 28 % | 21 % | 45 % | | 63 / 85 / 89 % |
| Raid Heroisch | 18 % | 8 % | 60 % (hemlock) | 16 / 20 / 17 | 56 % |
| Raid Mythisch | 19 % | 9 % | 62 % (hemlock) | 20 / 18 / 17 | 59 % |
| Turm E20 / E30 / E40 / E50 | 20 / 24 / 20 / 26 % | 10 % | 70 % (hemlock) | | 76 / 92 / 97 / 99 % |
| **Gesamt kalibrierbar** | **22 %** | | | | **45 %** |

Andere Bänder (knapp, aus den Stützstellen interpoliert, Median der Zelle trifft das Ziel; der Mittelwert liegt dabei
etwa 2 Pp höher):

| Art | Band 15 % | Band 20 % (gerundet = Empfehlung) | Band 25 % |
|---|---|---|---|
| burstDamage | 0,19 | 0,28 | 0,38 |
| currentHpStrike (Ø) | 0,18 | 0,24 | 0,33 |
| delayedDot | 0,006 | 0,014 | 0,021 |
| emberBrand | 0,023 | 0,044 | 0,069 |
| multiHit (gesamt) | 0,22 | 0,32 | 0,43 |
| guaranteedCrit | 0,22 | 0,32 | 0,43 |
| executeBleed | 0,051 | 0,073 | 0,101 |
| armorPierceHit | 0,21 | 0,31 | 0,42 |
| emberDetonate | 0,055 | 0,13 | 0,22 |
| cripplingPoison | 0,075 | 0,10 | 0,14 |
| crippleStrike | 0,28 | 0,44 | 0,59 |
| lifestealBurst | 0,25 | 0,36 | 0,49 |

Faustregel: Band 15 % ≈ Empfehlung × 0,65, Band 25 % ≈ Empfehlung × 1,3. Wer genau auf 20 % im Mittel will, nimmt die
Empfehlung × 0,9. Die Streuung ist bei beiden Normierungen gleich (Variationskoeffizient ~0,4 je Art, Bezug auf H
oder auf Spieler-DPS). Deshalb gilt die vom Chef gewählte Form „× H“.

## 5. Folgen von Variante A für Raid und Turm

| | ohne Fähigkeit | live | Variante A (Empfehlung) |
|---|---|---|---|
| Raid Heroisch Magie | 29,0 min | 11,9–17,8 min | 23,2–26,9 min |
| Raid Heroisch Fernkampf | 28,9 min | 7,6–18,3 min | 23,4–25,2 min (hemlock 12,3) |
| Raid Mythisch Magie | 33,5 min | 12,5–19,4 min | 27,3–30,7 min |
| Raid Mythisch Fernkampf | 32,9 min | 7,6–20,4 min | 27,7–29,0 min (hemlock 13,4) |
| Raid Heroisch Nahkampf | Zeitlimit 240 min | 11 von 12 schaffen es | 2 von 12 (gorehound 32 min, hemlock 40 min) |
| Raid Mythisch Nahkampf | Niederlage | 7 von 12 | 0 von 12 |
| Turm-Maximum Magie / Fernkampf / Nahkampf (Median) | 39 / 39 / 33 | 297 / 57 / 35 | 46 / 39 / 33 |

Nahkampf-Raid: Die Basis ist hier ein Schadens-Begleiter ohne Fähigkeit. Die 1.4.0-Raidmessung
(`design/1.4.0-balance-raid.md` §13) lief für Nahkampf mit `ironmaw` (Angriffsverzögerung), für Fern und Magie ganz
ohne Schadens-Begleiter. Der Raid ist also nicht um Prozent-Begleiter herum gebaut. Mit Variante A wählt der
Nahkämpfer zwischen Schadens-Begleiter und `ironmaw`, und diese Wahl ist hier nicht gemessen. Das muss P7 nachmessen
(siehe Apply-Liste).

## 6. Erstattungsliste (Chef: verstärkende Knoten kostenlos erstatten)

**Befund: Kein Talent, kein Knoten und kein Belohnungsladen-Dienst wirkt heute direkt auf den Kampfschaden der
Begleiter.** Geprüft wurden alle Effekt-Arten beider Bäume (`content/src/talents.ts`), die Begleiter-Fähigkeit
(`engine/src/pets.ts` `petCombatAbility`: nur Content-Wert, gedeckelt, keine Stufen- oder Talent-Skalierung) und die
Schadenskette in `combat.ts` (`firePetAbility`, `petDamageEnemy`, `enemyDotCtx`). Die Liste im engen Sinn ist leer.

Grenzfälle, falls der Chef großzügiger erstatten will (exakte IDs für die Save-Migration):

| Baum (`tree`) | Knoten (`id`) | Effekt-Art | Ränge und Kosten | Wo er wirkt | Bezug zum Begleiter-Schaden | Empfehlung |
|---|---|---|---|---|---|---|
| Narbenbuch `prestige`, Zweig `might` | `damage` („Narbenfaust“) | `damagePct` 0,02/0,04/0,06/0,08/0,10 | 5 Ränge: 6/9/12/15/18 Narben (`prestigePoints`), gesamt 60 | `character.ts` computeStats (~Z. 726–732, × auf attackDamageMin/Max), `combat.ts` `enemyDotCtx` `dotMult` (~Z. 1112, **alle** Gegner-DoTs, auch die der Begleiter), Dornen (~Z. 3560) | heute nur über die DoT-Ticks der Begleiter (witherling, slagfiend, gorehound, hemlock, pyreling-Brand). Unter A wirkt er über H auf **jeden** Begleiter-Treffer und wird **wertvoller** | nicht erstatten. In P7 die Doppelanwendung bei Begleiter-DoTs klären (Risiko R4) |
| Jägerkodex `slayer`, Zweig `companions` | `tracking` | `petChanceMult` 0,2–1,0 | 5 Ränge: 125/250/450/700/1000 Slayer-Punkte, gesamt 2.525 | Fundchance der Begleiter (pets.ts) | nur Erwerb | nicht erstatten (Kulanz möglich) |
| Jägerkodex `slayer`, `companions` | `trail` | `petPity` 2 | 1 Rang: 325 Slayer-Punkte | Pech-Schutz-Zähler `GameState.petPity` | nur Erwerb | nicht erstatten |
| Jägerkodex `slayer`, `companions` | `collar` | `secondPetSlot` 1 | 1 Rang: 1.500 Slayer-Punkte | zweiter Platz, dort **nur** Fertigkeits-Effekt (Kampf-Fähigkeit nur Platz 1) | kein Kampfschaden | nicht erstatten |
| Narbenbuch `prestige`, Zweig `crown` | `petEcho` | `petEchoFactor` 0,35/0,5 | 2 Ränge: 40/80 Narben, gesamt 120 | `pets.ts` `petEchoFactor` (Fertigkeits-Echo nicht ausgerüsteter Begleiter) | kein Kampfschaden | nicht erstatten |
| Belohnungsladen | `svc_pet_trail` | `petTrail` 0,05 | 15 Marken, 1 je Woche, braucht `petPity` | Fährte für fehlende Begleiter | nur Erwerb | nicht erstatten |

Ausrüstung, die den Begleiter-Schaden verstärkt (keine Erstattung, aber Balance-Relevanz für P7):

- Rudelführer (`packLeader`, +25 % Takt der Fähigkeit, `combat.ts` `tickPetAbility`): `wolffang_spear`,
  `beastcaller_totem`, `pelt_mantle`, `alphas_heart_ring`. Unter A weiter +25 % Begleiter-Schaden.
- Auszehrung (`gutter`, × auf eigene DoT-Ticks, auch die der Begleiter, über `dotMult`): Rune `affix_wasting` Stufe IV
  (+35 %) und vier Stäbe mit +50 % (content `index.ts` ~Z. 6733, 7498, 7538, 8024).
- Raid-Set Gift `gk_poison` Stufe 4 (`creepingPlague`, Gift bis 7 Stapel): vermutete Ursache des hemlock-Ausreißers (R2).
- Begleiter-Fertigkeit `styleDamage` (Platz 2 oder Echo) hebt H und damit unter A auch den Schaden der Fähigkeit auf
  Platz 1. Kleine Doppelwirkung, bewusst entscheiden.

## 7. Risiken

- **R1 Paragon-Turm:** Die Etagen-LP wachsen mit ×1,12 je Etage. Nur Prozent-Schaden hält da mit. Unter A fällt das
  erreichbare Maximum mit BiS-Raid-Kit auf 33–46, live sind es bis 399. Wer live weit oben steht, kommt nicht mehr
  weiter. Ob Rekorde, Belohnungen oder Ranglisten an hohen Etagen hängen, muss P7 klären. Möglich sind neue Turm-LP
  (z. B. flachere Kurve ab E30) oder eine Turm-Sonderregel. Das ist eine Chef-Entscheidung.
- **R2 hemlock × Fernkampf-Raid-Kit:** Mit dem Fernkampf-Raid-Kit kommt `hemlock` bei 0,10 auf 60–70 %, gegen
  Zonen-Gegner auf 27 %. Vermutete Ursache, im Code nicht isoliert: Die Gift-Magnitude des Begleiters wirkt auf den
  Gift-Stapelzähler, den das Kit selbst aufbaut (Gift-Set `creepingPlague`, bis 7 Stapel). combat-dev bestätigt das in P7.
  Ein kleinerer Koeffizient hilft nicht: Bei 0,06 gemessen bleibt der Fernkampf-Raid bei 50 % (Turm 45–57 %),
  während hemlock gegen Zonen-Gegner auf 12 % fällt. Das Problem ist also strukturell. Vorschlag für P7: Begleiter-Gift
  bekommt keinen Bonus aus `creepingPlague`-Stapeln über 5, oder hemlock führt eigene Stapel. Live ist es genauso
  (77–80 % Fernkampf-Raid gegen ~59 % bei den anderen Begleitern).
- **R3 Raid:** Magie und Fernkampf brauchen im Raid ×1,9–2,2 so lange wie live (immer noch schneller als ohne
  Begleiter). Nahkampf mit Schadens-Begleiter schafft Heroisch nur mit 2 von 12 Begleitern, Mythisch gar nicht.
  Nachmessen mit `ironmaw` und `carapace` ist Pflicht, bevor P7 ausgeliefert wird.
- **R4 Doppelte Narbenfaust bei DoT-Begleitern:** H enthält `damagePct` schon (computeStats), `dotMult` multipliziert
  ihn bei jedem Begleiter-DoT noch einmal. Rang 5 gibt dort +21 % statt +10 %. Kalibriert wurde ohne Narbenbuch
  (die BiS-Builds haben nur `slayer.collar`). P7: H für Begleiter-DoTs ohne Talentfaktor bilden oder Begleiter-DoTs
  aus `dotMult`-Talent nehmen.
- **R5 Tanks über dem Band:** Bei L99 kommen Tank-Builds auf 28–34 %, weil der Begleiter Rüstung umgeht und die
  kleinen Tank-Treffer an der Gegner-Rüstung stärker verlieren. Hinnehmbar (Tanks töten langsam), sonst Rüstung auf
  Begleiter-Treffer anwenden. Das wäre eine Engine-Entscheidung.
- **R6 Immunitäten:** Gift-Begleiter (`witherling`, `hemlock`) machen gegen Untote und Geister (spectral_stag,
  skeleton_icemage, skeleton_nekro, void_titan, last_idol, Turm E106) 0 %. Dasselbe gilt für `gorehound` gegen
  blutungsimmune Ziele (spectral_stag, skeleton_nekro, Turm E20/E50/E80) und für `slagfiend`/`pyreling` gegen ash_tyrant
  (brandimmun). Das gilt schon heute, unter A fällt es bei 20 % aber weniger auf als bei 50 %.
- **R7 Einschlag-Kämpfe:** Bei L40/L60-Schadens-Builds (TTK 3–5 s) bleibt der Anteil bei 2–13 %, weil der Gegner vor
  der ersten Auslösung stirbt. Das ist kein Koeffizienten-Problem.
- **R8 Wahrnehmung:** Für die meisten Spieler halbiert sich der Begleiter-Anteil (45 % → 22 %), am Endgame noch stärker
  (62 % → 21 %). Patchnotes und Erstattung (auch als Kulanz) mitdenken.

## 8. Apply-Liste für P7 (Reihenfolge)

1. Engine: In `firePetAbility` die Basis `petPctHpBase(monster.maxHp, stats.maxHit)` (und bei `currentHpStrike` die
   Variante mit aktuellen LP) durch `H` ersetzen (Definition Abschnitt 2). `currentHpStrike` bekommt den Faktor
   aktuelle LP / max LP. Alle nachgelagerten Faktoren bleiben unverändert. **Die Koeffizienten gelten nur mit dieser
   Zuordnung.** Der 150-fach-Deckel (`PET_PCT_HP_CAP_PER_MAX_HIT`) entfällt.
2. Content: `combatAbility.value` (und `burnValue` bei `pyreling`) je Begleiter auf die Koeffizienten aus Abschnitt 4
   setzen. Für `quillshrike` je Treffer 0,11.
   **Pflicht-Nachtrag `charnel`** <!-- claude:2026-12-05T09:16:14+01:00 -->: `lifestealBurst` heilt heute
   `stats.maxHp × value` (combat.ts, `case "lifestealBurst"`). Mit dem Koeffizienten 0,36 würde die Heilung von
   3,5 % auf 36 % max. LP je 5 s springen. Die Heilung braucht ein eigenes Feld (z. B. `healValue`, live-Wert 0,035
   je Auslösung) mit eigenem Deckel; nur der Schadensanteil bekommt den Koeffizienten. Der Schadensanteil in Abschnitt 4
   ist davon nicht berührt. Überlebenswerte mit `charnel` aus der Variante-A-Messung sind deshalb nicht belastbar.
3. `PET_ABILITY_CAP` je Art neu fassen. Die Deckel sind heute auf Prozent-LP-Werte zugeschnitten und würden die neuen
   Werte abschneiden (z. B. `burstDamage` 0,15 < 0,28, `multiHit` 0,06 < 0,11 je Treffer, `crippleStrike` 0,06 < 0,44,
   `executeBleed` 0,03 < 0,073, `emberBrand` 0,02 < 0,044).
4. R2 (hemlock) und R4 (Narbenfaust) im Engine-Schritt mit lösen.
5. Nachmessung vor dem Release mit demselben Verfahren: Raid Nahkampf mit `ironmaw`/`carapace`, Turm-Maximum, ein
   Schadens- und ein Tank-Build je Band. Ziel: Ø 15–25 %, kein Szenario-Mittel über 35 %.
6. Erstattung laut Abschnitt 6. Im engen Sinn nichts. Wenn der Chef Kulanz will, Kandidaten in dieser Reihenfolge:
   `slayer.tracking`, `slayer.trail`, `prestige.petEcho`.

## 9. Offene Fragen an den Chef

- Turm (R1): neue Turm-Kurve, Sonderregel oder Absturz hinnehmen?
- Erstattung: Bleibt es bei „nur direkt verstärkende Knoten“ (dann leer), oder gibt es eine Kulanz-Erstattung für
  Begleiter-Erwerbs-Knoten?
- Tanks über dem Band (R5) hinnehmen?

## 10. Wegwerf-Dateien

`packages/engine/src/_b1-dump.test.ts`, `_b1-dump2.test.ts`, `_b1-dump3.test.ts`, `_b1-bench.test.ts`, `_b1-sim.test.ts`,
`_b1-regen.test.ts` und `_b1-probe.test.ts` nach der Messung gelöscht. Rohdaten (JSONL) liegen nur im Sitzungs-Scratchpad.
