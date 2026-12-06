# 1.5 · P5 Teil A: Regenerations-Verbrauchsgüter

<!-- claude:2026-12-05T08:58:07+01:00 — B1 (Balance-Designer), Paket P5, Branch update-1.5. Nur Messung und Vorschlag; Content setzt content-dev nach Chef-GO. -->

Status: **Vorschlag, gemessen.** Keine Änderung an Content, Engine oder UI. Alle Zahlen stammen aus deterministischen
Headless-Simulationen (Methode unten), nicht aus Schätzungen.

## 1. Kurzfassung

- Es gibt **vier Regenerations-Tonika** (Kategorie `regeneration`), **eine Regen-Mahlzeit** (Kategorie `food`) und
  **drei Heil-über-Zeit-Tränke** ohne Kategorie. Mana- oder Ward-Regeneration als Verbrauchsgut gibt es nicht mehr
  (`manaRegen` ist seit 28.08. in Zauberreserve umgerechnet, Ward-Tonika geben nur Kapazität).
- Die Tonika sind heute praktisch wirkungslos: **0,1 bis 0,3 LP/s** gegen gemessene **0,6 bis 28 LP/s** eingehenden
  Schaden. Ein Tonikum heilt über seine ganze Laufzeit **9 bis 36 LP**, also weniger als **ein** Fisch der gleichen Stufe.
  Ursache ist der Rückbau nach Red-Team #302 (Juli). Damals gab es weder Buff-Kategorien noch die heutige Gegnerkurve;
  beides ist inzwischen da, der Grund für den Rückbau besteht so nicht mehr.
- Vorschlag: Regen je Tonikum auf **25 bis 80 % des eingehenden Schadens gegen Zonen-Gegner seiner Stufe** (je nach
  Build) und **11 bis 38 % gegen Boss und Elite des Bands** anheben. Gemessen spart das gegen die Band-Bosse L40 bis L80
  **20 bis 39 % Essen**, gegen L99 frost_hound 27 bis 39 %, gegen void_titan nur 6 bis 14 %. Gegen L80-Zonen-Gegner sind
  es 74 bis 77 %. Wo ein Boss heute ohne Essen tödlich ist (L40 ash_tyrant für Fernkampf, L60 forest_warden, L80 skeleton_nekro, L99 alle), bleibt er es; last_idol tötet Schadens-Builds weiterhin.

| Item-ID | Stufe | Ist | Vorschlag | Gemessene Wirkung (Schadens-Build, on-level, gegen Ist-Wert) | Begründung |
|---|---|---|---|---|---|
| `tonic_emberleaf` | Kräuterkunde 40 | 0,2 LP/s, +15 max LP, 120 s | **0,5 LP/s** (+15 bleibt) | L40-Boss ash_tyrant (Fernkampf): Essen 112 → 68 /h (−39 %), ohne Essen 490 → 668 s. L60-Boss forest_warden: Nahkampf 168 → 132 /h (−21 %), Fernkampf 180 → 144 /h (−20 %) | 38–78 % des DPS-in gegen L40/L60-Zonen-Gegner, 14–33 % gegen die Band-Bosse |
| `emberroot_tonic` | Kräuterkunde 65 | 0,3 LP/s, 120 s | **1,0 LP/s** | L80-Boss skeleton_nekro: Nahkampf 168 → 120 /h (−29 %), ohne Essen 161 → 344 s; Fernkampf 196 → 132 /h (−33 %), 202 → 271 s. L80-Zone skeleton_icemage: 52 → 12 /h (−77 %), ohne Essen > 30 min | 36–62 % des Zonen-DPS-in, 23–38 % gegen den Boss |
| `tonic_ironbark` | Kräuterkunde 66 | 0,1 LP/s, +40 max LP, 90 s | **0,6 LP/s** (+40 bleibt) | skeleton_nekro: Nahkampf 164 → 132 /h (−20 %), 180 → 248 s; Fernkampf 188 → 144 /h (−23 %), 202 → 337 s | Seitwärts-Option zu Emberroot: weniger Regen, dafür +40 LP gegen Spitzen |
| `panacea_elixir` | Kräuterkunde 94 | 0,2 LP/s, +65 max LP, heilt Gift, 120 s | **3,0 LP/s** (Rest bleibt) | L99 frost_hound: Nahkampf 500 → 364 /h (−27 %), Fernkampf 420 → 256 /h (−39 %). void_titan: Nahkampf 736 → 692 /h, Tode 2 → 1; Fernkampf 648 → 560 /h (−14 %). last_idol: Schadens-Builds sterben weiter (10 bzw. 5 Tode in 20 min). Tank gegen last_idol: 156 → 60 /h (−62 %), ohne Essen 171 → 407 s | Der L99-Schaden springt auf 7,5–28 LP/s. 3,0 deckt 25–40 % gegen Zonen-Gegner und 11–20 % gegen Elite und Boss |
| `risotto_starcap` | Kochen 90 (Mahlzeit) | 1,0 LP/s, KON +8, 300 s | **2,0 LP/s** | Zusammen mit Panacea 3,0: frost_hound Nahkampf 332 → 288 /h (−13 %), Fernkampf 216 → 180 /h (−17 %). Tank gegen last_idol ohne Essen 570 → 722 s, stirbt weiterhin | Gibt der Mahlzeit gegen `soulfire_banquet` (KON +8 plus 5er-Attribute) ein eigenes Profil, ohne Bosse essensfrei zu machen |
| `bloodmend_draught` | Kräuterkunde 55 (HoT ohne Kategorie) | 6 LP/s für 4 s + 3 sofort = **27 LP** | **14 LP/s** für 4 s (= 59 LP) | rechnerisch, nicht simuliert | Heute nicht einmal halb so stark wie der Heiltrank `duskcap_tonic` (Kräuterkunde 56, 23 LP bzw. 21 % = ~63 LP bei 299 max LP). Der Vorschlag zieht gleich |
| `minor_healing_potion` | Kräuterkunde 1 (HoT) | 3 LP/s für 2 s + 1 = 7 LP | unverändert | rechnerisch | auf Höhe von `potion_minor_heal` bei Stufe 1 |
| `greater_healing_potion` | Kräuterkunde 16 (HoT) | 4 LP/s für 3 s + 2 = 14 LP | unverändert | rechnerisch | auf Höhe von `potion_lesser_heal` (Kräuterkunde 12, ~15 LP bei Stufe 16) |

