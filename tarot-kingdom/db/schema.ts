import { sql } from 'drizzle-orm';
import { sqliteTable, text, integer, primaryKey, check, index, uniqueIndex } from 'drizzle-orm/sqlite-core';
export const profiles = sqliteTable('profiles', {
  userId: text('user_id').primaryKey(), name: text('name').notNull(),
  rating: integer('rating').notNull().default(1000), games: integer('games').notNull().default(0),
});
export const rooms = sqliteTable('rooms', {
  code: text('code').primaryKey(), revision: integer('revision').notNull().default(0),
  mutation: text('mutation').notNull(), state: text('state').notNull(), updatedAt: integer('updated_at').notNull(),
});
export const activePlayers = sqliteTable('active_players', {
  userId: text('user_id').primaryKey(), code: text('code').notNull(),
});
export const actions = sqliteTable('actions', {
  code: text('code').notNull(), userId: text('user_id').notNull(), actionId: text('action_id').notNull(),
}, table => [primaryKey({ columns: [table.code, table.userId, table.actionId] })]);
export const ratingResults = sqliteTable('rating_results', {
  code: text('code').notNull(), userId: text('user_id').notNull(),
  previous: integer('previous').notNull(), rating: integer('rating').notNull(),
}, table => [primaryKey({ columns: [table.code, table.userId] })]);

export const avatarWallets = sqliteTable('avatar_wallets', {
  userId: text('user_id').primaryKey(),
  gold: integer('gold').notNull().default(0),
  starterAvatarId: integer('starter_avatar_id'),
  equippedAvatarId: integer('equipped_avatar_id'),
}, table => [
  check('avatar_wallets_nonnegative_gold', sql`${table.gold} >= 0`),
  check('avatar_wallets_valid_starter', sql`${table.starterAvatarId} BETWEEN 0 AND 6`),
  check('avatar_wallets_valid_equipped', sql`${table.equippedAvatarId} BETWEEN 0 AND 21`),
]);
export const avatarOwnership = sqliteTable('avatar_ownership', {
  userId: text('user_id').notNull(),
  avatarId: integer('avatar_id').notNull(),
  raidOilEarnedDay: text('raid_oil_earned_day'),
  mutation: text('mutation').notNull(),
  applied: integer('applied').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.userId, table.avatarId] }),
  check('avatar_ownership_valid_avatar', sql`${table.avatarId} BETWEEN 0 AND 21`),
]);
export const avatarMatchRewards = sqliteTable('avatar_match_rewards', {
  code: text('code').notNull(),
  userId: text('user_id').notNull(),
  gold: integer('gold').notNull(),
  mutation: text('mutation').notNull(),
  credited: integer('credited').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.code, table.userId] }),
  check('avatar_match_rewards_valid_gold', sql`${table.gold} IN (10,15)`),
]);

// Separate receipts leave the previous fixed-award ledger intact for rollback.
export const avatarChipRewards = sqliteTable('avatar_chip_rewards', {
  code: text('code').notNull(),
  userId: text('user_id').notNull(),
  gold: integer('gold').notNull(),
  mutation: text('mutation').notNull(),
  credited: integer('credited').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.code, table.userId] }),
  check('avatar_chip_rewards_valid_gold', sql`typeof(${table.gold}) = 'integer' AND ${table.gold} > 0`),
]);

// One row per authenticated human play; retries cannot double-count a role.
export const playedRoles = sqliteTable('played_roles', {
  userId: text('user_id').notNull(),
  code: text('code').notNull(),
  actionId: text('action_id').notNull(),
  roleKey: text('role_key').notNull(),
}, table => [
  primaryKey({ columns: [table.userId, table.code, table.actionId] }),
]);

export const troyAuthGrants = sqliteTable('troy_auth_grants', {
  state: text('state').primaryKey().notNull(),
  codeHash: text('code_hash').unique().notNull(),
  subject: text('subject').notNull(),
  expiresAt: integer('expires_at').notNull(),
}, table => [index('troy_auth_grants_expiry_idx').on(table.expiresAt)]);

export const shipOwnership = sqliteTable('ship_ownership', {
  userId: text('user_id').notNull(),
  shipId: text('ship_id').notNull(),
  mutation: text('mutation').notNull(),
  applied: integer('applied').notNull().default(0),
}, table => [primaryKey({columns:[table.userId,table.shipId]})]);
export const shipLoadouts = sqliteTable('ship_loadouts', {
  userId: text('user_id').primaryKey(),
  shipId: text('ship_id').notNull(),
});

export const flagLoadouts = sqliteTable('flag_loadouts', {
  userId: text('user_id').primaryKey().notNull(),
  flagId: text('flag_id').notNull(),
});

