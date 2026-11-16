import { spawn } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pdfPath = resolve(root, "apps/home/public/resume.pdf");
const port = Number(process.env.RESUME_PDF_PORT ?? 3191);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error("RESUME_PDF_PORT must be an integer from 1 to 65535");
}

const origin = `http://127.0.0.1:${port}`;
const requiredUrls = [
  "mailto:spencer.nicol@gmail.com",
  "https://www.linkedin.com/in/snicol21",
  "https://github.com/snicol21",
  "https://www.ncbi.nlm.nih.gov/pubmed/29661634",
  "https://www.ajicjournal.org/article/S0196-6553(13)00406-9/abstract",
];

function pdfPageCount(bytes) {
  return bytes.toString("latin1").match(/\/Type\s*\/Page(?!s)/g)?.length ?? 0;
}

function startHome() {
  const child = spawn(
    "pnpm",
    ["--filter", "home", "exec", "next", "start", "-H", "127.0.0.1", "-p", String(port)],
    { cwd: root, detached: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  let logs = "";
  const capture = (chunk) => {
    logs = `${logs}${chunk}`.slice(-5000);
  };
  child.stdout?.on("data", capture);
  child.stderr?.on("data", capture);
  return {
    child,
    logs: () => logs,
    stop() {
      if (!child.pid) return;
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch {
        child.kill("SIGTERM");
      }
    },
  };
}

async function waitForResume(logs) {
  const deadline = Date.now() + 30000;
  let last = "no response";
  while (Date.now() < deadline) {
    try {
      const response = await fetch(`${origin}/resume`);
      if (response.ok) return;
      last = `status ${response.status}`;
    } catch (error) {
      last = error instanceof Error ? error.message : String(error);
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 250));
  }
  throw new Error(`Built home app did not serve /resume (${last}).\n${logs()}`);
}

const home = startHome();
let browser;
try {
  browser = await chromium.launch();
  await waitForResume(home.logs);
  const page = await browser.newPage({ colorScheme: "light" });
  await page.goto(`${origin}/resume`, { waitUntil: "networkidle" });
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await page.evaluate(() => {
    document.documentElement.setAttribute("data-theme", "dark");
  });
  await page.evaluate(() => document.fonts.ready);
  const printedColors = await page.evaluate(() => {
    const body = getComputedStyle(document.body);
    return { background: body.backgroundColor, color: body.color };
  });
  if (printedColors.background !== "rgb(251, 250, 247)" || printedColors.color !== "rgb(17, 20, 26)") {
    throw new Error(`Print did not force the light tokens: ${JSON.stringify(printedColors)}`);
  }
  const printed = await page.locator("body").innerText();
  if (printed.includes("Download PDF") || printed.includes("snicol.com")) {
    throw new Error("Print view still shows the download button or the site shell.");
  }
  if (!printed.includes("Spencer Nicol") || !printed.includes("Experience")) {
    throw new Error("Print view is missing the resume content.");
  }
  mkdirSync(dirname(pdfPath), { recursive: true });
  const pdf = await page.pdf({
    format: "Letter",
    printBackground: true,
    preferCSSPageSize: true,
  });
  writeFileSync(pdfPath, pdf);
  const pages = pdfPageCount(pdf);
  if (pages !== 1 && pages !== 2) {
    throw new Error(`resume.pdf must be 1 or 2 Letter pages, got ${pages}`);
  }
  const saved = readFileSync(pdfPath).toString("latin1").replace(/\\([()\\])/g, "$1");
  for (const url of requiredUrls) {
    if (!saved.includes(url)) throw new Error(`resume.pdf is missing link ${url}`);
  }
  console.log(`Wrote ${pdfPath} (${pages} pages)`);
} finally {
  await browser?.close();
  home.stop();
}
