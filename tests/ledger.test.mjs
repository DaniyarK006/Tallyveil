import assert from "node:assert/strict";
import test from "node:test";
import {
  isTestnetUnifiedAddress, formatAmount, makePayment, parseAmount, parseWalletReceipt, paymentMemo, publicSummary, recordWalletReceipt,
  reconcile, validateCampaign, validateSnapshot,
} from "../src/ledger.mjs";
import { DEMO_ADDRESS, DEMO_CAMPAIGN, demoSnapshot } from "../src/demo.mjs";
import { renderReport } from "../src/report.mjs";

test("amounts are exact in zatoshis and reject malformed or unsupported representations", () => {
  assert.equal(parseAmount("0.00000001"), 1n);
  assert.equal(parseAmount("0.1") + parseAmount("0.2"), parseAmount("0.30"));
  assert.equal(formatAmount(1n), "0.00000001");
  assert.equal(formatAmount(10_000_000n, 2), "0.10");
  assert.equal(parseAmount("21000000"), 2_100_000_000_000_000n);
  for (const amount of ["0", "00.1", ".1", "0.000000001", "21000000.00000001", "1e-8", "1,5", "-1", "1.", "1 "]) {
    assert.throws(() => parseAmount(amount));
  }
});

test("testnet address checksum and network are checked before request generation", () => {
  assert.equal(isTestnetUnifiedAddress(DEMO_ADDRESS), true);
  for (const address of [DEMO_ADDRESS.toUpperCase(), DEMO_ADDRESS.slice(0, -1) + "z",
    DEMO_ADDRESS.replace(/^utest/, "u"), "utest1invalid", DEMO_ADDRESS + "?amount=9"]) {
    assert.equal(isTestnetUnifiedAddress(address), false);
    assert.throws(() => makePayment(address, DEMO_CAMPAIGN.pledges[0]));
  }
});

test("a ZIP 321 request round-trips through an independent URL and base64url decoder", () => {
  const pledge = DEMO_CAMPAIGN.pledges[0];
  const payment = makePayment(DEMO_ADDRESS, pledge);
  const url = new URL(payment.uri);
  assert.equal(url.protocol, "zcash:");
  assert.equal(url.pathname, DEMO_ADDRESS);
  assert.deepEqual([...url.searchParams.keys()], ["amount", "memo"]);
  assert.equal(url.searchParams.get("amount"), pledge.amount);
  const encodedMemo = url.searchParams.get("memo");
  assert.match(encodedMemo, /^[A-Za-z0-9_-]+$/);
  assert.equal(Buffer.from(encodedMemo, "base64url").toString("utf8"), paymentMemo(pledge.ref));
});

test("a backup preserves approved campaign fields and rejects duplicate pledge references", () => {
  const exported = validateCampaign({ ...DEMO_CAMPAIGN, privateField: "do not keep" });
  assert.deepEqual(Object.keys(exported).sort(), ["address", "format", "pledges", "title"]);
  assert.equal(exported.pledges[0].ref, DEMO_CAMPAIGN.pledges[0].ref);
  assert.throws(() => validateCampaign({ ...DEMO_CAMPAIGN, pledges: [exported.pledges[0], exported.pledges[0]] }), /duplicate/);
});

test("initial sample protects against duplicates and keeps partial, pending and unmatched amounts distinct", () => {
  const ledger = reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(demoSnapshot(), DEMO_ADDRESS));
  assert.deepEqual(ledger.rows.map(row => row.status), ["Funded", "Funded", "Funded", "Partial", "Pending"]);
  assert.equal(ledger.credited, 40_000_000n);
  assert.equal(ledger.pledged, 50_000_000n);
  assert.equal(ledger.unmatched, 1);
  assert.equal(ledger.fullyFunded, 3);
});

test("snapshot replacement reconciles a top-up and extra confirmation without replay credit", () => {
  const snapshot = validateSnapshot(demoSnapshot(true), DEMO_ADDRESS);
  const ledger = reconcile(DEMO_CAMPAIGN.pledges, snapshot);
  assert.equal(ledger.credited, 50_000_000n);
  assert.equal(ledger.fullyFunded, 5);
  assert.equal(ledger.unmatched, 1);
  assert.deepEqual(reconcile(DEMO_CAMPAIGN.pledges, snapshot), ledger);
});

test("an overpayment is flagged and credited at most the pledge amount", () => {
  const raw = demoSnapshot();
  raw.notes[1].amountZat = 30_000_000;
  assert.throws(() => validateSnapshot(raw, DEMO_ADDRESS), /conflicting/);
  raw.notes[0].amountZat = 30_000_000;
  const ledger = reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(raw, DEMO_ADDRESS));
  assert.equal(ledger.rows[0].status, "Review");
  assert.equal(ledger.rows[0].confirmed, 30_000_000n);
  assert.equal(ledger.credited, 40_000_000n);
});

