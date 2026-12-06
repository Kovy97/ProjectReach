// claude:2026-12-05T08:30:07+01:00 — Update 1.5, Paket P4 „fehlende Texte“.
// Anlass: Die Werkstattkiste zeigte den rohen Schlüssel `item.consumable.workCrate`. Schlüssel werden im Renderer
// dynamisch zusammengesetzt (`t(\`item.consumable.${kind}\`)`), und niemand prüfte, ob jeder mögliche Wert einen Text hat.
//
// Dieser Guard hat drei Teile:
//  1. STATISCH: jeder literale `t("…")`-Aufruf und jeder `…Key: "…"`-Eintrag im Renderer existiert in UI_TEXT.en.
//  2. DYNAMISCH: für jede Schlüssel-Familie (`t(\`x.${y}\`)`) wird die Wertemenge aus der Quelle der Wahrheit abgeleitet
//     (Content-Katalog, Konstanten, oder eine mit `Record<Union, true>` erzwungene Liste: wächst die TS-Union, bricht
//     `tsc`) und jeder resultierende Schlüssel gegen UI_TEXT.en geprüft.
//  3. VOLLSTÄNDIGKEIT: der Quelltext wird nach allen dynamischen Schlüssel-Mustern durchsucht; jedes Muster muss hier
//     in FAMILIES (oder in der kommentierten Ausnahmeliste) stehen. Ein NEUES dynamisches Muster bricht diesen Test,
//     bis seine Wertemenge hier eingetragen ist.
// Die 7-Sprachen-Parität (alle Sprachen tragen dieselben Schlüssel wie EN) prüft qa2-ui-i18n.test.ts über UI_TEXT.
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";

// uiPrefs.ts liest beim Import localStorage (Node hat keins): vor allen Imports ein leeres Stub-Storage setzen.
vi.hoisted(() => {
  const g = globalThis as { localStorage?: unknown };
  if (!g.localStorage) g.localStorage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };
});
import { content } from "@hearthforge/content";
import {
  COMBAT_SKILL_IDS,
  HARD_AFFIX_IDS,
  MONSTER_DEFENSE_TYPES,
  PET_ROLES,
  RAID_WEEKLY_MODIFIERS,
  SKILL_EVENT_IDS,
  SPECIAL_EFFECT_TYPES,
  STORAGE_SHELVES,
} from "@hearthforge/shared";
import type {
  AchievementCategory,
  AchievementRarity,
  BlessingId,
  BuffCategory,
  CampBoostKind,
  CombatStyle,
  ConsumableEffectKind,
  DungeonWaveKind,
  ItemType,
  MagicStance,
  MonsterFamily,
  PetAbilityKind,
  PetFindPool,
  PetSkillEffectKind,
  QuestDifficulty,
  QueueSkipReason,
  RaidDifficulty,
  RangedStance,
  SetEffectKind,
  StatusType,
  TavernRace,
  ThievingRisk,
  TokenServiceKind,
  WeaponStyle,
  WeaponType,
  WorkOrderTier,
} from "@hearthforge/shared";
import { PRESTIGE_SOURCE_IDS } from "@hearthforge/engine";
import type {
  CampBuildStartReason,
  CampRefineSetReason,
  DailyQueueReason,
  EnchantReason,
  EquipmentSellFilter,
  HuntSetReason,
  MailCollectBlockReason,
  PrestigeAscendReason,
  PrestigeItemLocation,
  PrestigePointsLineKey,
  QueueBlockReason,
  SlayerShopReason,
  TalentBuyReason,
  TokenServiceReason,
} from "@hearthforge/engine";
import { PRESTIGE_RESPEC_RETRO_KEYS } from "@hearthforge/shared";
import { UI_TEXT } from "./i18n/translations";
import { ARCHETYPES, RACES } from "./playerRoster";
import { navigation, topBarPages } from "./navigation";
import * as tours from "./areaTourSteps";
import { ONBOARDING_STEPS } from "./onboarding-steps";
import { FILTER_CATEGORIES } from "./items";
import { COMBAT_LOG_CATEGORIES } from "./util/uiPrefs";
import type { MasteryRankTier } from "./util/masteryRank";
import type { NotifyKind } from "./util/desktopNotify";

const en = UI_TEXT.en;
const AREA_TOUR_STEP_LISTS: Record<string, Array<{ textKey: string }>> = {
  ...Object.fromEntries(Object.entries(tours).filter(([, v]) => Array.isArray(v))) as Record<string, Array<{ textKey: string }>>,
  ONBOARDING_STEPS,
};

/** `Record<Union, true>` erzwingt zur Compile-Zeit, dass JEDER Wert der Union gelistet ist (tsc bricht bei Zuwachs). */
const all = <U extends string>(r: Record<U, true>): U[] => Object.keys(r) as U[];
const uniq = <T>(xs: readonly T[]): T[] => [...new Set(xs)];

