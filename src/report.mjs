import { publicSourceLabel } from "./ledger.mjs";

function escapeText(text) {
  return String(text).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

export function renderReport(report) {
  const source = publicSourceLabel(report.source);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'">
<title>Tallyveil · Campaign totals</title>
<style>
  * { box-sizing: border-box; }
  body { margin: 0; color: #162c22; background: #edf1e8; font: 16px/1.5 system-ui, sans-serif; }
  main { max-width: 620px; margin: 8vh auto; padding: 0 16px; }
  article { padding: clamp(20px, 5vw, 42px); border: 1px solid #cfdccb; background: #fbfcf7; border-radius: 16px; }
  h1 { margin: 8px 0 18px; font-size: clamp(2rem, 7vw, 3rem); letter-spacing: -.05em; line-height: 1; }
  .source { color: #455e42; font: 700 .8rem/1.45 monospace; text-transform: uppercase; letter-spacing: .07em; }
  dl { margin-block: 0 18px; }
  dl div { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 6px 14px; padding: 12px 0; border-bottom: 1px solid #dce3d7; }
  dd { margin: 0; font: 700 1.2rem/1.35 monospace; }
  p { color: #445b4b; font-size: .9rem; }
  footer { color: #3b5644; font-weight: 700; font-size: .8rem; }
  @media print { body { background: white; } main { margin: 24px auto; } }
</style>
</head>
<body>
<main>
<article>
<p class="source">${escapeText(source)}</p>
<h1>Campaign totals</h1>
<dl>
  <div><dt>Total pledged</dt><dd>${escapeText(report.pledged)} ZEC</dd></div>
  <div><dt>Confirmed credit</dt><dd>${escapeText(report.credited)} ZEC</dd></div>
</dl>
<p>Credit uses a minimum of ${escapeText(report.minimumConfirmations)} confirmations.</p>
<p>${escapeText(report.statement)}</p>
<footer>Tallyveil · Testnet campaign copy</footer>
</article>
</main>
</body>
</html>
`;
}
