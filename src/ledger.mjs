export const MAX_AMOUNT = 2_100_000_000_000_000n;
export const MIN_CONFIRMATIONS = 2;
export const MIN_SHARE_REFERENCES = 3;
export const MAX_FILE_BYTES = 2_000_000;
export const MAX_RECEIPTS = 1500;
export const CAMPAIGN_FORMAT = "tallyveil-campaign-v1";
export const SNAPSHOT_FORMAT = "tallyveil-wallet-snapshot-v1";
export const PROFILE_FORMAT = "tallyveil-wallet-profile-v1";

const BECH32 = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32_GENERATORS = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];
const REFERENCE = /^(?:ZC|TV|QC)-[0-9A-F]{16}$/;
const MEMO_PREFIXES = Object.freeze({
  ZC: "zcash-campaign:v1:",
  TV: "tallyveil:v1:",
  QC: "quietclose:v1:",
});
const SOURCE_LABELS = Object.freeze({
  "synthetic-demo": "Demo report · Synthetic wallet data",
  "zallet": "Testnet · Imported Zallet snapshot",
  "manual-wallet": "Testnet · Treasurer-entered wallet records",
});

export function parseAmount(text) {
  if (typeof text !== "string" || !/^(0|[1-9]\d{0,7})(\.\d{1,8})?$/.test(text)) {
    throw new Error("Enter a ZEC amount with up to eight decimal places.");
  }
  const [whole, fraction = ""] = text.split(".");
  const amount = BigInt(whole) * 100_000_000n + BigInt(fraction.padEnd(8, "0"));
  if (amount === 0n || amount > MAX_AMOUNT) throw new Error("Enter an amount above 0 and at most 21 million ZEC.");
  return amount;
}

export function formatAmount(amount, minimumDecimals = 0) {
  const fraction = String(amount % 100_000_000n).padStart(8, "0").replace(/0+$/, "").padEnd(minimumDecimals, "0");
  return fraction ? `${amount / 100_000_000n}.${fraction}` : String(amount / 100_000_000n);
}

// This validates the testnet Bech32m envelope. Zallet validates the
// receiver types inside it when exporting a campaign wallet profile.
export function isTestnetUnifiedAddress(address) {
  const networkPrefix = "utest";
  if (typeof address !== "string" || !address.startsWith(networkPrefix + "1") || address.length < 24 || address.length > 1024) return false;
  const values = [...address.slice(networkPrefix.length + 1)].map(char => BECH32.indexOf(char));
  if (values.some(value => value < 0)) return false;
  const codes = [...networkPrefix].map(char => char.charCodeAt(0));
  let check = 1;
  for (const value of [...codes.map(code => code >> 5), 0, ...codes.map(code => code & 31), ...values]) {
    const top = check >>> 25;
    check = ((check & 0x1ffffff) << 5) ^ value;
    BECH32_GENERATORS.forEach((generator, index) => {
      if ((top >>> index) & 1) check ^= generator;
    });
  }
  return check === 0x2bc830a3;
}

