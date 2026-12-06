# Rebalancing 1.5 — Messergebnisse M1–M8 nach P7 (Begleiter-Umbau) und H1/H2 (Hardmode)

<!-- claude:2026-12-05T12:11:17+01:00 — B1 (balance-designer), Folgeauftrag Messblöcke M1–M9 aus rebalancing-plan.md §3 -->

Stand: Arbeitsbaum `update-1.5` am 05.12.2026 (P7 und H1/H2 im Code, keine Änderung an Kampf/Begleitern während der
Messung). Hardmode-Teile (M9, Wächter, Hardmode-Raid, Hardmode-Turm) stehen in `design/1.5/balance-hardmode.md`.
Dieses Dokument trennt **Befund** (gemessen), **Vorschlag** (B1) und **Chef-Entscheid** (offen) ausdrücklich.

---

## 0. Kurzfassung

| Block | Ergebnis | Handlung |
|---|---|---|
| M1 Begleiter-Anteil | Ø 19,5 % (677 Kalibrierzellen), Szenario-Mittel 12,2–29,4 %, keine Schadenszelle > 45 %, `hemlock` max. 36,6 % | **bestätigt**. `witherling` 0,014 → 0,02 (Ø 11,2 → 14,4 %) |
| M2 Raids | Normal/Heroisch im Ziel; Mythisch verfehlt (Nahkampf 1/5, Fernkampf-Standard ok) | **Mythisch `damageMult` 1,7 → 1,4**: Standard-Kits aller Stile 10/10 in 32–35 min (N = 10) |
| M2 Begleiter-Abhängigkeit | ohne Schadens-Begleiter erfüllt; **Nahkampf braucht `carapace`** (ohne: Normal m1/m2 0/5, Mythisch m12 0/5) | Chef-Entscheid E-R1 (unten) |
| M3 Dungeons | Untere Dungeons 5/5 alle Stile; L95+: Tank 5/5 alle Stile, Schadens-Builds Nahkampf/Fernkampf 0/5, Magie 2–5/5 | keine Content-Änderung vor E11 |
| M4 Elite | ≤ L188: 0 Tode, Begleiter −10 bis −30 % TTK; L208+: Nahkampf/Fernkampf-Schadens-Builds sterben, Magie kaum | keine Content-Änderung vor E11 |
| M5 Zonen-/Weltbosse | ≤ L242 ok; L295–310 (Götze, Tilger, Drazhan): Magie-Schaden 0 Tode, Nahkampf/Fernkampf-Schaden 5–17 Tode/10 min | E11 |
| M6 Slayer-Turm | E1–E6 ok; E7–E8 Nahkampf 52–198 s mit bis 8 Toden, Magie 24–84 s fast ohne Tod | E11, danach nachmessen |
| M7 Paragon | Raid-H-Kits E28–29 / E39 / E29–37 (Nah/Fern/Magie), Tank-BiS Wand E15/E20/E15; niemand erreicht E40 | **Erfolge: Variante A′** (`_50` → 35, `_100` → 40), Truhe E50 → E40 |
| M8 One-Shot-Deckel (E11) | Deckel vor dem Ward trägt die Ward-Magier: ohne ihn bzw. nach dem Ward g21/g24 Mythisch 5/5 → 0/5 | **Deckel nach dem Ward** (Engine), Chef-Entscheid E11 |

Apply-Liste: Abschnitt 10. Hardmode-Apply-Liste: `balance-hardmode.md` §8.

---

## 1. Methode und Vorbehalte

- Wegwerf-Harness `packages/engine/src/_b1-p7.test.ts` (nach der Messung gelöscht). Varianten nur per Content-Klon im
  Test bzw. `vi.mock` auf `@hearthforge/shared`; kein Content-/Engine-Edit. Jeder Lauf < 10 min.
- **Builds:** `buildBisCharacter(…, { allBuffs: true, excludeRaid: true })` mit Ziel `damage`/`tank` auf der Stufe des
  Inhalts (max. 99); Raid-Kits aus `raid-style-builds`/`raid-mage-builds` (Normal BiS-2H m1–m3/r16/r17/r21/g1/g2/g6/g8,
  Heroisch Raid-N m8–m10/r23–r25/g11/g12/g14, Mythisch Raid-H m12–m14/r27–r29/g21/g22/g24); Kapitel-20-Boden `c20p`
  (verbatim `paragon-corridor.test.ts`, mit Tränken).
