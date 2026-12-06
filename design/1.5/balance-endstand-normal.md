# 1.5 · F1: Abschluss-Balance-Messung Normalmodus (Endstand)

<!-- claude:2026-12-05T16:11:24+01:00 — F1 (balance-designer), Endstand Branch update-1.5 nach P7, K3 (Wuchtdämpfung), Review-Fixes und Paragon-Korridor-Guard mit legalen Referenzen. Nur gemessen, nichts an Content/Engine/Shared geändert. -->

Stand: Arbeitsbaum `update-1.5` am 05.12.2026, 15:40–16:15 Uhr. Gemessen wurde der echte Kampfpfad (`startCombat`,
`startEliteCombat`, `beginDungeonRun`, `startRaid`, `startParagonFloor`, `advance`). Varianten liefen nur als
Content-Klon bzw. `vi.mock` im Wegwerf-Harness. Dieses Dokument trennt **Befund**, **Vorschlag** und **Chef-Entscheid**.

---

## 0. Kurzfassung

| Ziel (Quelle) | Messung Endstand | Ampel |
|---|---|---|
| M1 Begleiter-Anteil Ø 15–25 % (E1c) | **Ø 21,8 %** (304 Kalibrierzellen); Nahkampf 24,1 · Fernkampf 20,5 · Magie 21,1 %; je Begleiter 17,5–23,9 %; keine Schadenszelle > 45 %, `hemlock` max. 33 % | **erfüllt** |
| M1 Tank-Zellen ≤ 34 % (E1c: hingenommen) | 25 Zellen darüber (Magie-Tank gegen `pitch_beetle`/`spectral_stag` 35–48 %, Nahkampf-Tank L99 34–43 %) | knapp (hingenommen laut E1c) |
| M2 Mythisch ohne Schadens-Begleiter, alle Stile ≤ 45 min, ≥ 80 % (E1c, E1e) | Standard-Kits P0: Nahkampf m12 **10/10, 34,8 min**, Fernkampf r27 **10/10, 32,3**, Magie g22 **10/10, 35,1**; Stil-Abstand 9 %; Schadens-Begleiter spart 12–14 % | **erfüllt** |
| M2 Normal 13–35 / Heroisch 24–60 min | Standard-Kits P0 Normal 17–26 min, Heroisch 27–44 min, alle 10/10 | **erfüllt** |
| M2 Ward-/Glas-Magier ohne `carapace` | Mythisch g21 0/10, g24 1/10; Heroisch g11 5/10 (mit `carapace` 7–10/10) | knapp (E9: Abhängigkeit erlaubt) |
| M3 Dungeons | L45–L82 alle Stile und Builds 5/5. L90–L99: Nahkampf/Fernkampf Schaden 5/5, Tanks 5/5; **Magie-Schaden `wyvern_lair` 0/10**, `highland_aerie` 7/10 | knapp (Magie, Chef-Entscheid C1) |
| M3 Kapitel-20-Boden Drazhan Sieg 81–94 %, 7–10 min | mit Trank: Nahkampf Schild 5/5 9,2 · Zweihand 5/5 10,0 · Fernkampf 5/5 8,2 · **Magie 2/5 13,5 min** | knapp (Magie, N = 5) |
| M4 Elite: ≤ L188 0 Tode; L208+ überlebbar | ≤ L188 alle Stile und Builds 0 Tode. L208–L253: Nahkampf/Fernkampf 0 Tode, **Magie-Schaden 3–8 Tode / 15 min** an vier Highland-Elites | knapp (C1) |
| M5 Bosse L295+ für Nahkampf/Fernkampf schaffbar (K3) | Kills ohne Tod für alle Stile, Werte identisch zu K3 §5.1 | **erfüllt** |
| M6 Slayer-Turm E6–E8 45–92 s, 0 Tode | Nahkampf/Fernkampf 0 Tode, Magie 1 Tod (E7); Nahkampf E8 58–98 s (2 von 4 Gegnern 98 s) | knapp (Nahkampf-Tempo E8) |
| M7 Paragon Median ~E30–40 (E1c) | Raid-H-Kits P0: Nahkampf **E31,5**, Fernkampf **E39**, Magie **E32** (Glas g24 E39) | **erfüllt** |
| M7 Erfolge E35/E40 erreichbar (E-P1) | E35: alle drei Stile. E40: nur ohne 20-min-Kappe je Etage, dann alle drei Stile 4/4 (r27 bis E44–45, m12 bis E41–44, Magie-Glas g24 bis E44) | erfüllt (E40 als Ausdauerkampf) |
| Untere Bänder CL20–99 nicht trivialisiert (K3 §5.7) | Kills identisch an/aus, 0 Tode, Essen −9 % Nahkampf / −26 % Fernkampf, Magie bit-gleich | **erfüllt** |
| Regen (balance-regen.md) | Tödlichkeit ohne Essen bleibt (Nekro 311–354 s, Götze 69–122 s); Essensersparnis gegen Bosse/Elite **über** der Projektion, v. a. Fernkampf −41 bis −76 % | knapp (über Ziel, Chef-Entscheid C2) |
| Sim `AUFFÄLLIGKEITEN` = 0, `ECHTE WALLS` = 0 | **0 / 0**, keine `[STALLED]`-Aktion, keine Aktion mit 0 XP/h | **erfüllt** |
| Stil-Parität 48 Sim-h (≥ 85 % von Nahkampf) | Seed 7: CL 17 / 22 / 28, Seed 21: CL 17 / 19 / 25 (Nah/Fern/Magie), keine Warnung | **erfüllt** |
| Guard-Tests | `paragon-corridor` 4/4, 14 weitere Balance-/Raid-/Paritäts-Dateien 203/203 grün, 3 env-gesteuerte Raid-Harnesse übersprungen | **erfüllt** |