test("duplicate transaction IDs can carry distinct real outputs and pools", () => {
  const raw = demoSnapshot();
  raw.notes.push({ ...raw.notes[0], pool: "ironwood" });
  raw.notes.push({ ...raw.notes[0], outindex: 1 });
  const rows = reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(raw, DEMO_ADDRESS)).rows;
  assert.equal(rows[0].confirmed, 45_000_000n);
});

test("wallet change, expired notes and zero-value notes do not affect totals", () => {
  const raw = demoSnapshot();
  raw.notes.push(
    { ...raw.notes[0], outindex: 1, change: true },
    { ...raw.notes[0], outindex: 2, confirmations: -1 },
    { ...raw.notes[0], outindex: 3, amountZat: 0 },
  );
  assert.equal(reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(raw, DEMO_ADDRESS)).credited, 40_000_000n);
});

test("snapshot parser rejects wrong network, mismatched address and malformed notes", () => {
  const raw = demoSnapshot();
  assert.throws(() => validateSnapshot({ ...raw, network: "main" }, DEMO_ADDRESS), /testnet/);
  assert.throws(() => validateSnapshot({ ...raw, address: "utest1wrong" }, DEMO_ADDRESS), /different receiving address/);
  for (const mutation of [{ capturedAt: "2026-02-31T10:00:00.000Z" }, { height: 0 }, { notes: null }]) {
    assert.throws(() => validateSnapshot({ ...raw, ...mutation }, DEMO_ADDRESS));
  }
  for (const mutation of [{ amountZat: 0.1 }, { confirmations: 1.5 }, { outindex: -1 }, { memo: "xx" }]) {
    assert.throws(() => validateSnapshot({ ...raw, notes: [{ ...raw.notes[0], ...mutation }] }, DEMO_ADDRESS), /Invalid wallet note/);
  }
});

test("notes with a lookalike prefix or extra memo characters remain unmatched", () => {
  const raw = demoSnapshot();
  const note = { ...raw.notes[0], outindex: 2 };
  const alternate = `\uFEFF${paymentMemo(DEMO_CAMPAIGN.pledges[0].ref)}`;
  raw.notes.push({ ...note, memo: Buffer.from(alternate).toString("hex") });
  raw.notes.push({ ...note, outindex: 3, memo: Buffer.from(alternate.slice(1) + "!").toString("hex") });
  const ledger = reconcile(DEMO_CAMPAIGN.pledges, validateSnapshot(raw, DEMO_ADDRESS));
  assert.equal(ledger.credited, 40_000_000n);
  assert.equal(ledger.unmatched, 3);
});

test("public report is allowlisted, suppressed for small cohorts and contains no payment metadata", () => {
  const snapshot = validateSnapshot(demoSnapshot(), DEMO_ADDRESS);
  assert.equal(publicSummary(reconcile(DEMO_CAMPAIGN.pledges.slice(0, 2), snapshot), "synthetic-demo"), null);
  const report = publicSummary(reconcile(DEMO_CAMPAIGN.pledges, snapshot), "synthetic-demo");
  const html = renderReport(report);
  assert.equal(report.source, "synthetic-demo");
  assert.match(html, /0\.40 ZEC/);
  assert.match(html, /Synthetic wallet data/);
  assert.match(html, /not independent proof/);
  for (const privateValue of [DEMO_ADDRESS, DEMO_CAMPAIGN.title, DEMO_CAMPAIGN.pledges[0].ref, demoSnapshot().notes[0].txid]) {
    assert.equal(html.includes(privateValue), false);
    assert.equal(JSON.stringify(report).includes(privateValue), false);
  }
});

test("manual evidence can refresh confirmations without adding duplicate credit", () => {
  const input = { txid: demoSnapshot().notes[0].txid, amount: "0.15", confirmations: "1",
    memo: paymentMemo(DEMO_CAMPAIGN.pledges[0].ref) };
  const initial = parseWalletReceipt(input);
  const receipts = recordWalletReceipt(new Map(), initial);
  assert.equal(reconcile(DEMO_CAMPAIGN.pledges, { notes: receipts.values() }).credited, 0n);
  const confirmed = recordWalletReceipt(receipts, parseWalletReceipt({ ...input, confirmations: "2" }));
  assert.equal(confirmed.size, 1);
  assert.equal(reconcile(DEMO_CAMPAIGN.pledges, { notes: confirmed.values() }).credited, 15_000_000n);
  assert.throws(() => recordWalletReceipt(confirmed, parseWalletReceipt({ ...input, amount: "0.12" })), /already belongs/);
  assert.throws(() => parseWalletReceipt({ ...input, memo: "ordinary memo" }), /exact pledge memo/);
});
