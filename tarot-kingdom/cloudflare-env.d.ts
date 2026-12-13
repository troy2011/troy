declare namespace Cloudflare {
  interface Env {
    TAROT_REFERRALS?: string;
    KRAKEN_RAID_PREVIEW?: string;
    KRAKEN_RAID_ENTRY_PAUSED?: string;
    TROY_PRIVATE_FLAG_PROFILE_ID?: string;
    TROY_HIDDEN_LEADERBOARD_PROFILE_ID?: string;
    KT_HOME_NEWS_EDITOR_ID?: string;
    DB?: D1Database;
    BUCKET?: R2Bucket;
    TROY_AUTH_ORIGIN?: string;
    TROY_TAROT_BRIDGE_KEY?: string;
    TROY_TAROT_SESSION_KEY?: string;
  }
}