**Apply-Liste: leer.** Kein klarer Fehler gefunden. Alle Abweichungen sind Ermessensfragen gegen Chef-Ziele und
stehen in Abschnitt 11 als Chef-Entscheid.

**Hauptbefund:** Seit K3 ist der **Stoff-/Ward-Magier** der verwundbare Stil in einigen Begegnungen: die Roc-Bosse
`roc_storm`/`roc_void` (die Turm-Rocs nicht), vier Highland-Elites, `wyvern_lair`/`highland_aerie`, Raid-Raum 3 (Ushka, Phase 3).
Platten-/Ägis-Magier (Tank-BiS, Raid-Kit g22) bestehen dieselben Inhalte. Vor K3 starben dort Nahkampf und Fernkampf;
das Verhältnis hat sich gedreht, weil Magier laut E8 unverändert blieben. Chef-Entscheid C1.

---

## 1. Methode

- Wegwerf-Harnesse `packages/engine/src/_f1-raid.test.ts`, `_f1-cells.test.ts`, `_f1-dump.test.ts` (nach der Messung
  gelöscht, Abschnitt 13). Läufe parallel als getrennte Vitest-Prozesse, jeder Einzellauf unter 7 min.
- **Charaktere:** `buildBisCharacter(content, stil, min(99, Stufe), "damage" | "tank", { allBuffs: true, excludeRaid: true, seed })`
  wie B1/K3. Raid- und Paragon-Kits wörtlich aus `raid-style-builds.test.ts` / `raid-mage-builds.test.ts`
  (Normal m1–m3, r16/r17/r21, g1/g2/g8; Heroisch Raid-N m8–m10, r23–r25, g11/g12/g14 und zusätzlich Raid-H; Mythisch
  Raid-H m12–m14, r27–r29, g21/g22/g24). Kapitel-20-Referenzen wörtlich aus dem neuen `paragon-corridor.test.ts`
  (Schild, Zweihand, Bogen in Leder, Magie mit Schild), einmal ohne Trank (Korridor) und einmal mit `godbloom_infusion`
  bei 40 % (`c20p`, B1-Boden).
- **Begleiter:** P0 = keiner. P1 = Schadens-Begleiter des Stils auf Platz 1, Platz 2 leer (Nahkampf `quillshrike`,
  Fernkampf `carrionwing`, Magie `gillrot`; das ist P2 aus B1 ohne Schutz-Begleiter). PC = Kit-Original (`carapace`,
  Nahkampf zusätzlich `ironmaw`). In M3–M5 heißt die Schadens-Variante „P2“ wie bei B1.
- **Essen/Trank:** Raid und Paragon `cooked_idolscale` + `godbloom_infusion` (Kit-Standard). Zellen nach Band wie
  balance-regen.md (L40 Lachs/`mandrake_tincture`, L60 Gruftaal/`duskcap_tonic`, L80 Geisterschuppe/`corpse_lily_salve`,
  L99 Götzenschuppe/`godbloom_infusion`), Auto-Essen 3, Auto-Trank 40 %.
- **Seeds:** Raids 3000+i (N = 10), zur Kontrolle der Glas-Kits zusätzlich 2000+i (das sind K3s Seeds: Ergebnisse
  bit-gleich zu K3 §5.5). Dungeons 3000+i (N = 5, Magie L90/L95 N = 10). Zellen Seed 7. Paragon 3000+i (N = 4).
- **Fenster:** Elite 15 Sim-min, Bosse und Turm 10 Sim-min, M1 bis 8 Kills oder 5 Sim-min, Dungeons bis Clear/Tod/40 min,
  Raids bis Ergebnis/5 h, Paragon lineares Klettern ab E1 mit Heilpause, Abbruch bei Tod, Patt oder **20 Sim-min je
  Etage** (B1/K3-Methode), dazu eine Gegenprobe ab Checkpoint E34 mit 60 min je Etage.
- **Bosse:** Die Dungeon-only-Bosse (`last_idol`, `the_expunger`, `drazhan`, `forest_bear`) liefen im Test-Content-Ableger
  mit `dungeonOnly: false` (wie K3). `scale_skarn` ließ sich so starten (B1 konnte es nicht).
- **M1-Anteil** = 1 − DPS(derselbe Begleiter ohne Kampf-Fähigkeit) / DPS(mit Fähigkeit); DPS = netto entfernte LP + Ward
  je Kampfsekunde ohne Kill-Pausen. Raster 12 Schadens-Begleiter × 3 Stile × L40/60/80/99 × {Zone, Boss/Elite} ×
  {damage, tank} = 576 Zellen; Kalibrierzellen = Basis-TTK ≥ 8 s und Anteil > 0,5 % (nicht immun): 304.
- **Untere Bänder:** BiS-Auswahl der Stufe ohne Runen, Suffixe, Buffs, Begleiter und Trank (Stufen-Ausrüstung),
  Gegner `monsterClosestTo(CL)`, 10 min, Wuchtdämpfung an und per `vi.mock` aus.
- **Vorbehalt:** BiS-Werte sind Obergrenzen. N = 5 bei Dungeons streut stark (ein Lauf = 20 Pp).