// ───────────────────────────────────────────────────────────────────────────
// Wertemengen aus TS-Unions (exhaustiv erzwungen)
// ───────────────────────────────────────────────────────────────────────────
const STATUS = all<StatusType>({ burn: true, frost: true, shock: true, poison: true, bleed: true, void: true });
const STYLE_KEYS = all<CombatStyle | RangedStance | MagicStance | WeaponStyle>({
  attack: true, power: true, defensive: true, precise: true, fast: true, offensive: true, melee: true, ranged: true, magic: true,
});
const BUFF_CATEGORY = all<BuffCategory>({ regeneration: true, offense: true, defense: true, attribute: true, food: true, utility: true });
const CONSUMABLE_KIND = all<ConsumableEffectKind>({ slayerReroll: true, blackMarketCrate: true, workCrate: true, raidFeeWrit: true });
const SET_EFFECT_KIND = all<SetEffectKind>({
  burnDamagePct: true, burnDurationMs: true, poisonDamagePct: true, bleedDamagePct: true, fireInterest: true,
  fireCollection: true, creepingPlague: true, outbreak: true, openWounds: true, bloodToll: true,
});
const ITEM_TYPE = all<ItemType>({ material: true, equipment: true, consumable: true, tool: true });
const WEAPON_TYPE = all<WeaponType>({
  dagger: true, sword: true, scimitar: true, mace: true, axe: true, battleaxe: true, spear: true, greataxe: true,
  greatsword: true, maul: true, shortbow: true, longbow: true, staff: true, wand: true, focus: true, scepter: true, quiver: true,
});
const WEAPON_STYLE = all<WeaponStyle>({ melee: true, ranged: true, magic: true });
const RAID_DIFF = all<RaidDifficulty>({ normal: true, heroic: true, mythic: true });
const WAVE_KIND = all<DungeonWaveKind>({ trash: true, elite: true, boss: true });
const MONSTER_FAMILY = all<MonsterFamily>({ undead: true, beast: true, demon: true, construct: true, humanoid: true, dragonkin: true });
const TAVERN_RACE = all<TavernRace>({ human: true, elf: true, orc: true, goblin: true });
const BLESSING = all<BlessingId>({ bloodmoon: true, ashenstorm: true, silence: true, rotmist: true, mistvigil: true, greed: true, wildhunt: true });
const WORK_ORDER_TIER = all<`${WorkOrderTier}`>({ 1: true, 2: true, 3: true });
const THIEVING_RISK = all<ThievingRisk>({ careful: true, bold: true });
const QUEST_DIFFICULTY = all<QuestDifficulty>({ very_easy: true, easy: true, medium: true, hard: true, master: true });
const ACH_CATEGORY = all<AchievementCategory>({
  skilling: true, combat: true, gathering: true, crafting: true, quests: true, wealth: true, collection: true, exploration: true, meta: true,
});
const ACH_RARITY = all<AchievementRarity>({ common: true, uncommon: true, rare: true, epic: true, legendary: true });
const TOKEN_SERVICE_KIND = all<TokenServiceKind>({ dailyReroll: true, orderCall: true, skillLesson: true, masteryLesson: true, petTrail: true });
const TOKEN_SERVICE_REASON = all<TokenServiceReason>({
  not_found: true, locked: true, limit: true, not_enough_tokens: true, invalid_target: true, no_effect: true,
});
const CAMP_BOOST = all<CampBoostKind>({
  buildSlots: true, offlineCapMs: true, bankSlots: true, buildSpeed: true, fishingSpeed: true, woodcuttingSpeed: true,
  miningSpeed: true, farmingSpeed: true, thievingSpeed: true, craftSpeed: true, smeltRate: true, smokeRate: true,
  slayerPoints: true, blessing: true, sellBonus: true, tavernPerks: true,
});
const PET_FIND_POOL = all<PetFindPool>({ rootFind: true, veinGem: true });
const MASTERY_RANK = all<MasteryRankTier>({ bronze: true, silver: true, gold: true, platinum: true, diamond: true });
const NOTIFY_KIND = all<NotifyKind>({ died: true, queueDone: true, slayerDone: true, orderDone: true });
const QUEUE_BLOCK = all<Exclude<QueueBlockReason, "paused">>({ endless_action: true, action_until_materials: true, endless_fight: true });
const QUEUE_SKIP = all<QueueSkipReason>({
  unknown_monster: true, not_queueable: true, gate_locked: true, unknown_dungeon: true, dungeon_locked: true, no_materials: true,
  defeated: true, stalemate: true, dungeon_defeated: true, dungeon_stalemate: true, level_too_low: true, raid_gold: true,
  raid_locked: true, unknown_raid: true,
});
const DAILY_QUEUE_REASON = all<DailyQueueReason>({
  claimed: true, done: true, already_queued: true, locked: true, no_recipe: true, no_materials: true, unsupported: true,
});
const ENCHANT_REASON = all<EnchantReason>({
  not_enough_gold: true, affix_mismatch: true, class_mismatch: true, duplicate_effect: true, no_affix_slots: true,
  no_affix: true, not_enchantable: true, not_found: true,
});
const HUNT_SET_REASON = all<Exclude<HuntSetReason, "ok" | "level">>({
  no_slot: true, zone_locked: true, nothing_huntable: true, no_bait: true, busy: true,
});
const MAIL_BLOCK = all<MailCollectBlockReason>({ prestige_locked: true });
const CAMP_START_REASON = all<Exclude<CampBuildStartReason, "ok">>({
  unknown_building: true, max_level: true, crew_busy: true, townhall_required: true, no_slot: true, cannot_afford: true,
});
const CAMP_REFINE_REASON = all<Exclude<CampRefineSetReason, "ok">>({
  not_a_refinery: true, not_built: true, unknown_recipe: true, ineligible_recipe: true, recipe_not_known: true, tier_locked: true,
});
const TALENT_REASON = all<TalentBuyReason>({ not_found: true, locked: true, maxed: true, requires: true, not_enough_currency: true });
const SLAYER_SHOP_REASON = all<SlayerShopReason>({ not_found: true, level_locked: true, not_enough_points: true, no_space: true });
const PRESTIGE_ASCEND_REASON = all<PrestigeAscendReason>({
  locked: true, heirloom_too_many: true, heirloom_invalid: true, stash_too_many: true, stash_invalid: true,
});
const PRESTIGE_POINTS = all<PrestigePointsLineKey>({
  base: true, skills99: true, skills99Extra: true, totalLevel: true, chronicle: true, paragon: true, gold: true,
  dungeons: true, slayer: true, raid: true, pets: true, bestiary: true, achievements: true, raidFirst: true,
});
const PRESTIGE_LOC = all<PrestigeItemLocation>({ equipped: true, kit: true, inventory: true, bank: true });
const SALVAGE_KIND = all<EquipmentSellFilter>({ all: true, weapons: true, armor: true, jewelry: true });

