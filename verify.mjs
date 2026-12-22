// Headless verification via CDP: screenshots mobile+desktop, state, console errors.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const server = spawn('python3', ['-m', 'http.server', '8931', '--directory', 'dist'],
  { cwd: process.cwd() });
const chrome = spawn(process.env.HOME + '/workspace/fablecut/chrome-headless-shell/chrome-headless-shell',
  ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
   '--remote-debugging-port=9361', '--window-size=390,844', 'about:blank']);
let ws, id = 0; const pending = new Map(); const errors = [];
for (let i = 0; i < 60; i++) {
  try {
    const list = await (await fetch('http://127.0.0.1:9361/json')).json();
    const page = list.find(t => t.type === 'page');
    if (page) {
      ws = new WebSocket(page.webSocketDebuggerUrl);
      await new Promise(r => ws.onopen = r);
      ws.onmessage = m => {
        const d = JSON.parse(m.data);
        if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
        if (d.method === 'Runtime.exceptionThrown')
          errors.push('EXC ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
        if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error')
          errors.push('CONSOLE ' + d.params.args.map(a => a.value || a.description).join(' '));
      };
      break;
    }
  } catch {}
  await sleep(200);
}
const send = (method, params = {}) => new Promise(res => {
  const i = ++id; pending.set(i, res);
  ws.send(JSON.stringify({ id: i, method, params }));
});
const ev = async expr => {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0, 500));
  return r.result?.result?.value;
};
async function shot(name) {
  const r = await send('Page.captureScreenshot', { format: 'png' });
  fs.mkdirSync('screenshots', { recursive: true });
  fs.writeFileSync(`screenshots/${name}.png`, Buffer.from(r.result.data, 'base64'));
  console.log('shot', name);
}
await send('Page.enable'); await send('Runtime.enable');
await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 844, deviceScaleFactor: 1, mobile: true });
await send('Page.navigate', { url: 'http://127.0.0.1:8931/' });
await sleep(4500);
console.log('mobile state', JSON.stringify(await ev('window.__showcase.state()')));
await shot('mobile-tour');
await ev(`window.__showcase.setShot('porch')`); await sleep(3000);
console.log('porch state', JSON.stringify(await ev('window.__showcase.state()')));
await shot('mobile-porch');
await ev(`window.__showcase.setQuality('low')`); await sleep(2000);
console.log('low state', JSON.stringify(await ev('window.__showcase.state()')));
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
await ev(`window.__showcase.setQuality('high'); window.__showcase.setShot('wide')`);
await sleep(3000);
console.log('desktop state', JSON.stringify(await ev('window.__showcase.state()')));
await shot('desktop-wide');
console.log('ERRORS', JSON.stringify(errors));
chrome.kill(); server.kill();
process.exit(errors.length ? 1 : 0);
