#!/usr/bin/env node
import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { PDFDocument } from "pdf-lib";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(__dirname, "..");
const macChromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const options = parseArgs(process.argv.slice(2));

if (!options.url) {
  printHelp();
  process.exit(1);
}

const outputPath = path.resolve(projectRoot, options.output);
const partsDir = path.resolve(projectRoot, options.partsDir);
const viewport = {
  width: Number(options.width),
  height: Number(options.height),
};

await fs.mkdir(partsDir, { recursive: true });

const browser = await launchBrowser(options).catch((error) => {
  console.error(error.message);
  process.exit(1);
});

try {
  const page = await browser.newPage({ viewport });
  page.setDefaultTimeout(Number(options.timeout));

  console.log(`Opening ${options.url}`);
  await page.goto(options.url, {
    waitUntil: "domcontentloaded",
    timeout: Number(options.timeout),
  });

  await settlePage(page, options);

  if (options.manual) {
    await runManualControl(page, browser, options, viewport, outputPath, partsDir);
  } else {
    await capturePage(page, options, viewport, outputPath, partsDir);
  }
} finally {
  if (!browser.isConnected || browser.isConnected()) {
    await browser.close().catch(() => {});
  }
}

async function capturePage(page, options, viewport, outputPath, partsDir, controls = {}) {
  const shouldStop = controls.shouldStop ?? (() => false);
  const onStatus = controls.onStatus ?? ((message) => console.log(message));

  const positions = await getScrollPositions(page, viewport.height);
  const finalPdf = await PDFDocument.create();

  onStatus(`Capturing ${positions.length} viewport${positions.length === 1 ? "" : "s"}`);

  for (const [index, y] of positions.entries()) {
    if (shouldStop()) {
      break;
    }

    await page.evaluate((scrollY) => window.scrollTo(0, scrollY), y);
    await page.waitForTimeout(Number(options.delay));

    if (shouldStop()) {
      break;
    }

    const screenshotPath = path.join(partsDir, `capture-${pad(index + 1)}.png`);
    const pdfPath = path.join(partsDir, `capture-${pad(index + 1)}.pdf`);

    const screenshot = await page.screenshot({
      path: screenshotPath,
      fullPage: false,
      type: "png",
    });

    const partPdf = await imageToPdf(screenshot, viewport.width, viewport.height);
    await fs.writeFile(pdfPath, await partPdf.save());

    const [partPage] = await finalPdf.copyPages(partPdf, [0]);
    finalPdf.addPage(partPage);

    onStatus(`Captured ${index + 1}/${positions.length}: scrollY=${y}`);
  }

  const pageCount = finalPdf.getPageCount();

  if (pageCount === 0) {
    throw new Error("Capture stopped before any pages were saved.");
  }

  await fs.mkdir(path.dirname(outputPath), { recursive: true });
  await fs.writeFile(outputPath, await finalPdf.save());

  const doneMessage = `Done: ${outputPath}`;
  onStatus(doneMessage);
  onStatus(`Individual PDFs: ${partsDir}`);

  return {
    outputPath,
    pageCount,
    partsDir,
    stopped: pageCount < positions.length,
  };
}

async function runManualControl(page, browser, options, viewport, outputPath, partsDir) {
  let running = false;
  let stopRequested = false;
  let lastStatus = "Log in on the opened website, then press Start Capture here.";
  let lastResult = null;
  let lastError = null;
  let resolveDone;

  const done = new Promise((resolve) => {
    resolveDone = resolve;
  });

  const setStatus = (message) => {
    lastStatus = message;
    console.log(message);
  };

  const server = http.createServer((request, response) => {
    void handleControlRequest(request, response);
  });

  async function handleControlRequest(request, response) {
    const url = new URL(request.url ?? "/", `http://${request.headers.host}`);

    if (request.method === "GET" && url.pathname === "/") {
      sendHtml(response, renderControlPage(options.url));
      return;
    }

    if (request.method === "GET" && url.pathname === "/status") {
      sendJson(response, {
        running,
        stopRequested,
        status: lastStatus,
        result: lastResult,
        error: lastError,
      });
      return;
    }

    if (request.method === "POST" && url.pathname === "/start") {
      if (running) {
        sendJson(response, { ok: false, message: "Capture is already running." }, 409);
        return;
      }

      running = true;
      stopRequested = false;
      lastResult = null;
      lastError = null;
      setStatus("Starting capture from the current page state.");

      capturePage(page, options, viewport, outputPath, partsDir, {
        shouldStop: () => stopRequested,
        onStatus: setStatus,
      })
        .then((result) => {
          lastResult = result;
          setStatus(result.stopped ? `Stopped. Partial PDF saved: ${result.outputPath}` : `Finished: ${result.outputPath}`);
        })
        .catch((error) => {
          lastError = error.message;
          setStatus(`Capture failed: ${error.message}`);
        })
        .finally(() => {
          running = false;
          stopRequested = false;
        });

      sendJson(response, { ok: true });
      return;
    }

    if (request.method === "POST" && url.pathname === "/stop") {
      if (!running) {
        sendJson(response, { ok: false, message: "No capture is running." }, 409);
        return;
      }

      stopRequested = true;
      setStatus("Stop requested. Saving what has already been captured.");
      sendJson(response, { ok: true });
      return;
    }

    if (request.method === "POST" && url.pathname === "/quit") {
      sendJson(response, { ok: true });
      server.close(() => resolveDone());
      await browser.close().catch(() => {});
      return;
    }

    sendJson(response, { ok: false, message: "Not found." }, 404);
  }

  await new Promise((resolve) => {
    server.listen(Number(options.controlPort), "127.0.0.1", resolve);
  });

  const address = server.address();
  const port = typeof address === "object" && address ? address.port : options.controlPort;
  const controlUrl = `http://127.0.0.1:${port}`;

  await browser
    .newPage({
      viewport: {
        width: 760,
        height: 640,
      },
    })
    .then((controlPage) => controlPage.goto(controlUrl))
    .catch(() => {});

  console.log(`Control panel: ${controlUrl}`);
  console.log("Log in inside the browser window, then click Start Capture in the control panel.");

  await done;
}