---

## 2. M1 — Begleiter-Anteil

| Kennzahl | Ziel | B1 (P7-Stand) | Endstand |
|---|---|---|---|
| Mittel Kalibrierzellen | 15–25 % | 19,5 % (677 Zellen) | **21,8 %** (304) |
| alle nicht immunen / inkl. immun | – | 18,9 / 16,5 % | 21,1 / 16,7 % |
| Nahkampf / Fernkampf / Magie | – | 22,3–23,6 / 13,0–19,5 / 16,9–18,7 % | 24,1 / 20,5 / 21,1 % |
| damage-Zellen je Stil (Nah / Fern / Magie) | – | 22,3 / 13,0 / 16,9 % | 26,2 / 17,6 / 16,2 % |
| Schadenszelle > 45 % | 0 | 0 | **0** (max. 34,4 %) |
| Tank-Zelle > 34 % | – | 15 von 414 | 25 von 208 (Abschnitt unten) |
| `hemlock` max. | ≤ 45 % | 36,6 % | 33,3 % |
| `witherling` Ø | ≥ 15 % | 14,4 % (bei 0,02) | 17,5 % |

Je Begleiter (Kalibrierzellen): `witherling` 17,5 · `hemlock` 19,0 · `charnel` 21,0 · `cragmaw` 21,3 · `gemwraith` 21,5 ·
`quillshrike` 21,8 · `gillrot` 21,9 · `gorehound` 22,4 · `booted_tomcat` 22,5 · `pyreling` 22,6 · `carrionwing` 22,8 ·
`slagfiend` 23,9 %. Stärkster Schadens-Begleiter L99 damage: Nahkampf `cragmaw` 30 %, Fernkampf `gorehound` 23 %,
Magie `hemlock` 29 %.

Szenario-Mittel (Kalibrierzellen): L40 `ash_tyrant` tank 15,5 · L60 `forest_warden` damage 25,0 / tank 14,1 ·
L80 `skeleton_nekro` damage 19,9 / tank 19,0 · L80 `skeleton_icemage` tank 20,3 · L99 `frost_hound` damage 18,4 /
tank 29,4 · L99 `void_titan` damage 19,8 / tank 26,6 · **L40 `pitch_beetle` tank 35,5** · **L60 `spectral_stag` tank 41,0** %.

**Befund:** Das Band ist getroffen. Über 35 % liegen nur zwei Tank-Szenarien, beide fast nur aus Magie-Tank-Zellen
(die anderen Stile töten diese Gegner unter 8 s). Ursache wie bei B1: Begleiter-Treffer würfeln kein Ausweichen, der
Tank verfehlt evasive Ziele oft. Absolut bleibt der Begleiter-Schaden klein (er hängt am kleinen Tank-Treffer).
E1c hat Tanks über dem Band hingenommen. Nahkampf-Schadens-Builds liegen mit 26 % knapp über 25 %; das Gesamtmittel
und alle Begleiter liegen im Band. **Keine Änderung.**

---

## 3. M2 — Raid Gob'Kharaz (N = 10, Seeds 3000+i)

Format: Abschlüsse, Median-Minuten; NS = gekaufte/gratis Neustarts gesamt.

### 3.1 Normal (Endgame-Kits ohne Raid-Teile)

| Kit | P0 | P1 (Schadens-Begleiter) | PC (`carapace`) | B1 P0 (vor K3) |
|---|---|---|---|---|
| m1 Nahkampf 2H | 10/10, 26,4 | 10/10, 21,1 | 10/10, 26,0 | 0/5 |
| m2 Nahkampf 2H | 10/10, 19,3 | 10/10, 16,4 | 10/10, 18,6 | 0/5 |
| m3 Nahkampf Schild (Tank) | 10/10, 53,7 | 10/10, 41,2 | 10/10, 52,3 | 5/5, 54 |
| r16 Fernkampf Leder | 10/10, 20,1 (1 NS) | 10/10, 16,7 | 10/10, 20,0 | 0/5 |
| r17 Fernkampf Schadens-BiS | 10/10, 21,4 | 10/10, 17,7 | 10/10, 21,3 | 5/5, 21 |
| r21 Fernkampf Platte | 10/10, 21,8 | 10/10, 18,3 | 10/10, 21,7 | 5/5, 22 |
| g1 Magie Ward | 10/10, 19,0 | 10/10, 16,9 | 10/10, 19,0 | 5/5 |
| g2 Magie Glas | 10/10, 17,4 | 10/10, 15,5 | 10/10, 17,3 | 5/5 |
| g8 Magie Platte | 10/10, 22,0 (3 NS) | 10/10, 19,7 (3 NS) | 10/10, 22,0 | 5/5 |

### 3.2 Heroisch