Die Leiter danach: 0,5 → 1,0 (0,6 + LP) → 3,0, dazu Mahlzeit 2,0. Der Sprung zu Panacea folgt dem Sprung im eingehenden
Schaden zwischen L80 (bis 4,3 LP/s) und L99 (7,5 bis 28 LP/s), er ist keine Klippe in der Spielerkurve.

## 2. Methode

- Harness: Wegwerf-Vitest `packages/engine/src/_b1-regen.test.ts` (nach der Messung gelöscht), echter Kampfpfad
  `startCombat` + `combatStep` (100-ms-Tick), Tod über `onPlayerDefeated`, Neustart des Kampfs nach Tod.
- Charaktere: `buildBisCharacter(content, stil, L, "damage" | "tank", { allBuffs: true, excludeRaid: true, seed: 7 })`
  für L40/60/80/99 und Nah-, Fern-, Magiekampf. Begleiter entfernt (beide Plätze leer), damit nur die Regen-Quellen
  wirken. Aus `allBuffs` wird jeder Buff der Kategorie `regeneration` und jeder Buff mit `hpRegenPerSec` entfernt, dann
  das Prüf-Tonikum dauerhaft aktiv gehalten (Rebuff-Zustand). Die restlichen Buffs bleiben (Kriegsbräu, Mahlzeit, Arkan).
- Essen je Band (Auto-Essen Stufe 3, Schwelle 70 %): L40 `cooked_salmon`, L60 `cooked_crypteel`, L80
  `cooked_wraithscale`, L99 `cooked_idolscale`. Auto-Trank bei 40 %: `mandrake_tincture`, `duskcap_tonic`,
  `corpse_lily_salve`, `godbloom_infusion`.
- Ziele: L40 pitch_beetle (Zone) und ash_tyrant (Boss), L60 spectral_stag und forest_warden, L80 skeleton_icemage und
  skeleton_nekro, L99 frost_hound (Zone), void_titan (Elite) und last_idol (Endboss). Dungeon-only-Bosse wurden nur im
  Test-Content-Ableger als offen markiert.
- Läufe: mit Essen 15 min (last_idol 20 min), ohne Essen und Tränke bis zum ersten Tod, höchstens 30 min.
  Gemessen wurden eingehender Schaden auf LP (Gegnertreffer plus DoT laut Kampf-Log), Bissen und Tränke pro Stunde, Tode
  und die Zeit bis zum ersten Tod ohne Essen.
- Stufe 1: Ist-Werte, ohne Tonikum, zwei bis drei Prüfwerte je Band. Stufe 2: genau die Vorschlagswerte, dazu der
  Stapeltest mit Panacea und Risotto. Vorschlagswerte liefen als Content-Ableger im Test, der Content blieb unberührt.
