import { poolUtils } from "@tinymanorg/tinyman-js-sdk";
import { getAlgodClient, getNetwork } from "./client.js";
import { fetchAnalyticsPools } from "./api.js";

const CACHE_TTL = 60_000;
let poolCache = null;
let poolCacheChain = null;
let poolCachedAt = 0;

export async function getPoolsFromAnalytics(chain, opts = {}) {
  if (poolCache && poolCacheChain === chain && Date.now() - poolCachedAt < CACHE_TTL) {
    return poolCache;
  }
  const data = await fetchAnalyticsPools(chain, opts);
  const list = data.results ?? data ?? [];
  poolCache = list;
  poolCacheChain = chain;
  poolCachedAt = Date.now();
  return list;
}

export async function getPoolInfo(chain, asset1Id, asset2Id) {
  const client = getAlgodClient(chain);
  const network = getNetwork(chain);
  return poolUtils.v2.getPoolInfo({
    network,
    client,
    asset1ID: asset1Id,
    asset2ID: asset2Id,
  });
}

export async function getPoolReserves(chain, poolInfo) {
  const client = getAlgodClient(chain);
  return poolUtils.v2.getPoolReserves(client, poolInfo);
}

export async function findPool(chain, asset1Id, asset2Id) {
  const info = await getPoolInfo(chain, asset1Id, asset2Id);
  if (!info || !info.account) return null;
  return info;
}