| Kit | P0 | P1 | PC | B1 P0 |
|---|---|---|---|---|
| m8 Raid-N Nahkampf | 10/10, 30,6 | 10/10, 26,0 | 10/10, 30,2 | 0/5 |
| m9 Raid-N Nahkampf Glas | 5/10, 31,9 (20 NS, 5× Zeitlimit R3 Boss P3) | 8/10, 28,9 | 10/10, 27,3 | 0/5 |
| m10 Raid-N Nahkampf Schild | 10/10, 44,2 | 10/10, 38,9 | 10/10, 43,6 | 5/5, 43 |
| r23 Raid-N Fernkampf | 10/10, 27,8 | 10/10, 24,2 | 10/10, 27,9 | 5/5, 28 |
| r24 Raid-N Fernkampf Ausweichen | 10/10, 31,1 (5 NS) | 10/10, 26,5 | 10/10, 30,6 | 0/5 |
| r25 Raid-N Fernkampf | 10/10, 26,8 | 10/10, 23,3 | 10/10, 26,8 | 5/5, 27 |
| g11 Raid-N Magie Ward | 5/10, 33,7 (22 NS, 5× Zeitlimit R3 Boss P3) | 3/10, 28,9 | 10/10, 29,2 | 0/5 |
| g12 Raid-N Magie Ägis | 10/10, 30,2 | 10/10, 26,7 | 10/10, 30,2 | 5/5, 30 |
| g14 Raid-N Magie Glas | 8/10, 25,6 (11 NS) | 10/10, 25,4 | 10/10, 25,4 | 2/5 |
| m12 / m13 / m14 (Raid-H) | 10/10 28,9 · 10/10 45,9 · 10/10 25,6 | 24,5 · 40,2 · 20,5 | 28,3 · 44,9 · 22,7 | K3 P1: m12 28,2 |
| r27 / r28 / r29 (Raid-H) | 10/10 26,7 · 10/10 30,7 · 9/10 20,6 | 23,5 · 26,3 · 10/10 19,0 | 26,7 · 30,0 · 17,7 | K3 P1: r27 26,5 · r28 29,8 |
| g21 / g22 / g24 (Raid-H) | 6/10 36,6 · 10/10 28,7 · 10/10 24,3 | 8/10 28,2 · 25,3 · 24,3 | 10/10 27,7 · 28,7 · 23,8 | – |

### 3.3 Mythisch (`damageMult` 1,4)

| Kit | P0 | P1 | PC | K3 P0 (Seeds 2000+) | F1 P0 Seeds 2000+ |
|---|---|---|---|---|---|
| **m12 Nahkampf Standard** | **10/10, 34,8** | 10/10, 29,9 | 10/10, 34,3 | 10/10, 35,2 | – |
| m13 Nahkampf Schild | 7/10, 56,0 | 7/10, 50,4 | 10/10, 55,7 | 9/10, 56,0 | 9/10, 56,0 |
| m14 Nahkampf Glas | 8/10, 28,0 | 9/10, 24,8 | 10/10, 27,7 | 10/10, 28,1 | 10/10, 28,1 |
| **r27 Fernkampf Standard** | **10/10, 32,3** | 10/10, 27,9 | 10/10, 32,4 | 10/10, 32,3 | – |
| r28 Fernkampf Ausweichen | 9/10, 36,8 | 9/10, 30,9 | 10/10, 36,7 | 9/10, 36,2 | 9/10, 36,2 |
| r29 Fernkampf Glas | 5/10, 21,3 | 8/10, 19,4 | 10/10, 21,3 | 9/10, 21,1 | 9/10, 21,1 |
| g21 Magie Ward | 0/10 | 2/10, 29,9 | 7/10, 33,8 | – | – |
| **g22 Magie Ägis Standard** | **10/10, 35,1** | 10/10, 30,8 | 10/10, 35,0 | 10/10, 34,9 | – |
| g24 Magie Glas | 1/10, 28,9 | 3/10, 26,3 | 10/10, 29,6 | 1/10 | 1/10, 29,2 |

Alle Ausfälle von g21/g24 (und g11/m9 im Heroisch-Zeitlimit) liegen in **Raum 3, Boss Phase 3** (Ushka).

**Befund:**
- Ziel E1c/E1e erfüllt: Die drei Standard-Kits schaffen Mythisch ohne jeden Begleiter 10/10 in 32–35 min
  (Stil-Abstand 9 %, Ziel ≤ 15 %). Der Schadens-Begleiter spart 12–14 % (Ziel ≤ ~30 %). Normal und Heroisch liegen mit
  allen Standard-Kits im Zeitband.
- Der Raid ist seit K3 unverändert: Mit K3s Seeds sind die Werte bit-gleich zu K3 §5.5. Die Seeds 3000+ zeigen nur die
  Streuung der Glas-Kits (r29 5/10 bzw. 9/10, zusammen 14/20).
- Die Nahkampf-Abhängigkeit von `carapace` (B1 E-R1) ist weg: m1/m2/m8/m12 schaffen alles ohne Begleiter.
- Neu sichtbar: Ward- und Glas-**Magier** (g11, g21, g24) brauchen `carapace` (P0 0–5/10, PC 7–10/10). E9 erlaubt das
  ausdrücklich („Ward-Magier dürfen im Raid auf `carapace` angewiesen sein“). Kein Handlungsbedarf, Teil von C1.

---

## 4. M3 — Dungeons (N = 5, CL = min(99, Dungeon-Stufe))

