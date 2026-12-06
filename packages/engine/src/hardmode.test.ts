import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import type { ContentDB, GameState, HardAffixRoll, MonsterDef } from "@hearthforge/shared";
import {
  HARDMODE_ACCURACY_MULT,
  HARDMODE_DAMAGE_MULT,
  HARDMODE_HP_MULT,
  HARDMODE_RAID_DAMAGE_MULT, // claude:2026-12-05T12:21:27+01:00 — H5/H6
  HARDMODE_RAID_HP_MULT,
  HARD_AFFIX_EXCLUSIVE_PAIRS,
  HARD_AFFIX_IDS,
  HARD_AFFIX_INFLICT_TYPE,
  HARD_AFFIX_RAID_BOSS_COUNT,
  PARAGON_DUNGEON_ID,
  TICK_MS,
  defaultRaidState, // claude:2026-12-05T12:21:27+01:00 — Normalmodus-Raid-Gegenprobe
} from "@hearthforge/shared";
import {
  advance,
  applyHardAffixStats,
  beginDungeonRun,
  beginHardEncounter,
  combatStep,
  computeStats,
  createGame,
  describeHardAffixes,
  effectiveCombatMonster,
  hardAffixVeiledShield,
  hardmodeDropChance,
  hardmodeDropMult,
  hardmodeMonsterPreview,
  hardmodeScaledMonster,
  isHardmode,
  raidCombatMonster, // claude:2026-12-05T12:21:27+01:00 — H6
  rollHardAffixes,
  startCombat,
  startEliteCombat,
  startParagonFloor,
  startRaid,
  stopCombat,
  xpForLevel,
} from "./index";
import { createRng } from "./rng";
import type { HardScaleScope } from "./hardmode"; // claude:2026-12-05T12:21:27+01:00 — H6
import { buildBisCharacter } from "./balance-envelope-helpers";
import { grantAllZones } from "./test-helpers";

// claude:2026-12-05T09:57:17+01:00 — Update 1.5 Hardmode (H1, design/1.5/hardmode-konzept.md §§ 1–3): Normalmodus bit-gleich,
// Grundskalierung je Gegnerart, Eigenschaften (Wurf, Ausschlüsse, Wirkung), Unschlagbar-Wächter, Beute-Faktor ≤ 5 %.

const MIN = 60_000;

function hero(lvl = 50, seed = 20261205): GameState {
  const s = createGame({ name: "Ref", createdAt: 1_760_000_000_000 }, content, seed);
  grantAllZones(s, content);
  for (const id of ["attack", "power", "defence", "vitality"]) s.skills[id] = { xp: xpForLevel(lvl) };
  s.character.equipment.mainhand = "rusty_sword";
  s.character.hp = computeStats(s, content).maxHp;
  return s;
}

function bis(style: "melee" | "ranged" | "magic", target: "damage" | "tank" = "damage", allBuffs = false): GameState {
  const s = buildBisCharacter(content, style, 99, target, { excludeRaid: true, allBuffs }).state;
  s.inventory.slots[0] = { itemId: "cooked_idolscale", qty: 1000 };
  s.character.food = "cooked_idolscale";
  s.character.autoEatTier = 3;
  return s;
}

function hard(s: GameState): GameState {
  s.prestige.runMode = "hard";
  return s;
}

/** Derselbe Kampf im Normalmodus (ohne Eigenschaften): Bezugsgröße für die Skalierung jeder Gegnerart. */
function normalTwin(s: GameState): MonsterDef {
  const t = structuredClone(s);
  t.prestige.runMode = "normal";
  delete t.combat.hardAffixes;
  return effectiveCombatMonster(t, content)!;
}

// claude:2026-12-05T12:21:27+01:00 — H6: im Raid gelten HARDMODE_RAID_HP_MULT/HARDMODE_RAID_DAMAGE_MULT (Treffsicherheit wie global).
function expectScaled(s: GameState, scope: HardScaleScope = "default"): void {
  const hpMult = scope === "raid" ? HARDMODE_RAID_HP_MULT : HARDMODE_HP_MULT;
  const dmgMult = scope === "raid" ? HARDMODE_RAID_DAMAGE_MULT : HARDMODE_DAMAGE_MULT;
  const n = normalTwin(s);
  const h = effectiveCombatMonster(s, content)!;
  expect(h.maxHp).toBe(Math.max(1, Math.round(n.maxHp * hpMult)));
  expect(h.damage).toBeCloseTo(n.damage * dmgMult, 9);
  expect(h.accuracy).toBeCloseTo(n.accuracy * HARDMODE_ACCURACY_MULT, 9);
  if (n.wardCapacity) expect(h.wardCapacity).toBe(Math.round(n.wardCapacity * hpMult));
}

describe("Normalmodus bit-gleich", () => {
  // Referenzlauf: die Werte wurden am 2026-12-05 per Differenzlauf gegen die Engine VOR dem Hardmode bestätigt (identischer Endstand in
  // Zonen-Kämpfen aller drei Stile × 14 Gegner, Dungeons, Raid, Elite, Turm, Prestige-Vorschau). Verschiebt eine bewusste Kampf-/Content-
  // Änderung sie, nach Prüfung neu pinnen; eine Hardmode-Änderung darf sie nie bewegen.
  it("Referenzlauf goblin (mit Tod) und chicken: RNG-Folge und Kampfergebnis gepinnt", () => {
    const pins = {
      goblin: { rng: 3596722734, kills: 8, deaths: 1, enemyHp: 8 },
      chicken: { rng: 1620809819, kills: 1642, deaths: 0, enemyHp: 3 },
    } as const;
    for (const [mid, pin] of Object.entries(pins)) {
      const s = hero();
      expect(startCombat(s, content, mid)).toBe(true);
      advance(s, content, 15 * MIN);
      advance(s, content, 120 * MIN, { offline: true });
      expect({ rng: s.rng.state, kills: s.stats.kills, deaths: s.stats.deaths, enemyHp: s.combat.enemyHp }).toEqual(pin);
      expect(s.combat.hardAffixes).toBeUndefined();
    }
  });

  it("Alt-Form ohne Modusfelder rechnet exakt wie runMode normal", () => {
    const a = hero();
    const b = structuredClone(a);
    delete (b.prestige as Partial<GameState["prestige"]>).runMode;
    delete (b.prestige as Partial<GameState["prestige"]>).ashbound;
    for (const s of [a, b]) {
      startCombat(s, content, "goblin");
      advance(s, content, 30 * MIN);
    }
    delete (a.prestige as Partial<GameState["prestige"]>).runMode;
    delete (a.prestige as Partial<GameState["prestige"]>).ashbound;
    expect(JSON.stringify(b)).toBe(JSON.stringify(a));
  });

  it("Normalmodus: Begegnungsbeginn zieht kein RNG, liefert null, Gegner unverändert (dieselbe Referenz)", () => {
    const s = hero();
    const rng0 = s.rng.state;
    expect(startCombat(s, content, "goblin")).toBe(true);
    expect(s.rng.state).toBe(rng0);
    expect(beginHardEncounter(s, content.monsters.goblin, "boss")).toBeNull();
    expect(s.rng.state).toBe(rng0);
    expect(effectiveCombatMonster(s, content)).toBe(content.monsters.goblin);
    expect(hardmodeMonsterPreview(s, content.monsters.goblin!)).toBe(content.monsters.goblin);
    expect(hardmodeDropMult(s, 0.01)).toBe(1);
  });
});