// Wertemengen, die nur als lokale Union/Konstante in einer Komponente existieren (nicht importierbar): Liste hier,
// Quelle im Kommentar. Ein Zuwachs dort fällt über den Muster-Scan (Teil 3) nicht auf, deshalb stehen die Quellen dabei.
/** AscendLedger.tsx `TileKey` (lokal). */
const LEDGER_TILES = ["totalLevel", "skills99", "chronicle", "paragon", "kills", "dungeons", "achievements", "pets"];
/** items.ts `ItemSortMode` (ITEM_SORT_MODES filtert „tier“ per Feature-Flag weg, der Schlüssel muss trotzdem da sein). */
const ITEM_SORT_ALL = ["newest", "name", "value", "rarity", "type", "tier"];
/** MasteryPage.tsx `MasteryTab`. */
const MASTERY_TABS = ["all", "skilling", "gathering", "crafting", "combat", "completed"];
/** AchievementsPage.tsx `FilterMode` (FILTERS). */
const ACH_FILTERS = ["all", "open", "done", "hidden"];
/** CombatPage.tsx Kampf-Dock-Reiter und Verdikt-Stufen (lokale Unions). */
const COMBAT_DOCK_TABS = ["gear", "skills", "style", "prep"];
const COMBAT_VERDICTS = ["strong", "even", "risky"];
/** shared index.ts: CombatLogEvent.source („Heilquelle“) und CombatPage HitKind-Sonderzeilen. */
const HEAL_SOURCES = ["lifesteal", "meleeLifesteal", "kill", "effect", "ward"];
const HIT_LOG_KINDS = ["fireCollection", "outbreak", "bloodToll"];
/** EnchantingPage / enchant.ts `EnchantPreview.blockedReason` und Rune-Badge. */
const ENCHANT_PREVIEW_BLOCKED = ["slot_full", "class_mismatch", "wrong_item_type", "duplicate_effect"];
const RUNE_BADGES = ["weapon", "armor", "other"];
/** HuntingPage: Fallen-Plakette. */
const HUNT_BADGES = ["running", "waiting", "empty"];
/** Wiki-/Lexikon-Filter (ItemWikiModal.tsx `presentCategories`). */
const WIKI_FILTERS = ["all", "weapons", "armor", "consumables", "other"];
/** Rune-Ziel-Achsen (runeTargets.ts `trinityAxis`: Trinity-Stats). */
const RUNE_AXES = ["armorRating", "evasionRating", "wardCapacity", "blockChance"];
/** Cross-Save-Übertragung: engine mail.ts (Ergebnis) + GameContext.tsx (Dateifehler). */
const TRANSFER_ERRORS = [
  "same_save", "empty", "too_many", "invalid_source", "invalid_target", "not_transferable", "prestige_locked",
  "no_active_save", "target_missing", "target_invalid", "write_failed",
];
/** QuestsPage: Status je Kapitel/Vertrag, Limit-Perioden. */
const QUEST_STATUS = ["locked", "active", "completed", "claimed"];
const PERIODS = ["day", "week"];
/** Ländereien-Notiz (EstatesNote.tsx): Grundformen. */
const ESTATE_BASES = ["plot", "trap"];

// ───────────────────────────────────────────────────────────────────────────
// Wertemengen aus dem Content-Katalog (Quelle der Wahrheit)
// ───────────────────────────────────────────────────────────────────────────
const items = Object.values(content.items);
const pets = Object.values(content.pets);
const monsters = Object.values(content.monsters);
const skillIds = Object.keys(content.skills);
const GENERAL_SKILL_IDS = skillIds.filter((id) => !COMBAT_SKILL_IDS.includes(id));
/** Ausnahme: Onboarding.tsx (Skill-Schritte `onboarding.guide.<skill>`) ist nirgends eingebunden (OnboardingGuide ersetzt es); bowcraft (1.4.0) wurde dort nie ergänzt. Entfällt mit der Datei. */
const ONBOARDING_UNMOUNTED_SKILLS = ["bowcraft"];