| Dungeon (Stufe) | Schaden P0 Nah / Fern / Magie | Schaden P2 | Tank P0 (min) | K3 §5.4 / B1 |
|---|---|---|---|---|
| `goblin_warband` (45) | 5/5 alle, 0,5–0,6 min | 5/5 alle | 5/5, 0,9–1,3 | 5/5 |
| `crypt_depths` (75) | 5/5 alle, 0,7–0,9 | 5/5 alle | 5/5, 1,6–1,8 | 5/5 |
| `wildwood_hunt` (82) | 5/5 alle, 0,7–1,0 | 5/5 alle | 5/5, 1,7–2,6 | 5/5 |
| `highland_aerie` (90) | 5/5 4,5 · 5/5 2,7 · **7/10 6,0** (N = 10) | 5/5 · 5/5 · 10/10 | 5/5, 9,6–15,9 | Nah 0/5 → 5/5, Fern 5/5 |
| `wyvern_lair` (95) | 5/5 4,8 · 5/5 3,1 · **0/10** (N = 10, Tod am Endboss `roc_void`) | 5/5 · 5/5 · **2/10** | 5/5 / 5/5 / 10/10, 12–19,5 | Nah 4/5, Fern 5/5, Magie 1/5 |
| `idol_sanctum` (95) | 5/5 4,6 · 5/5 5,1 · 5/5 5,0 | 5/5 alle | 5/5, 11,6–19,2 | Nah/Fern 5/5, Magie 5/5 |
| `behind_the_throne` (95) | 5/5 3,7 · 5/5 3,3 · 5/5 3,5 | 5/5 alle | 5/5, 11,5–19,2 | 5/5 alle |
| `expunged_chapel` (99) | 5/5 6,0 · 5/5 5,1 · 5/5 4,0 | 5/5 alle | 5/5, 20,6–38,7 | Nah 5/5, Fern 4/5, Magie 5/5 |

Kapitel-20-Boden (L95+, Clears/5, Median min):

| Dungeon | Nah Schild | Nah Zweihand | Fernkampf Leder | Magie Schild |
|---|---|---|---|---|
| ohne Trank (Korridor-Loadout) | 0/5 an allen vier | 0–5/5 (wyvern 0, idol 5, Drazhan 1, Kapelle 4) | 2–4/5 | 0/5 an allen vier |
| **mit Trank (`c20p`)** `wyvern_lair` | 5/5, 11,0 | 5/5, 10,9 | 5/5, 8,5 | 5/5, 16,7 |
| `idol_sanctum` | 3/5, 12,1 | 5/5, 12,0 | 5/5, 10,7 | 3/5, 16,0 |
| **`behind_the_throne` (Ziel 81–94 %, 7–10 min)** | **5/5, 9,2** | **5/5, 10,0** | **5/5, 8,2** | **2/5, 13,5** |
| `expunged_chapel` (Ziel ≥ 8/10) | 4/5, 14,7 | 5/5, 14,9 | 5/5, 12,9 | 4/5, 20,6 |

**Befund:** Untere Dungeons trivial für BiS, wie gewollt. Ab L90 bestehen Nahkampf, Fernkampf und alle Tanks; der
**Stoff-Magier** (Schadens-BiS: Voidweave, 232 LP + 756 Ward) scheitert an den beiden Roc-Dungeons
(`highland_aerie` 7/10, `wyvern_lair` 0/10, jeweils Tod am Roc-Boss der vierten Welle), der Platten-Magier (Tank) nicht.
Der Kapitel-20-Boden mit Trank trifft das Drazhan-Ziel für Nahkampf und Fernkampf; Magie liegt mit 2/5 in 13,5 min
darunter (B1 vor dem Referenzwechsel: 4/5, 12,6 min mit Turmschild; heute Kiteschild laut neuem Korridor, also nicht
direkt vergleichbar). Ohne Trank ist der Boden ab L95 für Schild-Nahkampf und Magie eine Wand; das ist der bewusst
nackte Korridor-Floor und kein Spielerprofil.

---

## 5. M4 — Elite (29 Varianten, 15 Sim-min, CL = min(99, Stufe))

Format Kills/Tode, TTK.

| Band | Schaden P0 Nah / Fern / Magie | Schaden P2 | Tank P0 | Tode |
|---|---|---|---|---|
| L10–L97 (16) | 7–19 s / 5–18 s / 6–16 s | −10 bis −30 % TTK | 15–64 s | 0 |
| L104–L188 (7) | 21–43 s / 14–39 s / 11–36 s | −10 bis −25 % | 60–300 s | 0 |

| Elite (Stufe) | Nahkampf P0 | Fernkampf P0 | Magie P0 | Magie P2 | Tank (alle) | K3 §5.2 Nah / Fern / Magie |
|---|---|---|---|---|---|---|
| `elite_high_roc` (208) | 4/0, 225 s | 11/0, 82 s | **7/3**, 129 s | 11/1 | 0–1 Kills, 0 Tode | 4/0 · 11/0 · 5/4 |
| `elite_high_wyvern` (228) | 9/0, 100 s | 12/0, 75 s | **11/6**, 82 s | 13/6 | 1–2, 0 | 8/2 · 12/0 · 9/8 |
| `elite_high_specter` (237) | 10/0, 90 s | 12/0, 75 s | **14/8**, 64 s | 17/10 | 1–3, 0 | 10/0 · 12/0 · 16/7 |
| `elite_ossric` (237) | 10/0, 90 s | 11/0, 82 s | **15/7**, 60 s | 17/7 | 1–3, 0 | 11/0 · 12/0 · 17/3 |
| `elite_idol_warden` (244) | 10/0, 90 s | 12/0, 75 s | 15/0, 60 s | 16/0 | 2–3, 0 | 10/0 · 12/0 · 14/0 |
| `elite_idol_wraith` (253) | 9/0, 100 s | 11/0, 82 s | 17/0, 53 s | 22/0 | 1–2, 0 | 9/0 · 11/0 · 17/0 |

