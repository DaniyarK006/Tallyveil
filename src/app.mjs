import {
  CAMPAIGN_FORMAT, MAX_FILE_BYTES, MIN_SHARE_REFERENCES, closeCampaign, formatAmount, makePayment,
  makeReference, newCampaign, parseAmount, parseWalletReceipt, publicSourceLabel, publicSummary,
  reconcile, recordWalletReceipt, validateCampaign, validateSnapshot,
} from "./ledger.mjs";
import { DEMO_ADDRESS, DEMO_CAMPAIGN, demoCheckpoints, demoSnapshot } from "./demo.mjs";
import { chartGeometry } from "./chart.mjs";
import { qrGeometry, requestQrPayload } from "./qr.mjs";
import { renderReport } from "./report.mjs";
import { createWorkspaceBackup, newerWalletSnapshot, restoreWorkspace } from "./workspace.mjs";

const element = id => document.getElementById(id);
const setText = (id, value) => { element(id).textContent = value; };
const asZec = amount => `${formatAmount(amount, 2)} ZEC`;

let demo = true;
let advancedDemo = false;
let campaign = validateCampaign(DEMO_CAMPAIGN);
let sample = validateSnapshot(demoSnapshot(), campaign.address);
let imported = null;
let receipts = new Map();
let closing = null;
let history = [];

function announce(text, error = false) {
  setText("status", error ? "" : text);
  setText("alert", error ? text : "");
}

function getLedger() {
  const evidence = demo ? sample : imported?.ledgerEvidence ?? { notes: receipts.values() };
  return reconcile(campaign.pledges, evidence);
}

function evidenceSource() {
  if (demo) return "synthetic-demo";
  return imported ? "zallet" : "manual-wallet";
}

function rememberCredit(label) {
  const { credited, pledged } = getLedger();
  if (history.at(-1)?.credited !== credited) {
    history.push({ credited, pledged, label });
    if (history.length > 6) history.shift();
  }
}

function renderChart(ledger, animate) {
  const samples = demo ? demoCheckpoints(advancedDemo).map(({ label, snapshot }) => ({
    credited: reconcile(campaign.pledges, validateSnapshot(snapshot, campaign.address)).credited,
    pledged: ledger.pledged,
    label,
  })) : history.map(point => ({ ...point, pledged: ledger.pledged }));
  const { line, fill, points, maximum } = chartGeometry(samples);
  const svg = element("chart-svg");
  const last = points.at(-1);
  setText("chart-top", formatAmount(maximum, 2));
  element("chart-line").setAttribute("d", line);
  element("chart-area").setAttribute("d", fill);
  element("chart-dot").setAttribute("cx", last?.x ?? 10);
  element("chart-dot").setAttribute("cy", last?.y ?? 110);
  svg.setAttribute("aria-label", "Confirmed credit in ZEC. " + samples.map(sample =>
    `${sample.label}, ${formatAmount(sample.credited, 2)}`).join(". "));
  element("chart-labels").replaceChildren(...points.map(({ label }, index) => {
    const tick = document.createElement("span");
    tick.textContent = (index === 0 || index === points.length - 1 || demo) ? label : "·";
    return tick;
  }));
  if (animate) {
    svg.classList.remove("chart-animate");
    requestAnimationFrame(() => requestAnimationFrame(() => svg.classList.add("chart-animate")));
  }
}

function ledgerRow(row) {
  const tr = document.createElement("tr");
  const reference = tr.insertCell();
  reference.textContent = row.ref;
  reference.className = "row-reference";
  reference.title = row.ref;
  for (const amount of [row.goal, row.confirmed]) {
    const cell = tr.insertCell();
    cell.textContent = formatAmount(amount, 2);
    cell.className = "value";
  }

  const chip = document.createElement("span");
  chip.textContent = row.status;
  chip.dataset.state = row.status;
  chip.className = "row-chip";
  if (row.pending) chip.title = `${asZec(row.pending)} below the confirmation threshold`;
  tr.insertCell().append(chip);

  const button = document.createElement("button");
  button.type = "button";
  button.textContent = "Request";
  button.setAttribute("aria-label", `Payment request for ${row.ref}`);
  button.className = "row-button";
  button.addEventListener("click", () => showRequest(row));
  tr.insertCell().append(button);
  return tr;
}

function exclusionDetail(ledger) {
  const detail = [];
  if (ledger.unmatched) {
    detail.push(`${ledger.unmatched} unmatched ${ledger.unmatched === 1 ? "note" : "notes"} (${asZec(ledger.unmatchedConfirmed + ledger.unmatchedPending)})`);
  }
  if (ledger.excess) detail.push(`${asZec(ledger.excess)} above pledge amounts`);
  return detail.join(" and ");
}

