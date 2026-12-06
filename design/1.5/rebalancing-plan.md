# 1.5 Rebalancing-Plan nach dem Begleiter-Umbau (P7)

<!-- claude:2026-12-05T09:18:31+01:00 -->

Stand 05.12.2026 · balance-designer B1 · Branch `update-1.5`. Nur Vorbereitung. Es gab keine Simulation (H1 ändert
gerade die Engine), keine Änderung an Content, Engine oder UI und keine Git-Mutation. Grundlage: Chef-Entscheide E1b–E1d
und E7 in `design/1.5/plan-1.5.md`, `design/1.5/hardmode-konzept.md`, `design/1.5/balance-pets.md` (Variante A, gemessen),
`design/1.5/balance-regen.md` sowie die unten genannten Kalibrier-Dokumente und Tests (gelesen, nicht neu gemessen).

---

## 0. Kurzfassung

1. **Fast nichts wurde auf Begleiter-Schaden kalibriert.** Jede dokumentierte Kalibrierung lief auf eine von drei
   Arten: ohne Begleiter (Paragon-Korridor, Drazhan-Boden, Slayer-Turm 1.4.1, Kapelle „craft“), mit dem Schutz-Begleiter
   `carapace` und höchstens `ironmaw` auf Platz 2 (Raid, BiS-Tank, Threat-Spec), oder rein analytisch (Elite-Spec).
   Live wirken die Inhalte leichter, weil Begleiter mit Prozent-LP-Schaden sie aushebeln. P7 stellt deshalb meist den
   kalibrierten Zustand wieder her. Ein echter Neuabgleich ist nicht nötig.
2. **Es gibt zwei echte Lücken.**
   - **Raid, Nahkampf.** Der Raid-Umbau §15 (HP ×0,5, Schaden ×1,3) wurde nur an 14 Magier-Builds gemessen. Laut
     derselben Messreihe hängt Platte stark am Gegnerschaden. B1 hat gemessen: Nahkampf ohne Fähigkeit läuft in
     Heroisch in den Timeout und stirbt in Mythisch. Mit Variante A gelingen 2/12 bzw. 0/12. Fernkampf und Magie
     brauchen ohne Fähigkeit 29–34 min und liegen damit schon im §15-Band.
   - **Paragon über Etage ~30–46.** Betroffen sind die Erfolge 50/100, die Truhenstufen E50/E100 und die
     Turm-Narben über ~4 je Durchgang. Live war das nur mit Prozent-Begleitern erreichbar.
3. **Neuer P7-Pflichtpunkt (in `balance-pets.md` §8 nachgetragen).** `charnel` heilt `maxHp × value`. Mit dem
   Koeffizienten 0,36 stiege die Heilung von 3,5 % auf 36 % max. LP je 5 s. Die Heilung braucht ein eigenes Feld.
4. **Hardmode** (H1) erbt alle Inhalte. Hardmode darf erst nach P7 gemessen werden, sonst verzerrt der Begleiter-Anteil
   jede L+12-Äquivalenz.
5. Der Messplan (Abschnitt 3) hat neun Blöcke und etwa 30 Jobs von je unter 10 min. Die Reihenfolge ist M1 → M2 → M7 →
   M3 → Rest.

---

## 1. Inventar der Kampfinhalte

Spalte „Begleiter in der Messung“: **ohne** = kein Begleiter; **Schutz** = `carapace` (blockNextEnemyHit) auf Platz 1,
eventuell `ironmaw` auf Platz 2 (Platz 2 wirkt nur als Fertigkeits-Effekt, +3 % Nahkampfschaden); **analytisch** = ohne
Sim. `buildBisCharacter` (`balance-envelope-helpers.ts`, `petScore`) wählt Begleiter nur nach Passiv. Das ergibt beim
Ziel `damage` den `ironmaw` (Nahkampf) bzw. keinen Begleiter, bei `tank` den `carapace` und bei `lifesteal` den
**`gorehound`**. Der `gorehound` ist der einzige Schadens-Begleiter, der je in eine Kalibrier-Zeile geraten ist
(Envelope-Zeilen mit Ziel `lifesteal`).

Spalte „Risiko nach P7“: Live-Anteile aus `balance-pets.md` §3. Ein Anteil s live und s_A ≈ 0,22 mit Variante A
verlängert die gefühlte TTK gegenüber live um (1 − s_A)/(1 − s_live). Bei s_live 0,5 sind das ×1,56, bei 0,6 ×1,95.

### 1.1 Raid Gob'Kharaz (`gobkharaz`, Normal/Heroisch/Mythisch)