describe("Grundskalierung je Gegnerart", () => {
  // claude:2026-12-05T12:21:27+01:00 — H4 (E-H2): 1,6 / 1,35 / 1,15; H5: im Raid 1,4 / 1,25 / 1,15.
  it("hardmodeScaledMonster: LP/Ward ×1,6 gerundet, Schaden ×1,35, Treffsicherheit ×1,15, Rest unverändert; im Raid ×1,4 / ×1,25", () => {
    expect([HARDMODE_HP_MULT, HARDMODE_DAMAGE_MULT, HARDMODE_ACCURACY_MULT]).toEqual([1.6, 1.35, 1.15]);
    expect([HARDMODE_RAID_HP_MULT, HARDMODE_RAID_DAMAGE_MULT]).toEqual([1.4, 1.25]);
    const m: MonsterDef = { ...content.monsters.goblin!, maxHp: 101, damage: 7, accuracy: 20, wardCapacity: 33, defense: 9, regen: 2 };
    const h = hardmodeScaledMonster(m);
    expect(h).toMatchObject({ maxHp: 162, accuracy: 23, wardCapacity: 53, defense: 9, regen: 2, xp: m.xp, gold: m.gold, level: m.level });
    expect(h.damage).toBeCloseTo(9.45, 12);
    expect(h.loot).toBe(m.loot);
    expect(hardmodeScaledMonster(m, "default")).toEqual(h);
    expect(hardmodeScaledMonster({ ...m, maxHp: 0.2 }).maxHp).toBe(1);
    expect(hardmodeScaledMonster({ ...m, wardCapacity: undefined }).wardCapacity).toBeUndefined();
    const r = hardmodeScaledMonster(m, "raid");
    expect(r).toMatchObject({ maxHp: 141, damage: 8.75, accuracy: 23, wardCapacity: 46, defense: 9, regen: 2, xp: m.xp, gold: m.gold, level: m.level });
    expect(r.loot).toBe(m.loot);
    expect(hardmodeScaledMonster({ ...m, maxHp: 0.2 }, "raid").maxHp).toBe(1);
  });

  it("Zone und Slayer-Turm: Kampfstart setzt LP der Hardmode-Instanz, effektiver Gegner skaliert", () => {
    for (const mid of ["goblin", "rot_rat"]) {
      const s = hard(bis("melee"));
      s.skills.slayer = { xp: xpForLevel(99) };
      expect(startCombat(s, content, mid)).toBe(true);
      expectScaled(s);
      expect(s.combat.enemyHp).toBe(Math.round(content.monsters[mid]!.maxHp * HARDMODE_HP_MULT));
    }
  });

  it("Elite: skaliert die Elite-Instanz, mindestens eine Eigenschaft (Bossbegegnung)", () => {
    const s = hard(bis("melee"));
    for (const z of Object.keys(s.eliteZones)) s.eliteZones[z] = { cooldownMs: TICK_MS };
    advance(s, content, 1000);
    const zone = Object.keys(s.eliteZones).find((z) => "variantId" in s.eliteZones[z]!)!;
    expect(zone).toBeDefined();
    expect(startEliteCombat(s, content, zone)).toBe(true);
    expectScaled(s);
    expect(s.combat.hardAffixes!.length).toBeGreaterThanOrEqual(1);
  });

  it("Dungeon: jede Welle frisch skaliert, letzte Welle (Boss) mit mindestens einer Eigenschaft", () => {
    const s = hard(bis("melee", "tank"));
    const d = content.dungeons.find((x) => !x.raidOnly && x.id !== PARAGON_DUNGEON_ID && x.encounters.length >= 3)!;
    s.dungeonsUnlocked[d.id] = true;
    expect(beginDungeonRun(s, content, d)).toBe(true);
    const seen = new Set<number>();
    for (let t = 0; t < 60 * MIN && s.combat.dungeonId === d.id; t += TICK_MS) {
      if (!seen.has(s.combat.encounterIndex) && s.combat.monsterId !== null) {
        seen.add(s.combat.encounterIndex);
        expectScaled(s);
        expect(s.combat.enemyHp).toBeLessThanOrEqual(effectiveCombatMonster(s, content)!.maxHp); // Übertrag (overkillCarry) darf anknabbern
        if (s.combat.encounterIndex === d.encounters.length - 1) expect(s.combat.hardAffixes!.length).toBeGreaterThanOrEqual(1);
      }
      combatStep(s, content);
    }
    expect(seen.size).toBe(d.encounters.length);
  });

  it("Raid: erster Raum skaliert die Raid-Instanz (Schwierigkeit/Woche zuerst, dann Hardmode mit Raid-Faktoren)", () => {
    const s = hard(bis("magic"));
    s.dungeonsCleared.behind_the_throne = 1;
    s.character.gold = 400_000;
    expect(startRaid(s, content, "gobkharaz", "normal", 1_760_000_000_000)).toBe("ok");
    expectScaled(s, "raid"); // claude:2026-12-05T12:21:27+01:00 — H6
    expect(s.combat.enemyHp).toBe(effectiveCombatMonster(s, content)!.maxHp);
  });

  it("Turm: Etage skaliert; jede 10. Etage zwei Eigenschaften, sonst eine", () => {
    const s = hard(bis("melee"));
    s.dungeonsUnlocked[PARAGON_DUNGEON_ID] = true;
    expect(startParagonFloor(s, content)).toBe(true);
    expectScaled(s);
    expect(s.combat.hardAffixes).toHaveLength(1);
    const m = effectiveCombatMonster(s, content)!;
    expect(rollHardAffixes(createRng(5), m, "paragon", 10)).toHaveLength(2);
    expect(rollHardAffixes(createRng(5), m, "paragon", 11)).toHaveLength(1);
  });

  it("Vorschau ohne Kampf: hardmodeMonsterPreview skaliert nur im Hardmode", () => {
    const s = hero();
    const g = content.monsters.goblin!;
    expect(hardmodeMonsterPreview(s, g)).toBe(g);
    hard(s);
    expect(isHardmode(s)).toBe(true);
    expect(hardmodeMonsterPreview(s, g).maxHp).toBe(Math.round(g.maxHp * HARDMODE_HP_MULT));
  });
});

