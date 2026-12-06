# Hardmode — Konzept 1.5

claude:2026-12-05T09:20:00+01:00 · Grundlage: Chef 05.12. (Auswahl 2 + 8 + Variante von 9, „Hauptfokus schwerere Gegner“,
„kümmere dich um den Rest“). Offene Detailfragen sind hier als **Vorgabe** entschieden und können vom Chef jederzeit
geändert werden. Zahlen mit (S) werden per Simulation kalibriert, bevor sie ausgeliefert werden.

## 1. Modus je Durchgang
- Zwei Felder je Durchgang: `runMode: "normal" | "hard"` und `ashbound: boolean` („Aschegebunden“, Tod = Aschesturz).
- Gewählt bei der **Charaktererstellung** und **nach jedem Aschesturz** (auch nach einem erzwungenen) für den nächsten Durchgang.
  Wer normal angefangen hat, kann beim nächsten Aschesturz in den Hardmode wechseln und umgekehrt.
- Mitten im Durchgang ist kein Wechsel möglich.
- Bestehende Spielstände: `normal`, nicht aschegebunden (Migration, nichts ändert sich für sie).
- Die Aschegebunden-Regel ist in beiden Modi wählbar (Vorgabe).

## 2. Hardmode: schwerere Gegner
**Grundskalierung** für alle Kampfgegner (Zonen, Elite, Slayer, Dungeons, Raids, Paragon-Turm), angewendet wie die
bestehenden synthetischen Varianten (`eliteScaledMonster`, `paragonScaledMonster`), nie im Content dupliziert:
LP ×1,6, Schaden ×1,35, Treffsicherheit ×1,15 (kalibriert, `design/1.5/balance-hardmode.md`; Start war 1,8/1,5). Ward-Kapazität
skaliert mit den LP. **Raids** eigene Skalierung LP ×1,4, Schaden ×1,25; Raid-Bosse höchstens eine Eigenschaft. (claude:2026-12-05T14:15:33+01:00)
Raid-Raum-Bosse würfeln **nie Regenerierend oder Vampirisch** (die Eigenschaft kommt aus den übrigen Zeilen; Raid-Wellen
unverändert). Grund: alle 30 Raid-Patts der Abschlussmessung saßen an einem Raum-Boss mit Erhaltung
(`design/1.5/balance-endstand-hard.md` § 4.3, § 4.4 Variante H, § 9 E-F2-1 Option d). (claude:2026-12-05T16:18:49+01:00)

**Eigenschaften (Affixe)** aus vorhandenen Kampfmechaniken (keine neue Kampfregel nötig):

| Eigenschaft | Mechanik (vorhanden) | Wirkung (Start, S) |
|---|---|---|
| Vampirisch | `healPerHitPct` (Bossphasen) | heilt 0,3 % max. LP je Treffer (kalibriert: Start 3 %, H2 1 %, F2 0,3 %) |
| Regenerierend | `regen` | 0,1 % max. LP pro Sekunde (kalibriert: Start 1 %, H1 0,3 %, F2 0,1 %) |
| Gepanzert | `defense` | Rüstung ×1,6 |
| Flink | `evasion`, `attackIntervalMs` | Ausweichen ×1,4, Takt ×0,85 |
| Rasend | `enrage` | unter 50 % LP Schaden ×1,5 |
| Wuchtig | `everyNth` | jeder 4. Schlag ×2,5 |
| Brennend / Giftig / Frostig | `inflict` | Status bei Treffer (Stärke nach Gegnerstufe) |
| Verhüllt | `wardShieldPct` | Ward-Schild 25 % max. LP zu Kampfbeginn |
| Unbeirrbar | `resist` | immun gegen 2 Statusarten des Spielers |

- Wurf deterministisch beim Kampfbeginn aus dem serialisierten RNG, **nur im Hardmode** (Normalmodus bleibt bit-gleich).
- Häufigkeit (S): normale Gegner 35 % eine Eigenschaft; ab Gegnerstufe 90 zusätzlich 15 % eine zweite; Elite, Dungeon- und
  Raid-Bosse immer eine (ab Stufe 150 zwei); Paragon-Turm jede Etage eine, jede 10. Etage zwei.
  Raid-Raum-Bosse abweichend genau eine, nie Erhaltung (s. oben). (claude:2026-12-05T16:18:49+01:00)
- Erhaltung gedrittelt (claude:2026-12-05T16:18:49+01:00, `balance-endstand-hard.md` § 1.2/§ 4.3/§ 9 E-F2-1 Option d): prozentuale
  Erhaltung kippt ab etwa 5 min Kampfdauer in ein Patt (Raid-Bosse; Nahkampf im Endgame: 14 Lücken in der Wächter-Nachbildung
  je Stil, alle mit Erhaltung). Mit 0,1 %/s und 0,3 % je Treffer schließen sich die Nahkampf-Lücken; der Wächter prüft die schlimmsten Fälle
  (`highland_wyvern` mit Regenerierend, `skarn_whelp` mit Erhaltung + Element) gezielt gegen die Nahkampf-Helden.
- Ausschlüsse: keine doppelte Eigenschaft; „Verhüllt“ nicht auf Gegnern, die schon Ward tragen; „Unbeirrbar“ nur
  Statusarten, gegen die der Gegner nicht schon immun ist. **Ergänzt 05.12. nach H1-Wächtertest** (16 unschlagbare
  Paare auf 7 Gegnern): höchstens eine Erhaltungs-Eigenschaft aus {Vampirisch, Regenerierend}; Flink nie mit Vampirisch
  und nie mit Regenerierend (Kalibrierung, Wächter danach 0 Lücken).
  Technisch (H1): Gepanzert nur bei Rüstung > 0; Rasend nicht bei eigener Wut/Bossphasen; Wuchtig nicht, wenn eine Phase
  schon „jeder n-te“ hat; Element nicht die Statusart, die der Gegner selbst zufügt. Zweite Eigenschaft bedingt
  (35 % × 15 %). Element-Stärke 1 + 0,015 × Gegnerstufe, Chance 30 %, Dauer 6 s / 5 s (S).
  **Release-Blocker:** `KNOWN_CALIBRATION_GAPS` im Wächtertest muss leer sein und bleiben (Stand: leer).