| Feld | Inhalt |
|---|---|
| Inhalt | 5 Räume `gk_room_1..5`, Bosse `gk_tallymistress`, `gk_quartermaster`, `gk_pitmother`, `gk_felmagus`, `gk_warking`; Konstanten `RAID_HP_SCALE` 0,5, `RAID_DAMAGE_SCALE` 1,3 |
| Kalibrier-Quelle | `design/1.4.0-balance-raid.md` §2.2 (Spec-HP), §11 #12 (Zielbänder), §13 (Nachmessung), §14 (Stoff/Ward), §15 (HP ×0,5 / Schaden ×1,3), §16 (Ward-Fix); `design/1.4.0-raid-magier-builds.md` („×1,3 nach dem Fix, alle 30“); Tests `raid-measure.test.ts` (Seeds 1000+i), `raid-style-builds.test.ts` (23.10., **vor** §15, Seeds 2000+i), `raid-mage-builds.test.ts` |
| Zielgröße | Ursprünglich: Normal BiS-2H 42–60 min, Heroisch mit Raid-N-Set 55–65 min, Mythisch mit Raid-H-Set 60–70 min, Tod ≤ 10 % (R5). **Gültig seit §15/§16 (1.4.0-Release):** Normal 13–35 min, Heroisch 24–60 min, Mythisch mit Raid-H 34–36 min bei 80–100 % Abschluss; Chef 26.10.: „so lassen“. Neustart-Regeln: Normal 3 Gratis-Neustarts, Heroisch `raidAutoBuyRestart`, Mythisch endet beim Tod |
| Begleiter in der Messung | Schutz (`carapace`, Nahkampf zusätzlich `ironmaw` auf Platz 2). §15 nur Magier |
| Risiko nach P7 | **Hoch für Nahkampf** (siehe 0.2). Fernkampf/Magie: B1 ohne Fähigkeit 28,9–33,5 min, mit Variante A 23–31 min, also im Band. Live-Anteil Raid 56–59 % |

### 1.2 Dungeons

| Dungeon | Stufe | Gate | Endboss | Kalibrier-Quelle | Zielgröße | Begleiter |
|---|---|---|---|---|---|---|
| `goblin_warband` | 45 | `chronicle_04` | `goblin_warchief` | `dungeon-rework-spec.md` (Harness `startDungeon`/`advance`, Envelope-Builds, 10 Seeds); `dungeon-level-ladder-analyse.md` | Clear mit Stufen-Ausrüstung, härtester Inhalt der Stufe (Leitplanke 2) | Envelope (Passiv-Wahl) |
| `crypt_depths` | 75 | `chronicle_10` | `dg_skeleton_nekro` | wie oben; `chronicle-boss-chapters.test.ts` (nur ID-Logik) | wie oben | Envelope |
| `wildwood_hunt` | 82 | `chronicle_12` | `forest_bear` | wie oben | wie oben | Envelope |
| `highland_aerie` | 90 | `chronicle_16` | `roc_storm` | wie oben | wie oben | Envelope |
| `wyvern_lair` | 95 | `chronicle_17` | `roc_void` | wie oben | wie oben | Envelope |
| `idol_sanctum` | 95 | `chronicle_18` | `last_idol` | `monster-threat-spec.md` §8; `idol-sanctum-clear.test.ts` | BiS-Block-Tank: 5 Kills / 0 Tode, TTK 3–6 min | Schutz |
| `behind_the_throne` | 95 | `chronicle_19` | `drazhan` | `balance-drazhan-audit.md` (VA-Empfehlung) | Realistischer Boden: Sieg 81–94 %, TTK 7–10 min (Nahkampf 90 %, Fernkampf 81 %, Magie 94 %) | **ohne** (Boden), Schutz (BiS) |
| `expunged_chapel` | 99 | `chronicle_26` | `the_expunger` | `1.3.0-balance-encounter.md` §2 | Craft-Boden Nahkampf 9/10, Magie 8/10; Höchstausrüstung 5/5 | **ohne** (craft), Schutz auf Platz 2 (hybrid) |

Risiko nach P7: niedrig bis mittel. Die Werte waren ohne Schadens-Begleiter kalibriert. Seither haben sich aber
Rüstungs-Trinität 2.5, Ward-Regeln W1–W4 und die Regen-Werte geändert, darum wird alles einmal nachgemessen (M3). Live
lag der Anteil bei L99-Bossen bei 46–62 %. Mit P7 fühlen sich `last_idol` und `drazhan` deshalb etwa 1,5- bis 2-mal
länger an als live, kalibriert sind sie aber auf genau diesen Zustand.

### 1.3 Elite-/Weltspawns und Champions

| Feld | Inhalt |
|---|---|
| Inhalt | 29 Elite-Varianten (`elite_*`, inkl. Uniques), Champions der Götzenhalle (`elite_idol_warden`, `elite_idol_wraith`, Hohlschleier), Rudeljagd (`elites-hunt-pack.test.ts`) |
| Kalibrier-Quelle | `elite-balance-spec.md` §0 (22.07., **ohne Sim**), `elite-spawns-concept.md`, `1.3.0-balance-encounter.md` §5 (Champions, Sim hybrid/craft); Tests `elite-content-integrity.test.ts`, `elites.test.ts` |
| Zielgröße | Elite-EHP 1,5–3× Zonenboss-EHP in Zonen bis L99 (TTK 1–3 min), 0,9–1,4× ab L100; Schaden/Intervall ≤ 1,35× Boss |
| Begleiter in der Messung | analytisch (Spec); Champions: Schutz auf Platz 2 (hybrid) bzw. ohne (craft) |
| Risiko nach P7 | mittel. Live-Anteil Elite L99 46–62 %, gefühlte TTK ×1,4–2. Spec-Ziel unberührt, aber nie per Sim bestätigt |

### 1.4 Zonen-Bosse und Weltgegner

