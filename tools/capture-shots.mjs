// Takes the game's screenshots: serves game/ on a local port, starts headless Chrome with a
// throwaway profile, opens each ?shot= scene listed in shots.json, waits for the game to set
// window.__shotReady, and saves a JPEG of the page (the quality steps down until it fits 256 KiB).
//
//   node tools/capture-shots.mjs [--chrome <path>] [--out screenshots] [--only name] [--shots shots.json]
//
// Node 22+ (global WebSocket), standard library only. Development tool: not part of the hand-in.
import { spawn } from 'node:child_process';
import { createReadStream, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)));
const args = process.argv.slice(2);
const flag = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i === -1 ? fallback : args[i + 1];
};
const chromePath = flag('chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe');
const outDir = resolve(repo, flag('out', 'screenshots'));
const only = flag('only', null);
const width = Number(flag('width', 1280));
const height = Number(flag('height', 720));
const MAX_BYTES = 256 * 1024;

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css' };
const gameRoot = join(repo, 'game');
const server = createServer((req, res) => {
  let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(gameRoot, path));
  if (!file.startsWith(gameRoot) || !existsSync(file) || !statSync(file).isFile()) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
});
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const port = server.address().port;

const profile = mkdtempSync(join(tmpdir(), 'tidewater-shots-'));
const chrome = spawn(chromePath, [
  '--headless=new', `--user-data-dir=${profile}`, '--remote-debugging-port=0', `--window-size=${width},${height}`,
  '--no-first-run', '--no-default-browser-check', '--hide-scrollbars', '--mute-audio',
  '--use-angle=swiftshader', '--enable-unsafe-swiftshader', 'about:blank',
], { stdio: 'ignore' });

async function devtoolsUrl() {
  const file = join(profile, 'DevToolsActivePort');
  for (let k = 0; k < 100; k += 1) {
    try {
      const [p, path] = readFileSync(file, 'utf8').split('\n');
      if (p && path) return `ws://127.0.0.1:${p}${path}`;
    } catch {
      // Not written yet, or Chrome still has it open for writing: try again shortly.
    }
    await new Promise((ok) => setTimeout(ok, 100));
  }
  chrome.kill();
  throw new Error('Chrome did not open its DevTools port');
}

function connect(url) {
  const ws = new WebSocket(url);
  let id = 0;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      const { ok, fail } = pending.get(msg.id);
      pending.delete(msg.id);
      if (msg.error) fail(new Error(msg.error.message));
      else ok(msg.result);
    } else if (msg.method) {
      for (const l of listeners) l(msg);
    }
  };
  return new Promise((ok) => {
    ws.onopen = () => ok({
      send(method, params = {}, sessionId) {
        id += 1;
        ws.send(JSON.stringify({ id, method, params, sessionId }));
        return new Promise((resolveCall, fail) => pending.set(id, { ok: resolveCall, fail }));
      },
      on(fn) { listeners.push(fn); },
      close() { ws.close(); },
    });
  });
}

const shots = JSON.parse(readFileSync(resolve(repo, flag('shots', 'shots.json')), 'utf8'));
const cdp = await connect(await devtoolsUrl());
const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
const send = (method, params) => cdp.send(method, params, sessionId);
cdp.on((msg) => {
  if (msg.sessionId !== sessionId) return;
  if (msg.method === 'Runtime.exceptionThrown') console.error('page error:', msg.params.exceptionDetails.exception?.description ?? msg.params.exceptionDetails.text);
  if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') console.error('console:', msg.params.args.map((a) => a.value ?? a.description).join(' '));
});
await send('Runtime.enable');
await send('Page.enable');
await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });

let failed = false;
for (const shot of shots) {
  if (only && !shot.name.startsWith(only)) continue;
  await send('Page.navigate', { url: `http://127.0.0.1:${port}/${shot.query}` });
  let ready = false;
  for (let k = 0; k < 600 && !ready; k += 1) {
    await new Promise((ok) => setTimeout(ok, 100));
    const { result } = await send('Runtime.evaluate', { expression: 'window.__shotReady === true' });
    ready = result.value === true;
  }
  if (!ready) {
    console.error(`${shot.name}: the scene never became ready`);
    failed = true;
    continue;
  }
  let quality = 92;
  let data;
  for (;;) {
    ({ data } = await send('Page.captureScreenshot', { format: 'jpeg', quality }));
    if (Buffer.byteLength(data, 'base64') <= MAX_BYTES || quality <= 50) break;
    quality -= 4;
  }
  const bytes = Buffer.from(data, 'base64');
  writeFileSync(join(outDir, shot.name), bytes);
  console.log(`${shot.name}: ${bytes.length} bytes at quality ${quality}`);
}

cdp.close();
chrome.kill();
server.close();
setTimeout(() => {
  try {
    rmSync(profile, { recursive: true, force: true });
  } catch {
    // Chrome may still hold the profile for a moment; the temp folder is the OS's to clear.
  }
  process.exit(failed ? 1 : 0);
}, 500);