// claude:2026-12-05T12:21:27+01:00 — H5–H7 (design/1.5/balance-hardmode.md § 4.3): Raid-eigene Hardmode-Skalierung und höchstens eine Boss-Eigenschaft,
// über den echten Raid-Ablauf (Raumeintritt in raid.ts, Wellenwechsel in combat.ts). Prüft zugleich, dass die Anzeige-Quellen
// (`effectiveCombatMonster`, `hardmodeMonsterPreview(..., "raid")`) genau die Werte zeigen, mit denen der Kampf rechnet.
describe("Raid im Hardmode (H5–H7)", () => {
  it("jeder Raid-Raum gehört einem raidOnly-Dungeon (sonst würfelte beginDungeonRun zusätzlich mit globaler Skalierung)", () => {
    for (const r of content.raids ?? []) {
      for (const room of r.rooms) expect(content.dungeons.find((d) => d.id === room.dungeonId)?.raidOnly).toBe(true);
    }
  });

  it("alle Wellen aller Räume: Raid-Faktoren 1,4 / 1,25 / 1,15, Anzeige = Kampf, Raum-Boss genau eine Eigenschaft", () => {
    const s = hard(bis("magic"));
    s.dungeonsCleared.behind_the_throne = 1;
    s.character.gold = 400_000;
    s.settings.raidAutoContinue = true; // Rast endet von selbst (wie offline)
    expect(startRaid(s, content, "gobkharaz", "normal", 1_760_000_000_000)).toBe("ok");
    const raid = (content.raids ?? []).find((r) => r.id === "gobkharaz")!;
    const seen = new Set<string>();
    let bosses = 0;
    for (let t = 0; t < 60 * MIN && s.raid?.run?.phase !== "complete"; t += TICK_MS) {
      const run = s.raid?.run;
      const key = run && run.phase === "fight" && s.combat.monsterId !== null ? `${run.room}:${s.combat.encounterIndex}` : null;
      if (key && !seen.has(key)) {
        seen.add(key);
        expectScaled(s, "raid");
        const eff = effectiveCombatMonster(s, content)!;
        const raidInst = raidCombatMonster(s, content)!;
        expect(raidInst).toBeDefined();
        // Vorschau-Quelle mit Bereich „raid“ = Kampf-Instanz (Phase 0, Eigenschaften ändern LP/Schaden/Treffsicherheit/Ward nicht).
        const preview = hardmodeMonsterPreview(s, raidInst, "raid");
        expect(preview.maxHp).toBe(eff.maxHp);
        expect(preview.accuracy).toBeCloseTo(eff.accuracy, 9);
        expect(preview.wardCapacity).toBe(eff.wardCapacity);
        if (!s.combat.bossPhase) expect(preview.damage).toBeCloseTo(eff.damage, 9);
        expect(preview.maxHp).toBe(Math.max(1, Math.round(raidInst.maxHp * HARDMODE_RAID_HP_MULT)));
        // Begegnungsbeginn setzt LP/Ward auf genau diese Instanz (Übertrag darf anknabbern).
        expect(s.combat.enemyHp).toBeLessThanOrEqual(eff.maxHp);
        expect(s.combat.enemyWard ?? 0).toBeLessThanOrEqual((eff.wardCapacity ?? 0) + hardAffixVeiledShield(eff, s.combat.hardAffixes));
        const roomDef = raid.rooms[run!.room]!;
        const d = content.dungeons.find((x) => x.id === roomDef.dungeonId)!;
        if (s.combat.encounterIndex === d.encounters.length - 1) {
          bosses++;
          expect(eff.level).toBeGreaterThanOrEqual(150); // ohne H7 trüge dieser Boss zwei Eigenschaften
          expect(s.combat.hardAffixes).toHaveLength(HARD_AFFIX_RAID_BOSS_COUNT);
          // claude:2026-12-05T16:15:33+01:00 — E-F2-1 c: der Raum-Boss trägt nie eine Erhaltungs-Eigenschaft.
          for (const a of s.combat.hardAffixes ?? []) expect(["regenerating", "vampiric"]).not.toContain(a.id);
        }
      }
      // Schneller Durchlauf: jeder Gegner fällt beim nächsten Treffer (Phasen-Schilde eingeschlossen).
      if (s.combat.monsterId !== null) {
        s.combat.enemyHp = Math.min(s.combat.enemyHp, 1);
        s.combat.enemyWard = 0;
      }
      advance(s, content, TICK_MS);
    }
    expect(s.raid?.run?.phase).toBe("complete");
    expect(bosses).toBe(raid.rooms.length);
    expect(seen.size).toBe(raid.rooms.reduce((n, room) => n + content.dungeons.find((x) => x.id === room.dungeonId)!.encounters.length, 0));
  });

  // claude:2026-12-05T16:15:33+01:00 — E-F2-1 Option d, Teil c (design/1.5/balance-endstand-hard.md § 4.3/§ 4.4 Variante H): Raid-Raum-Bosse würfeln keine
  // Erhaltungs-Zeile (alle 30 Raid-Patts der F2-Messung saßen an Regenerierend/Vampirisch). Bosse außerhalb des Raids und Raid-Wellen behalten sie.
  it("Raid-Raum-Boss würfelt über viele Seeds nie Regenerierend/Vampirisch; Elite-/Dungeon-Bosse, Zonen-Gegner und Raid-Wellen weiterhin", () => {
    const SUSTAIN: readonly string[] = ["regenerating", "vampiric"];
    const m: MonsterDef = { ...content.monsters.goblin!, level: 300, defense: 10, wardCapacity: 0, phases: undefined, enrage: undefined, inflict: undefined, resist: [] };
    const raidSeen = new Set<string>();
    for (let seed = 1; seed <= 3000; seed++) {
      const r = rollHardAffixes(createRng(seed), m, "boss", undefined, "raid");
      expect(r).toHaveLength(HARD_AFFIX_RAID_BOSS_COUNT);
      for (const a of r) {
        raidSeen.add(a.id);
        expect(SUSTAIN).not.toContain(a.id);
      }
    }
    // Die übrigen Zeilen bleiben alle erreichbar (die Boss-Eigenschaft bleibt, nur ohne Erhaltung).
    expect([...raidSeen].sort()).toEqual(["armored", "burning", "crushing", "frenzied", "frosty", "swift", "unyielding", "veiled", "venomous"]);
    // Gegenprobe: Elite-/Dungeon-Boss (Bereich „default“), Zonen-Gegner und Raid-Welle würfeln Erhaltung weiterhin.
    const hits = { defaultBoss: 0, zone: 0, raidWave: 0 };
    const zoneRng = createRng(41);
    const waveRng = createRng(42);
    for (let seed = 1; seed <= 3000; seed++) {
      if (rollHardAffixes(createRng(seed), m, "boss").some((a) => SUSTAIN.includes(a.id))) hits.defaultBoss++;
      if (rollHardAffixes(zoneRng, m, "normal").some((a) => SUSTAIN.includes(a.id))) hits.zone++;
      if (rollHardAffixes(waveRng, m, "normal", undefined, "raid").some((a) => SUSTAIN.includes(a.id))) hits.raidWave++;
    }
    expect(hits.defaultBoss).toBeGreaterThan(300);
    expect(hits.zone).toBeGreaterThan(50);
    expect(hits.raidWave).toBeGreaterThan(50);
  });

  it("Normalmodus-Raid unverändert: Raid-Instanz ohne Hardmode-Faktoren, keine Eigenschaften", () => {
    const s = bis("magic");
    s.dungeonsCleared.behind_the_throne = 1;
    s.character.gold = 9_000_000;
    s.raid = { ...defaultRaidState(), clears: { normal: 1, heroic: 0, mythic: 0 } };
    const rng0 = s.rng.state;
    expect(startRaid(s, content, "gobkharaz", "heroic", 1_760_000_000_000)).toBe("ok");
    expect(s.rng.state).toBe(rng0); // kein Eigenschaften-Wurf
    const inst = raidCombatMonster(s, content)!;
    expect(effectiveCombatMonster(s, content)).toEqual(inst);
    expect(s.combat.enemyHp).toBe(inst.maxHp);
    expect(s.combat.hardAffixes).toBeUndefined();
    expect(hardmodeMonsterPreview(s, inst, "raid")).toBe(inst); // Normalmodus: dieselbe Referenz
  });
});