- **Begleiter:** P0 keiner · P1 `carapace` (+ `ironmaw` auf Platz 2 im Nahkampf) · P2 bester Schadens-Begleiter des
  Stils laut M1 (Nahkampf `quillshrike`, Fernkampf `carrionwing`, Magie `gillrot`) + `ironmaw`/`carapace` auf Platz 2
  (Platz 2 wirkt nur passiv) · P2s wie P2 ohne Fähigkeit.
- **Seeds/N:** Raid N = 5 (2000+i), Endstand N = 10 (3000+i); Dungeons N = 5; Paragon N = 3–4; Zellen Seed 7.
- **Paragon:** lineares Klettern ab E1 mit Heilpause, Abbruch bei Tod/Patt oder **20 Sim-min** je Etage (B1-P5-Wert;
  der Plan nannte 10 min — mit 10 min lagen die Wände 1–2 Bossetagen tiefer).
- **Vorbehalte:**
  - BiS-Schaden ist eine Obergrenze; die Planziele für Elite/Bosse/Turm (TTK 1–3 min, 30–60 s, 45–92 s) beziehen sich
    auf Zonen-/Platten-Builds. Die Zahlen hier sind Stil-Vergleich und Begleiter-Wirkung, keine Neukalibrierung der
    Zonen-Kurve.
  - Der Kapitel-20-Boden trägt für alle Stile Platte + Turmschild (verbatim Korridor). Fernkampf in Platte ist kein
    realistischer Boden; die Fernkampf-`c20p`-Werte in M3 sind deshalb nicht belastbar.
  - `scale_skarn` ließ sich im Harness nicht starten (Zugang); nicht gemessen.

---

## 2. M1 — Begleiter-Anteil (P2 gegen P2s)

Raster: 12 Schadens-Begleiter × 3 Stile × CL 40/60/80/99 × {Zone, Zonenboss, Elite (L99: zwei Elite, zwei Zonen)} ×
{damage, tank} = 1008 Zellen; **Kalibrierzellen** = TTK ≥ 8 s und nicht immun: 677.

| Kennzahl | Ziel | Messung |
|---|---|---|
| Mittel (Kalibrierzellen) | 15–25 % | **19,5 %** (alle nicht immunen 18,9 %, inkl. immun 16,5 %) |
| Szenario-Mittel | keins > 35 % | 12,2 % (L40 Zone damage) … 29,4 % (L60 Zone tank) |
| Zelle Schaden | ≤ 45 % | 0 Zellen darüber (max. 35,8 %) |
| Zelle Tank | ≤ 34 % | 15 von 414 darüber, alle L99 Nahkampf-Tank gegen `frost_hound` (12) und `void_titan` (3), 38–40 % |
| `hemlock` | ≤ 45 % | max. 36,6 % |

Je Stil (Kalibrierzellen, damage / tank): Nahkampf 22,3 / 23,6 %, Fernkampf 13,0 / 19,5 %, Magie 16,9 / 18,7 %. Der
Fernkampf-Schadens-Build liegt knapp unter 15 %, weil seine schnellen Angriffe (Takt ~1,9 s) den Begleiter-Anteil bei
gleichem H verdünnen; das ist die erwartete Folge der H-Basis und kein Fehler.

Tank-Ausreißer: Begleiter-Treffer würfeln kein Ausweichen, der Nahkampf-Tank verfehlt evasive Ziele oft. Nur zwei
Gegner, Szenario-Mittel im Ziel; **keine Änderung**.

Je Begleiter (Kalibrierzellen): 17,6 % (`hemlock`, 36 Immun-Zellen) bis 21,4 % (`slagfiend`); alle übrigen 19,6–20,3 %.
Bester Schadens-Begleiter bei L99 damage: Nahkampf `quillshrike` 25,7 %, Fernkampf `carrionwing` 14,2 %, Magie
`gillrot` 16,1 %.

**`witherling` (delayedDot, 44 von 84 Zellen immun bzw. zu kurz):**

| Koeffizient | Deckel `PET_ABILITY_CAP.delayedDot` | Ø Kalibrierzellen | max. Zelle |
|---|---|---|---|
| 0,014 (live) | 0,02 | 11,2 % | 35,8 % |
| **0,02 (Vorschlag)** | 0,02 (unverändert) | **14,4 %** | 40,2 % |
| 0,025 | 0,03 | 16,8 % | 44,3 % |

Vorschlag 0,02: hebt ihn an den unteren Rand des Bands, ohne den Deckel anzufassen. Immunität (Untote, Gift-Resistenz)
und kurze Kämpfe bleiben seine Identität (Langkampf-Begleiter).

---

## 3. M2 — Raid Gob'Kharaz

