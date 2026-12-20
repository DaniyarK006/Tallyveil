import assert from "node:assert/strict";
import test from "node:test";
import { captureSnapshot, walletProfile } from "../scripts/wallet.mjs";
import { DEMO_ADDRESS, DEMO_CAMPAIGN, demoSnapshot } from "../src/demo.mjs";
import { reconcile, validateSnapshot } from "../src/ledger.mjs";

const RECEIPT = demoSnapshot().notes[0];
const TXID = RECEIPT.txid;
const FOUND = {
  pool: "ironwood", address: DEMO_ADDRESS, outgoing: false, walletInternal: false,
  action: 0, valueZat: RECEIPT.amountZat, memo: RECEIPT.memo,
};
const SYNCED = { locked: false, fully_synced_height: 4_730_201, wallet_tip: 4_730_201, node_tip: 4_730_201 };
const METHODS = {
  z_listunifiedreceivers: { orchard: DEMO_ADDRESS },
  getwalletstatus: SYNCED,
  z_viewtransaction: { txid: TXID, confirmations: 2, status: "mined", outputs: [FOUND] },
};
const rpc = (method, argument) => {
  if (method === "z_viewtransaction") assert.equal(argument, TXID);
  if (method === "z_listunifiedreceivers") assert.equal(argument, DEMO_ADDRESS);
  return structuredClone(METHODS[method]);
};

test("wallet adapter maps a fixture matching Zallet's response into the reconciliation engine", () => {
  const profile = walletProfile(rpc, DEMO_ADDRESS);
  assert.equal(profile.receiver, DEMO_ADDRESS);
  let readCount = 0;
  const spy = (method, argument) => {
    if (method === "z_viewtransaction") readCount += 1;
    return rpc(method, argument);
  };
  const snapshot = captureSnapshot(spy, DEMO_ADDRESS, [TXID, TXID]);
  assert.equal(readCount, 1);
  assert.equal(snapshot.source, "zallet");
  const { rows } = reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(snapshot, DEMO_ADDRESS));
  assert.equal(rows[0].status, "Funded");
});

test("adapter refuses stale/locked wallet snapshots and an address with extra receivers", () => {
  assert.throws(() => captureSnapshot(method => method === "getwalletstatus"
    ? { ...SYNCED, locked: true } : METHODS[method], DEMO_ADDRESS, [TXID]), /syncing/);
  let checks = 0;
  assert.throws(() => captureSnapshot((method, ...params) => method === "getwalletstatus"
    ? { locked: false, fully_synced_height: SYNCED.fully_synced_height + checks++ } : rpc(method, ...params),
  DEMO_ADDRESS, [TXID]), /advanced/);
  assert.throws(() => walletProfile(() => ({ orchard: DEMO_ADDRESS, p2pkh: "tmtest" }), DEMO_ADDRESS), /Orchard-only/);
});

test("adapter omits transfers for other addresses, wallet sends and internal outputs", () => {
  const output = [
    FOUND, { ...FOUND, action: 1, address: "utest1wrong" }, { ...FOUND, action: 2, outgoing: true },
    { ...FOUND, action: 3, walletInternal: true }, { ...FOUND, action: 4, pool: "transparent" },
    { ...FOUND, action: 5, memo: Buffer.from("unrelated personal note").toString("hex") },
  ];
  const snapshot = captureSnapshot(method => method === "z_viewtransaction"
    ? { ...METHODS[method], outputs: output } : METHODS[method], DEMO_ADDRESS, [TXID]);
  assert.deepEqual(snapshot.notes.map(note => note.outindex), [0, 5]);
  assert.equal(snapshot.notes[1].memo, "f6");
  assert.throws(() => captureSnapshot(rpc, DEMO_ADDRESS, ["not-a-txid"]), /transaction IDs/);
});
