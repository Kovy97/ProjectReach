import { describe, expect, it } from "vitest";
import { content } from "@hearthforge/content";
import { createGame, meetsRequirements, xpForLevel } from "@hearthforge/engine";
import type { ItemDef } from "@hearthforge/shared";
import { lootRequirementStatus, lootViewKey } from "./lootView";
import { prestigeNavLocked, prestigeNavVisible } from "./prestigeNav";
import { PRESTIGE_UNLOCK_QUEST_ID } from "@hearthforge/shared";

// claude:2026-12-05T08:28:43+01:00 — Update 1.5: Tests für die Beute-Ansichtslogik (P3) und die Altar-Sichtbarkeit (P3b).

function fresh() {
  return createGame({ name: "Test" }, content, 1);
}

function gearWithReq(): ItemDef {
  const item = Object.values(content.items).find(
    (i) => i.type === "equipment" && i.requirements && Object.keys(i.requirements).length === 1 && !i.tool && (Object.values(i.requirements)[0] ?? 0) >= 20,
  );
  if (!item) throw new Error("kein Testitem mit Anforderung");
  return item;
}

describe("lootRequirementStatus (tragbar-Markierung)", () => {
  it("ohne Anforderungen: benutzbar, keine Chips", () => {
    const s = fresh();
    const noReq = Object.values(content.items).find((i) => !i.requirements)!;
    const st = lootRequirementStatus(s, noReq);
    expect(st.usable).toBe(true);
    expect(st.chips).toEqual([]);
  });

  it("unbekanntes Item (undefined): benutzbar, keine Chips", () => {
    expect(lootRequirementStatus(fresh(), undefined)).toEqual({ chips: [], usable: true, toolOnly: false });
  });

  it("zu niedrige Stufe: nicht benutzbar, Chip rot (met=false), Übereinstimmung mit der Engine", () => {
    const s = fresh();
    const item = gearWithReq();
    const [skillId, level] = Object.entries(item.requirements!)[0]! as [string, number];
    s.skills[skillId] = { xp: 0 };
    const st = lootRequirementStatus(s, item);
    expect(st.usable).toBe(meetsRequirements(s, item));
    expect(st.usable).toBe(false);
    expect(st.chips).toHaveLength(1);
    expect(st.chips[0]).toMatchObject({ skillId, level, met: false });
  });

  it("genug Stufe: benutzbar, Chip grün; Engine stimmt überein", () => {
    const s = fresh();
    const item = gearWithReq();
    const [skillId, level] = Object.entries(item.requirements!)[0]! as [string, number];
    s.skills[skillId] = { xp: xpForLevel(level) };
    const st = lootRequirementStatus(s, item);
    expect(st.usable).toBe(true);
    expect(st.usable).toBe(meetsRequirements(s, item));
    expect(st.chips[0]).toMatchObject({ skillId, level, met: true, have: level });
  });

  it("Axt: als Waffe zu niedrig, aber Holzfällen genügt als Werkzeug (toolOnly)", () => {
    const axe = Object.values(content.items).find(
      (i) => i.tool?.skill === "woodcutting" && i.requirements && Object.entries(i.requirements).some(([k, v]) => k !== "woodcutting" && (v ?? 0) > 1),
    );
    expect(axe).toBeDefined();
    if (!axe) return;
    const s = fresh();
    const need = Math.max(...Object.values(axe.requirements!).map((v) => v ?? 0));
    for (const k of Object.keys(axe.requirements!)) s.skills[k] = { xp: 0 };
    s.skills.woodcutting = { xp: xpForLevel(need) };
    const st = lootRequirementStatus(s, axe);
    expect(st.usable).toBe(true);
    expect(st.toolOnly).toBe(true);
  });
});

describe("lootViewKey", () => {
  it("ändert sich bei Fund und bei Stufenaufstieg, nicht bei unveränderter Lage", () => {
    const s = fresh();
    const item = gearWithReq();
    const [skillId, level] = Object.entries(item.requirements!)[0]! as [string, number];
    s.skills[skillId] = { xp: 0 };
    const rolls = [{ itemId: item.id }];
    const k0 = lootViewKey(s, rolls);
    expect(lootViewKey(s, rolls)).toBe(k0);
    s.discoveredItems[item.id] = true;
    const k1 = lootViewKey(s, rolls);
    expect(k1).not.toBe(k0);
    s.skills[skillId] = { xp: xpForLevel(level) };
    expect(lootViewKey(s, rolls)).not.toBe(k1);
  });

  it("zeigt jeden Drop jedes Monsters vollständig (alle Rollen haben ein Item im Katalog oder werden gemeldet)", () => {
    const missing: string[] = [];
    for (const m of Object.values(content.monsters)) for (const r of m.loot) if (!content.items[r.itemId]) missing.push(`${m.id}:${r.itemId}`);
    expect(missing).toEqual([]);
  });
});

describe("Scherbenaltar in der Seitenleiste (E3)", () => {
  it("frischer Spielstand: gesperrt dargestellt, Hub-Karte (prestigeNavVisible) noch nicht", () => {
    const s = fresh();
    expect(prestigeNavLocked(s, content)).toBe(true);
    expect(prestigeNavVisible(s)).toBe(false);
  });

  it("Kapitel 21 allein schaltet nicht frei: ohne vier 99er bleibt der Eintrag gesperrt", () => {
    const s = fresh();
    s.quests.claimed.push(PRESTIGE_UNLOCK_QUEST_ID);
    expect(prestigeNavVisible(s)).toBe(true);
    expect(prestigeNavLocked(s, content)).toBe(true);
  });

  it("nach einem Aufstieg nie wieder gesperrt dargestellt", () => {
    const s = fresh();
    s.prestige.count = 1;
    expect(prestigeNavLocked(s, content)).toBe(false);
  });
});