Ziele (§15/§16): Normal 13–35 min, 10/10 (Gratis-Neustarts); Heroisch 24–60 min, ≥ 9/10; Mythisch (Raid-H) ≤ 45 min,
≥ 8/10, je Stil; Stil-Abstand im Median ≤ 15 %; P2 höchstens ~30 % schneller als P1.

### 3.1 Ausgangslage (P1, live-Werte, N = 5)

| Stufe | Magie | Nahkampf | Fernkampf |
|---|---|---|---|
| Normal | g1 19 · g2 17 · g6 27 · g8 21 min, je 5/5 | m1 26 · m2 19 · m3 52 (Tank), je 5/5 | r16 3/5 23 · r17 5/5 21 · r21 5/5 22 |
| Heroisch | g11 29 · g12 30 · g14 25, je 5/5 | m8 5/5 31 · **m9 0/5** · m10 5/5 43 | r23 5/5 28 · **r24 2/5** · r25 5/5 27 |
| Mythisch (dmg 1,7) | g21/g22/g24 je 5/5, 29–35 | **m12 1/5** · m13 5/5 56 · **m14 0/5** | r27 5/5 32 · **r28 0/5** · **r29 0/5** |

Normal und Heroisch erfüllen die Ziele mit den Standard-Kits; die Ausfälle (m9, r24) sind Glas-/Ausweich-Kits.

### 3.2 Varianten Mythisch-Schaden (P1, N = 5, Seeds 2000+)

| `mythic.damageMult` | m12 | r27 | g21 / g22 / g24 |
|---|---|---|---|
| 1,7 (live) | 1/5 | 5/5 | 5/5 je |
| 1,5 | 2/5 | 5/5 | – |
| 1,45 | 4/5 34 | 5/5 32 | 5/5 je |
| **1,4** | **5/5 34** | **5/5 32** | **5/5 je** |

Heroisch `damageMult` 1,6 → 1,45 brachte nichts (m9 bleibt 0/5, r24 3/5): Heroisch bleibt unverändert.

### 3.3 Endstand mit genau diesen Werten (Mythisch `damageMult` 1,4, P1, N = 10, Seeds 3000+)

| Stil | Standard-Kit | weitere Kits | Stil-Median |
|---|---|---|---|
| Nahkampf | **m12 10/10, 34 min** | m13 10/10 56 (Tank, > 45) · m14 0/10 (Glas) | 34 |
| Fernkampf | **r27 10/10, 32 min** | r28 1/10 (Ausweichen) · r29 2/10 (Glas) | 32 |
| Magie | **g22 10/10, 35 min** | g21 7/10 34 · g24 10/10 30 (Glas) | 35 |

Stil-Abstand der Standard-Kits 32–35 min = 9 % (Ziel ≤ 15 %). Normal/Heroisch sind von der Änderung nicht betroffen
(Werte aus 3.1 gelten).

### 3.4 Begleiter-Abhängigkeit

| Konfiguration | Nahkampf | Fernkampf | Magie |
|---|---|---|---|
| P0 Normal | m1 0/5 · m2 0/5 · m3 5/5 54 | r16 0/5 · r17 5/5 21 · r21 5/5 22 | g1/g2/g6/g8 je 5/5 (17–27) |
| P0 Heroisch | m8 0/5 · m9 0/5 · m10 5/5 43 | r23 5/5 28 · r24 0/5 · r25 5/5 27 | g11 0/5 · g12 5/5 30 · g14 2/5 |
| P0 Mythisch 1,4 | m12 0/5 · m13 4/5 56 | r27 5/5 32 | g21 0/5 · g22 5/5 35 |
| P0 Mythisch 1,3 / 1,2 | m12 1/5 / 3/5 | r27 5/5 | g21 0/5 (1,3) |
| P2 Mythisch 1,4 | m12 0/5 · m13 4/5 49 | r27 5/5 **28** (−13 %) | g22 5/5 **31** (−11 %) · g21 0/5 |

**Befund:**
- Kein Stil hängt von einem **Schadens**-Begleiter ab; P2 ist 11–13 % schneller als P1 (Ziel ≤ ~30 %).
- Nahkampf (alle Stufen) und die Ward-Magier g11/g21 hängen vom **Schutz**-Begleiter `carapace` ab
  (`blockNextEnemyHit` alle 12 s + 5 % Schadensminderung). Wer im Nahkampf einen Schadens-Begleiter auf Platz 1 nimmt,
  verliert Mythisch (m12 0/5), weil Platz 2 nur passiv wirkt.
- Fernkampf ist begleiterunabhängig.
- Den Nahkampf über Raid-Schaden von `carapace` zu lösen, kostet zu viel: selbst Mythisch 1,2 bringt m12 ohne
  Begleiter nur auf 3/5 und würde Magie/Fernkampf trivialisieren.