const itemWeaponEffectTypes = uniq(
  items.flatMap((i) => [i.weaponEffect, ...(i.weaponEffects ?? [])].filter((e): e is NonNullable<typeof e> => !!e).map((e) => e.type)),
);
const itemTargetFamilies = uniq(
  items.flatMap((i) => [i.weaponEffect, ...(i.weaponEffects ?? [])].map((e) => e?.targetFamily).filter((f): f is MonsterFamily => !!f)),
);
const masterPerkKinds = uniq(items.map((i) => i.masterPerk?.kind).filter((k): k is NonNullable<typeof k> => !!k));
const raids = content.raids ?? [];
const tieredSets = content.sets.filter((s) => (s.tiers?.length ?? 0) > 0);
const MASTER_PERK_KINDS = all<NonNullable<(typeof items)[number]["masterPerk"]>["kind"]>({
  doubleYield: true, inputSaver: true, cropSpeed: true, alwaysSucceed: true, buffDuration: true, stunReduction: true,
  successBoost: true, slayerPoints: true,
});

interface Family {
  /** Normalisiertes Muster wie im Quelltext: jede `${…}`-Interpolation steht als `*`. */
  pattern: string;
  /** Werte je `*` (Tupel bei mehreren `*`). */
  values: Array<string | string[]>;
}
const fam = (pattern: string, values: Array<string | string[]>): Family => ({ pattern, values });

