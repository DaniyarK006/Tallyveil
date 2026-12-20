import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { isTestnetUnifiedAddress, MAX_FILE_BYTES, PROFILE_FORMAT, SNAPSHOT_FORMAT, referenceFromMemo, validateSnapshot } from "../src/ledger.mjs";

const TXID = /^[a-f0-9]{64}$/;

export function zalletRpc(method, ...params) {
  const config = process.env.TALLYVEIL_ZALLET_CONFIG || process.env.ZCASH_WORKSPACE_ZALLET_CONFIG || process.env.QUIETCLOSE_ZALLET_CONFIG;
  const options = config ? ["--config", config] : [];
  try {
    return JSON.parse(execFileSync(process.env.TALLYVEIL_ZALLET_BIN || process.env.ZCASH_WORKSPACE_ZALLET_BIN || process.env.QUIETCLOSE_ZALLET_BIN || "zallet", [
      ...options, "rpc", method, ...params.map(value => JSON.stringify(value)),
    ], {
      encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 20_000, maxBuffer: 8_000_000,
    }));
  } catch {
    throw new Error(`Zallet ${method} failed. Check that your testnet wallet is running, synced and using the documented RPC response format.`);
  }
}

export function walletProfile(rpc, address) {
  if (!isTestnetUnifiedAddress(address)) throw new Error("Expected a testnet Unified Address starting with utest1.");
  const receivers = rpc("z_listunifiedreceivers", address);
  if (Object.keys(receivers ?? {}).length !== 1 || receivers.orchard !== address) {
    throw new Error("Generate an Orchard-only testnet Unified Address in the receiving wallet.");
  }
  return { format: PROFILE_FORMAT, network: "test", address, receiver: receivers.orchard };
}

function syncedHeight(rpc) {
  const status = rpc("getwalletstatus");
  const height = status?.fully_synced_height;
  if (status?.locked !== false || !Number.isSafeInteger(height) || height < 1 ||
      (typeof status.wallet_tip === "number" && status.wallet_tip !== height) ||
      (typeof status.node_tip === "number" && status.node_tip !== height)) {
    throw new Error("Wait for the wallet to finish syncing before exporting a snapshot.");
  }
  return height;
}

function memoForSnapshot(output) {
  if (typeof output.memo !== "string" || !/^(?:[a-fA-F0-9]{2}){1,512}$/.test(output.memo)) {
    throw new Error("A matching wallet output has no raw memo. Enable wallet memo fetching, then export again.");
  }
  const memoText = Buffer.from(output.memo, "hex").toString("utf8").replace(/\0+$/, "");
  return referenceFromMemo(memoText) ? output.memo : "f6";
}

export function captureSnapshot(rpc, address, txids) {
  walletProfile(rpc, address);
  if (txids.length > 250 || txids.some(txid => !TXID.test(txid))) {
    throw new Error("Provide up to 250 lowercase 64-character transaction IDs from the receiving wallet.");
  }
  const height = syncedHeight(rpc);
  const notes = [];
  for (const txid of new Set(txids)) {
    const transaction = rpc("z_viewtransaction", txid);
    if (transaction?.txid !== txid || !Number.isSafeInteger(transaction.confirmations) || !Array.isArray(transaction.outputs)) {
      throw new Error("Zallet returned an incomplete transaction. Check your wallet version.");
    }
    if (transaction.status === "expired" || transaction.confirmations < 0) continue;
    for (const output of transaction.outputs) {
      if (!["orchard", "ironwood"].includes(output.pool) || output.address !== address ||
          output.outgoing !== false || output.walletInternal === true) continue;
      notes.push({
        pool: output.pool, txid, outindex: output.action, amountZat: output.valueZat,
        confirmations: transaction.confirmations, memo: memoForSnapshot(output), change: false,
      });
    }
  }
  if (height !== syncedHeight(rpc)) throw new Error("The wallet advanced while reading history. Run the same export again.");
  const snapshot = {
    format: SNAPSHOT_FORMAT, source: "zallet", network: "test",
    address, height, capturedAt: new Date().toISOString(), notes,
  };
  validateSnapshot(snapshot, address);
  return snapshot;
}

function writePrivate(path, value) {
  const text = JSON.stringify(value, null, 2) + "\n";
  if (Buffer.byteLength(text) > MAX_FILE_BYTES) throw new Error("The snapshot exceeds the 2 MB import limit.");
  writeFileSync(path, text, { flag: "wx", mode: 0o600 });
}

function main() {
  const [command, address, input, output, ...extra] = process.argv.slice(2);
  if (command === "profile" && address && input && !output) {
    writePrivate(input, walletProfile(zalletRpc, address));
    return;
  }
  if (command === "snapshot" && address && input && output && !extra.length) {
    const txids = readFileSync(input, "utf8").replace(/^\uFEFF/, "").trim().split(/\s+/).filter(Boolean);
    writePrivate(output, captureSnapshot(zalletRpc, address, txids));
    return;
  }
  throw new Error("Usage: node scripts/wallet.mjs profile <utest1-address> <profile.json>\n       node scripts/wallet.mjs snapshot <utest1-address> <txids.txt> <snapshot.json>");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    main();
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