| Feld | Inhalt |
|---|---|
| Inhalt | 21 Boss-Erfolge `ach_boss_*`: `bull_boss`, `goblin_warlock`, `ash_tyrant`, `rootling_treemonster`, `forest_warden`, `skeleton_nekro`, `dire_wolf`, `forest_bear`, `deep_kraken`, `frost_hexer`, `iron_revenant`, `roc_storm`, `roc_elder`, `scale_skarn`, `last_idol`, `goblin_warchief`, `charred_doomknight`, `void_titan`, `drazhan`, `the_expunger`, `abyssal_devourer`; dazu alle Welt-Trash-Gegner |
| Kalibrier-Quelle | `monster-threat-spec.md` (§4 Band-Fit, §8 Checks); Sim-Block in `pnpm test` (`sim.test.ts`, `tankyIssue`); `progression-band.test.ts`; `balance-envelope.test.ts` |
| Zielgröße | Threat-Klassen; Boss-TTK 30–60 s im Skill-Band; Sim-Block: keine 0-Kill-Zelle ohne Begründung |
| Begleiter in der Messung | Sim-Block **ohne** (ungerüstet, ohne Essen); Envelope nach Passiv-Wahl (siehe oben, `lifesteal` = `gorehound`) |
| Risiko nach P7 | niedrig. Der Sim-Block ändert sich durch P7 nicht. Die Envelope-Zeilen mit `lifesteal` werden leicht schwächer |

### 1.5 Slayer-Turm (Zone `slayer_tower`, Etagen 1–8)

| Feld | Inhalt |
|---|---|
| Kalibrier-Quelle | `slayer-tower-rework-balance.md` (17.07.), `slayer-turm-1.4.1.md` (25.10.), `1.3.0-balance-encounter.md` §3 (E6–8); Tests `tower-monsters.test.ts`, `slayer-tower-pool-1-4-1.test.ts` |
| Zielgröße | TTK = Welt-TTK-Kurve × 1,0 (E1 unter L15) bis 1,45 (E4/E5), 10 Sim-min je Zelle; E6–8 45–92 s je Kill, 0 Tode (hybrid); Elite 25–60 s |
| Begleiter in der Messung | **ohne** (1.4.1: Plattenset der Stufe, ohne Begleiter, Suffixe und Tränke) |
| Daran hängt | Erfolge `slayer_floor` 1–8 (Steam `THE_ABYSSAL_THRONE` = E5), `slayer_streak` 10/25 |
| Risiko nach P7 | niedrig |

### 1.6 Paragon-Turm (`paragon_tower`)

| Feld | Inhalt |
|---|---|
| Kurve (bleibt, E1c) | HP 900 · 1,12^(f−1), Schaden 70 · 1,055^(f−1), Genauigkeit 20 + 0,6 · (f−1); jede 5. Etage Boss (HP ×2, Schaden ×1,15); Einstiegsrampe k von 0,30 (E1) auf 1,00 (E20); `shared/src/index.ts` ab ~5420 |
| Kalibrier-Quelle | `balance-paragon-calibration.md` (Kapitel-20-Loadout „craft“, **ohne** Begleiter; BiS-Tank mit `carapace`: E20 100 %, E25 Bruch); `1.3.0-balance-encounter.md` §4 (E25 nur BiS-Hybrid, E30 schafft niemand); Tests `paragon-corridor.test.ts` (E1 todfrei, Median-TTK ≤ 36 s, E1→E5 ≥ 70 % je Stil / ≥ 80 % gesamt), `paragon.test.ts` (Ertrag wächst langsamer als Härte) |
| Zielgröße | Korridor E1–E5; E10 „spürbar fordernd“ (Tod 20–60 %); E15 Wand für das Loadout ohne Suffixe; Design-Wand E20–25 |
| Daran hängt | Meilenstein-Truhe (`content.paragon.chest`): Basis ab E5, Stufen ab E10, E20, E25, E50, E100. Erfolge `ach_paragon_floor_5/10/15/20/25/30/50/100` (Steam nur `PEAK_CONTENDER` = E20). Narben: 1 je 10 Etagen `paragon.best` je Durchgang, Deckel 10 (`PRESTIGE_PARAGON_FLOOR_STEP`/`_POINTS_CAP`, shared ~7648; Referenz in `1.3-prestige-balance.md`: „Paragon 30“ = 3 Narben). Kapitel 21 = E5 |
| Risiko nach P7 | **hoch für alles über E30** (Abschnitt 2). Live tragen Begleiter bis ~E399. Mit Variante A (B1, Median) liegt das Maximum bei E46 (Magie), E39 (Fernkampf) und E33 (Nahkampf) |

### 1.7 Chronik-Kapitel mit Kampfzielen

| Kapitel | Ziel | Kapitel | Ziel |
|---|---|---|---|
| 02 | Weidetiere ×15, `bull_boss`, `the_imp` | 14 | `reef_drowned`, `tide_siren`, `iron_revenant` |
| 03 | `the_imp` ×5 | 15 | `iron_revenant`, `frost_hexer`, Rocs |
| 04 | Goblins ×30 u. a. | 16 | Rocs ×25, `gravecliff_specter` ×8, `roc_storm` |
| 05 | `goblin_warchief` | 17 | `roc_storm` |
| 06/07 | `ash_tyrant` | 18 | `roc_void` |
| 08 | Wurzlinge ×30, `rootling_treemonster` | 19 | `last_idol` |
| 09 | `barrow_chanter` ×15, `forest_warden`, Skelette | 20 | `drazhan` |
| 10 | Skelette ×40 u. a. | 21 | Paragon E5 |
| 11 | Dungeon `crypt_depths` | 22 | `idol_husk`, `skarn_whelp`, `idol_priest` |
| 12 | Wölfe/Hirsche | 23/24 | `prayer_eater` ×15 |
| 13 | `dire_wolf` ×3, `forest_bear` | 25/26 | `wreath_bearer` ×15, `siege_idol` ×10 |
| | | 27 | Dungeon `expunged_chapel` |