/** Einträge je Muster. Reihenfolge = grob nach Datei-/Themengruppe. */
const FAMILIES: Family[] = [
  // Warteschlange / Raid
  fam("queue.blocked.*", QUEUE_BLOCK),
  fam("queue.skip.*", [...QUEUE_SKIP, "raid_ended"]),
  fam("raid.diff.*", RAID_DIFF),
  fam("raid.rec.*", RAID_DIFF),
  fam("raid.mod.*.name", RAID_WEEKLY_MODIFIERS as string[]),
  fam("raid.mod.*.desc", RAID_WEEKLY_MODIFIERS as string[]),
  // Raum n (1…Räume) hat eine Beschreibung; „Rast vor Raum n+1“ gibt es für 1…Räume-1 (RaidScreens: room+1 / room+2).
  fam("raid.rest.line.*", raids.flatMap((r) => r.rooms.slice(1).map((_, i) => String(i + 1)))),
  fam("raid.room.*.desc", raids.flatMap((r) => r.rooms.map((_, i) => String(i + 1)))),
  fam("raid.setTier.*.*", tieredSets.flatMap((s) => (s.tiers ?? []).map((t): string[] => [s.id, String(t.pieces)]))),
  // Mail / Cross-Save
  fam("mail.transfer.error.*", TRANSFER_ERRORS),
  fam("mail.blocked.*", MAIL_BLOCK),
  // Kampf
  fam("combat.defenseType.*", [...MONSTER_DEFENSE_TYPES]),
  fam("combat.defenseType.*.desc", [...MONSTER_DEFENSE_TYPES]),
  fam("combat.dock.*", COMBAT_DOCK_TABS),
  fam("combat.dotEnemy*", ["", ".bleed", ".poison"]),
  fam("combat.dotPlayer*", ["", ".bleed", ".poison"]),
  fam("combat.healSource.*", HEAL_SOURCES),
  fam("combat.log.*", HIT_LOG_KINDS),
  fam("combat.log.cat.*", [...COMBAT_LOG_CATEGORIES]),
  fam("combat.prognosis.*", COMBAT_VERDICTS),
  fam("combat.inflictsHint.*", uniq([...STATUS, ...monsters.map((m) => m.inflict?.type).filter((x): x is StatusType => !!x)])),
  fam("combat.styleEffect.*.*", [
    ...(["attack", "power", "defensive"] satisfies CombatStyle[]).map((s): string[] => ["melee", s]),
    ...(["precise", "fast", "defensive"] satisfies RangedStance[]).map((s): string[] => ["ranged", s]),
    ...(["offensive", "defensive"] satisfies MagicStance[]).map((s): string[] => ["magic", s]),
  ]),
  fam("dungeon.waveKind.*", WAVE_KIND),
  fam("status.*", STATUS),
  fam("status.*.desc", STATUS),
  fam("style.*", STYLE_KEYS),
  fam("skilldesc.*", COMBAT_SKILL_IDS),
  fam("death.chronicle.*", [...MONSTER_FAMILY, "generic", "first", "several", "many"]),
  fam("monsterFamily.*", uniq([...MONSTER_FAMILY, ...itemTargetFamilies])),
  // Gegenstände
  fam("item.consumable.*", uniq([...CONSUMABLE_KIND, ...items.map((i) => i.consumable?.kind).filter((k): k is ConsumableEffectKind => !!k)])),
  fam("itip.buffReplace.*", uniq([...BUFF_CATEGORY, ...items.map((i) => i.buff?.category).filter((c): c is BuffCategory => !!c)])),
  fam("itip.setfx.*", uniq([...SET_EFFECT_KIND, ...content.sets.flatMap((s) => (s.tiers ?? []).flatMap((t) => (t.effects ?? []).map((e) => e.kind)))])),
  fam("item.type.*", ITEM_TYPE),
  fam("item.weaponType.*", uniq([...WEAPON_TYPE, ...items.map((i) => i.weaponType).filter((w): w is WeaponType => !!w)])),
  fam("itip.weaponStyle.*", WEAPON_STYLE),
  fam("itip.masterPerk.*", uniq([...MASTER_PERK_KINDS, ...masterPerkKinds])),
  fam("weaponEffect.*", uniq([...STATUS, ...SPECIAL_EFFECT_TYPES, ...itemWeaponEffectTypes])),
  fam("inv.filter.*", ["all", ...FILTER_CATEGORIES]),
  fam("itemwiki.filter.*", WIKI_FILTERS),
  fam("char.sort**", ITEM_SORT_ALL.map((m): string[] => [m[0]!.toUpperCase(), m.slice(1)])),
  fam("salvage.tab.kind.*", SALVAGE_KIND),
  fam("salvage.tab.src.*", ["inventory", "bank", "both"]),
  fam("storage.shelf.*", [...STORAGE_SHELVES]),
  // Verzauberung / Runen
  fam("enchant.reason.*", ENCHANT_REASON),
  fam("enchant.preview.blocked.*", ENCHANT_PREVIEW_BLOCKED),
  fam("enchant.runeBadge.*", RUNE_BADGES),
  fam("rune.target.hint.*", RUNE_AXES),
  // Begleiter
  fam("companions.role.*", [...PET_ROLES]),
  fam("pet.effect.skill.*", uniq(["huntDoubleRolls", ...pets.map((p) => p.skillEffect.kind)] as PetSkillEffectKind[])),
  fam("pet.passive.*", uniq(pets.map((p) => p.skillEffect.kind))),
  fam("pet.passive.bonusFind.*", uniq([...PET_FIND_POOL, ...pets.map((p) => p.skillEffect.pool).filter((x): x is PetFindPool => !!x)])),
  fam("pet.passive.tierUp.*", uniq(pets.map((p) => p.skillEffect.ladder).filter((x): x is string => !!x))),
  fam("pet.passive.styleDamage.*", WEAPON_STYLE),
  fam("pet.effect.combat.*", uniq(pets.map((p) => p.combatAbility.kind)) as PetAbilityKind[]),
  fam("pet.ability.*", uniq(pets.map((p) => p.combatAbility.kind))),
  fam("pet.ability.*.frost", ["onHitStatus", "delayedDot"]),
  fam("pet.flavor.*", pets.map((p) => p.id)),
  // Aufträge / Ereignisse / Segen
  fam("events.*.name", SKILL_EVENT_IDS as string[]),
  fam("events.*.card", SKILL_EVENT_IDS as string[]),
  fam("orders.tier.*", WORK_ORDER_TIER),
  fam("orders.tier.*.hint", WORK_ORDER_TIER),
  fam("blessing.name.*", BLESSING),
  fam("blessing.flavor.*", BLESSING),
  fam("thieving.risk.*", THIEVING_RISK),
  fam("thieving.risk.*.hint", THIEVING_RISK),
  // Quests / Erfolge / Meisterschaft / Talente
  fam("quests.difficulty.*", QUEST_DIFFICULTY),
  fam("quests.status.*", QUEST_STATUS),
  fam("quests.shop.limit.*", PERIODS),
  fam("quests.svc.back.*", PERIODS),
  fam("quests.svc.done.*", TOKEN_SERVICE_KIND),
  // QuestsPage: nur Dienste mit Zielwahl (`needsTarget`), die Auftragsmarke (orderCall) wählt kein Ziel.
  fam("quests.svc.pick.*", TOKEN_SERVICE_KIND.filter((k) => k !== "orderCall")),
  fam("quests.svc.err.*", [...TOKEN_SERVICE_REASON, "unknown"]),
  fam("quests.svc.tgt.*", ["invalid_target", "no_effect"]),
  fam("quests.svc.tgt.reroll.*", ["invalid_target", "no_effect"]),
  fam("quests.daily.queueReason.*", DAILY_QUEUE_REASON),
  fam("quests.daily.rerollWhy.*", TOKEN_SERVICE_REASON),
  fam("achievements.cat.*", ["all", ...ACH_CATEGORY]),
  fam("achievements.filter.*", ACH_FILTERS),
  fam("achievements.rarity.*", ACH_RARITY),
  fam("mastery.tab.*", MASTERY_TABS),
  fam("mastery.rank.*", MASTERY_RANK),
  fam("talent.reason.*", TALENT_REASON),
  fam("slayer.shop.reason.*", SLAYER_SHOP_REASON),
  // Prestige
  fam("prestige.bilanz.tile.*", LEDGER_TILES),
  fam("prestige.loc.*", PRESTIGE_LOC),
  fam("prestige.points.*", PRESTIGE_POINTS),
  fam("prestige.reason.*", [...PRESTIGE_ASCEND_REASON, "no_active_save", "busy", "backup_failed", "write_failed"]),
  fam("prestige.src.name.*", uniq([...PRESTIGE_SOURCE_IDS, ...PRESTIGE_RESPEC_RETRO_KEYS])),
  fam("prestige.src.rule.*", [...PRESTIGE_SOURCE_IDS]),
  fam("prestige.src.now.*", [...PRESTIGE_SOURCE_IDS]),
  // Lager / Jagd / Taverne / Offline
  fam("newhaven.reason.*", [...CAMP_START_REASON, "already_built", "out_of_bounds", "not_placed", "under_construction", "townhall_first"]),
  fam("newhaven.refineReason.*", CAMP_REFINE_REASON),
  fam("newhaven.boost.*", CAMP_BOOST),
  fam("hunting.reason.*", [...HUNT_SET_REASON, "level"]),
  fam("hunting.badge.*", HUNT_BADGES),
  fam("tavern.race.*", TAVERN_RACE),
  fam("creation.race.*", [...RACES]),
  fam("archetype.*", ARCHETYPES.map((a) => a.id)),
  fam("estates.note.*", ESTATE_BASES),
  fam("estates.note.*s", ESTATE_BASES),
  fam("estates.note.*s.few", ESTATE_BASES),
  fam("offline.combatStopped.*", ["stalemate"]),
  fam("notify.*.title", NOTIFY_KIND),
  fam("notify.*.body", NOTIFY_KIND),
  // Onboarding: Skill-Schritte (alle Nicht-Kampf-Skills) und System-Schritte
  fam("onboarding.guide.*", GENERAL_SKILL_IDS.filter((id) => !ONBOARDING_UNMOUNTED_SKILLS.includes(id))),
  fam("onboarding.guide.*.title", ["combat", "achievements", "mastery", "shop", "bank", "done", "intro"]),
  fam("onboarding.guide.*.body", ["achievements", "mastery", "shop", "bank", "done", "intro"]),
  fam("skillguide.*", skillIds),
  // claude:2026-12-05T11:38:55+01:00 — Hardmode (1.5, H2)
  fam("hardmode.affix.*", [...HARD_AFFIX_IDS]),
  fam("hardmode.affix.*.desc", [...HARD_AFFIX_IDS]),
  fam("hardmode.forced.where.*", ["zone", "elite", "dungeon", "raid", "paragon"]),
  fam("hardmode.forced.where.*.plain", ["zone", "elite", "dungeon", "raid"]),
  fam("hardmode.select.title.*", ["creation", "altar", "forced"]),
  fam("hardmode.select.sub.*", ["creation", "altar", "forced"]),
  fam("hardmode.warn.*", ["raid", "tower", "auto"]),
];