**Befund:** Bis L188 sterben weder Schadens- noch Tank-Builds, der Tank liegt mit 0,25–5 min TTK im Farm-Ziel
„1–3 min, 0 Tode“. Ab L208 stimmt der Endstand mit K3 überein: Nahkampf/Fernkampf 0 Tode, der Stoff-Magier tötet
am schnellsten, stirbt aber an den vier Highland-Elites 3–8 Mal je 15 min. Begleiter machen keine Elite trivial
(P2 hebt Kills um 10–40 %, Tode bleiben).

---

## 6. M5 — Zonen-/Weltbosse (10 Sim-min, CL = min(99, Stufe))

| Boss (Stufe) | Nahkampf P0 | Fernkampf P0 | Magie P0 | P2-Effekt | Tank P0 |
|---|---|---|---|---|---|
| `bull_boss` … `forest_bear` (15–120, 6 Bosse) | 5–15 s, 0 Tode | 4–9 s, 0 | 4,5–9 s, 0 | −10 bis −35 % TTK | 10–73 s, 0 Tode |
| `deep_kraken` (150) | 17/0, 33 s | 39/0, 15 s | 29/0, 19 s | −17 bis −40 % | 98–198 s |
| `roc_storm` (222) | 6/0, 98 s | 13/0, 46 s | **10/2**, 58 s | Kills +10–70 % | 0–2 Kills |
| `roc_void` (233) | 4/0, 148 s | 12/0, 50 s | **6/4**, 98 s | | 0–1 Kills |
| `void_titan` (242) | 8/0, 73 s | 10/0, 60 s | 12/0, 48 s | | 1–2 Kills |
| `scale_skarn` (275, neu gemessen) | 9/0, 65 s | 11/0, 55 s | 13/0, 44 s | | 1–2 Kills |
| `last_idol` (295) | 4/0, 148 s | 5/0, 120 s | 7/0, 84 s | | 0–1 Kills, 0 Tode |
| `the_expunger` (303) | 3/0, 198 s | 4/0, 150 s | 4/0, 148 s | | 0 Kills, 0 Tode |
| `drazhan` (310) | 2/0, 298 s | 2/0, 300 s | 4/0, 148 s | | 0 Kills, 0 Tode |

Vergleich K3 §5.1 (nachher): `last_idol` 4/0 · 4/1 · 7/0, `the_expunger` 3/0 · 4/0 · 4/0, `drazhan` 2/0 · 2/0 · 4/0,
`void_titan` 8/0 · 11/0 · 12/0 → Endstand gleich bzw. innerhalb ±1 Kill. **Erfüllt.** Die Tank-BiS töten L222+ in
10 min kaum, sterben aber nicht (wie B1). Magie stirbt nur an den beiden Rocs (C1).

---

## 7. M6 — Slayer-Turm (10 Sim-min je Gegner, CL = min(99, Stufe), Anforderungen erfüllt)

| Etage | Nahkampf Schaden | Fernkampf Schaden | Magie Schaden | Tank (alle) | K3/B1 vorher |
|---|---|---|---|---|---|
| E1–E5 | 3–8 s, 0 Tode | 2–7 s, 0 | 2–7 s, 0 | 3–22 s, 0 | gleich |
| E6 (5 Gegner) | 31–53 s, 0 | 20–33 s, 0 | 18–31 s, 0 | 98–298 s, 0 | K3: Nah 1 → 0, Fern 5 → 0 |
| E7 (4) | 48–84 s, 0 | 35–43 s, 0 | 24–84 s, **1** | 148–598 s, 0 | K3: 29 → 0 / 20 → 0 |
| E8 (4) | **58–98 s**, 0 | 40–50 s, 0 | 30–53 s, 0 | 198–598 s, 0 | K3: 34 → 0 / 33 → 0; Nah 60–100 s |

**Befund:** Überleben erfüllt (ein Magie-Tod an `tower_abyssal_tide_serpent`). Tempo: Nahkampf auf E8 gegen
`tower_roc_elder` und `tower_deep_kraken` 98 s, knapp über dem 92-s-Band, genau wie K3 es als Schadensthema stehen ließ.
Fernkampf und Magie im bzw. unter dem Band. Kein klarer Fehler (6 % über Band, BiS ohne Begleiter; mit P2 wären es
laut M5/M4-Muster rund −20 %).

---

## 8. M7 — Paragon-Turm (N = 4, 20 Sim-min je Etage)

| Kit | P0 | P1 | PC | K3 §5.6 / B1 |
|---|---|---|---|---|
| m12 Nahkampf | **31,5** (29–34, Zeit) | 39 (Zeit) | 34 (29–34) | 31,5 (29–34) |
| m14 Nahkampf Glas | 29 (29–35, Tod) | 29 (29–35) | 39 | – |
| r27 Fernkampf | **39** (Zeit auf E40) | 39 | 39 | 39 |
| r29 Fernkampf Glas | 29 (28–34, Tod) | 29 | 39 (35–39) | – |
| g22 Magie | **32** (29–35, Tod) | 29 (29–35) | 39 (35–39) | 29 |
| g24 Magie Glas | 39 (Zeit) | 39 | 39 | – |

Gegenprobe Erfolge (Start ab Checkpoint E34, 60 Sim-min je Etage, P0, maximal E45):

| Kit | erreicht | Ende |
|---|---|---|
| r27 Fernkampf | E44, E45, E45, E45 | Patt bzw. Lauf-Maximum; letzte Etage 17–55 min |
| m12 Nahkampf | E41, E44, E44, E44 | Patt; letzte Etage 23–28 min |
| g22 Magie (Ägis) | E35 ×4 | Tod auf E36 |
| g24 Magie Glas | E44 ×4 (P0 und PC) | Patt; letzte Etage 23 min |