describe("Eigenschaften: Wurf, Ausschlüsse, Wirkung", () => {
  const base: MonsterDef = { ...content.monsters.goblin!, level: 50, defense: 10, wardCapacity: 0, phases: undefined, enrage: undefined, inflict: undefined, resist: [] };

  it("deterministisch: gleicher Seed ⇒ gleiche Würfe; Häufigkeit normal ~35 %, ab Stufe 90 teils zwei", () => {
    const a = createRng(99);
    const b = createRng(99);
    const seqA: HardAffixRoll[][] = [];
    const seqB: HardAffixRoll[][] = [];
    for (let i = 0; i < 200; i++) {
      seqA.push(rollHardAffixes(a, base, "normal"));
      seqB.push(rollHardAffixes(b, base, "normal"));
    }
    expect(seqB).toEqual(seqA);
    expect(a.state).toBe(b.state);
    const rng = createRng(7);
    let any = 0;
    let two = 0;
    const N = 4000;
    for (let i = 0; i < N; i++) {
      const r = rollHardAffixes(rng, { ...base, level: 120 }, "normal");
      if (r.length > 0) any++;
      if (r.length === 2) two++;
    }
    expect(any / N).toBeGreaterThan(0.31);
    expect(any / N).toBeLessThan(0.39);
    expect(two / any).toBeGreaterThan(0.11);
    expect(two / any).toBeLessThan(0.19);
    const low = createRng(7);
    for (let i = 0; i < 1000; i++) expect(rollHardAffixes(low, base, "normal").length).toBeLessThanOrEqual(1);
    expect(rollHardAffixes(createRng(1), { ...base, level: 149 }, "boss")).toHaveLength(1);
    expect(rollHardAffixes(createRng(1), { ...base, level: 150 }, "boss")).toHaveLength(2);
    // claude:2026-12-05T12:21:27+01:00 — H7: Raid-Raum-Bosse tragen genau eine Eigenschaft, auch ab Stufe 150 (die Bossphasen sind die zweite Schicht).
    expect(HARD_AFFIX_RAID_BOSS_COUNT).toBe(1);
    const raidRng = createRng(1);
    for (let i = 0; i < 500; i++) expect(rollHardAffixes(raidRng, { ...base, level: 150 + i }, "boss", undefined, "raid")).toHaveLength(1);
    // Raid-Wellen folgen den Regeln normaler Gegner (Bereich „raid“ ändert dort nichts, auch nicht die RNG-Folge).
    const wa = createRng(21);
    const wb = createRng(21);
    for (let i = 0; i < 500; i++) {
      expect(rollHardAffixes(wa, { ...base, level: 320 }, "normal", undefined, "raid")).toEqual(rollHardAffixes(wb, { ...base, level: 320 }, "normal"));
    }
    expect(wa.state).toBe(wb.state);
  });

  it("Ausschlüsse: keine Zeile doppelt, ein Element höchstens, Gepanzert nie ohne Rüstung, Verhüllt nie mit Ward, Rasend nie mit Wut/Phasen, Element nie die eigene Statusart, Unbeirrbar nur offene Statusarten", () => {
    const special: MonsterDef = {
      ...base,
      level: 200,
      defense: 0,
      wardCapacity: 50,
      enrage: { belowHpPct: 0.3, damageMult: 1.2 },
      inflict: { type: "burn", chance: 0.2, magnitude: 2, durationMs: 3000 },
      resist: ["burn", "frost", "shock", "poison", "bleed"],
    };
    const rng = createRng(3);
    const seen = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const r = rollHardAffixes(rng, special, "boss");
      expect(r).toHaveLength(2);
      const rows = r.map((a) => (a.id === "burning" || a.id === "venomous" || a.id === "frosty" ? "element" : a.id));
      expect(new Set(rows).size).toBe(rows.length);
      for (const a of r) {
        seen.add(a.id);
        expect(HARD_AFFIX_IDS).toContain(a.id);
        expect(["armored", "veiled", "frenzied", "burning"]).not.toContain(a.id);
        if (a.id === "unyielding") expect(a.statuses).toEqual(["void"]);
        else expect(a.statuses).toBeUndefined();
      }
    }
    expect([...seen].sort()).toEqual(["crushing", "frosty", "regenerating", "swift", "unyielding", "vampiric", "venomous"]);
    // Phasen-Boss: kein Rasend, kein Wuchtig, wenn eine Phase schon „jeder n-te Angriff“ trägt.
    const phased: MonsterDef = { ...base, phases: [{ atHpPct: 0.5, logKey: "p2", everyNth: { n: 3, mult: 2 } } as NonNullable<MonsterDef["phases"]>[number]] };
    const prng = createRng(4);
    for (let i = 0; i < 1000; i++) for (const a of rollHardAffixes(prng, phased, "boss")) expect(["frenzied", "crushing"]).not.toContain(a.id);
  });

  // claude:2026-12-05T10:17:08+01:00 — Chef-Entscheid 05.12.: höchstens eine Erhaltungs-Eigenschaft (Vampirisch/Regenerierend), Flink nie mit Vampirisch.
  // claude:2026-12-05T12:21:27+01:00 — H3/H9 (Chef-Entscheid E-H1): Flink auch nie mit Regenerierend; erlaubtes Beispiel bleibt Wuchtig+Vampirisch.
  it("Ausschluss-Paare: nie Vampirisch+Regenerierend, nie Flink+Vampirisch, nie Flink+Regenerierend; erlaubte Paare (z. B. Wuchtig+Vampirisch) bleiben", () => {
    expect(HARD_AFFIX_EXCLUSIVE_PAIRS).toEqual([
      ["vampiric", "regenerating"],
      ["swift", "vampiric"],
      ["swift", "regenerating"],
    ]);
    const pairs = new Set<string>();
    for (const [lvl, kind] of [
      [200, "boss"],
      [150, "paragon"],
      [120, "normal"],
    ] as const) {
      const rng = createRng(11 + lvl);
      for (let i = 0; i < 6000; i++) {
        const ids = rollHardAffixes(rng, { ...base, level: lvl }, kind).map((a) => a.id);
        if (ids.length === 2) pairs.add([...ids].sort().join("+"));
        for (const [a, b] of HARD_AFFIX_EXCLUSIVE_PAIRS) expect(ids.includes(a) && ids.includes(b)).toBe(false);
      }
    }
    expect(pairs.has("regenerating+vampiric")).toBe(false);
    expect(pairs.has("swift+vampiric")).toBe(false);
    expect(pairs.has("regenerating+swift")).toBe(false); // claude:2026-12-05T12:21:27+01:00 — H9
    expect(pairs.has("crushing+vampiric")).toBe(true);
    expect(pairs.has("armored+swift")).toBe(true); // Flink bleibt mit nicht erhaltenden Eigenschaften kombinierbar
    // Paragon-Boss mit vier Eigenschaften (Etage 40): auch dort nie ein verbotenes Paar.
    const prng = createRng(5);
    for (let i = 0; i < 2000; i++) {
      const ids = rollHardAffixes(prng, { ...base, level: 200 }, "paragon", 40).map((a) => a.id);
      for (const [a, b] of HARD_AFFIX_EXCLUSIVE_PAIRS) expect(ids.includes(a) && ids.includes(b)).toBe(false);
    }
  });

  // claude:2026-12-05T12:21:27+01:00 — H10: Regenerierend 0,3 %/s, Vampirisch 1 % je Treffer, Grundskalierung LP ×1,6 (1000 → 1600).
  // claude:2026-12-05T16:15:33+01:00 — E-F2-1 b (balance-endstand-hard.md § 9): Regenerierend 0,1 %/s (1,6 LP/s), Vampirisch 0,3 % (4,8 → 5 LP je Treffer).
  it("applyHardAffixStats/describeHardAffixes: Werte und Anzeige-Zahlen", () => {
    const m = hardmodeScaledMonster({ ...base, maxHp: 1000, defense: 10, evasion: 20, attackIntervalMs: 2000, regen: 1 });
    expect(m.maxHp).toBe(1600);
    // Applikation einzeln (Flink und Regenerierend schließen sich seit H3 aus; die Wirkung jeder Eigenschaft bleibt prüfbar).
    const all: HardAffixRoll[] = [{ id: "regenerating" }, { id: "armored" }, { id: "swift" }, { id: "frenzied" }, { id: "unyielding", statuses: ["shock", "void"] }];
    const e = applyHardAffixStats(m, all);
    expect(e).toMatchObject({ defense: 16, evasion: 28, attackIntervalMs: 1700, enrage: { belowHpPct: 0.5, damageMult: 1.5 } });
    expect(e.regen).toBeCloseTo(1 + 1.6, 12);
    expect(e.resist).toEqual(["shock", "void"]);
    expect(applyHardAffixStats(m, [{ id: "vampiric" }])).toBe(m);
    expect(applyHardAffixStats(m, undefined)).toBe(m);
    const regenView = describeHardAffixes(m, [{ id: "regenerating" }]);
    expect(regenView).toEqual([{ id: "regenerating", pctPerSec: 0.001, amount: 1.6 }]);
    // claude:2026-12-06T11:27:59+01:00 — 1.5 Spieler-Test, Chef 06.12.: Anzeige-Werte auf 2 Nachkommastellen (Vampirisch 4,8 statt 5).
    const v = describeHardAffixes(m, [{ id: "vampiric" }, { id: "veiled" }, { id: "burning" }, { id: "crushing" }]);
    expect(v).toEqual([
      { id: "vampiric", healPct: 0.003, amount: 4.8 },
      { id: "veiled", shieldPct: 0.25, amount: 400 },
      { id: "burning", inflict: { type: HARD_AFFIX_INFLICT_TYPE.burning, chance: 0.3, magnitude: 1.75, durationMs: 6000 } },
      { id: "crushing", every: 4, mult: 2.5 },
    ]);
    // claude:2026-12-06T11:27:59+01:00 — kleine Gegner: vorher „(0)“ unter 167 LP (Vampirisch ganzzahlig) bzw. 0,1-Schritte (Regenerierend).
    const small = { ...m, maxHp: 100 };
    expect(describeHardAffixes(small, [{ id: "vampiric" }, { id: "regenerating" }])).toEqual([
      { id: "vampiric", healPct: 0.003, amount: 0.3 },
      { id: "regenerating", pctPerSec: 0.001, amount: 0.1 },
    ]);
    const odd = { ...m, maxHp: 167 };
    expect(describeHardAffixes(odd, [{ id: "vampiric" }, { id: "regenerating" }])).toEqual([
      { id: "vampiric", healPct: 0.003, amount: 0.5 },
      { id: "regenerating", pctPerSec: 0.001, amount: 0.17 },
    ]);
  });

  it("Wirkung im Kampf: Verhüllt-Schild, Wuchtig-Zähler, Element-Status am Spieler, Vampirisch heilt", () => {
    const s = hard(hero(70));
    expect(startCombat(s, content, "goblin")).toBe(true);
    const m = effectiveCombatMonster(s, content)!;
    s.combat.hardAffixes = [{ id: "veiled" }, { id: "venomous" }];
    s.combat.enemyWard = hardAffixVeiledShield(m, s.combat.hardAffixes);
    expect(s.combat.enemyWard).toBe(Math.round(0.25 * m.maxHp));
    let poisoned = false;
    for (let i = 0; i < 3000 && !poisoned && s.combat.monsterId !== null; i++) {
      s.combat.hardAffixes = [{ id: "venomous" }]; // ein Respawn würfelt neu; die Wirkung wird hier je Schritt erzwungen
      combatStep(s, content);
      poisoned = s.combat.playerEffects.some((x) => x.type === "poison");
    }
    expect(poisoned).toBe(true);
    // Wuchtig: der Zähler läuft je Gegnerangriff mit.
    const c = hard(hero(70, 11));
    startCombat(c, content, "goblin");
    let maxCount = 0;
    for (let i = 0; i < 400 && c.combat.monsterId !== null; i++) {
      c.combat.hardAffixes = [{ id: "crushing" }];
      combatStep(c, content);
      maxCount = Math.max(maxCount, c.combat.hardAttackCount ?? 0);
    }
    expect(maxCount).toBeGreaterThan(0);
    stopCombat(c);
    expect(c.combat.hardAffixes).toBeUndefined();
    expect(c.combat.hardAttackCount).toBeUndefined();
  });

  it("Laden mitten im Kampf (transienter Ward fehlt): Verhüllt-Schild steht wieder voll", () => {
    const s = hard(hero(70));
    startCombat(s, content, "goblin");
    s.combat.hardAffixes = [{ id: "veiled" }];
    delete s.combat.enemyWard;
    for (let i = 0; i < 400 && s.combat.enemyWard === undefined; i++) combatStep(s, content);
    expect(s.combat.enemyWard).toBeDefined();
    // Der erste Treffer nach dem Laden wurde vom wiederhergestellten Schild geschluckt (Goblin hat selbst keinen Ward).
    expect(content.monsters.goblin!.wardCapacity ?? 0).toBe(0);
    expect(s.combat.log.some((e) => e.by === "player" && (e.absorbed ?? 0) > 0)).toBe(true);
  });

  it("Respawn würfelt neu (Hardmode zieht RNG), Normalmodus nicht", () => {
    const s = hard(bis("melee"));
    startCombat(s, content, "goblin");
    const rolls = new Set<string>();
    let kills = s.stats.kills;
    for (let i = 0; i < 20_000 && rolls.size < 3; i++) {
      combatStep(s, content);
      if (s.stats.kills !== kills) {
        kills = s.stats.kills;
        rolls.add(JSON.stringify(s.combat.hardAffixes ?? []));
        expect(s.combat.enemyHp).toBeLessThanOrEqual(effectiveCombatMonster(s, content)!.maxHp);
      }
    }
    expect(rolls.size).toBeGreaterThanOrEqual(2);
  });
});

