import { z } from "zod";
import { getPoolsFromAnalytics, getPoolInfo, getPoolReserves } from "../lib/pools.js";
import { fetchAnalyticsPool } from "../lib/api.js";
import { DEFAULT_CHAIN } from "../lib/client.js";
import { jsonContent } from "../lib/utils.js";

export function registerPoolTools(server) {
  server.tool(
    "get_pools",
    "List top Tinyman v2 liquidity pools on Algorand with TVL, volume, and token pair data.",
    {
      limit: z
        .number()
        .optional()
        .default(50)
        .describe("Maximum number of pools to return (default 50)"),
      offset: z
        .number()
        .optional()
        .default(0)
        .describe("Offset for pagination (default 0)"),
    },
    async ({ limit, offset }) => {
      const pools = await getPoolsFromAnalytics(DEFAULT_CHAIN, { limit, offset });
      return jsonContent(pools);
    }
  );

  server.tool(
    "get_pool",
    "Get detailed on-chain info for a Tinyman v2 pool by asset pair. Returns reserves, fees, LP supply, and pool status.",
    {
      asset1Id: z.number().describe("First asset ID (use 0 for ALGO)"),
      asset2Id: z.number().describe("Second asset ID"),
    },
    async ({ asset1Id, asset2Id }) => {
      const info = await getPoolInfo(DEFAULT_CHAIN, asset1Id, asset2Id);
      const reserves = await getPoolReserves(DEFAULT_CHAIN, info);
      return jsonContent({ pool: info, reserves });
    }
  );

  server.tool(
    "get_pool_analytics",
    "Get analytics data for a Tinyman pool by its address, including volume, TVL, and fees.",
    {
      poolAddress: z.string().describe("Pool account address on Algorand"),
    },
    async ({ poolAddress }) => {
      const data = await fetchAnalyticsPool(DEFAULT_CHAIN, poolAddress);
      return jsonContent(data);
    }
  );
}