**Chef-Entscheid E-R1 (offen):**
- (a) **Empfohlen:** so belassen und dokumentieren. `carapace` ist der Raid-Schutz-Begleiter. Der Auftrag nennt
  ausdrücklich „Nahkampf mit `ironmaw`/`carapace`“. Ein Satz in Raid-Tooltip oder Patchnote.
- (b) Nahkampf-Überleben im Raid unabhängig machen (Hebel 1 des Plans: Platte gegen `RAID_DAMAGE_SCALE` je Raum).
  Das ist ein eigener Mess- und Engine-Auftrag und nicht Teil dieser Apply-Liste.

Glas-Kits: Nahkampf m9/m14 und Fernkampf r28/r29 schaffen Heroisch/Mythisch nicht, das Magie-Glas-Kit g24 schon
(10/10). Ursache ist der One-Shot-Deckel vor dem Ward (M8).

---

## 4. M3 — Dungeons (N = 5)

| Dungeon (Stufe) | damage P0 → P2 (Nah / Fern / Magie) | tank P0 → P2, min | c20p P0 → P2 |
|---|---|---|---|
| `goblin_warband` (45), `crypt_depths` (75), `wildwood_hunt` (82) | 5/5 alle, 0,5–1,0 min | 5/5 alle, 0,8–2,5 | – |
| `highland_aerie` (90) | 3/5→4/5 · 0/5→4/5 · 5/5→4/5 | 5/5 alle (6,5–17,9) | – |
| `wyvern_lair` (95) | 0/5→0/5 · 0/5→1/5 · 2/5→3/5 | 5/5 alle (8–19) | Nah 5/5→5/5 (10,9→7,4) · Fern 0/5→2/5 · Magie 4/5→5/5 |
| `idol_sanctum` (95, Götze) | 0/5 · 0/5→1/5 · 5/5 | 5/5 alle (9–19) | Nah 4/5→3/5 · Fern 0/5 · Magie 2/5→4/5 |
| `behind_the_throne` (95, Drazhan) | 0/5 · 0/5→1/5 · 5/5 | 5/5 alle (8–20) | **Nah 3/5→4/5 (9,6→7,0 min) · Fern 0/5 · Magie 4/5→5/5 (12,6→10,7)** |
| `expunged_chapel` (99, Tilger) | 0/5 · 0/5 · 5/5 | 5/5 alle (14–39) | Nah 5/5→2/5 · Fern 0/5 · Magie 3/5→4/5 |

Ziele: Drazhan-Boden Sieg 81–94 %, TTK 7–10 min → Nahkampf 60–80 % in 7–10 min (knapp), Magie 80–100 % in 10,7–12,6 min
(etwas langsam), Fernkampf nicht belastbar (Platten-Boden, §1). Kapelle `c20p` ≥ 8/10 → Nahkampf/Magie 2–5/5
(Streuung bei N = 5). Untere Dungeons 10/10 → erfüllt.

**Befund:**
- Begleiter verschieben keinen Dungeon aus dem Ziel. P2 spart beim Tank 15–30 % Zeit; Siege kippen nur dort, wo
  der Build ohnehin am Rand steht.
- Das große Muster ist stilbedingt: Schadens-Builds aus Nahkampf und Fernkampf sterben ab L95 in allen Dungeons,
  der Magie-Schadens-Build nicht. Ursache wie in M5/M8.
- **Vorschlag:** keine Dungeon-Werte vor E11 ändern, danach M3 (L95+) nachmessen. Für Fernkampf braucht der Test
  einen stilgerechten Kapitel-20-Boden (Leder). Das ist Aufgabe des Test-Eigners, kein Content-Wert.

---

## 5. M4 — Elite (29 Varianten, 15 Sim-min, CL = min(99, Gegnerstufe))

| Band | BiS damage TTK (Nah / Fern / Magie) | BiS tank TTK | Tode | Begleiter P2 |
|---|---|---|---|---|
| L10–L97 (16 Varianten) | 7–19 / 5–18 / 6–16 s | 15–64 s | 0 | TTK −10 bis −30 % |
| L104–L188 (7) | 19–43 / 14–39 / 11–36 s | 53–300 s | 0 | −10 bis −25 % |
| L208–L253 (6) | 90–899 s, **2–14 Tode** / 100–225 s, **3–16 Tode** / 53–128 s, 0–8 Tode | 225–900 s, 0 Tode | s. links | Tode bleiben |