export function makeReference() {
  const random = crypto.getRandomValues(new Uint8Array(8));
  return "TV-" + [...random].map(value => value.toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function paymentMemo(reference) {
  if (typeof reference !== "string" || !REFERENCE.test(reference)) throw new Error("Invalid pledge reference.");
  return MEMO_PREFIXES[reference.slice(0, 2)] + reference;
}

export function referenceFromMemo(memo) {
  if (typeof memo !== "string") return null;
  const reference = memo.slice(memo.lastIndexOf(":") + 1);
  return REFERENCE.test(reference) && paymentMemo(reference) === memo ? reference : null;
}

export function makePayment(address, pledge) {
  if (!isTestnetUnifiedAddress(address)) throw new Error("Use a checksummed Zcash testnet Unified Address.");
  const memo = paymentMemo(pledge.ref);
  const amount = formatAmount(parseAmount(pledge.amount));
  const encoded = btoa(memo).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  return { amount, memo, uri: `zcash:${address}?amount=${amount}&memo=${encoded}` };
}

export function validateCampaign(input) {
  if (![CAMPAIGN_FORMAT, "quietclose-campaign-v1"].includes(input?.format)) throw new Error("Choose a Tallyveil campaign backup.");
  const title = typeof input.title === "string" ? input.title.trim() : "";
  if (title.length < 3 || title.length > 48 || /[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/.test(title)) {
    throw new Error("Use a campaign name of 3–48 characters without control characters.");
  }
  if (!isTestnetUnifiedAddress(input.address)) throw new Error("Use a valid testnet Unified Address beginning with utest1.");
  if (!Array.isArray(input.pledges) || input.pledges.length > 500) throw new Error("A campaign supports up to 500 pledges.");

  const ids = new Set();
  let total = 0n;
  const pledges = input.pledges.map(pledge => {
    const { ref, amount } = pledge ?? {};
    if (typeof ref !== "string" || !REFERENCE.test(ref) || ids.has(ref)) throw new Error("The campaign has an invalid or duplicate reference.");
    ids.add(ref);
    const exact = parseAmount(amount);
    total += exact;
    return { ref, amount: formatAmount(exact) };
  });
  if (total > MAX_AMOUNT) throw new Error("The total pledged exceeds 21 million ZEC.");
  return { format: CAMPAIGN_FORMAT, title, address: input.address, pledges };
}

export function newCampaign(title, wallet) {
  if (![PROFILE_FORMAT, "quietclose-wallet-profile-v1"].includes(wallet?.format) || wallet.network !== "test" ||
      !isTestnetUnifiedAddress(wallet.receiver) || wallet.address !== wallet.receiver) {
    throw new Error("Use an Orchard-only testnet wallet profile exported by the workspace adapter.");
  }
  return validateCampaign({ format: CAMPAIGN_FORMAT, title, address: wallet.address, pledges: [] });
}

function decodeMemo(memo) {
  const bytes = Uint8Array.from(memo.match(/../g), byte => Number.parseInt(byte, 16));
  const text = new TextDecoder("utf-8", { ignoreBOM: true }).decode(bytes).replace(/\0+$/, "");
  return referenceFromMemo(text);
}

export function validateSnapshot(input, address) {
  if (![SNAPSHOT_FORMAT, "quietclose-wallet-snapshot-v1"].includes(input?.format) || input.network !== "test") {
    throw new Error("Choose a Zcash testnet wallet snapshot.");
  }
  if (input.address !== address) throw new Error("This snapshot belongs to a different receiving address.");
  if (!Number.isSafeInteger(input.height) || input.height < 1) {
    throw new Error("The snapshot requires a valid block height.");
  }
  if (typeof input.capturedAt !== "string" || !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(input.capturedAt) ||
      Number.isNaN(Date.parse(input.capturedAt)) || new Date(input.capturedAt).toISOString() !== input.capturedAt) {
    throw new Error("The snapshot capture date is invalid.");
  }
  if (!Array.isArray(input.notes) || input.notes.length > MAX_RECEIPTS) throw new Error("A snapshot supports up to 1,500 wallet notes.");
  const seen = new Map();
  for (const note of input.notes) {
    if (!["orchard", "ironwood"].includes(note?.pool) || typeof note.txid !== "string" || !/^[a-f0-9]{64}$/.test(note.txid) ||
        !Number.isSafeInteger(note.outindex) || note.outindex < 0 ||
        !Number.isSafeInteger(note.amountZat) || note.amountZat < 0 || BigInt(note.amountZat) > MAX_AMOUNT ||
        !Number.isSafeInteger(note.confirmations) || typeof note.change !== "boolean" ||
        typeof note.memo !== "string" || !/^(?:[a-f0-9]{2}){1,512}$/i.test(note.memo)) {
      throw new Error("Invalid wallet note. Re-export your snapshot from the receiving wallet.");
    }
    const key = `${note.pool}:${note.txid}:${note.outindex}`;
    const record = {
      pool: note.pool, txid: note.txid, outindex: note.outindex,
      reference: decodeMemo(note.memo), memoHex: note.memo.toLowerCase(), amount: BigInt(note.amountZat),
      confirmations: note.confirmations, change: note.change,
    };
    const previous = seen.get(key);
    if (previous && (previous.memoHex !== record.memoHex || previous.amount !== record.amount ||
        previous.confirmations !== record.confirmations || previous.change !== record.change)) {
      throw new Error("The snapshot contains conflicting copies of a wallet note. Re-export it.");
    }
    seen.set(key, record);
  }

  return {
    address, height: input.height, capturedAt: input.capturedAt,
    notes: [...seen.values()], duplicates: input.notes.length - seen.size,
  };
}

export function reconcile(pledges, snapshot) {
  const rows = pledges.map(pledge => ({
    ...pledge, goal: parseAmount(pledge.amount), confirmed: 0n, pending: 0n,
  }));
  const byReference = new Map(rows.map(row => [row.ref, row]));
  let unmatched = 0;
  let unmatchedConfirmed = 0n;
  let unmatchedPending = 0n;
  let skipped = 0;
  for (const note of snapshot?.notes ?? []) {
    if (note.change || note.confirmations < 0 || note.amount === 0n) {
      skipped += 1;
      continue;
    }
    const row = byReference.get(note.reference);
    if (!row) {
      unmatched += 1;
      if (note.confirmations >= MIN_CONFIRMATIONS) unmatchedConfirmed += note.amount;
      else unmatchedPending += note.amount;
      continue;
    }
    if (note.confirmations >= MIN_CONFIRMATIONS) row.confirmed += note.amount;
    else row.pending += note.amount;
  }

  let pledged = 0n;
  let credited = 0n;
  let fullyFunded = 0;
  let confirmedReferences = 0;
  let pending = 0n;
  let excess = 0n;
  for (const row of rows) {
    row.status = "Awaiting";
    if (row.confirmed + row.pending > row.goal) row.status = "Review";
    else if (row.confirmed === row.goal) row.status = "Funded";
    else if (row.pending > 0n) row.status = "Pending";
    else if (row.confirmed > 0n) row.status = "Partial";
    pledged += row.goal;
    credited += row.confirmed > row.goal ? row.goal : row.confirmed;
    pending += row.pending;
    if (row.confirmed > row.goal) excess += row.confirmed - row.goal;
    if (row.confirmed >= row.goal) fullyFunded += 1;
    if (row.confirmed > 0n) confirmedReferences += 1;
  }
  return {
    rows, pledged, credited, fullyFunded, confirmedReferences, pending, excess, unmatched,
    unmatchedConfirmed, unmatchedPending, skipped, duplicates: snapshot?.duplicates ?? 0,
  };
}

export function parseWalletReceipt(values) {
  const clean = field => typeof values?.[field] === "string" ? values[field].trim() : "";
  const txid = clean("txid").toLowerCase();
  const confirmations = clean("confirmations");
  const reference = referenceFromMemo(clean("memo"));
  if (!/^[a-f0-9]{64}$/.test(txid)) throw new Error("Enter the 64-character transaction ID from the receiving wallet.");
  if (!/^(0|[1-9]\d{0,7})$/.test(confirmations)) throw new Error("Enter the wallet’s current number of confirmations.");
  if (!reference) throw new Error("Copy the exact pledge memo shown on the incoming wallet payment.");
  return { txid, confirmations: Number(confirmations), reference, amount: parseAmount(clean("amount")), change: false };
}

export function recordWalletReceipt(receipts, receipt) {
  const previous = receipts.get(receipt.txid);
  if (!previous && receipts.size >= MAX_RECEIPTS) throw new Error("This campaign has reached the wallet receipt limit.");
  if (previous && (previous.reference !== receipt.reference || previous.amount !== receipt.amount)) {
    throw new Error("This transaction ID already belongs to another recorded payment amount or memo.");
  }
  return new Map(receipts).set(receipt.txid, receipt);
}

export function publicSummary(ledger, source) {
  if (ledger.confirmedReferences < MIN_SHARE_REFERENCES) return null;
  if (!publicSourceLabel(source)) throw new Error("Choose a documented evidence source.");
  // Explicit allowlist. Campaign name is intentionally omitted along with wallet data.
  return {
    format: "tallyveil-campaign-summary-v1",
    source,
    network: "testnet",
    currency: "ZEC",
    pledged: formatAmount(ledger.pledged, 2),
    credited: formatAmount(ledger.credited, 2),
    minimumConfirmations: MIN_CONFIRMATIONS,
    statement: "Treasurer-prepared summary. Credited amounts are capped per pledge. This report is not independent proof of payment.",
  };
}

export function publicSourceLabel(source) {
  return typeof source === "string" && Object.hasOwn(SOURCE_LABELS, source) ? SOURCE_LABELS[source] : null;
}

export function closeCampaign(ledger, source, acknowledgedExceptions) {
  const summary = publicSummary(ledger, source);
  if (!summary) throw new Error(`Confirmed credit is required on at least ${MIN_SHARE_REFERENCES} pledge references.`);
  if (ledger.pending > 0n) throw new Error("Wait for the matched pending payments to clear before closing.");
  if ((ledger.unmatched || ledger.excess > 0n) && acknowledgedExceptions !== true) {
    throw new Error("Review and acknowledge the excluded amounts before closing.");
  }
  return summary;
}