- Determinismus: Seed 7 für Aufbau und Kampf, jede Konfiguration ist reproduzierbar. Jeder Lauf dauerte unter 2 min.

## 3. Ist: eingehender Schaden und Bedarf

Schadens-Builds ohne Begleiter, ohne Tonikum, mit Essen (LP/s und Anteil max LP pro Sekunde):

| Band | Ziel | Nahkampf | Fernkampf | Magie | Gear-Regen BiS |
|---|---|---|---|---|---|
| L40 | pitch_beetle | 0,64 (0,25 %) | 0,96 (0,50 %) | 0 | Nah 0,4 · Fern/Magie 0 |
| L40 | ash_tyrant | 1,67 (0,65 %) | 1,52 (0,79 %) | 0 | |
| L60 | spectral_stag | 1,32 (0,44 %) | 0,81 (0,38 %) | 0 | Nah 0,4 |
| L60 | forest_warden | 3,54 (1,19 %) | 2,61 (1,22 %) | 0 | |
| L80 | skeleton_icemage | 2,79 (0,78 %) | 1,61 (0,61 %) | 0 | Nah 0,4 |
| L80 | skeleton_nekro | 4,28 (1,20 %) | 2,66 (1,00 %) | 0 | |
| L99 | frost_hound | 12,2 (2,9 %) | 7,5 (2,5 %) | 0 | Nah 0,1 |
| L99 | void_titan | 23,7 (5,7 %) | 15,5 (5,1 %) | 3,1 (1,3 %) | |
| L99 | last_idol | 27,6 (6,6 %) | 17,9 (5,9 %) | 2,5 (1,1 %) | |

Tank-Builds nehmen 0,6–2,3 LP/s (L40–L80) und 2,9–9,6 LP/s (L99) bei 0,72 bzw. 1,9–2,1 LP/s Gear-Regen.
Magier nehmen bis L80 keinen LP-Schaden, der Ward fängt alles. Regen zählt für sie erst ab L99.

Wert pro Tonikum heute gegen einen Bissen der Stufe:

| Tonikum | LP pro Trank heute (Regen × Dauer) | Vorschlag | Ein Bissen der Stufe |
|---|---|---|---|
| Emberleaf (120 s) | 24 | 60 | Lachs ~20 (L40), Gruftaal ~30 (L60) |
| Emberroot (120 s) | 36 | 120 | Geisterschuppe ~45 (L80) |
| Ironbark (90 s) | 9 | 54 | Geisterschuppe ~45 |
| Panacea (120 s) | 24 | 360 | Götzenschuppe ~62 (L99) |
| Risotto (300 s) | 300 | 600 | |

Bei 30 Tränken pro Stunde (Auto-Rebuff, 120 s) kosten Tonika 60 Kräuter pro Stunde. Heute bekommt man dafür weniger
Heilung als von 30 Fischen. Mit den Vorschlagswerten wiegt ein Tonikum zwei bis sechs Bissen auf.

## 4. Wechselwirkungen

- **Kategorie-Exklusivität:** Nur ein `regeneration`-Tonikum wirkt zugleich. Es konkurriert mit den reinen LP-Tonika
  `salve_gravensap` (+55), `potion_greater_antidote` (+15), `nightshade_extract` (+12) und `tonic_rot_ward` (+8). Stapeln
  über die Tonika-Familie, die Wurzel von Red-Team #302 L1/L3, ist damit ausgeschlossen.
- **Mahlzeit:** `risotto_starcap` sitzt im Slot `food` und stapelt mit dem Tonikum. Schlimmster gemessener Stapel bei L99:
  Gear 2,1 + Panacea 3 + Risotto 2 = 7,1 LP/s. Ein Tank gegen last_idol stirbt ohne Essen weiterhin (nach 722 s), gegen
  void_titan wird er essensfrei. Das gilt aber schon mit dem heutigen Risotto 1,0 (gemessen) und läuft bei nur 4 bis 8
  Kills pro Stunde, ein Farm-Vorteil ist das nicht.
- **Gear-Regen:** Götzen-Signaturen 0,3 je Teil, `void_titan_mantle` 0,12, `doomforged_band` 0,1, `slayer_guest_right`
  0,2, Raid-Gear über die Regen-Leiter (`raid.ts`). Dazu das Suffix `suffix_phoenix` mit 0,015 × Skalenindex, bei
  ilvl 99 rund 0,3 LP/s je Rüstungsteil. Ein reiner Regen-Tank mit Phoenix auf allen Rüstungsteilen kommt auf etwa
  3,5–4 LP/s Gear-Regen (gerechnet, nicht simuliert). Mit dem vollen Stapel sind das rund 9 LP/s. Das ist knapp
  unter dem DPS-in des Tanks gegen last_idol (7–9,6) und über dem gegen void_titan. Für den Endboss bleibt Essen nötig.