describe("Wächter: kein Zonen-Gegner im Hardmode unschlagbar", () => {
  // Jeder frei wählbare Gegner (alle Zonen inkl. Slayer-Turm) im Hardmode mit jeder einzelnen Eigenschaft, ab Stufe 90 zusätzlich mit
  // jedem Paar der wert-ändernden Eigenschaften (die zweite Eigenschaft gibt es erst ab Stufe 90), gegen die stärksten legalen
  // BiS-99-Helden (Schaden ohne/mit Raid-Teilen, zwei Seeds; Tank ohne/mit Raid-Teilen; je Stil, voller Buff-Stapel). „Schlagbar“ =
  // irgendein Held tötet ihn binnen 10 Spielminuten. Tod oder Patt-Abbruch (Patt-Erkennung der Engine) zählt als Fehlversuch.
  //
  // KALIBRIERT (Konzept § 7, design/1.5/balance-hardmode.md § 1). claude:2026-12-05T10:17:08+01:00 — Seit dem Chef-Entscheid 05.12. sind die
  // Paare Vampirisch+Regenerierend und Flink+Vampirisch strukturell ausgeschlossen (HARD_AFFIX_EXCLUSIVE_PAIRS; der Wächter prüft sie
  // nicht mehr). claude:2026-12-05T12:21:27+01:00 — H1–H4/H8: Regenerierend 0,3 %/s, Vampirisch 1 % je Treffer, Ausschluss Flink+Regenerierend
  // (Chef E-H1), Grundskalierung 1,6/1,35/1,15 (Chef E-H2). Damit sind die 8 früheren Lücken auf Slayer-Turm E7/E8 (roc_storm,
  // abyssal_tide_serpent, roc_elder) geschlossen und die Liste ist leer. Der Wächter schlägt bei JEDER Lücke an.
  //
  // ┌──────────────────────────────────────────────────────────────────────────────────────────────────────────────┐
  // │ RELEASE-BLOCKER: Diese Liste MUSS LEER BLEIBEN (der Test prüft das selbst). Eine Lücke heißt: ein frei        │
  // │ wählbarer Gegner kann im Hardmode für jeden Helden unschlagbar auftreten. Nie durch einen Eintrag hier „grün  │
  // │ machen“ — Werte neu kalibrieren (Konzept § 7) oder weitere Ausschlüsse beim Chef beantragen.                 │
  // └──────────────────────────────────────────────────────────────────────────────────────────────────────────────┘
  const KNOWN_CALIBRATION_GAPS: readonly string[] = [];

  // claude:2026-12-05T16:15:33+01:00 — A4: Helden und Schlagbarkeits-Prüfung aus dem Wächter herausgezogen (unverändert: gleiche Helden, gleiche Reihenfolge,
  // gleiche Seeds), damit die gezielten Nahkampf-Regressionen unten dieselben Regeln nutzen.
  type GuardStyle = "magic" | "ranged" | "melee";
  /** BiS-99-Wächterhelden der Stile `styles`: Schaden ohne Raid-Teile (zwei Seeds), Schaden mit, Tank ohne/mit; voller Buff-Stapel. */
  function guardianHeroes(styles: readonly GuardStyle[] = ["magic", "ranged", "melee"]): GameState[] {
    const heroes: GameState[] = [];
    for (const target of ["damage", "tank"] as const)
      for (const excludeRaid of [true, false])
        for (const st of ["magic", "ranged", "melee"] as const) {
          if (!styles.includes(st)) continue;
          for (const shift of target === "damage" && excludeRaid ? [0, 1] : [0]) {
            const s = hard(buildBisCharacter(content, st, 99, target, { excludeRaid, allBuffs: true }).state);
            s.inventory.slots[0] = { itemId: "cooked_idolscale", qty: 1000 };
            s.character.food = "cooked_idolscale";
            s.character.autoEatTier = 3;
            s.skills.slayer = { xp: xpForLevel(99) };
            s.rng.state = (s.rng.state + shift * 7919) >>> 0;
            heroes.push(s);
          }
        }
    return heroes;
  }
  /** true = irgendein Held tötet den Gegner mit genau diesen Eigenschaften binnen 10 Spielminuten; false = keiner; null = nicht startbar. */
  function beatableBy(heroes: readonly GameState[], monsterId: string, affixes: HardAffixRoll[]): boolean | null {
    let started = false;
    for (const h of heroes) {
      const s = structuredClone(h);
      if (!startCombat(s, content, monsterId)) continue;
      started = true;
      s.combat.hardAffixes = affixes;
      const m = effectiveCombatMonster(s, content)!;
      s.combat.enemyWard = (m.wardCapacity ?? 0) + hardAffixVeiledShield(m, affixes);
      const k0 = s.stats.kills;
      const d0 = s.stats.deaths;
      for (let t = 0; t < 10 * MIN && s.stats.kills === k0 && s.stats.deaths === d0 && s.combat.monsterId !== null; t += 10_000) {
        advance(s, content, 10_000);
      }
      if (s.stats.kills > k0) return true;
    }
    return started ? false : null;
  }

  it("alle Zonen, alle Einzel-Eigenschaften, ab Stufe 90 alle Wert-Paare, BiS-Helden, Patt-Erkennung, ≤ 10 Spielminuten", () => {
    const heroes = guardianHeroes();
    const beatable = (monsterId: string, affixes: HardAffixRoll[]): boolean | null => beatableBy(heroes, monsterId, affixes);
    const VALUE_ROWS = ["regenerating", "armored", "veiled", "swift", "vampiric", "frenzied", "crushing"] as const;
    const allowed = (m: MonsterDef, id: string): boolean =>
      !(id === "armored" && !(m.defense > 0)) && !(id === "veiled" && (m.wardCapacity ?? 0) > 0) && !(id === "frenzied" && (m.enrage || (m.phases?.length ?? 0) > 0));
    const zoneMonsters = Object.values(content.monsters).filter((m) => !m.dungeonOnly && !m.id.startsWith("dg_"));
    const gaps: string[] = [];
    let fights = 0;
    for (const m of zoneMonsters) {
      const singles: HardAffixRoll[][] = VALUE_ROWS.filter((id) => allowed(m, id)).map((id) => [{ id }]);
      for (const id of ["burning", "venomous", "frosty"] as const) if (m.inflict?.type !== HARD_AFFIX_INFLICT_TYPE[id]) singles.push([{ id }]);
      const open = (["burn", "frost", "shock", "poison", "bleed", "void"] as const).filter((t) => !(m.resist ?? []).includes(t));
      if (open.length > 0) singles.push([{ id: "unyielding", statuses: open.slice(0, 2) }]);
      for (const affixes of singles) {
        const r = beatable(m.id, affixes);
        if (r === null) break; // nicht startbar (kein Kampfgegner dieser Art)
        fights++;
        if (!r) gaps.push(`${m.id}:${affixes[0]!.id}`);
      }
      if (m.level < 90) continue;
      for (let i = 0; i < VALUE_ROWS.length; i++)
        for (let j = i + 1; j < VALUE_ROWS.length; j++) {
          if (!allowed(m, VALUE_ROWS[i]!) || !allowed(m, VALUE_ROWS[j]!)) continue;
          // claude:2026-12-05T10:17:08+01:00 — verbotene Paare würfelt die Engine nie (HARD_AFFIX_EXCLUSIVE_PAIRS).
          if (HARD_AFFIX_EXCLUSIVE_PAIRS.some(([a, b]) => (VALUE_ROWS[i] === a && VALUE_ROWS[j] === b) || (VALUE_ROWS[i] === b && VALUE_ROWS[j] === a))) continue;
          const r = beatable(m.id, [{ id: VALUE_ROWS[i]! }, { id: VALUE_ROWS[j]! }]);
          if (r === null) continue;
          fights++;
          if (!r) gaps.push(`${m.id}:${VALUE_ROWS[i]}+${VALUE_ROWS[j]}`);
        }
    }
    // claude:2026-12-05T12:21:27+01:00 — H8: Release-Blocker als harte Prüfung. Die Ausnahmeliste bleibt leer, und es gibt keine Lücke.
    expect(KNOWN_CALIBRATION_GAPS).toEqual([]);
    expect(fights).toBeGreaterThan(1000);
    expect(gaps).toEqual([]);
  }, 600_000);

  // claude:2026-12-05T16:15:33+01:00 — A4 (design/1.5/balance-endstand-hard.md § 1.2/§ 8): Der Wächter oben verlangt „irgendein Held“; die F2-Nachbildung je
  // Stil fand mit Regenerierend 0,3 %/s / Vampirisch 1 % 14 Nahkampf-Lücken, alle mit Erhaltung. Die schlimmsten Fälle hier gezielt nur gegen die
  // fünf Nahkampf-Wächterhelden: `highland_wyvern` (L228) mit Regenerierend allein (einzige Einzel-Eigenschaft, die ein Stil nicht schlug) und
  // `skarn_whelp` (L247) mit Erhaltung + Element (6 Paare). Mit den alten Werten schlägt dieser Test an; kein vollständiger Stil-Sweep.
  it("Nahkampf-Regressionen: highland_wyvern mit Regenerierend, skarn_whelp mit Erhaltung + Element sind für die Nahkampf-Wächterhelden schlagbar", () => {
    const melee = guardianHeroes(["melee"]);
    expect(melee).toHaveLength(5);
    const cases: Array<[string, HardAffixRoll[]]> = [["highland_wyvern", [{ id: "regenerating" }]]];
    for (const sustain of ["regenerating", "vampiric"] as const)
      for (const element of ["burning", "venomous", "frosty"] as const) cases.push(["skarn_whelp", [{ id: sustain }, { id: element }]]);
    const gaps: string[] = [];
    for (const [monsterId, affixes] of cases) {
      if (beatableBy(melee, monsterId, affixes) !== true) gaps.push(`${monsterId}:${affixes.map((a) => a.id).join("+")}`);
    }
    expect(gaps).toEqual([]);
  }, 120_000);
});

