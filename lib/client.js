import algosdk from "algosdk";
import { createRequire } from "module";
const require = createRequire(import.meta.url);
const config = require("../data/contracts.json");

export const ALGO_ASSET_ID = 0;
export const DEFAULT_CHAIN = "algorand";

export function getChainConfig(chain) {
  const c = config[chain];
  if (!c) throw new Error(`Unsupported chain: ${chain}. Available: ${Object.keys(config).join(", ")}`);
  return c;
}

export function getAlgodClient(chain) {
  const c = getChainConfig(chain);
  return new algosdk.Algodv2(c.algodToken || "", c.algodUrl, c.algodPort);
}

export function getIndexerClient(chain) {
  const c = getChainConfig(chain);
  return new algosdk.Indexer("", c.indexerUrl, 443);
}

export function getNetwork(chain) {
  const c = getChainConfig(chain);
  return c.network;
}

export function isAlgo(assetId) {
  return assetId === 0;
}

export { algosdk };