Quelle: Ziele aus `content/src/index.ts` (`chronicle_*`). Kalibriert über Threat-Spec/Band-Fit, Drazhan-Audit und
1.3.0-Encounter, Begleiter in der Messung ohne oder Schutz. Risiko niedrig. Kapitel 19/20 folgen 1.2, Kapitel 21 folgt
1.6 (E5 ist nie gefährdet).

### 1.8 Erfolge mit Kampfzielen

`ach_boss_*` (21), Elite (`elite_kills` 1/10/100, `elite_variants` 29, `elite_uniques` 1/29, `ach_elite_idol_warden`),
`slayer_floor` 1–8, `slayer_streak` 10/25, `paragon_floor` 5–100, Raid (`raid_boss_kills` 5 Bosse × 3 Stufen,
`raid_clears` × 3, `ach_raid_mythic_uniques` 16; intern, kein Steam), `close_wins`, `ach_dungeons_distinct_*`.
Steam-gemappt mit Kampfbezug sind `ach_elite_first`, `ach_slayer_floor_5`, `ach_paragon_floor_20`,
`ach_elite_uniques_all` und `ach_elite_idol_warden` (`apps/client/src/main/steamAchievements.ts`). Alle fünf bleiben
erreichbar.

### 1.9 Hardmode (H1, SAVE 105)

Hardmode erbt 1.1–1.8. Die Konzeptziele stehen in `hardmode-konzept.md`:
- Hard-Gegner L fühlt sich an wie Normal-Gegner L+12.
- Die Paragon-Wand liegt etwa 10 Etagen früher.
- Der Heroisch-Raid ist mit Hardmode-BiS schaffbar.
- Ein Patt-Guard muss greifen.

Noch nichts davon ist gemessen. Gemessen wird erst nach P7 (M2, M7, M9), weil der live Begleiter-Anteil von 46–100 % in
langen Kämpfen jede Äquivalenz verfälscht.

---

## 2. Erfolge und Belohnungen, die mit fairen Begleitern unerreichbar würden

**Save-Kompatibilität (bindend).** Bereits freigeschaltete Erfolge sind per ID im Spielstand gespeichert und werden nie
entzogen. IDs werden nie umbenannt, auch wegen des Steam-Mappings. Erhaltene Beute, Truhen-Inhalte und Narben bleiben.
Der Paragon-Rekord `best` bleibt (E1c). Eine geänderte Schwelle wirkt nur auf künftige Freischaltungen. Ändert sich die
Schwelle, müssen Name und Beschreibung in allen 7 Sprachen nachziehen.

| Betroffen | Schwelle | Live | Nach P7 (B1, Variante A) | Vorschlag |
|---|---|---|---|---|
| `ach_paragon_floor_5` bis `_25` | E5–25 | erreichbar | erreichbar (BiS-Tank E20 sicher) | beibehalten |
| `ach_paragon_floor_30` | E30 | erreichbar | Median Magie 46 / Fernkampf 39 / Nahkampf 33, für Spitzen-Builds erreichbar | beibehalten (Rekordziel, legendär) |
| `ach_paragon_floor_50` | E50 | erreichbar | Median aller Stile darunter | **Nach M7 entscheiden.** Erreicht der beste Build eines Stils mit Schadens-Begleiter E50, bleibt der Wert. Sonst die Schwelle auf 40 senken (ID bleibt, Texte ×7) |
| `ach_paragon_floor_100` | E100 | erreichbar (Begleiter bis ~399) | unerreichbar (Boss-HP auf E100 ~134 Mio. gegen ~27 000 auf E25) | **A (empfohlen):** neue Leiter, `_50` → 40 und `_100` → 50 mit neuem Namen/Text ×7. **B:** unverändert als Rekord-Relikt, dann `hidden: true`. Achtung: Versteckte Erfolge zählen weiter in der Summe (`AchievementsPage.tsx` ~199), 100 % Abschluss wäre also unmöglich |
| Truhenstufe E50 (Drazhan-Godlies 0,6–1 %, Götzen-Ägide/-Mantel) | E50 | farmbar | unerreichbar | Beibehalten: laut Codex 17.10. „Prestige-Horizont, kein Farm-Pfad“. Wenn A gewählt wird: Stufe auf E40 vorziehen (Werte unverändert), damit Erfolg und Truhe dieselbe Sprosse haben |
| Truhenstufe E100 (5 Godlies je 4 %) | E100 | live ein **Drucker** für Spieler ≥ E100 | unerreichbar | beibehalten (Horizont); die Items fallen weiter bei Drazhan/Götze |
| Paragon-Narben | 1 je 10 Etagen, Deckel 10 | 10 je Durchgang möglich | realistisch 2–4 je Durchgang | Beibehalten: Design-Referenz `1.3-prestige-balance.md` ist „Paragon 30 = 3 Narben“. Patchnote-Hinweis: Spieler mit Schadens-Begleiter verlieren bis zu 6–8 Narben je Durchgang. Alternative (nicht empfohlen): Schritt 10 → 5 |
| Paragon-Checkpoint | – | Spieler stehen auf E50–399 | nächste Etage ist tödlich, danach Checkpoint 0 (Tod-Reset) | Keine Migration: Der Checkpoint ist Laufstand, kein Besitz, und `best` bleibt. P7 prüft, dass ein Offline-Lauf im Turm nach dem Tod sauber endet. Patchnote-Hinweis |
| Raid Mythisch (`raid_clears:mythic`, `raid_boss_kills:*:mythic`, `ach_raid_mythic_uniques`) | 1 / 16 | erreichbar | Nahkampf heute 0/12 | Schwelle nicht ändern. Die Raid-Nachkalibrierung (M2) muss Nahkampf reparieren; das ist Abnahmekriterium |
| Slayer, Elite, Zonen-Bosse, Kapitel | – | erreichbar | erreichbar (kalibriert ohne Begleiter) | beibehalten; Bestätigung in M4–M6 |

