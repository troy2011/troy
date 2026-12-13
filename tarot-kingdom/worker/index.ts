import handler from "vinext/server/fetch-handler";
import { runWithConnectorBinding } from "../lib/connector-context";
import type { ConnectorBinding } from "../lib/connector-contract.mjs";
import troyArt from '../server/assets/troy-flag.webp?inline';
import raidGuide from '../server/assets/kraken-raid-field-guide.html?raw';
import { serveRaidGuide } from '../server/raid-guide.mjs';
import { handleApi } from '../server/api.mjs';
import { handleTroyBridge, readTroyBridgeConfig, readTarotIdentity } from '../server/troy-auth.mjs';

import { createGuestSession, readGuestIdentity } from '../server/guest-session.mjs';

import { handleLineBrowserTransfer, resolveLineBrowserProfile } from '../server/line-browser-transfer.mjs';
import { handleHomeNews } from '../server/home-news.mjs';
import { handleGuestTransfer } from '../server/guest-transfer.mjs';

const readTroyFlagArt = () => Uint8Array.from(atob(troyArt.split(',')[1]), c => c.charCodeAt(0));

const worker = {
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext<{ CONNECTORS?: ConnectorBinding }>) {
    const pathname = new URL(request.url).pathname;
    if (pathname === '/api/tabletop-release' && request.method === 'GET') {
      return Response.json({id:import.meta.env.VITE_TABLETOP_RELEASE,protocol:1},{headers:{'Cache-Control':'no-store'}});
    }
    if (pathname === '/api/home-news' || pathname === '/api/home-news/editor') {
      const identity = pathname.endsWith('/editor')
        ? await readTarotIdentity(request, readTroyBridgeConfig(env))
        : null;
      return handleHomeNews(request, env.DB, {identity, editorId:env.KT_HOME_NEWS_EDITOR_ID});
    }
    if (pathname.startsWith('/auth/troy/')) return handleTroyBridge(request, readTroyBridgeConfig(env), { db: env.DB });
    if (pathname.startsWith('/api/') || pathname === '/tarot-kingdom-raid-guide.html') {
      const bridge = readTroyBridgeConfig(env);
      const readReferralGuest = () => readGuestIdentity(request, env.DB, { browserLinks:true });
      const troyIdentity = await readTarotIdentity(request, bridge);
      if (pathname === '/api/line-browser-transfer')
        return handleLineBrowserTransfer(request, env.DB, troyIdentity, await readReferralGuest());
      const identity = await resolveLineBrowserProfile(env.DB, troyIdentity)
        ?? (pathname === '/api/referrals/share' ? null : await readReferralGuest());
      if (pathname === '/tarot-kingdom-raid-guide.html')
        return serveRaidGuide(request,env.DB,{ enabled:env.KRAKEN_RAID_PREVIEW==='1', identity, readGuide:()=>raidGuide, hiddenLeaderboardProfileId:env.TROY_HIDDEN_LEADERBOARD_PROFILE_ID });
      if (pathname === '/api/guest-session') return createGuestSession(request, env.DB, identity, env.TAROT_REFERRALS === 'on');
      if (pathname.startsWith('/api/guest-transfer/')) return handleGuestTransfer(request,env.DB,identity);
      return handleApi(request, env.DB, { identity, referralMode:env.TAROT_REFERRALS, readReferralGuest, lineAvailable: Boolean(bridge), raidPreview: env.KRAKEN_RAID_PREVIEW === '1', raidEntryPaused: env.KRAKEN_RAID_ENTRY_PAUSED === '1', guestAvailable: true, privateFlagOwnerId: env.TROY_PRIVATE_FLAG_PROFILE_ID, hiddenLeaderboardProfileId: env.TROY_HIDDEN_LEADERBOARD_PROFILE_ID, readTroyFlagArt });
    }
    let binding = ctx.props?.CONNECTORS;
    // Local preview emulates the same request-scoped capability. This branch and
    // the auxiliary service binding are absent from production builds.
    if (import.meta.env.DEV && !binding && env.CONNECTORS) {
      const preview = env.CONNECTORS;
      const expiresAt = Date.now() + 60_000;
      binding = {
        async getContext() {
          if (Date.now() >= expiresAt) return { status: "request_context_expired" };
          return preview.getContext?.() ?? { status: "binding_unavailable" };
        },
        async invoke(connectorId, actionName, args) {
          if (Date.now() >= expiresAt) {
            return { status: "request_context_expired", message: "This request has expired. Please try again." };
          }
          return preview.invoke(connectorId, actionName, args);
        },
      };
    }
    return runWithConnectorBinding(binding, () => handler.fetch(request, env, ctx));
  },
};

export default worker;
