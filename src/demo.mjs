import { CAMPAIGN_FORMAT, SNAPSHOT_FORMAT, paymentMemo } from "./ledger.mjs";

// Public address from a public Zallet testnet issue. Never fund the demo.
export const DEMO_ADDRESS = "utest1lhvr0dy8ddd624zect09atyc88nvxl0n6ucmfd5t9ehclwqvvf2qp8n9du545x4dzdqvj6678s5rlktnu2udjsm60u5hd8ka655qkufu";

export const DEMO_CAMPAIGN = {
  format: CAMPAIGN_FORMAT,
  title: "Campus Winter Aid",
  address: DEMO_ADDRESS,
  pledges: [
    { ref: "TV-7D046A91E8430E82", amount: "0.15" },
    { ref: "TV-A6880D751E9123C4", amount: "0.12" },
    { ref: "TV-8CF5C31070A69BEE", amount: "0.10" },
    { ref: "TV-D1E7CA672934DF10", amount: "0.08" },
    { ref: "TV-691B463E126D327A", amount: "0.05" },
  ],
};

function demoNote(id, pledgeIndex, amountZat, confirmations, pool = "ironwood") {
  const memo = pledgeIndex === null ? "winter contribution" : paymentMemo(DEMO_CAMPAIGN.pledges[pledgeIndex].ref);
  return {
    pool, txid: id.toString(16).padStart(64, "0"), outindex: 0, amountZat, confirmations, change: false,
    memo: Array.from(new TextEncoder().encode(memo), byte => byte.toString(16).padStart(2, "0")).join("").padEnd(1024, "0"),
  };
}

export function demoSnapshot(advanced = false) {
  const pending = advanced ? 3 : 1;
  const first = demoNote(1, 0, 15_000_000, 12, "orchard");
  const notes = [
    first,
    { ...first },
    demoNote(2, 1, 12_000_000, 9),
    demoNote(3, 2, 10_000_000, 6),
    demoNote(4, 3, 3_000_000, 3),
    demoNote(5, 4, 5_000_000, pending),
    demoNote(6, null, 2_000_000, 4),
  ];
  if (advanced) notes.push(demoNote(7, 3, 5_000_000, 2));
  return {
    format: SNAPSHOT_FORMAT, network: "test", address: DEMO_ADDRESS,
    height: advanced ? 4_730_204 : 4_730_202,
    capturedAt: advanced ? "2026-12-19T07:34:00.000Z" : "2026-12-19T07:31:00.000Z",
    notes,
  };
}


export function demoCheckpoints(advanced) {
  const initial = demoSnapshot();
  const first = { ...initial, height: initial.height - 2, notes: initial.notes.slice(0, 3) };
  const checkpoints = [
    { label: "Opened", snapshot: { ...initial, height: initial.height - 3, notes: [] } },
    { label: "First receipts", snapshot: first },
    { label: "Wallet snapshot", snapshot: initial },
  ];
  if (advanced) checkpoints.push({ label: "Next snapshot", snapshot: demoSnapshot(true) });
  return checkpoints;
}