**Befund:**
- Median je Stil E31,5 / E39 / E32 (Ziel „~E30–40“, E1c). Kein Stil über E45, Nahkampf 7,5 Etagen hinter Fernkampf
  (Grenze 15). **Erfüllt**, identisch zu K3.
- `ach_paragon_floor_50` (Schwelle 35): von allen drei Stilen erreicht (g22 2/4, m14 1/4, r29-PC, alle P1/PC-Kits).
- `ach_paragon_floor_100` (Schwelle 40) und die Truhe E40: mit der 20-min-Messkappe erreicht sie niemand, weil der
  Boss auf E40 länger als 20 min dauert. Ohne Kappe (das Spiel kennt nur Tod und Patt) schaffen r27, m12 und g24 E40
  in 4/4 Läufen und klettern bis E41–45, also ein Kit je Stil. E40 ist also erreichbar, aber als Ausdauerkampf von 20–55 min je Boss-Etage.
  Das passt zu A′ („Rekord knapp über dem heutigen Maximum“). Kein Handlungsbedarf.
- Der Korridor-Guard (`paragon-corridor.test.ts`) ist grün (4/4, 142 s).

---

## 9. Untere Bänder und Regeneration

### 9.1 Stufen-Ausrüstung CL20–99 (BiS-Teile ohne Runen/Suffixe/Buffs/Begleiter/Trank, 10 min)

| Stil | Kills an = aus | Tode an / aus | Essen CL20–80 an / aus | CL99 (`tower_charred_doomknight`) an / aus |
|---|---|---|---|---|
| Nahkampf | identisch | 0 / 0 | 168 / 185 (**−9 %**) | 11 Kills, 0 Tode / 4 Kills, 8 Tode |
| Fernkampf | identisch | 0 / 0 | 89 / 120 (**−26 %**) | 10 / 0 gegen 5 / 7 |
| Magie | identisch | 0 / 0 | 0 / 0 (bit-gleich) | 18 / 0 gegen 18 / 0 |

Vergleich K3 §5.7: Kills/Tode identisch, Essen −12 % / −27 %. Endstand bestätigt: **keine Trivialisierung unten**,
Wirkung erst an der L100-Grenze.

### 9.2 Regeneration (Methode balance-regen.md §2, Schadens-BiS P0, Tonikum dauerhaft, 15 min)

Content-Stand geprüft: Emberleaf 0,5 · Emberroot 1,0 · Ironbark 0,6 · Panacea 3,0 · Risotto 2 · Bloodmend 14 (alle
Apply-Werte übernommen).

| Gegner | Tonikum | Essen/h ohne → mit | Ersparnis Endstand | Projektion balance-regen.md |
|---|---|---|---|---|
| L40 `ash_tyrant`, Fernkampf | Emberleaf | 180 → 44 | **−76 %** | −39 % |
| L60 `forest_warden`, Nah / Fern | Emberleaf | 168 → 112 / 112 → 56 | −33 / **−50 %** | −21 / −20 % |
| L80 `skeleton_nekro`, Nah / Fern | Emberroot | 180 → 112 / 184 → 88 | −38 / **−52 %** | −29 / −33 % |
| L80 `skeleton_nekro`, Nah / Fern | Ironbark | 180 → 128 / 184 → 124 | −29 / −33 % | −20 / −23 % |
| L80 `skeleton_icemage`, Nah | Emberroot | 72 → 12 | −83 % | −77 % |
| L99 `frost_hound`, Nah / Fern | Panacea | 500 → 320 / 360 → 144 | −36 / **−60 %** | −27 / −39 % |
| L99 `void_titan`, Nah / Fern | Panacea | 648 → 484 / 540 → 320 | −25 / **−41 %** | −6 / −14 % |
| L99 `frost_hound`, Nah / Fern | Panacea + Risotto | 500 → 236 / 360 → 80 | −53 / −78 % | – |

Ohne Essen und Trank (Tonikum aktiv), Zeit bis zum ersten Tod: `skeleton_nekro` Nahkampf 354 s, Fernkampf 311 s
(Projektion 344 / 271 s); `last_idol` Nahkampf 69 s, Fernkampf 84 s, Magie 122 s. **Bosse bleiben ohne Essen tödlich.**
In keinem Regen-Lauf ein Tod mit Essen.

**Befund:** Die Tonika wirken stärker als projiziert, vor allem im Fernkampf (gegen Bosse/Elite −41 bis −76 % statt
11–38 %). Plausible Ursache, nicht isoliert: K3 senkt den eingehenden Schaden von Leder und Platte, die feste LP/s-Rate
deckt dann einen größeren Anteil. Variante im Harness (alle Tonika −30 %, Panacea 2,0): Nahkampf −18 bis −27 %
(im Projektionsband), Fernkampf weiter −24 bis −64 % (ohne Essen Nekro 249/274 s, Götze 65/80 s bis zum Tod).
Die Fernkampf-Spreizung ist also strukturell und mit einem Pauschalwert nicht zu treffen. Chef-Entscheid C2.

---

## 10. Simulation, Stil-Parität und Guard-Tests

