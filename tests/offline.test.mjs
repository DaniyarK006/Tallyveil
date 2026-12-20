import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Script } from "node:vm";

const root = new URL("../", import.meta.url);

test("the portable artifact is reproducible, self-contained and has no missing UI hooks", async () => {
  const output = new URL("dist/Tallyveil.html", root);
  const committed = await readFile(output, "utf8");
  execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: root });
  const html = await readFile(output, "utf8");
  assert.equal(html, committed);

  const script = html.match(/<script type="module">([\s\S]+?)<\/script>/)[1];
  assert.doesNotThrow(() => new Script(script));
  assert.doesNotMatch(script, /^import|^export/gm);
  assert.doesNotMatch(html, /<(?:script|link|iframe|img)\b[^>]*(?:src|href)="(?:https?:\/\/|\/\/)/i);
  assert.match(html, /<title>Tallyveil<\/title>/);
  assert.match(html, /default-src 'none'/);
  const markup = html.slice(0, html.indexOf('<script type="module">'));
  assert.match(markup, /Private payments\.<br><span>Clear totals\.<\/span>/);
  assert.equal([...markup.matchAll(/data:font\/ttf;base64,/g)].length, 2);
  assert.match(markup, /prefers-reduced-motion/);
  assert.match(markup, /Tally<span>veil<\/span>/);
  assert.match(markup, /class="tv-intro-medallion"/);
  assert.equal([...markup.matchAll(/data:image\/webp;base64,/g)].length, 2);
  assert.match(markup, /media="\(prefers-reduced-motion: reduce\)"/);
  assert.doesNotMatch(markup, /aria-label="Zcash(?: overview| welcome)?"/);
  assert.doesNotMatch(html, /\/\*__[A-Z_]+__\*\//);
  const ids = [...markup.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length);
  const uses = [...script.matchAll(/\b(?:element|setText)\("([^"]+)"/g)];
  for (const [, id] of uses) assert.ok(ids.includes(id), `Missing #${id}`);
  for (const [, id] of markup.matchAll(/(?:for|aria-labelledby)="([^"]+)"/g)) {
    assert.ok(ids.includes(id), `Invalid label association #${id}`);
  }
});

test("the bundled UI renders demo results and exports the redacted report after the next snapshot", async () => {
  const html = await readFile(new URL("dist/Tallyveil.html", root), "utf8");
  const script = html.match(/<script type="module">([\s\S]+?)<\/script>/)[1];
  class Element {
    constructor() {
      this.handlers = new Map();
      this.classList = { add() {}, remove() {} };
      this.style = { setProperty() {} };
      this.dataset = {};
      this.children = [];
    }
    setAttribute() {}
    addEventListener(event, action) { this.handlers.set(event, action); }
    replaceChildren(...children) { this.children = children; }
    insertCell() {
      const cell = new Element();
      this.append(cell);
      return cell;
    }
    append(child) { this.children.push(child); }
    click() { if (!this.disabled) this.handlers.get("click")?.(); }
    showModal() { this.open = true; }
    close() { this.open = false; }
    focus() {}
  }
  const ids = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], new Element()]));
  const get = id => ids.get(id);
  let downloaded;
  const timers = new Map();
  let timerId = 0;
  const runTimers = () => {
    for (const [id, callback] of [...timers]) {
      timers.delete(id);
      callback();
    }
  };
  const context = {
    document: { getElementById: get, querySelectorAll: () => [], createElement: () => new Element() },
    Blob, TextEncoder, TextDecoder, btoa,
    URL: { createObjectURL: blob => { downloaded = blob; return "blob:test"; } },
    setTimeout(callback) { const id = ++timerId; timers.set(id, callback); return id; },
    clearTimeout(id) { timers.delete(id); },
    requestAnimationFrame: callback => callback(),
  };
  (new Script(script)).runInNewContext(context);
  assert.equal(get("tv-intro").open, true);
  get("tv-intro-skip").click();
  assert.equal(get("tv-intro").open, false);
  get("tv-intro-replay").click();
  assert.equal(get("tv-intro").open, true);
  runTimers();
  runTimers();
  assert.equal(get("tv-intro").open, false);
  assert.equal(get("credited").textContent, "0.40");
  assert.equal(get("ledger-body").children.length, 5);
  assert.equal(get("funded-count").textContent, "3 / 5 funded");
  assert.match(get("exceptions").textContent, /excludes 1 unmatched note/);
  const openFirstRequest = () => get("ledger-body").children[0].children.at(-1).children[0].click();
  openFirstRequest();
  assert.equal(get("request-code").hidden, false);
  assert.equal(get("qr-label").textContent, "Sample QR");
  get("review-summary").click();
  assert.equal(get("freeze-report").disabled, true);
  get("advance-demo").click();
  assert.equal(get("credited").textContent, "0.50");
  get("tv-intro-replay").click();
  get("tv-intro").handlers.get("cancel")({ preventDefault() {} });
  assert.equal(get("tv-intro").open, false);
  assert.equal(get("credited").textContent, "0.50");
  assert.equal(get("funded-count").textContent, "5 / 5 funded");
  get("review-summary").click();
  assert.equal(get("freeze-report").disabled, false);
  get("freeze-report").click();
  assert.match(get("closeout-error").textContent, /acknowledge/);
  assert.equal(get("export-summary").hidden, true);
  get("ack-exclusions").checked = true;
  get("freeze-report").click();
  assert.equal(get("new-pledge").disabled, true);
  assert.equal(get("nav-receive").disabled, true);
  get("export-summary").click();
  assert.equal(downloaded.type, "text/html");
  const report = await downloaded.text();
  assert.match(report, /0\.50 ZEC/);
  assert.match(report, /<title>Tallyveil · Campaign totals<\/title>/);
  assert.match(report, /Synthetic wallet data/);
  assert.doesNotMatch(report, /TV-7D04|utest1|Campus Winter Aid/);
  openFirstRequest();
  assert.equal(get("request-code").hidden, true);
  assert.equal(get("wallet-link").hidden, true);
  assert.equal(get("copy-uri").hidden, true);
  assert.match(get("request-guide").textContent, /campaign is closed/);
});

test("the intro respects direct links and reduced motion, and replay remains available", async () => {
  const code = await readFile(new URL("src/intro.mjs", root), "utf8");
  for (const entry of [{hash:"#main",motion:false},{hash:"",motion:true}]) {
    const make = () => ({
      open: false,
      classList: { add() {}, remove() {} },
      handlers: new Map(),
      addEventListener(event, fn) { this.handlers.set(event, fn); },
      showModal() { this.open = true; },
      close() { this.open = false; },
    });
    const dialog = make(), replay = make(), skip = make();
    const elements = {"tv-intro": dialog, "tv-intro-replay": replay, "tv-intro-skip": skip};
    let scheduled;
    new Script(code).runInNewContext({
      element: id => elements[id],
      matchMedia: () => ({matches:entry.motion}),
      location: {hash:entry.hash},
      setTimeout(fn, ms) {scheduled = {fn, ms}; return 1;},
      clearTimeout() {},
    });
    assert.equal(dialog.open,false);
    replay.handlers.get("click")();
    assert.equal(dialog.open,true);
    assert.equal(scheduled.ms,entry.motion?1200:4600);
    skip.handlers.get("click")();
    assert.equal(dialog.open,false);
  }
});
