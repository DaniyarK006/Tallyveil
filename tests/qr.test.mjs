import assert from "node:assert/strict";
import test from "node:test";
import { DEMO_ADDRESS, DEMO_CAMPAIGN } from "../src/demo.mjs";
import { makePayment, makeReference, paymentMemo, referenceFromMemo } from "../src/ledger.mjs";
import { qrGeometry, requestQrPayload } from "../src/qr.mjs";
import QRCode from "../vendor/qr-code/index.js";
import Level from "../vendor/qr-code/QRErrorCorrectLevel.js";

const library = { QRCode, medium: Level.M };
const request = makePayment(DEMO_ADDRESS, DEMO_CAMPAIGN.pledges[0]);

test("the demo QR contains a message, while a wallet QR receives the exact ZIP 321 URI", () => {
  const demo = requestQrPayload(request.uri, true);
  const active = requestQrPayload(request.uri, false);
  assert.doesNotMatch(demo, /zcash:|utest1|TV-|ZC-/);
  assert.equal(active, request.uri);
  assert.match(request.memo, /^tallyveil:v1:TV-[0-9A-F]{16}$/);
  assert.notDeepEqual(qrGeometry(demo, library), qrGeometry(active, library));
});

test("QR paths preserve the encoder's dark modules and four-module quiet zone", () => {
  const code = new QRCode(-1, Level.M);
  code.addData(request.uri);
  code.make();
  const output = qrGeometry(request.uri, library);
  const expected = code.getModuleCount();
  assert.equal(output.size, expected + 8);
  const marked = new Set();
  for (const [, x, y, run] of output.path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(run); i += 1) marked.add(`${Number(x) + i},${y}`);
  }
  for (let y = 0; y < output.size; y += 1) {
    for (let x = 0; x < output.size; x += 1) {
      const inside = x >= 4 && y >= 4 && x < expected + 4 && y < expected + 4;
      assert.equal(marked.has(`${x},${y}`), inside && code.isDark(y - 4, x - 4));
    }
  }
});

test("earlier pledge memos remain valid after the wallet redesign", () => {
  for (const ref of ["ZC-7D046A91E8430E82", "TV-7D046A91E8430E82", "QC-7D046A91E8430E82"]) {
    assert.equal(referenceFromMemo(paymentMemo(ref)), ref);
  }
  assert.equal(referenceFromMemo("zcash-campaign:v1:TV-7D046A91E8430E82"), null);
});

test("new pledges use Tallyveil identifiers while legacy payment memos still match", () => {
  const ref = makeReference();
  assert.match(ref, /^TV-[0-9A-F]{16}$/);
  assert.equal(paymentMemo(ref), "tallyveil:v1:" + ref);
  assert.equal(referenceFromMemo("zcash-campaign:v1:ZC-7D046A91E8430E82"), "ZC-7D046A91E8430E82");
});