Ziel „TTK 1–3 min mit Farm-Build, 0 Tode“: Der BiS-Tank liegt bis L188 bei 0,25–5 min ohne Tod und damit im Ziel.
BiS-Schaden ist schneller, wie erwartet. Begleiter machen keine Elite trivial. Die Stilschere ab L208 ist die aus
M5/M8. **Keine Content-Änderung** vor E11.

---

## 6. M5 — Zonen-/Weltbosse (BiS damage auf Bossstufe, 10 Sim-min)

| Boss (Stufe) | Nahkampf | Fernkampf | Magie | P2-Effekt |
|---|---|---|---|---|
| `bull_boss` … `forest_bear` (15–120) | 3–15 s | 2–9 s | 3–9 s | −10 bis −35 % |
| `deep_kraken` … `void_titan` (150–242) | 16–198 s, bis 5 Tode | 13–75 s, bis 4 Tode | 10–58 s, bis 2 Tode | −10 bis −40 % |
| `last_idol` (295) | kein Kill, 5 Tode | 300 s, 7 Tode | **84 s, 0 Tode** | – |
| `the_expunger` (303) | kein Kill, 9 Tode | kein Kill, 8 Tode | **148 s, 0 Tode** | – |
| `drazhan` (310) | kein Kill, 17 Tode | kein Kill, 11 Tode | **148 s, 0 Tode** | – |

Der Tank-BiS tötet die L295+-Bosse in 10 min nicht, stirbt aber auch nicht. Gegen Gegner, die über 50 % der max. LP
schlagen, überlebt nur der Magier. Das ist der M8-Befund. Der Sim-Block aus `pnpm test` wurde hier nicht neu
gelesen, weil der Hauptagent die Test-Suiten fährt; dessen Abgleich „identisch zu vor P7“ bleibt beim Hauptagenten.

---

## 7. M6 — Slayer-Turm (BiS damage / tank, CL = min(99, Stufe), Slayer-Anforderungen erfüllt)

| Etage (Stufe) | Nahkampf | Fernkampf | Magie | tank (alle) |
|---|---|---|---|---|
| E1–E5 (3–96) | 3,0–7,4 s | 2,0–6,7 s | 2,4–5,8 s | 3–22 s, 0 Tode |
| E6 (100–102) | 31–52 s | 20–33 s (1 Tod) | 18–31 s | 98–298 s |
| E7 (103–105) | 52–98 s, bis 3 Tode | 37–60 s, bis 8 Tode | 24–84 s, 1 Tod | 148–598 s |
| E8 (106–107) | 58–198 s, **bis 8 Tode** | 37–86 s, bis 6 Tode | 30–53 s, 0 Tode | 198–598 s |

Ziel E6–E8 45–92 s je Kill, 0 Tode (Platten-Harness 1.4.1): Magie liegt darunter und sicher, Fernkampf im Band mit
Toden, Nahkampf auf E8 doppelt so langsam mit Toden. **Kein Content-Wert vor E11.** Nach E11 E7/E8 nachmessen; bleibt
Nahkampf auf E8 > 92 s, dann `tower_deep_kraken`/`tower_void_titan` gezielt prüfen.

---

## 8. M7 — Paragon-Turm (normal, N = 3–4, 20 min je Etage)

| Build | Nahkampf | Fernkampf | Magie | Ende |
|---|---|---|---|---|
| `c20p` P0 | 14 | 14 | 14 | Tod auf E15 (Boss) |
| BiS damage P0 | 14 (10–14) | 10 (9–14) | 14 | Tod |
| BiS tank P0 | 14 | 19 (19–22) | 14 | Patt/Zeit |
| BiS tank P2 | 19 | 24 | 19 | Patt/Zeit |
| Raid-H-Kit P0 (m12/r27/g22) | 28 (N = 7) | 39 (N = 7) | 29 (29–35, N = 7) | Nah/Magie Tod, Fern Zeit |
| Raid-H-Kit P1 | 29 | 39 | 37 (35–37) | |
| Raid-H-Kit P2 | 29 (28–29) | 39 | 35 (29–35) | |

Abgleich mit den Zielen:

| Ziel | Messung | Ergebnis |
|---|---|---|
| craft: Wand E15 | E15 | erfüllt |
| BiS-Tank P1: E20 sicher, Wand E20–25 | Wand E15/E20/E15; mit Schadens-Begleiter E20/E25/E20 | knapp verfehlt, siehe unten |
| P2-Maximum im Median ≤ ~E45 | max. E39 | erfüllt |
| kein Stil > E55 | max. E39 | erfüllt |
| Nahkampf ≤ 15 Etagen hinter Magie | 1–8 | erfüllt |

