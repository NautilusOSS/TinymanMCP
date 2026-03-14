import algosdk from "algosdk";

export function toBaseUnits(amount, decimals) {
  const parts = String(amount).split(".");
  const whole = parts[0];
  const frac = (parts[1] || "").padEnd(decimals, "0").slice(0, decimals);
  return BigInt(whole + frac);
}

export function fromBaseUnits(value, decimals) {
  const s = String(value).padStart(decimals + 1, "0");
  const whole = s.slice(0, s.length - decimals) || "0";
  const frac = s.slice(s.length - decimals);
  return `${whole}.${frac}`.replace(/\.?0+$/, "") || "0";
}

export function jsonContent(data) {
  const text = JSON.stringify(data, (_, v) => (typeof v === "bigint" ? v.toString() : v), 2);
  return { content: [{ type: "text", text }] };
}

export function encodeTxns(signerTxns) {
  const items = Array.isArray(signerTxns) ? signerTxns : [];
  const txns = [];
  for (const item of items) {
    if (item && item.txn) {
      const bytes = algosdk.encodeUnsignedTransaction(item.txn);
      txns.push(Buffer.from(bytes).toString("base64"));
    } else if (Array.isArray(item)) {
      for (const sub of item) {
        if (sub && sub.txn) {
          const bytes = algosdk.encodeUnsignedTransaction(sub.txn);
          txns.push(Buffer.from(bytes).toString("base64"));
        }
      }
    }
  }
  return txns;
}

export function decodeTxnSummary(base64Txns) {
  return base64Txns.map((b64, i) => {
    const txn = algosdk.decodeUnsignedTransaction(Buffer.from(b64, "base64"));
    const row = { "#": i + 1, type: txn.type ?? "?" };
    if (txn.type === "pay") {
      row.amount = Number(txn.amount ?? 0) / 1e6;
    } else if (txn.type === "appl") {
      row.appId = Number(txn.appIndex ?? 0);
    } else if (txn.type === "axfer") {
      row.assetId = Number(txn.assetIndex ?? 0);
      row.amount = Number(txn.amount ?? 0);
    }
    return row;
  });
}
