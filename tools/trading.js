import { z } from "zod";
import { getQuote } from "../lib/quote.js";
import { prepareSwap, prepareAddLiquidity, prepareRemoveLiquidity } from "../lib/builders.js";
import { fetchAnalyticsStats } from "../lib/api.js";
import { DEFAULT_CHAIN } from "../lib/client.js";
import { jsonContent, decodeTxnSummary } from "../lib/utils.js";

export function registerTradingTools(server) {
  server.tool(
    "get_protocol_stats",
    "Get Tinyman protocol-wide statistics including total TVL and volume on Algorand.",
    {},
    async () => {
      const stats = await fetchAnalyticsStats(DEFAULT_CHAIN);
      return jsonContent(stats);
    }
  );

  server.tool(
    "get_quote",
    "Get a swap quote from Tinyman v2 with expected output, rate, fee, price impact, and minimum received. No transaction is built.",
    {
      fromToken: z.string().describe("From token symbol or ASA ID (e.g. 'ALGO', 'USDC', '31566704')"),
      toToken: z.string().describe("To token symbol or ASA ID"),
      amount: z.string().describe("Amount to swap in human-readable units (e.g. '100' for 100 ALGO)"),
      slippage: z
        .number()
        .optional()
        .default(0.5)
        .describe("Allowed slippage percentage (default 0.5)"),
    },
    async ({ fromToken, toToken, amount, slippage }) => {
      const quote = await getQuote(DEFAULT_CHAIN, fromToken, toToken, amount, slippage);
      return jsonContent(quote);
    }
  );

  server.tool(
    "swap_txn",
    "Build unsigned transactions to swap tokens on Tinyman v2 (Algorand). Returns base64-encoded transactions for signing via wallet.",
    {
      fromToken: z.string().describe("From token symbol or ASA ID"),
      toToken: z.string().describe("To token symbol or ASA ID"),
      amount: z.string().describe("Amount to swap in human-readable units"),
      sender: z.string().describe("Sender wallet address"),
      slippage: z
        .number()
        .optional()
        .default(0.5)
        .describe("Allowed slippage percentage (default 0.5)"),
    },
    async ({ fromToken, toToken, amount, sender, slippage }) => {
      const result = await prepareSwap(DEFAULT_CHAIN, fromToken, toToken, amount, sender, slippage);
      result.txnGroup = decodeTxnSummary(result.transactions);
      return jsonContent(result);
    }
  );

  server.tool(
    "add_liquidity_txn",
    "Build unsigned transactions to add liquidity to a Tinyman v2 pool on Algorand. Returns base64-encoded transactions for signing.",
    {
      asset1Id: z.number().describe("First asset ID (use 0 for ALGO)"),
      asset2Id: z.number().describe("Second asset ID"),
      amount1: z.string().describe("Amount of first asset in human-readable units"),
      amount2: z.string().describe("Amount of second asset in human-readable units"),
      sender: z.string().describe("Sender wallet address"),
      slippage: z
        .number()
        .optional()
        .default(0.5)
        .describe("Allowed slippage percentage (default 0.5)"),
    },
    async ({ asset1Id, asset2Id, amount1, amount2, sender, slippage }) => {
      const result = await prepareAddLiquidity(DEFAULT_CHAIN, asset1Id, asset2Id, amount1, amount2, sender, slippage);
      result.txnGroup = decodeTxnSummary(result.transactions);
      return jsonContent(result);
    }
  );

  server.tool(
    "remove_liquidity_txn",
    "Build unsigned transactions to remove liquidity from a Tinyman v2 pool on Algorand. Returns base64-encoded transactions for signing.",
    {
      asset1Id: z.number().describe("First asset ID (use 0 for ALGO)"),
      asset2Id: z.number().describe("Second asset ID"),
      poolTokenAmount: z.string().describe("Amount of pool tokens to burn in human-readable units"),
      sender: z.string().describe("Sender wallet address"),
      slippage: z
        .number()
        .optional()
        .default(0.5)
        .describe("Allowed slippage percentage (default 0.5)"),
    },
    async ({ asset1Id, asset2Id, poolTokenAmount, sender, slippage }) => {
      const result = await prepareRemoveLiquidity(DEFAULT_CHAIN, asset1Id, asset2Id, poolTokenAmount, sender, slippage);
      result.txnGroup = decodeTxnSummary(result.transactions);
      return jsonContent(result);
    }
  );
}
