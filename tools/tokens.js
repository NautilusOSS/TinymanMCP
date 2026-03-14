import { z } from "zod";
import { getTokens, getAssetInfo, resolveToken } from "../lib/tokens.js";
import { fetchAnalyticsAsset, fetchAnalyticsAssetPools } from "../lib/api.js";
import { DEFAULT_CHAIN } from "../lib/client.js";
import { jsonContent } from "../lib/utils.js";

export function registerTokenTools(server) {
  server.tool(
    "get_tokens",
    "List tokens traded on Tinyman (Algorand) with liquidity and volume data.",
    {
      symbol: z
        .string()
        .optional()
        .describe("Filter by token symbol (e.g. ALGO, USDC)"),
      limit: z
        .number()
        .optional()
        .default(50)
        .describe("Maximum number of tokens to return (default 50)"),
    },
    async ({ symbol, limit }) => {
      const tokens = await getTokens(DEFAULT_CHAIN, { limit });
      let results = tokens;
      if (symbol) {
        const upper = symbol.toUpperCase();
        results = tokens.filter(
          (t) =>
            (t.symbol ?? t.unit_name ?? "").toUpperCase() === upper
        );
      }
      return jsonContent(results);
    }
  );

  server.tool(
    "get_asset_info",
    "Get on-chain ASA (Algorand Standard Asset) metadata: name, symbol, decimals, total supply, creator.",
    {
      assetId: z.number().describe("Algorand Standard Asset ID (0 for ALGO)"),
    },
    async ({ assetId }) => {
      const info = await getAssetInfo(DEFAULT_CHAIN, assetId);
      return jsonContent(info);
    }
  );

  server.tool(
    "get_asset_analytics",
    "Get Tinyman analytics data for a specific asset including price, volume, and liquidity.",
    {
      assetId: z.number().describe("Algorand Standard Asset ID"),
    },
    async ({ assetId }) => {
      const data = await fetchAnalyticsAsset(DEFAULT_CHAIN, assetId);
      return jsonContent(data);
    }
  );

  server.tool(
    "get_asset_pools",
    "Get all Tinyman pools containing a specific asset.",
    {
      assetId: z.number().describe("Algorand Standard Asset ID"),
      limit: z
        .number()
        .optional()
        .default(50)
        .describe("Maximum number of pools to return (default 50)"),
    },
    async ({ assetId, limit }) => {
      const data = await fetchAnalyticsAssetPools(DEFAULT_CHAIN, assetId, { limit });
      return jsonContent(data);
    }
  );
}