function closeoutMessage(ledger) {
  if (closing) return "The committee copy is frozen.";
  if (ledger.confirmedReferences < MIN_SHARE_REFERENCES) {
    return `Requires confirmed credit on ${MIN_SHARE_REFERENCES} pledge references (${ledger.confirmedReferences}/${MIN_SHARE_REFERENCES}).`;
  }
  if (ledger.pending > 0n) return `${asZec(ledger.pending)} in matched payments still needs confirmations.`;
  return "Ready to review the totals and freeze the committee copy.";
}

function render(animate = false) {
  const ledger = getLedger();
  const percentage = ledger.pledged === 0n ? 0 : Number(ledger.credited * 100n / ledger.pledged);
  const report = closing?.report ?? publicSummary(ledger, evidenceSource());
  setText("campaign-title", campaign.title);
  setText("mode", demo ? "Synthetic demo" : closing ? "Closed campaign" : "Testnet workspace");
  setText("credited", formatAmount(ledger.credited, 2));
  element("meter").style.setProperty("--fill", `${percentage}%`);
  element("meter").setAttribute("aria-valuenow", percentage);
  setText("goal", `of ${asZec(ledger.pledged)} pledged`);
  setText("percentage", `${percentage}%`);

  const snapshot = demo ? sample : imported?.ledgerEvidence;
  let label = "Waiting for wallet evidence";
  if (snapshot) label = `${demo ? "Demo snapshot" : "Zallet snapshot"} · block ${snapshot.height.toLocaleString("en-US")}`;
  if (receipts.size) label = `Treasurer-entered wallet records · ${receipts.size}`;
  setText("snapshot-label", label);
  element("advance-demo").hidden = !demo;
  setText("advance-label", advancedDemo ? "Reset demo snapshot" : "Apply next demo snapshot");
  element("new-pledge").disabled = Boolean(closing);
  element("nav-receive").disabled = Boolean(closing);
  element("import-wallet").disabled = Boolean(closing);
  setText("funded-count", `${ledger.fullyFunded} / ${ledger.rows.length} funded`);
  element("ledger-body").replaceChildren(...ledger.rows.map(ledgerRow));
  element("empty-ledger").hidden = ledger.rows.length > 0;

  setText("pending-total", asZec(ledger.pending));
  setText("unmatched-count", String(ledger.unmatched));
  setText("duplicate-count", String(ledger.duplicates));
  const exclusions = exclusionDetail(ledger);
  element("exceptions").hidden = !exclusions;
  setText("exceptions", exclusions ? `Credit excludes ${exclusions}.` : "");
  setText("public-pledged", report ? `${report.pledged} ZEC` : "—");
  setText("public-credited", report ? `${report.credited} ZEC` : "—");
  setText("summary-note", closeoutMessage(ledger));
  setText("review-summary-label", closing ? "Open committee copy" : "Review closeout");
  element("export-backup").disabled = demo;
  renderChart(ledger, animate);
}

function renderCloseout(resetAcknowledgement = false) {
  const ledger = getLedger();
  const source = evidenceSource();
  const report = closing?.report ?? publicSummary(ledger, source);
  const exclusions = exclusionDetail(ledger);
  if (resetAcknowledgement) element("ack-exclusions").checked = false;
  setText("closeout-source", publicSourceLabel(source));
  setText("closeout-pledged", report ? `${report.pledged} ZEC` : "—");
  setText("closeout-credited", report ? `${report.credited} ZEC` : "—");
  const state = closing ? "Share this copy with your committee. The treasurer’s evidence and individual payments remain private." : closeoutMessage(ledger);
  setText("closeout-message", state);
  setText("closeout-exceptions", exclusions ? `Excluded from confirmed credit: ${exclusions}.` : "");
  element("closeout-exception-group").hidden = Boolean(closing) || !exclusions;
  element("freeze-report").hidden = Boolean(closing);
  element("freeze-report").disabled = !report || ledger.pending > 0n;
  element("export-summary").hidden = !closing;
}

