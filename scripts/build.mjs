import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const asset = async (path, mime) => {
  const bytes = await readFile(new URL(path, import.meta.url));
  return `data:${mime};base64,${bytes.toString("base64")}`;
};

async function qrModule() {
  const directory = new URL("../vendor/qr-code/", import.meta.url);
  const files = (await readdir(directory)).filter(file => file.endsWith(".js")).sort();
  const factories = await Promise.all(files.map(async file => {
    const code = await readFile(new URL(file, directory), "utf8");
    const key = JSON.stringify("./" + file.slice(0, -3));
    return `${key}: (module, require) => {\n${code}\n}`;
  }));
  return `const qrCodeLibrary = (() => {
  const factories = {
${factories.join(",\n")}
  };
  const loaded = new Map();
  function get(name) {
    if (loaded.has(name)) return loaded.get(name);
    if (!Object.hasOwn(factories, name)) throw new Error("Missing QR encoder module");
    const module = { exports: {} };
    factories[name](module, get);
    loaded.set(name, module.exports);
    return module.exports;
  }
  return { QRCode: get("./index"), medium: get("./QRErrorCorrectLevel").M };
})();`;
}

const modules = ["ledger", "demo", "chart", "qr", "report", "workspace", "app", "intro"].map(name => read(`../src/${name}.mjs`));
const licenses = ["../LICENSE", "../assets/inter-OFL.txt", "../vendor/qr-code/NOTICE.txt", "../vendor/qr-code/APACHE-2.0.txt"].map(read);
const [template, rawStyle, launchStyle, introStyle, introMarkup, medallion, still, regular, bold, qr, sources, licenseTexts] = await Promise.all([
  read("../src/template.html"), read("../src/style.css"),
  read("../src/launch.css"),
  read("../src/intro.css"), read("../src/intro.html"), asset("../assets/tallyveil-medallion.webp", "image/webp"), asset("../assets/tallyveil-medallion-still.webp", "image/webp"),
  asset("../assets/inter-regular.ttf", "font/ttf"), asset("../assets/inter-bold.ttf", "font/ttf"),
  qrModule(), Promise.all(modules), Promise.all(licenses),
]);
const style = (rawStyle + "\n" + launchStyle + "\n" + introStyle)
  .replace("/*__FONT_REGULAR__*/", () => regular)
  .replace("/*__FONT_BOLD__*/", () => bold);
const inlineModule = [qr, ...sources.map(source => source
  .replace(/^import [\s\S]+?\bfrom "\.\/[a-z]+\.mjs";\n/gm, "")
  .replace(/^export /gm, ""))].join("\n");
if (/<\/script/i.test(inlineModule) || /<\/style/i.test(style)) throw new Error("Unsafe inline closing tag.");
const notices = licenseTexts.join("\n").replaceAll("--", "−−");
const html = template
  .replace("</head>", () => `<!-- Distribution notices\n${notices}\n-->\n</head>`)
  .replace("<!--__INTRO__-->", () => introMarkup.replace("/*__MEDALLION__*/", () => medallion).replace("/*__STILL__*/", () => still))
  .replace("/*__STYLES__*/", () => style)
  .replace("/*__SCRIPT__*/", () => inlineModule);
await mkdir(new URL("../dist/", import.meta.url), { recursive: true });
await writeFile(new URL("../dist/Tallyveil.html", import.meta.url), html);