// The canonical profile ID is shared by browsers linked by a guest transfer.
export const krakenEncounters = sqliteTable('kraken_encounters', {
  userId: text('user_id').notNull(),
  code: text('code').notNull(),
  defeated: integer('defeated').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.userId, table.code] }),
  check('kraken_encounters_defeated_boolean', sql`${table.defeated} IN (0,1)`),
]);

export const crimsonKrakenEncounters = sqliteTable('crimson_kraken_encounters', {
  userId: text('user_id').notNull(),
  code: text('code').notNull(),
  defeated: integer('defeated').notNull().default(0),
}, table => [
  primaryKey({ columns: [table.userId, table.code] }),
  check('crimson_kraken_encounters_defeated_boolean', sql`${table.defeated} IN (0,1)`),
]);

export const cardBackOwnership = sqliteTable('card_back_ownership', {
  userId: text('user_id').notNull(),
  cardBackId: text('card_back_id').notNull(),
  mutation: text('mutation').notNull(),
  applied: integer('applied').notNull().default(0),
}, table => [primaryKey({columns:[table.userId,table.cardBackId]})]);
export const cardBackLoadouts = sqliteTable('card_back_loadouts', {
  userId: text('user_id').primaryKey(),
  cardBackId: text('card_back_id').notNull(),
});

// Keeping a canonical profile ID lets a new browser read the same account
// without copying or merging game, shop, or ranking data.
export const guestTransferCodes = sqliteTable('guest_transfer_codes', {
  userId: text('user_id').primaryKey().notNull(),
  codeHash: text('code_hash').notNull().unique(),
  expiresAt: integer('expires_at').notNull(),
});
export const guestBrowserLinks = sqliteTable('guest_browser_links', {
  sessionId: text('session_id').primaryKey().notNull(),
  userId: text('user_id').notNull(),
  codeHash: text('code_hash').notNull().unique(),
  linkedAt: integer('linked_at').notNull(),
},table=>[index('guest_browser_links_user_idx').on(table.userId)]);

// One Christmas reward per canonical player account and Japan calendar day.
export const christmasDailyBonuses = sqliteTable('christmas_daily_bonuses', {
  userId: text('user_id').notNull(),
  jstDay: text('jst_day').notNull(),
  code: text('code').notNull(),
}, table => [primaryKey({columns:[table.userId,table.jstDay]})]);

// One Christmas table per canonical player account and Japan calendar day.
export const christmasDailyEncounters = sqliteTable('christmas_daily_encounters', {
  userId: text('user_id').notNull(),
  jstDay: text('jst_day').notNull(),
  code: text('code').notNull(),
}, table => [primaryKey({columns:[table.userId,table.jstDay]})]);

// Match settlements maintain these peak values until the Christmas deadline.
export const christmasLeaderboardPeaks = sqliteTable('christmas_leaderboard_peaks', {
  userId: text('user_id').primaryKey(),
  peakRating: integer('peak_rating').notNull(),
});

export const krakenRaidRuns = sqliteTable('kraken_raid_runs', {
  jstDay:text('jst_day').notNull(), userId:text('user_id').notNull(), code:text('code').notNull(),
  name:text('name').notNull(), shipId:text('ship_id').notNull(), multiplier:integer('multiplier').notNull(),
  startChips:integer('start_chips').notNull(), damage:integer('damage'), cannonDamage:integer('cannon_damage').notNull().default(0), settledAt:integer('settled_at'),
  oilSpentMs:integer('oil_spent_ms').notNull().default(0),
  oilDay:text('oil_day').notNull().default('legacy'),
  oilSpentExtraMs:integer('oil_spent_extra_ms').notNull().default(0),
  collectionMultiplier:integer('collection_multiplier'),
}, table=>[
  primaryKey({columns:[table.jstDay,table.userId,table.code]}),
  uniqueIndex('kraken_raid_active_seat').on(table.jstDay,table.userId).where(sql`${table.settledAt} IS NULL`),
  check('raid_oil_spent',sql`${table.oilSpentMs} BETWEEN 0 AND 360000`),
  check('raid_extra_oil_spent',sql`${table.oilSpentExtraMs} BETWEEN 0 AND 231000`),
  check('raid_collection_multiplier',sql`${table.collectionMultiplier} >= 100`),
  check('raid_multiplier',sql`${table.multiplier} BETWEEN 100 AND 200`),
  check('raid_damage',sql`${table.damage} >= 0`),
  check('raid_cannon_damage',sql`${table.cannonDamage} >= 0`),
  index('kraken_raid_ranking_idx').on(table.jstDay,table.damage),
  index('kraken_raid_runs_code_idx').on(table.code),
  index('kraken_raid_personal_oil_idx').on(table.userId,table.oilDay),
  index('kraken_raid_cannon_ranking_idx').on(table.jstDay,table.cannonDamage),
]);

