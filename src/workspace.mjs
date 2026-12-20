import {
  CAMPAIGN_FORMAT, MAX_RECEIPTS, SNAPSHOT_FORMAT, closeCampaign, formatAmount,
  parseWalletReceipt, paymentMemo, reconcile, recordWalletReceipt, validateCampaign, validateSnapshot,
} from "./ledger.mjs";

const WORKSPACE_FORMAT = "tallyveil-workspace-v1";

export function prepareWalletSnapshot(input, address) {
  if (input?.source !== "zallet") throw new Error("Import a snapshot made with the Zallet adapter.");
  const ledgerEvidence = validateSnapshot(input, address);
  const data = {
    format: SNAPSHOT_FORMAT, source: "zallet", network: "test", address,
    height: ledgerEvidence.height, capturedAt: ledgerEvidence.capturedAt,
    notes: input.notes.map(({ pool, txid, outindex, amountZat, confirmations, change, memo }) => ({
      pool, txid, outindex, amountZat, confirmations, change, memo,
    })),
  };
  return { data, ledgerEvidence };
}

export function newerWalletSnapshot(input, address, current) {
  const next = prepareWalletSnapshot(input, address);
  if (!current) return next;

  const chronology = next.ledgerEvidence.capturedAt.localeCompare(current.ledgerEvidence.capturedAt);
  if (chronology < 0) throw new Error("This wallet snapshot is older than the one already loaded.");
  if (chronology === 0) {
    if (JSON.stringify(next.data) === JSON.stringify(current.data)) return current;
    throw new Error("Two snapshots have the same capture time and different content. Export a fresh snapshot.");
  }
  return next;
}

export function createWorkspaceBackup(campaign, imported, receipts, closing) {
  return {
    format: WORKSPACE_FORMAT,
    campaign: validateCampaign(campaign),
    evidence: imported ? { source: "zallet", snapshot: imported.data } : {
      source: "manual-wallet",
      receipts: [...receipts.values()].map(record => ({
        txid: record.txid,
        memo: paymentMemo(record.reference),
        amount: formatAmount(record.amount),
        confirmations: String(record.confirmations),
      })),
    },
    closing: closing ? { acceptedExclusions: closing.acceptedExclusions } : null,
  };
}

export function restoreWorkspace(input) {
  const legacy = [CAMPAIGN_FORMAT, "quietclose-campaign-v1"].includes(input?.format);
  if (!legacy && input?.format !== WORKSPACE_FORMAT) throw new Error("Choose a Tallyveil workspace backup.");

  const campaign = validateCampaign(legacy ? input : input.campaign);
  let receipts = new Map();
  let imported = null;
  let closing = null;
  if (legacy) return { campaign, receipts, imported, closing };

  const evidence = input.evidence;
  if (evidence?.source === "zallet") {
    imported = prepareWalletSnapshot(evidence.snapshot, campaign.address);
  } else if (evidence?.source === "manual-wallet" && Array.isArray(evidence.receipts) &&
    evidence.receipts.length <= MAX_RECEIPTS) {
    const references = new Set(campaign.pledges.map(pledge => pledge.ref));
    for (const record of evidence.receipts) {
      const receipt = parseWalletReceipt(record);
      if (!references.has(receipt.reference) || receipts.has(receipt.txid)) {
        throw new Error("The backup includes a receipt with an unknown pledge or duplicate transaction ID.");
      }
      receipts = recordWalletReceipt(receipts, receipt);
    }
  } else {
    throw new Error("The backup has an invalid wallet evidence section.");
  }

  if (input.closing !== null) {
    if (typeof input.closing?.acceptedExclusions !== "boolean") throw new Error("The backup contains an invalid closing state.");
    const ledger = reconcile(campaign.pledges, imported?.ledgerEvidence ?? { notes: receipts.values() });
    closing = {
      acceptedExclusions: input.closing.acceptedExclusions,
      report: closeCampaign(ledger, evidence.source, input.closing.acceptedExclusions),
    };
  }
  return { campaign, receipts, imported, closing };
}