function sendHtml(response, html) {
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
  });
  response.end(html);
}

function sendJson(response, body, status = 200) {
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
  });
  response.end(JSON.stringify(body));
}

function renderControlPage(targetUrl) {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Capture Control</title>
    <style>
      :root { color-scheme: light dark; font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; }
      body { margin: 0; background: #f6f3ee; color: #1d1f23; }
      main { width: min(720px, calc(100vw - 32px)); margin: 48px auto; }
      h1 { font-size: 28px; line-height: 1.1; margin: 0 0 12px; }
      p { color: #5c6670; line-height: 1.5; margin: 0 0 24px; overflow-wrap: anywhere; }
      .actions { display: flex; gap: 12px; flex-wrap: wrap; margin-bottom: 24px; }
      button { border: 1px solid #1d1f23; background: #1d1f23; color: white; border-radius: 6px; cursor: pointer; font: inherit; font-weight: 700; min-height: 42px; padding: 0 16px; }
      button.secondary { background: white; color: #1d1f23; }
      button.danger { background: #b3261e; border-color: #b3261e; }
      button:disabled { cursor: not-allowed; opacity: 0.55; }
      pre { background: white; border: 1px solid #d7d2ca; border-radius: 8px; min-height: 160px; overflow: auto; padding: 16px; white-space: pre-wrap; }
      @media (prefers-color-scheme: dark) {
        body { background: #1d1f23; color: #f4f1ec; }
        p { color: #bbc4ce; }
        button.secondary, pre { background: #292d33; color: #f4f1ec; border-color: #48505a; }
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Capture Control</h1>
      <p>Target: ${escapeHtml(targetUrl)}</p>
      <div class="actions">
        <button id="start">Start Capture</button>
        <button id="stop" class="danger">Stop Capture</button>
        <button id="quit" class="secondary">Quit</button>
      </div>
      <pre id="status">Loading status...</pre>
    </main>
    <script>
      const statusEl = document.querySelector("#status");
      const start = document.querySelector("#start");
      const stop = document.querySelector("#stop");
      const quit = document.querySelector("#quit");

      async function post(path) {
        const response = await fetch(path, { method: "POST" });
        const json = await response.json();
        if (!response.ok) throw new Error(json.message || "Request failed");
        return json;
      }

      async function refresh() {
        const response = await fetch("/status");
        const status = await response.json();
        start.disabled = status.running;
        stop.disabled = !status.running;
        statusEl.textContent = [
          status.status,
          status.error ? "\\nError: " + status.error : "",
          status.result ? "\\nPDF: " + status.result.outputPath + "\\nPages: " + status.result.pageCount : "",
        ].join("");
      }

      start.addEventListener("click", async () => {
        try { await post("/start"); await refresh(); } catch (error) { alert(error.message); }
      });

      stop.addEventListener("click", async () => {
        try { await post("/stop"); await refresh(); } catch (error) { alert(error.message); }
      });

      quit.addEventListener("click", async () => {
        try {
          await post("/quit");
          statusEl.textContent = "Closed. You can close this tab.";
        } catch (error) {
          alert(error.message);
        }
      });

      refresh();
      setInterval(refresh, 1000);
    </script>
  </body>
</html>`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

async function launchBrowser(options) {
  const launchOptions = {
    headless: Boolean(options.headless),
  };

  try {
    return await chromium.launch({
      ...launchOptions,
      channel: options.channel,
    });
  } catch (channelError) {
    if (options.channel !== "chrome") {
      throw channelError;
    }

    console.warn("Could not launch Google Chrome by channel; trying the installed Chrome app.");

    try {
      await fs.access(macChromePath);
      return await chromium.launch({
        ...launchOptions,
        executablePath: macChromePath,
      });
    } catch (executableError) {
      console.warn("Could not launch installed Google Chrome; falling back to Playwright Chromium.");

      try {
        return await chromium.launch(launchOptions);
      } catch (fallbackError) {
        throw new Error(formatBrowserLaunchError(channelError, executableError, fallbackError));
      }
    }
  }
}

function formatBrowserLaunchError(channelError, executableError, fallbackError) {
  return `
Could not launch a browser for capture.

Install Playwright's Chromium browser once, then rerun the command:

  bunx playwright install chromium

Original error:
Channel launch:
${channelError.message}

Installed Chrome launch:
${executableError.message}

Bundled Chromium launch:
${fallbackError.message}
`;
}

async function settlePage(page, options) {
  await page.waitForTimeout(Number(options.initialDelay));

  if (options.waitForNetworkIdle) {
    try {
      await page.waitForLoadState("networkidle", {
        timeout: Number(options.timeout),
      });
    } catch {
      console.warn("Network did not become idle before timeout; continuing.");
    }
  }
}

async function getScrollPositions(page, viewportHeight) {
  const scrollHeight = await page.evaluate(() =>
    Math.max(
      document.body.scrollHeight,
      document.documentElement.scrollHeight,
      document.body.offsetHeight,
      document.documentElement.offsetHeight,
    ),
  );

  const maxScrollY = Math.max(0, scrollHeight - viewportHeight);
  const positions = [];

  for (let y = 0; y < maxScrollY; y += viewportHeight) {
    positions.push(y);
  }

  if (positions.at(-1) !== maxScrollY) {
    positions.push(maxScrollY);
  }

  return [...new Set(positions)];
}

async function imageToPdf(imageBytes, width, height) {
  const pdf = await PDFDocument.create();
  const image = await pdf.embedPng(imageBytes);
  const page = pdf.addPage([width, height]);

  page.drawImage(image, {
    x: 0,
    y: 0,
    width,
    height,
  });

  return pdf;
}

function parseArgs(args) {
  const parsed = {
    channel: "chrome",
    controlPort: "0",
    delay: "400",
    headless: false,
    initialDelay: "1000",
    manual: false,
    output: "captures/combined.pdf",
    partsDir: "captures/parts",
    timeout: "30000",
    waitForNetworkIdle: true,
    width: "1440",
    height: "1000",
  };

  for (let index = 0; index < args.length; index += 1) {
    const arg = args[index];

    if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    }

    if (arg === "--headless") {
      parsed.headless = true;
      continue;
    }

    if (arg === "--manual") {
      parsed.manual = true;
      parsed.headless = false;
      continue;
    }

    if (arg === "--no-network-idle") {
      parsed.waitForNetworkIdle = false;
      continue;
    }

    if (!arg.startsWith("--")) {
      parsed.url = arg;
      continue;
    }

    const key = arg.slice(2);
    const value = args[index + 1];

    if (!value || value.startsWith("--")) {
      throw new Error(`Missing value for ${arg}`);
    }

    parsed[toCamelCase(key)] = value;
    index += 1;
  }

  return parsed;
}

function toCamelCase(value) {
  return value.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase());
}

function pad(value) {
  return String(value).padStart(3, "0");
}

function printHelp() {
  console.log(`
Usage:
  bun run capture:pdf <url> [options]

Options:
  --output <path>          Final merged PDF path. Default: captures/combined.pdf
  --parts-dir <path>       Folder for screenshots and individual PDFs. Default: captures/parts
  --width <pixels>         Browser viewport width. Default: 1440
  --height <pixels>        Browser viewport height. Default: 1000
  --delay <ms>             Wait after each scroll before screenshot. Default: 400
  --initial-delay <ms>     Wait after first page load. Default: 1000
  --timeout <ms>           Page load timeout. Default: 30000
  --channel <name>         Browser channel. Default: chrome
  --manual                 Open a control panel with Start/Stop buttons for login-gated pages.
  --control-port <port>    Control panel port in manual mode. Default: random available port.
  --headless               Run without showing the browser window.
  --no-network-idle        Skip waiting for network idle after initial load.

Examples:
  bun run capture:pdf https://example.com
  bun run capture:pdf https://example.com --manual
  bun run capture:pdf https://example.com --output captures/example.pdf --headless
`);
}
