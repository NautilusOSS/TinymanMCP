import { getAlgodClient, getIndexerClient, ALGO_ASSET_ID } from "./client.js";
import { fetchAnalyticsAssets } from "./api.js";

const CACHE_TTL = 60_000;
let tokenCache = null;
let tokenCacheChain = null;
let tokenCachedAt = 0;

const ALGO_TOKEN = {
  id: 0,
  name: "Algorand",
  symbol: "ALGO",
  decimals: 6,
  unit_name: "ALGO",
  is_verified: true,
};

export async function getTokens(chain, opts = {}) {
  if (tokenCache && tokenCacheChain === chain && Date.now() - tokenCachedAt < CACHE_TTL) {
    return tokenCache;
  }
  const data = await fetchAnalyticsAssets(chain, opts);
  const list = data.results ?? data ?? [];

  const hasAlgo = list.some((t) => t.id === 0 || t.id === "0");
  if (!hasAlgo) list.unshift(ALGO_TOKEN);

  tokenCache = list;
  tokenCacheChain = chain;
  tokenCachedAt = Date.now();
  return list;
}

export async function getAssetInfo(chain, assetId) {
  if (assetId === 0) return ALGO_TOKEN;
  const client = getAlgodClient(chain);
  const info = await client.getAssetByID(assetId).do();
  return {
    id: assetId,
    name: info.params?.name ?? `ASA-${assetId}`,
    symbol: info.params?.["unit-name"] ?? info.params?.unitName ?? `ASA-${assetId}`,
    decimals: info.params?.decimals ?? 0,
    total: info.params?.total,
    url: info.params?.url,
    creator: info.params?.creator,
    is_verified: false,
  };
}

export async function resolveToken(chain, symbolOrId) {
  if (typeof symbolOrId === "string" && symbolOrId.toUpperCase() === "ALGO") {
    return ALGO_TOKEN;
  }

  const asNum = Number(symbolOrId);
  if (!isNaN(asNum) && asNum >= 0) {
    if (asNum === 0) return ALGO_TOKEN;
    try {
      return await getAssetInfo(chain, asNum);
    } catch (_) { /* fall through */ }
  }

  if (typeof symbolOrId === "string") {
    const tokens = await getTokens(chain);
    const upper = symbolOrId.toUpperCase();
    const match = tokens.find(
      (t) => (t.symbol ?? t.unit_name ?? "").toUpperCase() === upper
    );
    if (match) return match;
  }

  return null;
}

export function getAssetId(token) {
  if (!token) return null;
  if (typeof token.id === "number") return token.id;
  if (typeof token.id === "string") return Number(token.id);
  return null;
}

export function getDecimals(token) {
  if (!token) return 6;
  return token.decimals ?? 6;
}
