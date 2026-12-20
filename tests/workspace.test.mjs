import assert from "node:assert/strict";
import test from "node:test";
import { chartGeometry } from "../src/chart.mjs";
import { DEMO_ADDRESS, DEMO_CAMPAIGN, demoCheckpoints, demoSnapshot } from "../src/demo.mjs";
import {
  CAMPAIGN_FORMAT, closeCampaign, makePayment, parseWalletReceipt, paymentMemo, reconcile,
  recordWalletReceipt, validateSnapshot,
} from "../src/ledger.mjs";
import { renderReport } from "../src/report.mjs";
import { createWorkspaceBackup, newerWalletSnapshot, prepareWalletSnapshot, restoreWorkspace } from "../src/workspace.mjs";

function snapshot(advanced = false) {
  return { ...demoSnapshot(advanced), source: "zallet" };
}

function demoLedger(advanced = false) {
  return reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(demoSnapshot(advanced), DEMO_ADDRESS));
}

test("pending payments and a small cohort block a committee closeout", () => {
  assert.throws(() => closeCampaign(demoLedger(), "synthetic-demo", true), /pending/);
  const small = reconcile(DEMO_CAMPAIGN.pledges.slice(0, 2), validateSnapshot(demoSnapshot(), DEMO_ADDRESS));
  assert.throws(() => closeCampaign(small, "synthetic-demo", true), /at least 3/);
});

test("the ledger explains duplicate, unmatched and pending amounts separately", () => {
  const ledger = demoLedger();
  assert.equal(ledger.duplicates, 1);
  assert.equal(ledger.unmatched, 1);
  assert.equal(ledger.unmatchedConfirmed, 2_000_000n);
  assert.equal(ledger.unmatchedPending, 0n);
  assert.equal(ledger.pending, 5_000_000n);
});

test("a committee copy requires explicit acknowledgement and omits private activity", () => {
  const ledger = demoLedger(true);
  for (const acknowledgement of [false, "true", 1]) {
    assert.throws(() => closeCampaign(ledger, "synthetic-demo", acknowledgement), /acknowledge/);
  }
  const report = closeCampaign(ledger, "synthetic-demo", true);
  assert.equal(report.credited, "0.50");
  assert.equal(report.pledged, "0.50");
  const html = renderReport(report);
  assert.match(html, /Synthetic wallet data/);
  assert.doesNotMatch(html, /Campus Winter Aid|TV-|ZC-|utest1|4,730,204|Unmatched/);
  assert.throws(() => closeCampaign(ledger, "constructor", true), /documented evidence source/);
});

test("snapshot ordering rejects stale and same-time conflicting data but accepts a newer rollback", () => {
  const current = prepareWalletSnapshot(snapshot(), DEMO_ADDRESS);
  assert.equal(newerWalletSnapshot(snapshot(), DEMO_ADDRESS, current), current);
  assert.throws(() => newerWalletSnapshot({ ...snapshot(true), capturedAt: current.data.capturedAt }, DEMO_ADDRESS, current), /different content/);
  const latest = newerWalletSnapshot(snapshot(true), DEMO_ADDRESS, current);
  assert.throws(() => newerWalletSnapshot(snapshot(), DEMO_ADDRESS, latest), /older/);
  const rollback = { ...snapshot(), capturedAt: "2026-12-19T07:35:00.000Z", height: 4_730_201, notes: [] };
  const updated = newerWalletSnapshot(rollback, DEMO_ADDRESS, latest);
  assert.equal(reconcile(DEMO_CAMPAIGN.pledges, updated.ledgerEvidence).credited, 0n);
});

test("snapshot backup restores identical report bytes with replay counts intact", () => {
  const imported = prepareWalletSnapshot(snapshot(true), DEMO_ADDRESS);
  const report = closeCampaign(demoLedger(true), "zallet", true);
  const backup = createWorkspaceBackup(DEMO_CAMPAIGN, imported, new Map(), { acceptedExclusions: true, report });
  const restored = restoreWorkspace(JSON.parse(JSON.stringify(backup)));
  assert.equal(restored.imported.ledgerEvidence.duplicates, 1);
  assert.equal(renderReport(restored.closing.report), renderReport(report));
  assert.throws(() => restoreWorkspace({ ...backup, closing: { acceptedExclusions: false } }), /acknowledge/);
  assert.throws(() => restoreWorkspace({ ...backup, evidence: { source: "synthetic-demo" } }), /invalid wallet evidence/);
});

test("manual receipt backup restores exact amounts and updated confirmations", () => {
  const pledge = DEMO_CAMPAIGN.pledges[0];
  const input = { txid: "4".repeat(64), memo: paymentMemo(pledge.ref), amount: pledge.amount, confirmations: "1" };
  let receipts = recordWalletReceipt(new Map(), parseWalletReceipt(input));
  receipts = recordWalletReceipt(receipts, parseWalletReceipt({ ...input, confirmations: "2" }));
  const backup = createWorkspaceBackup(DEMO_CAMPAIGN, null, receipts, null);
  const restored = restoreWorkspace(JSON.parse(JSON.stringify(backup)));
  assert.equal(restored.receipts.size, 1);
  assert.equal(restored.receipts.get(input.txid).amount, 15_000_000n);
  assert.equal(restored.receipts.get(input.txid).confirmations, 2);
  assert.throws(() => restoreWorkspace({ ...backup, evidence: { ...backup.evidence, receipts: [input, input] } }), /duplicate/);
});

test("QuietClose pledge references and wallet snapshots survive the rename", () => {
  const ref = "QC-7D046A91E8430E82";
  const campaign = { ...DEMO_CAMPAIGN, format: "quietclose-campaign-v1", pledges: [{ ref, amount: "0.15" }] };
  const restored = restoreWorkspace(campaign);
  assert.equal(restored.campaign.format, CAMPAIGN_FORMAT);
  assert.equal(makePayment(DEMO_ADDRESS, restored.campaign.pledges[0]).memo, "quietclose:v1:" + ref);
  const sample = snapshot();
  sample.format = "quietclose-wallet-snapshot-v1";
  sample.notes = sample.notes.slice(0, 1).map(note => ({ ...note, memo: Buffer.from(paymentMemo(ref)).toString("hex") }));
  const imported = prepareWalletSnapshot(sample, DEMO_ADDRESS);
  assert.equal(reconcile(restored.campaign.pledges, imported.ledgerEvidence).credited, 15_000_000n);
});

test("the plotted checkpoints reconcile to the fixture totals and support a decline", () => {
  const checkpoints = demoCheckpoints(true).map(({ label, snapshot }) => ({
    label, ...reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(snapshot, DEMO_ADDRESS)),
  }));
  assert.deepEqual(checkpoints.map(point => point.credited), [0n, 27_000_000n, 40_000_000n, 50_000_000n]);
  const plot = chartGeometry(checkpoints);
  assert.equal(plot.points[0].y, 110);
  assert.equal(plot.points.at(-1).y, 12);
  assert.match(plot.fill, /Z$/);
  const rollback = chartGeometry([checkpoints.at(-1), checkpoints[0]]);
  assert.equal(rollback.points.at(-1).y, 110);
});
