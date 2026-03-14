import { Swap, SwapType, poolUtils } from "@tinymanorg/tinyman-js-sdk";
import { getAlgodClient, getNetwork } from "./client.js";
import { resolveToken, getAssetId, getDecimals } from "./tokens.js";
import { toBaseUnits, fromBaseUnits } from "./utils.js";

export async function getQuote(chain, fromSymbol, toSymbol, amount, slippage = 0.5) {
  const fromToken = await resolveToken(chain, fromSymbol);
  if (!fromToken) throw new Error(`Token "${fromSymbol}" not found`);
  const toToken = await resolveToken(chain, toSymbol);
  if (!toToken) throw new Error(`Token "${toSymbol}" not found`);

  const fromId = getAssetId(fromToken);
  const toId = getAssetId(toToken);
  if (fromId === null || toId === null) throw new Error("Cannot resolve asset IDs");
  if (fromId === toId) throw new Error("From and to tokens must be different");

  const client = getAlgodClient(chain);
  const network = getNetwork(chain);

  const pool = await poolUtils.v2.getPoolInfo({
    network,
    client,
    asset1ID: Math.min(fromId, toId),
    asset2ID: Math.max(fromId, toId),
  });

  if (!pool || !pool.account) throw new Error(`No Tinyman v2 pool found for ${fromSymbol}/${toSymbol}`);

  const fromDecimals = getDecimals(fromToken);
  const toDecimals = getDecimals(toToken);
  const baseAmount = toBaseUnits(amount, fromDecimals);
  const slippageFraction = slippage / 100;

  const quote = await Swap.v2.getQuote({
    type: SwapType.FixedInput,
    pool,
    amount: baseAmount,
    assetIn: { id: fromId, decimals: fromDecimals },
    assetOut: { id: toId, decimals: toDecimals },
    network,
    slippage: slippageFraction,
  });

  const d = quote.type === "direct" ? quote.data.quote : (quote.data || quote);

  const outAmount = BigInt(d.output_amount ?? d.assetOutAmount ?? 0);
  const slippageMul = 1 - slippage / 100;
  const defaultMinOut = BigInt(Math.floor(Number(outAmount) * slippageMul));
  const minOut = BigInt(d.output_amount_arg ?? d.assetOutAmountWithSlippage ?? defaultMinOut);
  const toAmountStr = fromBaseUnits(outAmount, toDecimals);
  const fromAmountNum = Number(amount);
  const toAmountNum = Number(toAmountStr);
  const rate = fromAmountNum > 0 ? toAmountNum / fromAmountNum : 0;
  const inverseRate = toAmountNum > 0 ? fromAmountNum / toAmountNum : 0;

  const swapFee = d.swap_fee ?? d.swapFee ?? "0";
  const feeStr = fromBaseUnits(BigInt(swapFee), fromDecimals);
  const priceImpact = d.price_impact ?? d.priceImpact ?? "0";
  const txnFee = d.transaction_fee ?? "0";

  return {
    poolAddress: pool.account?.address?.() ? pool.account.address().toString() : null,
    fromToken: { symbol: fromToken.symbol ?? fromToken.unit_name, id: fromId, decimals: fromDecimals },
    toToken: { symbol: toToken.symbol ?? toToken.unit_name, id: toId, decimals: toDecimals },
    fromAmount: amount.toString(),
    toAmount: toAmountStr,
    rate,
    inverseRate,
    fee: feeStr,
    transactionFee: fromBaseUnits(BigInt(txnFee), 6),
    priceImpact: String(priceImpact),
    minReceived: fromBaseUnits(minOut, toDecimals),
    slippage,
    swapType: "FixedInput",
    quoteType: quote.type ?? "direct",
  };
}