- Anzeige: Eigenschafts-Chips am Gegner mit Tooltip (Optik wie die neuen Status-Tooltips), kein Namenspräfix
  (Grammatik in 7 Sprachen). Auch in Auswahlkarte/Bestiarium ein Hinweis „Hardmode: Gegner stärker, Eigenschaften möglich“.

## 3. Hardmode: Belohnung
- Seltene Drops: Chance ×1,5 für Beute-Würfe mit Grundchance ≤ 5 % (S); häufige Drops unverändert (keine Material-Flut).
  Gilt auch für Elite-Uniques. Begleiter-Drops unverändert (Chef: Begleiter kein Thema dieses Features).
- Narben: ×1,25 auf den Aschesturz eines Hardmode-Durchgangs (S).
- XP und Gold: feste Werte unverändert (XP je Kill folgt wie überall dem verursachten Schaden, pro Spielzeit ähnlich).
- Die Beute-Anzeige (P3) zeigt im Hardmode die erhöhte Chance.

## 4. Aschegebunden (optional)
- Jeder Tod beendet den Durchgang: Zonen, Dungeon, Raid, Paragon-Turm, auch beim Offline-Nachholen.
- **Erzwungener Aschesturz** mit dem aktuellen Stand: Voraussetzungen (4×99, Kapitel 21) entfallen; Narben = aktuelle
  Vorschau (einmalige Quellen bleiben einmalig, Hardmode-Bonus gilt). Erbstücke und Truhe wählbar wie sonst. Darüber
  hinaus geht nichts verloren.
- Ablauf: Tod → Engine setzt `prestige.forced` (Gegner, Ort) und friert jeden Fortschritt ein (Tick tut nichts mehr außer
  Zeit) → nicht wegklickbarer Bildschirm: Rückblick auf den Durchgang, Narben, Erbstücke/Truhe, Moduswahl für den
  nächsten Durchgang → `ascend` im erzwungenen Pfad.
- Offline: Das Nachholen endet im Moment des Todes; der Bericht zeigt ihn, danach der erzwungene Bildschirm.
- Warnungen (7 Sprachen): beim Einschalten von „Turm automatisch weiter“, beim Betreten von Raid und Turm, im Kampf ein
  kleines Abzeichen.
- **Kein Narben-Farmen (05.12., H1-Befund):** Ein erzwungener Sturz VOR erfüllter Freischaltung (4×99 + Kapitel 21)
  zahlt keine Basis-Narben und keine trivial erreichbaren Quellen, nur echte Fortschritts-Quellen; er zählt nicht für
  „Zeichen der Asche“ und nicht für sturzzahl-gebundene Freischaltungen. Nach der Freischaltung ist ein erzwungener
  Sturz einem regulären gleich. Raid-Patt und Raid-Kampf beim Laden zählen nicht als Tod.
- Bekannt und akzeptiert: Wer das Spiel hart beendet, bevor ein Tod gespeichert ist, kann ihn umgehen. Ohne Rangliste
  gibt es dafür keinen Anreiz zum Gegensteuern.

## 5. Moduswahl-Bildschirm
- Vollbild nach jedem Aschesturz und in der Charaktererstellung: zwei große Tafeln **Normal** (Stahl/Pergament, ruhig) und
  **Hardmode** (Glut, Schwarz-Rot, Risse) mit Regeln und Belohnungen, Hover-/Auswahl-Animation (fxLevel und
  reduced-motion beachtet), darunter die Aschegebunden-Checkbox mit klarer Warnung, Bestätigen über `.btn-iron`.
- Erst mit vorhandenen Bildern (Altar-Szene, Raid-Kulissen, Texturen) bauen; eigene Tafelbilder erst am Ende bei
  Codex bestellen (Regel „Assets zum Schluss“).
- Laufender Modus sichtbar: Abzeichen an Charakterbogen und Kopfleiste; die Aschesturz-Historie speichert je Durchgang
  Modus, Aschegebunden und „durch Tod beendet“.

## 6. Spielstand
- SAVE 105: `prestige.runMode`, `prestige.ashbound`, `prestige.forced?`, Historien-Felder je Durchgang.
  Migration (Vorgabe normal/false), Sanitize, Vault-Fixture v105, Kompatibilitätstests.
- Begleiter-Erstattung (P7) folgt danach mit eigener Version (106).

## 7. Kalibrierung (vor Auslieferung, Simulation)
- Ziel: Ein Hardmode-Gegner der Stufe L fühlt sich bei BiS etwa an wie ein normaler Gegner der Stufe L+12
  (Killzeit, erlittener Schaden).
- Paragon-Wand im Hardmode etwa 10 Etagen früher als normal; Raids heroisch mit Hardmode-BiS schaffbar.
- Kein Gegner darf durch Eigenschaften unbesiegbar werden (z. B. Regeneration + Verhüllt gegen schwache Builds):
  Guard-Test über alle Zonen mit Patt-Erkennung.
- Messbericht `design/1.5/balance-hardmode.md`.

## 8. Nicht Teil von 1.5 (Chef abgelehnt)
Gold-/Wundenstrafe, Boss-Wutgrenze, Selbstversorger-Shop, Farm-Sperre, knappere Heilung, Ruhm-Paket, permanenter Tod,
Rangliste.