Steam ist nicht betroffen: Die einzigen Steam-Erfolge mit Turm-Bezug (`PEAK_CONTENDER` = E20,
`THE_ABYSSAL_THRONE` = Slayer E5) bleiben erreichbar.

---

## 3. Messplan nach P7

**Voraussetzung.** H1 und P7 sind integriert, Typecheck und `pnpm test` sind grün, und alle Läufe nutzen denselben
Commit. Den Messauftrag vergibt der Hauptagent. Jeder einzelne Lauf bleibt unter 10 min. Vor jedem Block läuft eine
Probe mit N = 2, danach wird der Job so geschnitten, dass er unter 8 min bleibt.

### 3.1 Harness (Wiederverwendung der B1-Methode)

Die Wegwerf-Datei `packages/engine/src/_b1-p7-<block>.test.ts` ist per `B1_P7=1` aktivierbar und wird nach dem Block
gelöscht. Sie folgt dem Muster von `raid-measure.test.ts`.

- **Builds:**
  - `buildBisCharacter(content, style, CL, target, { allBuffs: true })` mit `target` ∈ {damage, tank, hybrid}.
  - Dazu der Kapitel-20-Boden „craft“ aus `paragon-corridor.test.ts`.
  - Die Raid-Kits aus `raid-measure`/`raid-style-builds`/`raid-mage-builds` (Normal: BiS-2H, Heroisch: Raid-N,
    Mythisch: Raid-H).
- **Begleiter-Varianten:**
  - **P0** ohne (`companionPetId = null`, Platz 2 leer).
  - **P1** Schutz (`carapace`, Nahkampf zusätzlich `ironmaw` auf Platz 2).
  - **P2** bester Schadens-Begleiter des Stils laut M1.
  - **P2s** wie P2, aber mit entfernter Fähigkeit (Content-Klon ohne `combatAbility`). Daraus der Anteil
    1 − DPS(P2s)/DPS(P2).
  - Der Helfer `petScore` wählt nur nach Passiv, deshalb setzt der Harness die Begleiter selbst.
- **Takt:**
  - `startCombat` / `startDungeon` / `startRaid(s, c, "gobkharaz", diff)` / `startParagonFloor`.
  - Danach `step(s, c, true)` im 100-ms-Takt. Nicht `advance`, das war in B1 um Größenordnungen langsamer.
  - Raid-Neustartregeln wie 1.4.0: Normal 3 Gratis-Neustarts, Heroisch `raidAutoBuyRestart`, Mythisch Ende beim Tod.
- **Kennzahlen:**
  - Kills/h, Tode, TTK (Median, p90), Essen/h, Tränke, Begleiter-Anteil, Patt-Erkennung.
  - Raid: Minuten (Median, Spanne) und Abschlussquote.
  - Turm-Maximum durch **lineares Klettern** mit Heilpause, nicht per Binärsuche (B1-Lehre: Etagen sind wegen
    Boss-Etagen und Gegnerpool nicht monoton). Abbruch beim Tod, bei einem Patt oder bei 10 Sim-min auf einer Etage.
    Deckel 80 Etagen.
- **Hardmode:** über die H1-API (`runMode: "hard"`; die Feldnamen nach H1 prüfen).
  - Fallback ist ein Content-Klon mit HP ×1,8, Schaden ×1,5, Genauigkeit ×1,15 und mitskaliertem Ward.
  - Affixe sind pro Seed fest. Zusätzlich gibt es pro Affix eine Einzelzelle (M9).
- **Seeds:** Raid 1000+i (Normal/Heroisch/Mythisch, Muster `raid-measure`), Raid-Builds 2000+i, Zellen 7+i.
- **Ausgabe:** JSONL ins Scratchpad, Auswertung mit Node-Skript (Muster B1 `sumB`/`verB`). `ttk = Infinity` wird als
  `null` serialisiert, also `?? 1e9` setzen (B1-Fehler).
- **Bericht:** `design/1.5/balance-p7-nachmessung.md`. Die Hardmode-Teile kommen zusätzlich in
  `design/1.5/balance-hardmode.md` (Konzeptvorgabe).