Der Tank hängt an seinem geringen Schaden (Patt, kein Tod). Der Begleiter hebt ihn um eine Bossetage. Das ist kein
Härteproblem, darum keine Turm-Änderung.

**Erfolge `ach_paragon_floor_50` / `_100` (Entscheid aus Plan §2):**
- Kein gemessener Build erreicht E40. Bester Wert: Fernkampf r27 mit 39 Etagen und Patt auf der Boss-Etage 40.
  Magie erreicht 29–37 (Median P0 29, P1 37), Nahkampf 28–29.
- Variante A (40/50) ließe `_100` (dann E50) weiter unerreichbar.
- **Vorschlag A′:**
  - `ach_paragon_floor_50` → Schwelle **35**, `ach_paragon_floor_100` → Schwelle **40**. IDs bleiben, Name und
    Beschreibung ×7 ziehen nach. Die Leiter läuft damit in 5er-Sprossen weiter: 5 … 30, 35, 40.
  - 35 ist für die Spitzen-Builds aus Fernkampf und Magie erreichbar. 40 ist der Rekord knapp über dem heutigen
    Maximum; Prestige-Talente (Narbenbuch Leben/Schaden) sind in den Kits nicht enthalten und heben echte Spieler
    darüber.
  - **Truhenstufe E50 → E40** (Werte unverändert), damit Erfolg und Truhe auf derselben Sprosse liegen.
- Variante A (40/50) bleibt möglich, wenn der Chef E50 als bewusst unerreichbaren Horizont will.
- Save-Regel aus Plan §2 gilt: freigeschaltete Erfolge bleiben, `best` bleibt.

---

## 9. M8 — One-Shot-Deckel vor dem Ward (E11)

Heute (combat.ts STEP 6/7): `dmg = min(dmg, ONE_SHOT_CAP · maxHp)` **vor** Ward-Dämpfung und Ward-Absorb. Ein Magier
mit wenig LP und großem Ward verliert je Riesentreffer höchstens 0,5 · maxHp · 0,7 Ward, also bleibt der Ward lange
stehen.

Mythisch (`damageMult` 1,4, P1, N = 5, Seeds 2000+):

| Variante | m12 | r27 | g21 (Ward) | g22 (Aegis/Schildkröte) | g24 (Glas) |
|---|---|---|---|---|---|
| live: Deckel 0,5 vor dem Ward | 5/5 | 5/5 | 5/5 | 5/5 | 5/5 |
| kein Deckel | 3/5 | 5/5 | 0/5 | 5/5 | 0/5 |
| Deckel 0,75 vor dem Ward | 3/5 | 5/5 | 0/5 | 5/5 | 0/5 |
| **Deckel 0,5 nach dem Ward** (auf den LP-Rest) | 5/5 | 5/5 | 0/5 | 5/5 | 0/5 |
| Deckel 0,5 × (maxHp + maxWard) vor dem Ward | – | – | 0/5 | 5/5 | 0/5 |

Heroisch, Deckel nach dem Ward: g12 5/5 30 (unverändert), g11 0/5, g14 0/5 (live: alle 5/5).

**Befund:**
- Der Deckel schützt den Nahkampf (m12 braucht ihn: 3/5 ohne).
- Vor dem Ward vervielfacht er aber den Ward der Magier. Ward- und Glas-Magier schaffen deshalb Inhalte, an denen die
  Glas-Builds der beiden anderen Stile sterben: Raid g21/g24, Bosse L295+ (M5), Elite L208+ (M4), Turm E7/E8 (M6),
  Dungeons L95+ (M3).
- „Nach dem Ward“ macht Melee/Fernkampf bit-gleich (kein Ward) und nimmt nur den Ward-Hebel weg.

**Vorschlag (Chef-Entscheid E11):**
- Den Deckel **nach** Ward-Dämpfung und Ward-Absorb auf den LP-Rest anwenden:
  `hpDamage = min(hpDamage, ONE_SHOT_CAP · maxHp)`. Die Garantie bleibt, dass kein Treffer aus vollen LP tötet, und
  sie gilt dann für alle Stile gleich.
- Folge: Magie braucht im Mythisch-Raid wie die anderen Stile ein Verteidigungs-Kit (g22 10/10 35 min). Ward-Glas
  wird so riskant wie Nahkampf-/Fernkampf-Glas.
- Engine-Auftrag an combat-dev (combat.ts, STEP 6 hinter STEP 7 verschieben). Danach M3 (L95+), M4 (L208+), M5
  (L295+), M6 (E7/E8) und M7 (Magie) nachmessen, bevor Content-Werte für diese Bänder angefasst werden.