- **Heil-über-Zeit-Tränke:** ohne Kategorie, sie stapeln mit allem. Der Auto-Trank prüft nur sie (`hasActiveHotBuff`).
  Kategorisierte Tonika blockieren den Not-Trank also nie, auch nicht mit höherem Regen. Ein Bloodmend mit 14 LP/s
  läuft 4 s, der Auto-Trank hat 8 s Abklingzeit. Daraus wird kein Dauer-Regen.
- **Gift:** halbiert jeden Regen (`POISON_REGEN_MULT`). Gegen Giftgegner wirken Tonika also schwächer, Panacea räumt
  das Gift.
- **Offline und Auto-Rebuff:** gleicher Tickpfad, Regen wirkt offline genauso. Auto-Rebuff braucht die
  50.000-Gold-Freischaltung und Vorrat. In 12 h offline verbraucht er 360 Tonika (Dauer 120 s) bzw. 480 (Ironbark, 90 s).
- **Talente, Sets, Begleiter:** kein Talent und keine Begleiter-Fertigkeit gibt LP-Regen. `maxHpPct` (Narbenbuch) und
  `foodHealPct` wirken nur auf LP und Essen, nicht auf den Regen.
- **Anzeige:** Werte unter 1 zeigt der Tooltip mit einer Nachkommastelle. Die Kampf-Log-Zeile rundet je Sekunde
  (0,5 und 0,6 zeigen dort 1). Kein Guard-Test schreibt die Tonika-Werte fest, `auto-potion.test.ts` nutzt
  `minor_healing_potion` als Fixture.

## 5. Nebenbefund (combat-dev prüfen, nicht Teil dieses Vorschlags)

**Mehr max LP machen Magier bei L99 verwundbarer.** Gemessen mit einem L99-Magier (BiS, Seed 7) gegen void_titan:
`panacea_elixir` (+65 max LP) erhöht den LP-Schaden von 2.648 auf 7.527 (in 15 min, Kills gleich), `salve_gravensap`
(+55) wirkt genauso. Panacea ohne den LP-Bonus ändert nichts. Ursache ist der One-Shot-Deckel (`ONE_SHOT_CAP` = 50 %
max LP, combat.ts Schritt 6). Er greift vor dem Ward-Abzug. Bei Stoffträgern ohne Rüstung begrenzt er die großen
Treffer, also hebt jeder LP-Bonus die Treffer an, die durch den Ward kommen. Bis zur Klärung sind LP-Tonika für Magier
gegen schwere L99-Gegner schädlich, der Regen-Anteil hilft trotzdem.

## 6. Apply-Liste für content-dev (nach Chef-GO)

1. `tonic_emberleaf.buff.bonus.hpRegenPerSec`: 0.2 → **0.5**
2. `emberroot_tonic.buff.bonus.hpRegenPerSec`: 0.3 → **1.0**
3. `tonic_ironbark.buff.bonus.hpRegenPerSec`: 0.1 → **0.6**
4. `panacea_elixir.buff.bonus.hpRegenPerSec`: 0.2 → **3.0**
5. `risotto_starcap.buff.bonus.hpRegenPerSec`: 1 → **2**
6. `bloodmend_draught.buff.bonus.hpRegenPerSec`: 6 → **14**. Nicht simuliert, wer nur gemessene Werte will, lässt es weg.
7. Die Rückbau-Kommentare (#302) an den Items durch einen Verweis auf dieses Dokument ersetzen, Tooltip- und
   Lokalisierungstexte prüfen (Werte stehen nicht im Text, nur im Stat-Block).
8. Kontrolle nach dem Einspielen: `pnpm test` (Turbo-Cache leeren). Stichprobe ohne Essen: L80 skeleton_nekro und
   L99 last_idol mit Schadens-Build müssen weiter tödlich sein.

## 7. Offene Fragen

- Soll Risotto auf 2,0 gehen oder bei 1,0 bleiben? Der Vorschlag ist gemessen, aber eine Ermessensfrage: Er schwächt
  den Abstand zu `soulfire_banquet`, nicht die Boss-Härte.
- Bloodmend nur rechnerisch: im Auto-Trank-Pfad simulieren, wenn der Wert Pflicht werden soll.
- Der One-Shot-Deckel bei Magiern (Abschnitt 5) ist eine Kampffrage für combat-dev, keine Werte-Frage.