### 3.2 Messblöcke

| Block | Szenarien | Builds / Begleiter | Zielwerte (Abnahme) | Jobs |
|---|---|---|---|---|
| **M1 Begleiter-Anteil** | B1-Raster: 12 Schadens-Begleiter × 3 Stile × CL 40/60/80/99 × Trash/Zonenboss/Elite/L99-Boss (Zellen mit TTK ≥ 8 s). Sonderzellen: Narbenfaust Rang 5, Stab mit `gutter` +50 % und `affix_wasting` T4 mit jedem DoT-Begleiter, `packLeader` mit 4 Teilen, `hemlock` gegen `gk_poison` (`creepingPlague`), `charnel` (Heilung), Tank-Build | damage, tank; P2 gegen P2s | Mittel 15–25 %; kein Szenario-Mittel > 35 %; Zelle ≤ 45 % (Tank ≤ 34 %, E1c); `hemlock` ≤ 45 %; `charnel` heilt ≤ live (3,5 % max. LP je Auslösung) | 4 (je CL) + 1 Sonder |
| **M2 Raid** | 3 Stile × Normal/Heroisch/Mythisch × N = 10. Magie mit 5 Builds aus `raid-mage-builds` (1, 2, 6, 8 + 1 Ward-Build), Nahkampf und Fernkampf je 3 aus `raid-style-builds` | Normal-Kit / Raid-N / Raid-H; P1 und P2 | **P1 (ohne Schadens-Begleiter), §15-Stand:** Normal 13–35 min, 10/10 (mit Gratis-Neustarts); Heroisch 24–60 min, ≥ 9/10; Mythisch mit Raid-H ≤ 45 min, ≥ 8/10, je Stil. Stil-Abstand im Median ≤ 15 %. P2 höchstens ~30 % schneller als P1. **Hardmode:** Heroisch-hard mit Hardmode-BiS (Raid-H + Max-Suffixe ilvl 100 + T-III-Runen) ≥ 8/10 in ≤ 60 min; Mythisch-hard ohne Untergrenze, aber kein Stil mit 0/10 durch Patt | 9 + 2 hard |
| **M3 Dungeons** | 8 Dungeons × 3 Stile × N = 10 | Stufen-Loadout bzw. craft (L95+), hybrid; P0 und P2 | Drazhan-Boden: Sieg 81–94 %, TTK 7–10 min; `last_idol` mit BiS-Tank 0 Tode und TTK 3–6 min, craft schafft ihn; Kapelle craft ≥ 8/10; untere Dungeons 10/10 mit Stufen-Ausrüstung. **Hardmode:** Hard-Dungeon L ≈ Normal-Dungeon der Stufe L+12 (TTK und Zufluss ±20 %) | 8 + 3 hard |
| **M4 Elite** | 29 Varianten + Champions der Halle × 3 Stile, 10 Sim-min je Zelle | Zonen-Farm-Build (craft der Zone); P0 und P2 | TTK 1–3 min (≤ L99) bzw. 0,9–1,4× Boss (L100+); 0 Tode mit Farm-Build | 2 |
| **M5 Zonen-Bosse/Welt** | Sim-Block `pnpm test` (unverändert erwartet) + 21 `ach_boss`-Gegner × 3 Stile | Zonen-Build; P0 und P2 | Boss-TTK 30–60 s im Skill-Band; keine 0-Kill-Zelle ohne Begründung; Sim-Block identisch zu vor P7 | 1 + 1 |
| **M6 Slayer-Turm** | E1–8 × 3 Stile, Harness 1.4.1 (Platte der Stufe, Auto-Essen 2, 10 Sim-min) | P0 und P2 | TTK-Faktor 1,0–1,45 × Welt-Kurve; 0 Tode; E6–8 45–92 s je Kill | 1 |
| **M7 Paragon** | Klettern ab E1, 5 Seeds | craft, BiS-Tank, BiS-Hybrid, BiS-Damage × 3 Stile; P0, P1, P2 | `paragon-corridor.test.ts` grün; craft: E10 Tod 20–60 %, E15 Wand; BiS-Tank P1: E20 sicher, Wand E20–25; P2-Maximum im Median ≤ ~E45, kein Stil > E55, Nahkampf nicht > 15 Etagen hinter Magie. Liefert die Entscheidung zu `_50`/`_100` (Abschnitt 2). **Hardmode:** Wand ~10 Etagen früher | 3 + 1 hard |
| **M8 Regen/One-Shot** | Zellen aus `balance-regen.md` mit P7- und Regen-Werten; Magier mit max.-LP-Tonika gegen L99-Boss | wie `balance-regen.md` | Essen/h gegenüber `balance-regen.md` ±15 %; One-Shot-Deckel: mehr max. LP darf nicht mehr LP-Schaden bedeuten | 1 |
| **M9 Hardmode-Affixe** | je Affix (Vampirisch, Regenerierend, Gepanzert, Flink, Rasend, Wuchtig, Brennend/Giftig/Frostig, Verhüllt, Unbeirrbar) ein Referenzgegner L60 und L99 × 3 Stile | Zonen-Build; P0 und P2 | L+12-Äquivalenz ±20 %; kein Patt (Regenerierend 1 %/s, Verhüllt, Vampirisch gegen den schwächsten Stil); Unbeirrbar senkt den Anteil von DoT-Begleitern, aber keine 0-Kill-Zelle | 2 |

