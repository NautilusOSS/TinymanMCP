import { Swap, SwapType, AddLiquidity, RemoveLiquidity, poolUtils } from "@tinymanorg/tinyman-js-sdk";
import { getAlgodClient, getNetwork } from "./client.js";
import { resolveToken, getAssetId, getDecimals } from "./tokens.js";
import { toBaseUnits, fromBaseUnits, encodeTxns } from "./utils.js";

export async function prepareSwap(chain, fromSymbol, toSymbol, amount, sender, slippage = 0.5) {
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
  const fromDecimals = getDecimals(fromToken);
  const toDecimals = getDecimals(toToken);
  const baseAmount = toBaseUnits(amount, fromDecimals);
  const slippageFraction = slippage / 100;

  const pool = await poolUtils.v2.getPoolInfo({
    network,
    client,
    asset1ID: Math.min(fromId, toId),
    asset2ID: Math.max(fromId, toId),
  });
  if (!pool || !pool.account) throw new Error(`No Tinyman v2 pool found for ${fromSymbol}/${toSymbol}`);

  const quote = await Swap.v2.getQuote({
    type: SwapType.FixedInput,
    pool,
    amount: baseAmount,
    assetIn: { id: fromId, decimals: fromDecimals },
    assetOut: { id: toId, decimals: toDecimals },
    network,
    slippage: slippageFraction,
  });

  const swapTxns = await Swap.v2.generateTxns({
    client,
    network,
    quote,
    swapType: SwapType.FixedInput,
    slippage: slippageFraction,
    initiatorAddr: sender,
  });

  const transactions = encodeTxns(swapTxns);

  const d = quote.type === "direct" ? quote.data.quote : (quote.data || quote);
  const outAmount = BigInt(d.output_amount ?? d.assetOutAmount ?? 0);
  const slippageMul = 1 - slippageFraction;
  const defaultMinOut = BigInt(Math.floor(Number(outAmount) * slippageMul));
  const minOut = BigInt(d.output_amount_arg ?? d.assetOutAmountWithSlippage ?? defaultMinOut);
  const expectedOutput = fromBaseUnits(outAmount, toDecimals);
  const rate = Number(amount) > 0 ? Number(expectedOutput) / Number(amount) : 0;

  return {
    transactions,
    details: {
      action: "swap",
      chain,
      fromToken: fromToken.symbol ?? fromToken.unit_name,
      toToken: toToken.symbol ?? toToken.unit_name,
      fromAmount: amount.toString(),
      expectedOutput,
      minReceived: fromBaseUnits(minOut, toDecimals),
      slippage,
      rate,
      sender,
    },
  };
}

export async function prepareAddLiquidity(chain, asset1Id, asset2Id, amount1, amount2, sender, slippage = 0.5) {
  const client = getAlgodClient(chain);
  const network = getNetwork(chain);

  const token1 = await resolveToken(chain, String(asset1Id));
  const token2 = await resolveToken(chain, String(asset2Id));
  const dec1 = getDecimals(token1);
  const dec2 = getDecimals(token2);

  const base1 = toBaseUnits(amount1, dec1);
  const base2 = toBaseUnits(amount2, dec2);

  const poolInfo = await poolUtils.v2.getPoolInfo({
    network,
    client,
    asset1ID: asset1Id,
    asset2ID: asset2Id,
  });
  if (!poolInfo || !poolInfo.account) throw new Error(`No Tinyman v2 pool found for ${asset1Id}/${asset2Id}`);

  // SDK's pool.asset1ID/asset2ID ordering may differ from our input ordering
  const [pA1Amt, pA1Dec, pA2Amt, pA2Dec] =
    poolInfo.asset1ID === asset1Id
      ? [base1, dec1, base2, dec2]
      : [base2, dec2, base1, dec1];

  const poolAddr = poolInfo.account.address().toString();

  const quote = AddLiquidity.v2.flexible.getQuote({
    pool: poolInfo,
    asset1: { amount: pA1Amt, decimals: pA1Dec },
    asset2: { amount: pA2Amt, decimals: pA2Dec },
  });

  const addLiqTxns = await AddLiquidity.v2.flexible.generateTxns({
    network,
    client,
    initiatorAddr: sender,
    poolAddress: poolAddr,
    asset1In: quote.asset1In,
    asset2In: quote.asset2In,
    poolTokenOut: quote.poolTokenOut,
    minPoolTokenAssetAmount: quote.minPoolTokenAssetAmountWithSlippage,
  });

  const transactions = encodeTxns(addLiqTxns);

  return {
    transactions,
    details: {
      action: "add_liquidity",
      chain,
      asset1Id: poolInfo.asset1ID,
      asset2Id: poolInfo.asset2ID,
      amount1: amount1.toString(),
      amount2: amount2.toString(),
      sender,
    },
  };
}

export async function prepareRemoveLiquidity(chain, asset1Id, asset2Id, poolTokenAmount, sender, slippage = 0.5) {
  const client = getAlgodClient(chain);
  const network = getNetwork(chain);

  const poolInfo = await poolUtils.v2.getPoolInfo({
    network,
    client,
    asset1ID: asset1Id,
    asset2ID: asset2Id,
  });
  if (!poolInfo || !poolInfo.account) throw new Error(`No Tinyman v2 pool found for ${a1}/${a2}`);

  const poolReserves = await poolUtils.v2.getPoolReserves(client, poolInfo);
  const lpDecimals = 6;
  const poolTokenIn = toBaseUnits(poolTokenAmount, lpDecimals);
  const slippageFraction = slippage / 100;

  const quote = RemoveLiquidity.v2.getQuote({
    pool: poolInfo,
    reserves: poolReserves,
    poolTokenIn,
  });

  const removeLiqTxns = await RemoveLiquidity.v2.generateTxns({
    client,
    pool: poolInfo,
    initiatorAddr: sender,
    poolTokenIn: quote.poolTokenIn.amount,
    minAsset1Amount: quote.asset1Out.amount,
    minAsset2Amount: quote.asset2Out.amount,
    slippage: slippageFraction,
  });

  const transactions = encodeTxns(removeLiqTxns);

  return {
    transactions,
    details: {
      action: "remove_liquidity",
      chain,
      asset1Id: poolInfo.asset1ID,
      asset2Id: poolInfo.asset2ID,
      poolTokenAmount: poolTokenAmount.toString(),
      sender,
    },
  };
}