// A persistent community milestone. Run ledgers use the milestone key in
// their existing text scope column, leaving older trial-day rows intact.
export const krakenRaidMilestones = sqliteTable('kraken_raid_milestones', {
  threshold: integer('threshold').primaryKey(),
  openedAt: integer('opened_at').notNull(),
  defeatedAt: integer('defeated_at'),
  finishingRoom: text('finishing_room'),
  level: integer('level').notNull().default(1),
  maxHp: integer('max_hp').notNull().default(3000),
  fleetVersion: integer('fleet_version').notNull().default(0),
});

// Earned at the winning hit. The user-first key also serves the flag locker.
export const krakenRaidTopFinishes = sqliteTable('kraken_raid_top_finishes', {
  userId: text('user_id').notNull(),
  threshold: integer('threshold').notNull(),
}, table => [primaryKey({ columns: [table.userId,table.threshold] })]);

export const krakenRaidLaunch = sqliteTable('kraken_raid_launch', {
  id: integer('id').primaryKey(),
  baselineThreshold: integer('baseline_threshold').notNull(),
  crimsonBaselineThreshold: integer('crimson_baseline_threshold').notNull(),
});

// Freeze the public display name at the exact win that earned each threshold,
// including thresholds that queue behind another active raid.
export const krakenRaidCallers = sqliteTable('kraken_raid_callers', {
  threshold: integer('threshold').primaryKey(),
  displayName: text('display_name').notNull(),
});

export const krakenRaidNormalTargets = sqliteTable('kraken_raid_normal_targets', {
  previousThreshold: integer('previous_threshold').primaryKey(),
  nextThreshold: integer('next_threshold').notNull(),
});

export const referralCodes = sqliteTable('referral_codes', {
  inviter: text('inviter').primaryKey(), code: text('code').notNull().unique(),
});
export const referralClaims = sqliteTable('referral_claims', {
  origin: text('origin').primaryKey(), player: text('player').notNull().unique(),
  inviter: text('inviter').notNull(), closed: integer('closed').notNull().default(0),
  carryMatch: text('carry_match'), matchCode: text('match_code'), mutation: text('mutation'), month: text('month'),
  inviterPoints: integer('inviter_points'), playerPoints: integer('player_points'),
  credited: integer('credited').notNull().default(0),
}, table => [
  index('referral_month_idx').on(table.inviter,table.month,table.inviterPoints),
  index('referral_receipt_idx').on(table.matchCode,table.mutation),
  check('referral_distinct', sql`${table.player} <> ${table.inviter} AND ${table.origin} <> ${table.inviter}`),
]);

export const krakenRaidVictoryPolicy = sqliteTable('kraken_raid_victory_policy', {
  id: integer('id').primaryKey(),
  legacyThroughLevel: integer('legacy_through_level').notNull(),
});
export const krakenRaidVictoryClaims = sqliteTable('kraken_raid_victory_claims', {
  threshold: integer('threshold').notNull(),
  userId: text('user_id').notNull(),
  points: integer('points').notNull(),
  flag: integer('flag').default(0).notNull(),
}, table => [primaryKey({columns:[table.threshold,table.userId]})]);

export const raidCollectionPolicy = sqliteTable('raid_collection_policy', {
  id:integer('id').primaryKey(), startDay:text('start_day').notNull(),
});

// One LINE identity may open one original browser profile without copying data.
export const lineBrowserLinks = sqliteTable('line_browser_links', {
  lineId: text('line_id').primaryKey().notNull(),
  guestId: text('guest_id').notNull().references(() => profiles.userId),
  linkedAt: integer('linked_at').notNull(),
}, table => [
  uniqueIndex('line_browser_links_guest_unique').on(table.guestId),
  check('line_browser_links_line_namespace', sql`${table.lineId} LIKE 'troy:line:%'`),
  check('line_browser_links_guest_namespace', sql`${table.guestId} LIKE 'tarot:guest:%'`),
]);

// Home news is independent of player and raid records.
export const homeNews = sqliteTable('home_news', {
  id: integer('id').primaryKey().notNull(),
  mode: text('mode').notNull(),
  ja: text('ja').notNull(),
  en: text('en').notNull(),
}, table => [
  check('home_news_singleton', sql`${table.id} = 1`),
  check('home_news_mode', sql`${table.mode} IN ('automatic','custom','off')`),
]);
