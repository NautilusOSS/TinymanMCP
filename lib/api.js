import { createRequire } from "module";
const require = createRequire(import.meta.url);
const config = require("../data/contracts.json");

const DEFAULT_TIMEOUT = 10_000;

function getConfig(chain) {
  const c = config[chain];
  if (!c) throw new Error(`Unsupported chain: ${chain}`);
  return c;
}

async function get(url) {
  const res = await fetch(url, { signal: AbortSignal.timeout(DEFAULT_TIMEOUT) });
  if (!res.ok) throw new Error(`API ${res.status}: ${url}`);
  return res.json();
}

export async function fetchAnalyticsStats(chain) {
  const c = getConfig(chain);
  return get(`${c.analyticsUrl}/general-statistics/`);
}

export async function fetchAnalyticsPools(chain, { limit = 50, offset = 0, ordering = "-total_amount_in_usd" } = {}) {
  const c = getConfig(chain);
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset), ordering });
  return get(`${c.analyticsUrl}/pools/?${params}`);
}

export async function fetchAnalyticsPool(chain, poolAddress) {
  const c = getConfig(chain);
  return get(`${c.analyticsUrl}/pools/${poolAddress}/`);
}

export async function fetchAnalyticsAssets(chain, { limit = 50, offset = 0, ordering = "-total_amount_in_usd" } = {}) {
  const c = getConfig(chain);
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset), ordering });
  return get(`${c.analyticsUrl}/assets/?${params}`);
}

export async function fetchAnalyticsAsset(chain, assetId) {
  const c = getConfig(chain);
  return get(`${c.analyticsUrl}/assets/${assetId}/`);
}

export async function fetchAnalyticsAssetPools(chain, assetId, { limit = 50, offset = 0 } = {}) {
  const c = getConfig(chain);
  const id = String(assetId);
  const params = new URLSearchParams({
    limit: String(limit),
    offset: String(offset),
    ordering: "-liquidity_in_usd",
    search: id,
  });
  const data = await get(`${c.analyticsUrl}/pools/?${params}`);
  const results = (data.results || data).filter(
    (p) => String(p.asset_1?.id) === id || String(p.asset_2?.id) === id
  );
  return results;
}