/** Muster, die KEINE Texte sind (kommentiert, so klein wie möglich). */
const NOT_TEXT_PATTERNS: Record<string, string> = {
  "sidebar.*": "data-guide-id der Sidebar-Einträge (DOM-Marker für den Guide), kein i18n-Schlüssel",
  "topbar.*": "data-guide-id der Top-Bar-Einträge (DOM-Marker), kein i18n-Schlüssel",
  "*.body": "`${stepDef.textKey}.body` der Tour-Guides; Wertemenge siehe Teil „Tour-Schritte“ unten (textKey-Listen)",
  "*.title": "`${stepDef.textKey}.title` der Tour-Guides; Wertemenge siehe Teil „Tour-Schritte“ unten (textKey-Listen)",
};

// ───────────────────────────────────────────────────────────────────────────
// Quelltext-Scan
// ───────────────────────────────────────────────────────────────────────────
const RENDERER = path.resolve(__dirname);
const SKIP_DIRS = new Set(["out-verify", "node_modules", "assets", "public", "fonts"]);

function walk(dir: string, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|tsx)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name)) out.push(p);
  }
  return out;
}

interface Source { rel: string; text: string }
function sources(): Source[] {
  return walk(RENDERER)
    .map((f) => ({ rel: path.relative(RENDERER, f).replace(/\\/g, "/"), text: fs.readFileSync(f, "utf8") }))
    // Übersetzungsdateien enthalten die Schlüssel als Daten; die Sprach-Fragmente werden über UI_TEXT geprüft.
    .filter((s) => !s.rel.startsWith("i18n/") && !s.rel.startsWith("synty/") && !s.rel.startsWith("devtools/"));
}

/**
 * Kommentare entfernen (Zeilen-/Blockkommentare), damit Beispiele in Doku-Kommentaren nicht zählen. Bewusst
 * konservativ: nur Kommentare, die eine Zeile beginnen, JSX-Kommentare und ` // ` mit Leerzeichen davor und danach
 * (so wird ein `//` in einem String/URL nie als Kommentar gelesen und schluckt keinen Code).
 */
function stripComments(src: string): string {
  const blank = (m: string): string => m.replace(/[^\n]/g, " ");
  return src
    .replace(/\{\/\*[\s\S]*?\*\/\}/g, blank)
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, blank)
    .replace(/^[ \t]*(\/\/|\*).*$/gm, "")
    .replace(/[ \t]\/\/[ \t].*$/gm, "");
}

const ROOTS = new Set(Object.keys(en).map((k) => k.split(".")[0]!));