- `sim.test.ts` einzeln (`node_modules/.bin/vitest run src/sim.test.ts`, 6 min): 4/4 grün.
  `AUFFÄLLIGKEITEN — Bronze-Baseline (0)`, `ECHTE WALLS (Skill-Band L<100) (0)`, keine `[STALLED]`-Aktion, keine Aktion
  mit 0 XP/h. „Über Baseline — erwartbar unbesiegbar“: 123 Einträge (informativ). Gear-Band L≥100: 54 Einträge
  (informativ, alle L100+; der Docblock in `sim.test.ts` nennt noch 17, seit Turm E6–E8 und Raid-Gegnern veraltet, kein
  Befund).
- Stil-Parität (gleicher Test, `RealisticPlayer`, 48 Sim-h): Seed 7 Nahkampf CL 17 / Fernkampf CL 22 / Magie CL 28,
  Seed 21 CL 17 / 19 / 25. Kein Stil unter 85 % von Nahkampf, keine Warnung (Docblock-Referenz 15/20/28 und 16/18/27).
- Guards einzeln: `paragon-corridor.test.ts` 4/4 (142 s). `balance-envelope`, `style-xp-parity`, `raid-e2e`, `raid`,
  `combat-raid`, `qa-raid-run`, `qa2-raid-run`, `heavy-hit`, `paragon`, `endgame-danger`, `ranged-vs-magic`,
  `regen-15`, `pet-variant-a`, `tower-monsters`: 14 Dateien, 203/203 grün. `raid-measure`, `raid-style-builds`,
  `raid-mage-builds` sind per Umgebungsvariable abgeschaltet (23 übersprungen); ihre Kits liefen hier im F1-Harness.

---

## 11. Chef-Entscheide (keine Apply-Zeilen)

### C1 Stoff-/Ward-Magier stirbt an Roc-Gegnern und Ushka (Stilschere hat sich gedreht)

Befund: Stoff-Magier (Schadens-BiS, Raid-Kits g11/g21/g24) sterben in `wyvern_lair` (0/10), `highland_aerie` (7/10),
an `roc_storm`/`roc_void` (2–4 Tode/10 min), an vier Highland-Elites (3–8 Tode/15 min) und im Raid an Ushka Phase 3
(ohne `carapace`). Nahkampf und Fernkampf haben dort seit K3 0 Tode. Platten-/Ägis-Magier bestehen alles. E8 sagte
„Magier bleiben unverändert“ unter der Annahme, dass Magier die Überlebenden sind; für Stoff stimmt das jetzt nicht mehr
überall. Die genaue Todesursache (Treffer-Takt, DoT am Ward vorbei oder Einzeltreffer) ist nicht isoliert.

- (a) **Empfohlen:** hinnehmen und dokumentieren. Stoff = Glas, Ägis/Platte ist der sichere Magier-Weg (g22 10/10
  überall, Tank 10/10). Ein Satz in den Patchnotes oder im Bestiarium-Hinweis der Rocs.
- (b) combat-dev-Diagnose der Roc-Todesfälle (Wegwerf-Log der letzten 10 s vor dem Tod), danach gezielt an den Roc-
  Gegnern ansetzen statt am Stil. Eigener Auftrag, Magie-Bit-Gleichheit aus E8 wäre damit aufgehoben.
- (c) Ward-Gegenstück zur Wuchtdämpfung für Stoff. Nicht empfohlen vor (b): kann die Ward-Glas-Builds, die heute schon
  am schnellsten töten, überall sicher machen.

### C2 Regen-Tonika im Fernkampf stärker als projiziert

- (a) **Empfohlen:** so lassen. Tödlichkeit ohne Essen bleibt, Tonika sind erstmals eine echte Wahl, Fernkampf hat die
  geringste LP-Reserve. Kosten: 30 Kräutertränke pro Stunde Auto-Rebuff.
- (b) Alle Tonika −30 % und Panacea 3,0 → 2,0 (gemessen, 9.2): trifft Nahkampf, Fernkampf bleibt darüber. Nur sinnvoll,
  wenn der Chef die Projektion als harte Grenze sieht.

### C3 (Info, kein Entscheid nötig) Paragon E40

E40 ist erreichbar, aber die Boss-Etage dauert länger als 20 min (die letzten geschafften Etagen der Läufe 17–55 min). Wenn der Chef E40 als „mit Glück und Geduld“ will,
passt es. Wenn E40 ohne Ausdauerkampf gehen soll, wäre die Truhenstufe E40 der Hebel, nicht die Turmkurve (E1c).

Bereits entschieden und bestätigt: E9 (`carapace`-Abhängigkeit Ward-Magier im Raid erlaubt), E1c (Tanks über dem
Begleiter-Band hingenommen), E-P1 (Erfolge 35/40).

---

## 12. Nachträge

- Paragon g24 ab Checkpoint E34, 60 min je Etage: P0 und PC je 4/4 bis E44 (Patt), in Abschnitt 8 eingetragen.
- Raid-Glas-Kits mit K3-Seeds (2000+i) bit-gleich zu K3 §5.5, in Abschnitt 3.3 eingetragen.

---

## 13. Wegwerf-Dateien

`packages/engine/src/_f1-raid.test.ts`, `_f1-cells.test.ts`, `_f1-dump.test.ts` nach der Messung gelöscht. Rohdaten
(Zeilenformat `RAID|…`, `PET|…`, `ELITE|…` usw.) liegen nur im Sitzungs-Scratchpad. Die `_f2-*`-Dateien (Hardmode-Agent)
wurden nicht angefasst.