function download(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function readJSON(file) {
  if (!file || file.size > MAX_FILE_BYTES) throw new Error("Select a JSON file under 2 MB.");
  try {
    return JSON.parse(await file.text());
  } catch {
    throw new Error("This file is not valid JSON.");
  }
}

function showRequest(pledge) {
  const payment = makePayment(campaign.address, pledge);
  const closed = Boolean(closing);
  setText("request-guide", closed
    ? "This campaign is closed. The original request is available for reference."
    : demo ? "Demo only. The sample QR contains a message. Use your own testnet campaign to receive funds."
      : "Scan with a compatible testnet wallet or copy the address, amount and memo.");
  element("request-code").hidden = closed;
  if (!closed) {
    const { size, path } = qrGeometry(requestQrPayload(payment.uri, demo), qrCodeLibrary);
    element("request-qr").setAttribute("viewBox", `0 0 ${size} ${size}`);
    element("qr-paper").setAttribute("width", size);
    element("qr-paper").setAttribute("height", size);
    element("qr-ink").setAttribute("d", path);
    setText("qr-label", demo ? "Sample QR" : "ZIP 321 payment request");
  }
  setText("request-amount", `${payment.amount} ZEC`);
  setText("request-address", campaign.address);
  setText("request-memo", payment.memo);
  element("request-uri").value = payment.uri;
  element("wallet-link").hidden = demo || closed;
  element("wallet-link").href = demo || closed ? "#" : payment.uri;
  element("copy-uri").hidden = closed;
  setText("request-status", "");
  element("request-dialog").showModal();
}

function setLiveWorkspace(value) {
  if (value.campaign.address === DEMO_ADDRESS) throw new Error("The sample address cannot be used for an active testnet campaign.");
  ({ campaign, imported, receipts, closing } = value);
  demo = false;
  sample = null;
  history = [{ credited: 0n, pledged: 0n, label: "Opened" }];
  rememberCredit("Wallet evidence");
  element("settings-dialog").close();
  render(true);
  announce(closing ? "Closed campaign restored." : "Testnet campaign opened.");
}

function confirmReplacement() {
  return demo || campaign.pledges.length === 0 ||
    window.confirm("Switch campaigns? Save a private backup first to keep your current workspace.");
}

for (const button of document.querySelectorAll("[data-close]")) {
  button.addEventListener("click", () => button.closest("dialog").close());
}

function openReceive() {
  if (closing) return;
  element("pledge-form").reset();
  setText("pledge-error", "");
  element("pledge-dialog").showModal();
  element("amount").focus();
}
element("new-pledge").addEventListener("click", openReceive);
element("nav-receive").addEventListener("click", openReceive);
element("pledge-form").addEventListener("submit", event => {
  event.preventDefault();
  if (closing) return;
  try {
    const amount = formatAmount(parseAmount(element("amount").value.trim()));
    let ref = makeReference();
    while (campaign.pledges.some(pledge => pledge.ref === ref)) ref = makeReference();
    const pledge = { ref, amount };
    campaign = validateCampaign({ ...campaign, pledges: [...campaign.pledges, pledge] });
    element("pledge-dialog").close();
    render();
    announce("Pledge added.");
    showRequest(pledge);
  } catch (error) {
    setText("pledge-error", error.message);
  }
});

element("copy-uri").addEventListener("click", async () => {
  const uri = element("request-uri");
  try {
    await navigator.clipboard.writeText(uri.value);
    setText("request-status", "Payment link copied.");
  } catch {
    uri.focus();
    uri.select();
    setText("request-status", "Payment link selected. Press Ctrl+C or Command+C to copy.");
  }
});

async function copyRequestField(id, label) {
  const field = element(id);
  try {
    await navigator.clipboard.writeText(field.textContent);
    setText("request-status", `${label} copied.`);
  } catch {
    const selection = window.getSelection();
    selection.selectAllChildren(field);
    setText("request-status", `${label} selected. Press Ctrl+C or Command+C to copy.`);
  }
}

element("copy-memo").addEventListener("click", () => copyRequestField("request-memo", "Memo"));
element("copy-address").addEventListener("click", () => copyRequestField("request-address", "Receiving address"));

element("import-wallet").addEventListener("click", () => {
  if (closing) return;
  if (demo) {
    announce("Open a testnet campaign in Campaign settings to add wallet evidence.");
    element("open-settings").focus();
    return;
  }
  element("receipt-form").reset();
  setText("wallet-error", "");
  setText("receipt-error", "");
  element("choose-snapshot").disabled = receipts.size > 0;
  element("receipt-form").hidden = Boolean(imported);
  element("remove-receipt").hidden = receipts.size === 0;
  element("wallet-dialog").showModal();
});
element("choose-snapshot").addEventListener("click", () => element("snapshot-file").click());
element("receipt-form").addEventListener("submit", event => {
  event.preventDefault();
  if (demo || imported || closing) return;
  try {
    const receipt = parseWalletReceipt(Object.fromEntries(new FormData(event.target)));
    if (!campaign.pledges.some(pledge => pledge.ref === receipt.reference)) throw new Error("This memo does not match a pledge in the open campaign.");
    receipts = recordWalletReceipt(receipts, receipt);
    rememberCredit("Receipt update");
    element("wallet-dialog").close();
    render(true);
    announce("Wallet payment recorded from treasurer input.");
  } catch (error) {
    setText("receipt-error", error.message);
  }
});
element("remove-receipt").addEventListener("click", () => {
  const txid = element("receipt-txid").value.trim().toLowerCase();
  if (demo || imported || closing) return;
  if (!receipts.has(txid)) {
    setText("receipt-error", "Enter the transaction ID of a previously recorded receipt.");
    return;
  }
  receipts.delete(txid);
  rememberCredit("Receipt removed");
  element("wallet-dialog").close();
  render(true);
  announce("Local receipt removed and campaign credit recalculated.");
});
element("snapshot-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  const activeCampaign = campaign;
  try {
    const input = await readJSON(file);
    if (campaign !== activeCampaign) throw new Error("The campaign changed. Import the snapshot again.");
    if (demo || closing || receipts.size) throw new Error("Use one evidence source per open testnet campaign.");
    imported = newerWalletSnapshot(input, campaign.address, imported);
    rememberCredit("Wallet snapshot");
    element("wallet-dialog").close();
    render(true);
    announce("Wallet snapshot applied. Confirmations and credit were recalculated.");
  } catch (error) {
    setText("wallet-error", error.message);
  }
});