/** Dynamische Schlüssel-Muster: Template-Strings mit `${…}` an Schlüssel-Position, `${…}` → `*`. */
function dynamicPatterns(srcs: Source[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  const add = (pattern: string, rel: string): void => {
    out.set(pattern, [...(out.get(pattern) ?? []), rel]);
  };
  for (const s of srcs) {
    const text = stripComments(s.text);
    // (a) jeder Template-String, der wie ein Schlüssel beginnt (bekannte Wurzel) und nur Schlüsselzeichen/Interpolationen trägt
    for (const m of text.matchAll(/`([A-Za-z][A-Za-z0-9_]*\.[A-Za-z0-9_.]*(?:\$\{[^}`]*\}[A-Za-z0-9_.]*)+)`/g)) {
      const pattern = m[1]!.replace(/\$\{[^}]*\}/g, "*");
      if (ROOTS.has(pattern.split(".")[0]!)) add(pattern, s.rel);
    }
    // (b) jeder Template-String direkt in t(…), auch ohne bekannte Wurzel (z. B. `${textKey}.body`)
    for (const m of text.matchAll(/\bt\(\s*`([^`]*\$\{[^`]*)`/g)) {
      add(m[1]!.replace(/\$\{[^}]*\}/g, "*"), s.rel);
    }
  }
  return out;
}

// ───────────────────────────────────────────────────────────────────────────
// Tests
// ───────────────────────────────────────────────────────────────────────────
function expand(f: Family): string[] {
  return f.values.map((v) => {
    const vs = Array.isArray(v) ? v : [v];
    let i = 0;
    return f.pattern.replace(/\*/g, () => vs[i++] ?? "");
  });
}

describe("i18n dynamische Schlüssel (P4, 1.5)", () => {
  it("Familientabelle: Muster eindeutig, Wertemengen nicht leer, Sternzahl passt zur Tupelgröße", () => {
    const seen = new Set<string>();
    const bad: string[] = [];
    for (const f of FAMILIES) {
      if (seen.has(f.pattern)) bad.push(`${f.pattern} doppelt`);
      seen.add(f.pattern);
      const stars = (f.pattern.match(/\*/g) ?? []).length;
      if (f.values.length === 0) bad.push(`${f.pattern} ohne Werte`);
      for (const v of f.values) {
        const n = Array.isArray(v) ? v.length : 1;
        if (n !== stars) bad.push(`${f.pattern}: Wert ${JSON.stringify(v)} passt nicht zu ${stars} Platzhaltern`);
      }
    }
    expect(bad).toEqual([]);
  });

  it("jeder Wert jeder dynamischen Schlüssel-Familie hat einen EN-Text", () => {
    const missing: string[] = [];
    for (const f of FAMILIES) for (const k of expand(f)) if (!(k in en) || en[k]!.trim() === "") missing.push(k);
    expect(missing).toEqual([]);
  });

  it("jede Familie, die der Quelltext verwendet, ist hier eingetragen (neue Muster brechen den Test)", () => {
    const registered = new Set([...FAMILIES.map((f) => f.pattern), ...Object.keys(NOT_TEXT_PATTERNS)]);
    const unknown = [...dynamicPatterns(sources()).entries()]
      .filter(([p]) => !registered.has(p))
      .map(([p, files]) => `${p}  <- ${uniq(files).join(", ")}`);
    expect(unknown).toEqual([]);
  });

  it("jede eingetragene Familie wird im Quelltext tatsächlich verwendet (keine toten Einträge)", () => {
    const used = new Set(dynamicPatterns(sources()).keys());
    const stale = FAMILIES.map((f) => f.pattern).filter((p) => !used.has(p));
    expect(stale).toEqual([]);
  });
});

describe("i18n Tour-/Guide-Schritte (textKey + .title/.body)", () => {
  it("jeder Schritt hat Titel und Text", () => {
    const missing: string[] = [];
    for (const [list, steps] of Object.entries(AREA_TOUR_STEP_LISTS)) {
      for (const s of steps) {
        for (const suffix of [".title", ".body"]) if (!((s.textKey + suffix) in en)) missing.push(`${list}: ${s.textKey}${suffix}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("i18n Navigation (t(page.label))", () => {
  it("jede Seite und jede Sektion der Navigation hat einen EN-Text", () => {
    const labels = [
      ...navigation.flatMap((s) => [s.label, ...s.pages.map((p) => p.label)]),
      ...topBarPages.map((p) => p.label),
    ];
    expect(uniq(labels).filter((l) => !(l in en))).toEqual([]);
  });
});

describe("i18n statische Schlüssel", () => {
  it("jeder literale t(\"…\")-Aufruf im Renderer hat einen EN-Text", () => {
    const missing: string[] = [];
    for (const s of sources()) {
      const text = stripComments(s.text);
      for (const m of text.matchAll(/\bt\(\s*(["'`])([^"'`$\n]+)\1\s*[,)]/g)) {
        if (!(m[2]! in en)) missing.push(`${s.rel}: ${m[2]}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("jeder Schlüssel-Eintrag (`labelKey`/`nameKey`/`descKey`/`titleKey`/… : \"a.b\") existiert in EN", () => {
    const missing: string[] = [];
    for (const s of sources()) {
      const text = stripComments(s.text);
      for (const m of text.matchAll(/\b(?:label|name|desc|title|hint|body|text|note|tooltip|placeholder|aria)Key\s*:\s*(["'])([A-Za-z][A-Za-z0-9_]*(?:\.[A-Za-z0-9_]+)+)\1/g)) {
        const k = m[2]!;
        // `textKey` der Tour-/Onboarding-Schritte ist ein PRÄFIX (`.title`/`.body`), geprüft im Tour-Test.
        if (/^textKey/.test(m[0]!)) continue;
        if (!(k in en)) missing.push(`${s.rel}: ${k}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("jedes Schlüssel-förmige Literal mit bekannter Wurzel (z. B. in Schlüssel-Tabellen) existiert in EN oder ist ein Präfix", () => {
    const missing: string[] = [];
    for (const s of sources()) {
      const text = stripComments(s.text);
      for (const m of text.matchAll(/(["'])([a-z][A-Za-z0-9]*(?:\.[A-Za-z0-9_]+)+)\1/g)) {
        const k = m[2]!;
        if (!ROOTS.has(k.split(".")[0]!) || k in en) continue;
        if (/\.(png|webp|jpg|jpeg|json|ts|tsx|css|js|mjs|ogg|mp3|wav|svg|md|woff2?)$/.test(k)) continue;
        // Präfix-Konvention (`${prefix}.title`) und DOM-Marker (`data-guide-id`/`guideId`) sind keine Texte.
        if (Object.keys(en).some((e) => e.startsWith(k + "."))) continue;
        const line = text.slice(text.lastIndexOf("\n", m.index!) + 1, text.indexOf("\n", m.index!));
        if (/guide-?[Ii]d|data-guide|\bid:/.test(line)) continue;
        missing.push(`${s.rel}: ${k}`);
      }
    }
    expect(missing).toEqual([]);
  });
});

describe("i18n Guard-Selbsttest", () => {
  it("der Scan findet die bekannten Muster (Schutz gegen einen stillschweigend leeren Guard)", () => {
    const srcs = sources();
    const patterns = dynamicPatterns(srcs);
    expect(patterns.size).toBeGreaterThan(80);
    expect(patterns.get("item.consumable.*")).toBeDefined();
    const literal = srcs.reduce((n, s) => n + [...stripComments(s.text).matchAll(/\bt\(\s*(["'`])([^"'`$\n]+)\1\s*[,)]/g)].length, 0);
    expect(literal).toBeGreaterThan(1500);
  });

  it("erkennt eine fehlende Übersetzung (Werkstattkiste-Fall) und deckt alle vier Verbrauchs-Arten ab", () => {
    expect(expand(fam("item.consumable.*", ["workCrate"]))).toEqual(["item.consumable.workCrate"]);
    expect(expand(fam("item.consumable.*", ["doesNotExist"]))[0]! in en).toBe(false);
    const consumable = FAMILIES.find((f) => f.pattern === "item.consumable.*")!;
    expect(consumable.values).toEqual(expect.arrayContaining(["slayerReroll", "blackMarketCrate", "workCrate", "raidFeeWrit"]));
  });
});

describe("i18n Texte aus Engine/Persistenz und Content", () => {
  it("jeder Brief-Schlüssel (`mail.letter.*`), den Engine oder Persistenz vergeben, hat einen EN-Text", () => {
    const pkgs = path.resolve(__dirname, "..", "..", "..", "..", "packages");
    const missing: string[] = [];
    for (const pkg of ["engine", "persistence", "shared", "content"]) {
      const dir = path.join(pkgs, pkg, "src");
      for (const f of fs.readdirSync(dir)) {
        if (!/\.ts$/.test(f) || /\.test\.ts$/.test(f)) continue;
        for (const m of fs.readFileSync(path.join(dir, f), "utf8").matchAll(/["'](mail\.letter\.[A-Za-z0-9_.]+)["']/g)) {
          if (!(m[1]! in en)) missing.push(`${pkg}/${f}: ${m[1]}`);
        }
      }
    }
    expect(missing).toEqual([]);
  });

  // Der Overlay-Wächter (packages/content qa2-ui-images.test.ts) deckt nur die Felder ab, die `collectEnglishStrings` kennt.
  // Inline-lokalisierte Felder außerhalb davon (Raid-Räume, Boss-Phasen, Auftragskunden, …) hat bisher niemand geprüft.
  it("jeder LocalizedString im Content-Katalog trägt alle 7 Sprachen (en/de/es/pt-BR/fr/ru/zh, nicht leer)", () => {
    const LOCALES = ["en", "de", "es", "pt-BR", "fr", "ru", "zh"];
    const known = new Set(LOCALES);
    const missing: string[] = [];
    const seen = new WeakSet<object>();
    let checked = 0;
    const walkContent = (v: unknown, p: string): void => {
      if (!v || typeof v !== "object" || seen.has(v as object)) return;
      seen.add(v as object);
      const o = v as Record<string, unknown>;
      const keys = Object.keys(o);
      if (typeof o.en === "string" && keys.every((k) => known.has(k))) {
        checked++;
        for (const l of LOCALES) if (typeof o[l] !== "string" || !(o[l] as string).trim()) missing.push(`${p} → ${l}`);
        return;
      }
      if (Array.isArray(v)) v.forEach((x, i) => walkContent(x, `${p}[${i}]`));
      else for (const k of keys) walkContent(o[k], p ? `${p}.${k}` : k);
    };
    walkContent(content, "");
    expect(checked).toBeGreaterThan(4000);
    expect(missing).toEqual([]);
  });
});