- Nicht empfohlen: den Deckel auf den Gesamtpool (LP + Ward) beziehen. Gleiche Wirkung, aber schwerer zu erklären.

Regen-Stichprobe (balance-regen.md, Essen/h ±15 %): nicht neu gefahren. Die Regen-Werte haben sich seit
`balance-regen.md` nicht geändert, und P7 berührt die Spieler-Heilung nur über `charnel` (eigener `healValue` 0,035).

---

## 10. Apply-Liste (normaler Modus)

Reihenfolge = Umsetzungsreihenfolge. Hardmode-Werte: `balance-hardmode.md` §8.

| # | Datei | Konstante / ID | alt → neu | Umsetzer | Freigabe |
|---|---|---|---|---|---|
| 1 | `packages/content/src/raid.ts` (Gob'Kharaz `scaling`, ~Z. 570) | `mythic.damageMult` | 1,7 → **1,4** | content-dev | B1-Vorschlag, gemessen |
| 2 | `packages/content/src/index.ts` (Pet `witherling`, `combatAbility.value`, ~Z. 20665) | `witherling` delayedDot | 0,014 → **0,02** | content-dev | B1-Vorschlag, gemessen |
| 3 | `packages/content/src/index.ts` (~Z. 17416) | `ach_paragon_floor_50.condition.count` | 50 → **35**; Name/Beschreibung ×7 („Reach floor 35 …“) | content-dev + i18n | **Chef E-P1** (A′) |
| 4 | `packages/content/src/index.ts` (~Z. 17417) | `ach_paragon_floor_100.condition.count` | 100 → **40**; Name/Beschreibung ×7 | content-dev + i18n | **Chef E-P1** |
| 5 | `packages/content/src/index.ts` (Paragon-Truhenleiter, ~Z. 18033) | Truhenstufe `minFloor: 50` | 50 → **40** (Beute unverändert) | content-dev | **Chef E-P1** |
| 6 | `packages/engine/src/combat.ts` (STEP 6/7, ~Z. 3692–3705) | One-Shot-Deckel | vor dem Ward → **nach dem Ward auf `hpDamage`** | combat-dev | **Chef E11** |
| 7 | Tests | Raid-/Paragon-/Erfolgs-Tests, die 1,7, 50/100 oder die Deckel-Reihenfolge pinnen | nachziehen | Umsetzer je Zeile | – |

Keine Änderung: Raid Normal/Heroisch, `RAID_HP_SCALE`/`RAID_DAMAGE_SCALE`, alle übrigen Begleiter-Koeffizienten (P7-Stand
bestätigt), Dungeons, Elite, Zonen-Bosse, Slayer-Turm, Paragon-Skalierung.

Nach #6 (E11) ist eine Nachmessung nötig: M2 Mythisch Magie (g21/g24), M3 L95+, M4 L208+, M5 L295+, M6 E7/E8, M7
Magie. Erst danach Content-Werte für diese Bänder.

---

## 11. Offene Chef-Entscheide

| ID | Frage | B1-Empfehlung |
|---|---|---|
| E-R1 | Darf der Nahkampf im Raid auf `carapace` angewiesen sein? | Ja, dokumentieren (Auftrag nennt es so); sonst eigener Nahkampf-Raid-Auftrag |
| E-P1 | Paragon-Erfolge `_50`/`_100` und Truhenstufe | A′: 35/40, Truhe E50 → E40 |
| E11 | One-Shot-Deckel vor oder nach dem Ward | nach dem Ward (Apply #6), dann Nachmessung |

---

## 12. Nachtrag K3 — Paragon-Korridor-Guard auf legale Referenzen

<!-- claude:2026-12-05T15:23:47+01:00 — B1, Folgeauftrag K3 (Wuchtdämpfung): nur paragon-corridor.test.ts geändert, Turmkurve unverändert (E1c) -->

**Befund.** Der alte §3-Guard („E10: mindestens ein Tod") hing allein an der Fernkampf-Referenz Kurzbogen + Kiteschild.
Die ist nicht anlegbar (`offhandFitsMain`: Bogen zweihändig, einzige Nebenhand Köcher). Nachgemessen stirbt sie auf E10
in 8/12 Läufen; jede legale Referenz cleart E10 12/12 ohne Tod.

**Neue Referenzen** (Kapitel-20-craft, Tier-III-Runen, ohne Suffix/Pet/Trank/Tonikum):

| Referenz | Ausrüstung | K3-Zweig |
|---|---|---|
| Nahkampf Schild | Streitkolben + Kiteschild, Godiron-Platte (Ägide) | Block, Dämpfung 0 (bit-gleich zur alten Nahkampf-Referenz) |
| Nahkampf Zweihand | Großschwert, Godiron-Platte (Ägide) | Dämpfung 0,80 |
| Fernkampf | Kurzbogen + Godiron-Köcher + Godiron-Pfeile, Leerenleder (Ausweichen) | Dämpfung 0,70 |
| Magie | Zauberstab + Kiteschild, Godiron-Platte (Ägide) | keine (unverändert) |

Der Existenz-Guard prüft jetzt auch die Anlegbarkeit: Nebenhand, `appliesTo`, Klassen-Gate, Anforderungen, K3-Zweig.

**Messung** (Wegwerf-Harness, gleicher Kampfpfad und gleiche Seeds wie der Test):

| Referenz | E1 TTK (Median) | E1→E5 | E10: Clears / Tode | E10 Bankette (Median, Spanne) | Kletterwand ab E1 | E20 frisch |
|---|---|---|---|---|---|---|
| Nahkampf Schild | 19,5 s | 25/25 | 12/12 / 0 | 29 (18–34) | E15 (3/3) | 0/8 |
| Nahkampf Zweihand | 20,5 s | 25/25 | 12/12 / 0 | 41 (37–50) | E15 (2/3), E11 (1/3) | 1/8 |
| Fernkampf Leder | 17,5 s | 25/25 | 12/12 / 0 | 27 (18–36) | E15 (3/3) | 1/8 |
| Magie Schild | 35,5 s | 25/25 | 12/12 / 0 | 43 (31–50) | E15 (3/3) | 0/8 |
| *Fernkampf Platte* | 21 s | 25/25 | 12/12 / 0 | 40 | E15 (2/3), E11 (1/3) | 1/8 |
| *Nahkampf Hammer* | 18 s | 25/25 | 12/12 / 0 | 31 | E15 (2/3), E11 (1/3) | 0/8 |
| *Magie mit Fokus* | 29 s | 25/25 | 0/12 / 12 | – | E10 (3/3) | 0/8 |
| *alt: Bogen + Schild (illegal)* | 25 s | 25/25 | 4/12 / 8 | 59 | E10 (3/3) | 0/8 |
| *ohne Dämpfung: Zweihand / Bogen Platte / Bogen Leder* | – | – | 0/12, 1/12, 2/12 | – | – | – |

Auf E1 isst keine Referenz (0 Bankette). E15 frisch angesetzt schafft keine der vier Referenzen (0/24). Die echte Wand
liegt also bei E15, E20 ist mit 3 Etagen Abstand sicher Wand.

**Neuer Guard** (`packages/engine/src/paragon-corridor.test.ts`, 4 Tests):

- §1+§2 unverändert in der Absicht: je Referenz N = 20 (statt 3 Stile × 25), E1→E5 ≥ 70 %, gesamt ≥ 80 %, keine Tode auf E1,
  Median-TTK E1 ≤ 36 s.
- §3a „E10 fordernd" über Essen statt Tode: je Referenz ≥ 3/6 Clears (keine neue Wand unten) und im Median ≥ 15
  Bankette je Clear (gemessen 26–43, auf E1 0).
- §3b „E20 = Wand", zweifach: Klettern ab Checkpoint E10 erreicht E20 nie (je Referenz 2 Läufe, gemessen Tod spätestens auf
  E15). Der E20-Boss frisch: ≤ 2/4 je Referenz und ≤ 4/16 gesamt (gemessen 0/1/1/0).
- Gegenprobe mit zwei Wegwerf-Mutanten: Dämpfung **mit** Schild gestapelt reißt §3b (Schild-Nahkampf klettert bis E20).
  Dämpfung aus reißt §3a (Zweihand 0/6 auf E10). Beide Zustände fängt der Guard also über das Verhalten, nicht nur über
  den Strukturtest.

**Läufe (05.12.):** `paragon-corridor.test.ts` einzeln 4/4 grün in 98 s (vorher 3/3 in 100 s). `hardmode.test.ts` einzeln
23/23 grün. Engine-Typecheck ohne Fehler. Harness und Mutanten sind gelöscht.

**Hinweis für den Chef (kein Auftrag):** Ein Magier mit Fokus statt Schild stirbt auf E10 (12/12). Nahkampf und Fernkampf
ohne Schild kommen seit K3 bis E15. Die Magie-Referenz hängt also am Schild. Das ist gewollt („Magier bleiben, wie sie
sind"), wird aber spürbar, sobald jemand Magie ohne Schild oder in Stoff spielt. Stoff/Ward wurde hier nicht gemessen.