Reihenfolge: M1 → M2 → M7 → M3 → M4/M5/M6 → M8/M9. Etwa 30 Jobs von je unter 10 min. Verfehlt M2 die Ziele, gelten
diese Hebel in dieser Reihenfolge:
1. Nahkampf-Ursache je Raum klären (Phasen von Ushka/Rakkzul, Platte gegen `RAID_DAMAGE_SCALE`).
2. Gegnerschaden raumweise statt global anpassen.
3. `RAID_HP_SCALE` nur als letzter Hebel, weil er alle Stile trifft.

---

## 4. Weitere Begleiter-Baustellen für P7

### 4.1 Engine/Shared

| # | Ort | Befund | Vorschlag | Prio |
|---|---|---|---|---|
| E1 | `shared/src/index.ts` ~3270–3285 (`PET_PCT_HP_CAP_PER_MAX_HIT`, `petPctHpBase`, `PET_PCT_DAMAGE_KINDS`); `combat.ts` ~3653, 3677, 3762 (Marker 1.4.2.3) | Basis Prozent-LP mit 150×-Deckel | Basis H (Variante A); Helfer und Deckel entfernen; `PET_PCT_DAMAGE_KINDS` umbenennen und umdeuten („skaliert mit deinem Treffer“) | P0 |
| E2 | `PET_ABILITY_CAP` (Klemme `pets.ts` ~217) | Deckel schneiden die Koeffizienten ab | neu fassen (`balance-pets.md` §8.3) | P0 |
| E3 | `combat.ts` `case "lifestealBurst"` | Heilung = `maxHp × value` würde mit 0,36 auf 36 % je 5 s springen | eigenes Feld für die Heilung, live 0,035 (nachgetragen in `balance-pets.md` §8.2) | **P0, neu** |
| E4 | `enemyDotCtx` (`dotMult` = gutter × `talentDmgMult`) | Narbenfaust wirkt doppelt auf Begleiter-DoTs, weil H sie schon enthält | für Begleiter-DoTs `talentDmgMult` weglassen; dazu braucht der DoT eine Quellen-Markierung | P0 |
| E5 | dieselbe Stelle, `gutter` (`affix_wasting` T4 +35 %, Stäbe +50 %) | verstärkt Begleiter-DoTs zusätzlich | Entscheid nach M1-Sonderzelle: lassen, wenn Zelle ≤ 45 %; sonst Begleiter-DoTs ausnehmen | P1 |
| E6 | `hemlock` × `gk_poison` `creepingPlague` (bis 7 Stapel) | Ausreißer bis 70 % Anteil, auch ein kleinerer Koeffizient hilft nicht (B1) | Gift vom Begleiter zählt nicht für Seuchen-Stapel, oder eigener Stapeldeckel | P0 |
| E7 | `firePetAbility`: `guaranteedCrit`/`armorPierceHit` | mechanisch identisch mit `burstDamage`; Begleiter-Treffer ignorieren Rüstung ohnehin | Identität geben: Krit mit `min(critDamage, 2,5)` und entsprechend kleinerem Koeffizienten. Pierce nur sinnvoll, wenn normale Begleiter-Treffer Rüstung beachten; das ist optional, weil E1c Tanks bei 28–34 % hinnimmt. Sonst Texte anpassen (4.2 T1) | P1 |
| E8 | `currentHpStrike` (~3762) | Formel auf aktuelle LP | Koeffizient × H × (aktuelle LP / max. LP) | P0 |
| E9 | `statusPreview.ts` ~115 (`enemyDotCtx` mit Begleiter-Art) | Vorschauzahlen hängen an der alten Formel | auf die H-Basis und E4 nachziehen | P1 |
| E10 | `onHitStatus` in der Schadensliste | kein Begleiter nutzt die Art | Liste bereinigen oder Kommentar | P2 |
| E11 | One-Shot-Deckel 0,5 × max. LP vor Ward-Abzug | mehr max. LP macht Magier verwundbarer (`balance-regen.md`) | prüfen (E1c), nur bei eindeutigem Fehler beheben; Abnahme M8 | P1 |
| E12 | `packLeader` (`wolffang_spear`, `beastcaller_totem`, `pelt_mantle`, `alphas_heart_ring`, Timer +25 %) | Ausrüstung verstärkt Begleiter | behalten, in M1 messen | P2 |
| E13 | `styleDamage` (`ironmaw`), Echo-Passive | erhöhen H minimal (≤ +3 %) | hinnehmen, dokumentieren | P2 |
| E14 | Immunitäten: Gift-Begleiter gegen Untote/Geister/Leere/Götzen, `gorehound` gegen blutungsimmune Gegner, `slagfiend`/`pyreling` gegen `ash_tyrant` | Anteil 0 % | kein Engine-Eingriff; Hinweis in der UI (4.2 T6) | P2 |
| E15 | Tests: `pet-pct-cap.test.ts` (untracked, 1.4.2.3), `pet-rework.test.ts`, `pet-combat.test.ts`, `pet-effects-applied.test.ts` | prüfen Prozent-LP-Logik | ersetzen durch Tests für Variante A: Koeffizient × H je Art, Deckel, `charnel`-Heilung getrennt, keine doppelte Narbenfaust, `hemlock`-Stapel | P0 |
| E16 | `balance-envelope-helpers.ts` `petScore` | kennt nur Passive; Schadens-Begleiter nie im Envelope | optional ein Parameter „Begleiter erzwingen“ (sonst setzt der Harness ihn selbst) | P2 |
| E17 | 1.4.2.3-Paket (gepackt, ohne GO) | bringt Deckel und Text `pet.ability.pctCap` | laut Plan nicht ausliefern; sicherstellen, dass nichts davon in 1.5 bleibt | P1 |