element("advance-demo").addEventListener("click", () => {
  advancedDemo = !advancedDemo;
  closing = null;
  sample = validateSnapshot(demoSnapshot(advancedDemo), campaign.address);
  render(true);
  announce(advancedDemo
    ? "One pledge topped up and one reached two confirmations."
    : "Initial demo snapshot restored.");
});

element("open-settings").addEventListener("click", () => {
  setText("campaign-error", "");
  element("settings-dialog").showModal();
});
element("open-help").addEventListener("click", () => element("help-dialog").showModal());

element("campaign-form").addEventListener("submit", async event => {
  event.preventDefault();
  try {
    const title = element("campaign-name").value;
    const profile = element("wallet-profile").files[0];
    const manual = element("manual-address").value.trim();
    if (Boolean(profile) === Boolean(manual)) throw new Error("Choose one wallet profile or paste one testnet address.");
    const value = profile
      ? newCampaign(title, await readJSON(profile))
      : validateCampaign({ format: CAMPAIGN_FORMAT, title, address: manual, pledges: [] });
    if (!element("settings-dialog").open || !confirmReplacement()) return;
    setLiveWorkspace({ campaign: value, receipts: new Map(), imported: null, closing: null });
    event.target.reset();
  } catch (error) {
    setText("campaign-error", error.message);
  }
});

element("review-summary").addEventListener("click", () => {
  setText("closeout-error", "");
  renderCloseout(true);
  element("summary-dialog").showModal();
});
element("freeze-report").addEventListener("click", () => {
  if (closing) return;
  try {
    const acceptedExclusions = element("ack-exclusions").checked;
    closing = { acceptedExclusions, report: closeCampaign(getLedger(), evidenceSource(), acceptedExclusions) };
    setText("closeout-error", "");
    renderCloseout();
    render();
    element("export-summary").focus();
    announce(demo ? "Synthetic committee copy frozen." : "Committee copy frozen. Save a private workspace backup from Settings.");
  } catch (error) {
    setText("closeout-error", error.message);
  }
});
element("export-summary").addEventListener("click", () => {
  if (closing) download(renderReport(closing.report), "text/html", demo ? "Tallyveil-Demo-Committee.html" : "Tallyveil-Committee.html");
});
element("export-backup").addEventListener("click", () => {
  if (!demo) download(JSON.stringify(createWorkspaceBackup(campaign, imported, receipts, closing)) + "\n", "application/json", "Tallyveil-Private-Workspace.json");
});
element("restore-backup").addEventListener("click", () => element("backup-file").click());
element("backup-file").addEventListener("change", async event => {
  const file = event.target.files[0];
  event.target.value = "";
  if (!file) return;
  try {
    const value = restoreWorkspace(await readJSON(file));
    if (element("settings-dialog").open && confirmReplacement()) setLiveWorkspace(value);
  } catch (error) {
    setText("campaign-error", error.message);
  }
});

render(true);