describe("Beute: Faktor nur für Grundchancen ≤ 5 %", () => {
  it("hardmodeDropMult/hardmodeDropChance: Grenzen", () => {
    const s = hard(hero());
    expect(hardmodeDropMult(s, 0.05)).toBe(1.5);
    expect(hardmodeDropMult(s, 0.001)).toBe(1.5);
    expect(hardmodeDropMult(s, 0.0500001)).toBe(1);
    expect(hardmodeDropMult(s, 0.06)).toBe(1);
    expect(hardmodeDropMult(s, 0)).toBe(1);
    expect(hardmodeDropMult(s, 1)).toBe(1);
    expect(hardmodeDropChance(s, 0.04)).toBeCloseTo(0.06, 12);
    expect(hardmodeDropChance(s, 0.5)).toBe(0.5);
    expect(hardmodeDropChance(s, Number.NaN)).toBe(0);
    s.prestige.runMode = "normal";
    expect(hardmodeDropChance(s, 0.04)).toBe(0.04);
  });

  it("Kill-Beute: 4-%-Eintrag fällt im Hardmode ~1,5× so oft, 6-%-Eintrag unverändert", () => {
    const C: ContentDB = {
      ...content,
      monsters: {
        ...content.monsters,
        chicken: {
          ...content.monsters.chicken!,
          maxHp: 1,
          damage: 0,
          // Je zehn unabhängige Zeilen (gleiches Item), damit die Stichprobe groß genug für eine stabile Quote ist.
          loot: [
            ...Array.from({ length: 10 }, () => ({ itemId: "feather", chance: 0.04, min: 1, max: 1 })),
            ...Array.from({ length: 10 }, () => ({ itemId: "raw_chicken", chance: 0.06, min: 1, max: 1 })),
          ],
        },
      },
    };
    const count = (mode: "normal" | "hard"): { rare: number; common: number } => {
      const s = hero(99, 4242);
      s.prestige.runMode = mode;
      s.settings.autoBank = true;
      expect(startCombat(s, C, "chicken")).toBe(true);
      advance(s, C, 4 * 60 * MIN);
      const kills = s.stats.kills;
      const own = (id: string) => (s.bank[id] ?? 0) + s.inventory.slots.reduce((n, x) => n + (x?.itemId === id ? x.qty : 0), 0);
      return { rare: own("feather") / kills, common: own("raw_chicken") / kills };
    };
    const n = count("normal");
    const h = count("hard");
    expect(n.rare).toBeGreaterThan(0.3);
    expect(h.rare / n.rare).toBeGreaterThan(1.35);
    expect(h.rare / n.rare).toBeLessThan(1.65);
    expect(h.common / n.common).toBeGreaterThan(0.9);
    expect(h.common / n.common).toBeLessThan(1.1);
  }, 120_000);
});