### 4.2 Texte, Tooltips, Anzeige (alle 7 Sprachen)

| # | Ort | Befund | Vorschlag |
|---|---|---|---|
| T1 | `translations.ts` + Locales: `pet.ability.burstDamage`, `delayedDot`, `guaranteedCrit`, `lifestealBurst`, `armorPierceHit`, `multiHit`, `currentHpStrike`, `crippleStrike`, `cripplingPoison`, `emberBrand`, `emberDetonate`, `executeBleed` | sagen „{pct} % seiner max. LP“; das sind 12 Schlüssel × 7 Sprachen = 84 Texte. `armorPierceHit` verspricht „ignoriert Rüstung“, das gilt aber für alle. `guaranteedCrit` verspricht einen Krit, den die Engine nicht rechnet | Neu formulieren als „× dein durchschnittlicher Treffer“, möglichst mit der Live-Zahl („≈ 340 Schaden“) aus den aktuellen Werten. Den `lifestealBurst`-Heilteil getrennt nennen. Texte zu Krit und Pierce an E7 angleichen |
| T2 | `pet.ability.pctCap` ×7; `util/petText.ts` ~101–104 (Zweig `capped`) | Deckeltext entfällt | Schlüssel und Zweig entfernen |
| T3 | Begleiter-Karte, Galerie, Kampfseiten-Chips (alle über `abilityText`/`abilityBody`) | Prozentzahlen mit `scale` | auf die neue Bedeutung prüfen, keine „%“-Einheit mehr bei Treffer-Koeffizienten |
| T4 | Talenttexte `prestige.damage` (Narbenfaust), `petEcho`, `slayer.tracking`/`trail`/`collar`, `weaponEffect.packLeader` | inhaltlich korrekt: Echo und Halsband wirken nur als Fertigkeits-Effekt, Narbenfaust wirkt nach E4 einmal | keine Änderung; nach P7 gegenlesen |
| T5 | Neuverteilungs-Gutschein (E1b) | Hinweis fehlt noch | Muster PrestigeRespecRibbon/RespecNotice, 7 Sprachen |
| T6 | Immunitäten (E14) | Spieler sieht nicht, dass sein Begleiter wirkungslos ist | kleiner Hinweis auf Kampf-Chip oder Begleiter-Karte gegen immune Gegner (Vorschlag, nicht Pflicht) |
| T7 | Patchnotes `patchnotes/<version>/` (7 Dateien) | – | Begleiter-Umbau; Turm-Rekord bleibt; Checkpoint und Tod; weniger Turm-Narben; Raid-Nachkalibrierung; gegebenenfalls neue Paragon-Erfolgsleiter; Gutschein |
| T8 | Erfolgstexte `ach_paragon_floor_50/100` | nur bei Variante A aus Abschnitt 2 | Name und Text ×7 |
| T9 | P1b Spur-Warnung | fertig, betrifft keinen Schaden | nur gegenlesen |

### 4.3 Kommentare und Doku

| # | Ort | Vorschlag |
|---|---|---|
| D1 | `content/src/index.ts` ~20573 („DoT-Kinds: value = Bruch enemy.maxHp PRO SEKUNDE“), `shared/src/index.ts` ~3027 (`value`-Semantik) | auf „Koeffizient × H“ umschreiben (`codex:`/`claude:`-Marker) |
| D2 | `design/1.3.0-begleiter-werte.md` (Band 1,8–2,2 % max. LP/s), `pet-active-abilities.md`, `pet-redesign-spec.md`, `pet-redesign-effects.md` | Kopfnotiz „Schadenswerte überholt durch 1.5 Variante A, siehe `design/1.5/balance-pets.md`“ |
| D3 | `shared` `PARAGON_MAX_FLOOR`-Kommentar („BiS-99 bricht bei ~28–38“) | stimmt nach P7 wieder; nach M7 mit den Messwerten bestätigen |

---

## 5. Offene Punkte für den Hauptagenten/Chef

1. Zielwerte M2: Ich nehme den §15/§16-Stand als „1.4.0-Zielzeiten“ (Normal 13–35, Heroisch 24–60, Mythisch Raid-H
   ≤ 45 min bei ≥ 80 %). Gemeint sein könnten auch die ursprünglichen Bänder 42–70 min aus §11. Die waren aber vor dem
   Chef-Wunsch „kürzere Kämpfe“ und gelten seit §15 nicht mehr.
2. Paragon-Erfolge 50/100: Variante A (neue Leiter) oder B (Relikt) aus Abschnitt 2, endgültig nach M7.
3. E7 (Identität für Krit und Pierce) und E5 (`gutter`): Produktentscheid, kein reiner Zahlenwert.
