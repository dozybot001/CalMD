// 重拍 README 和产品介绍页共用的截图：npm run screenshots
//
// 用本机的 Chrome（无头）打开开发服务器，载入 scripts/ 下的演示文档，每个画面按中文/英文 × 浅色/深色
// 各拍一张，写到 docs/assets/calmd-<画面>-<zh|en>-<light|dark>.png（1280×720 视口、2 倍像素，
// 即 2560×1440）。字体取自本机，换一台机器拍，字形会有差别；界面改版后同一个画面的四张一起重拍。
// 只拍其中几个画面时把名字跟在后面：npm run screenshots -- reader landing
// Chrome 不在常见位置时，用环境变量 CHROME_PATH 指给它。
import { spawn } from 'node:child_process';
import { copyFileSync, existsSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const VIEWPORT = { width: 1280, height: 720, deviceScaleFactor: 2, mobile: false };
// 顶栏显示文件名，所以演示文档先按这里的名字复制到临时目录再打开
const DOCS = {
  zh: { source: 'scripts/demo.zh-CN.md', name: '给重试加上退避.md' },
  en: { source: 'scripts/demo.en.md', name: 'retry-with-backoff.md' },
};
// 浅色用默认的素纸，深色用四套里最暗的静夜
const THEMES = { light: 'paper', dark: 'ink' };
// 画面：reader 是 README 的首图，其余各配产品介绍页上的一条主张。
// prefs 是打开文档前写入的偏好，prepare 在文档打开后把页面摆成要拍的样子。
const SCENES = {
  // 首屏：顶栏、标题、公式、代码和图表
  reader: {},
  // 往下读，顶栏自己退场，页面上只剩正文
  immersive: {
    prepare: async (app) => {
      await app.scrollTo('.callout', 28);
      await app.waitFor(`document.getElementById('reader-bar').classList.contains('is-hidden')`, 'the header to hide');
    },
  },
  // 首页：整页拖入，文档只在本机浏览器里
  landing: {
    prepare: async (app) => {
      await app.key('h');
      await app.waitFor(`!document.getElementById('reader-article') && !!document.getElementById('input-file')`, 'the landing page');
    },
  },
  // 技术文档：代码高亮、公式和表格。228 让上方代码块的最后几行整行露出
  technical: {
    prepare: (app) => app.scrollTo('h2:nth-of-type(2)', 228),
  },
  // 全部快捷键
  shortcuts: {
    prepare: async (app) => {
      await app.key('?');
      await app.waitFor(`document.getElementById('shortcuts-modal').classList.contains('is-open')`, 'the shortcuts dialog');
    },
  },
  // 段落聚光：正在读的那一块保持清晰，上下文淡下去
  focus: {
    prefs: { focusMode: true },
    prepare: (app) => app.scrollTo('h2:nth-of-type(1)', 250),
  },
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  ];
  const found = candidates.find((path) => path && existsSync(path));
  if (!found) throw new Error('Chrome not found. Set CHROME_PATH to its executable.');
  return found;
}

/** 启动无头 Chrome，等它在标准错误里报出调试地址 */
function launchChrome(profileDir) {
  const child = spawn(
    findChrome(),
    ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profileDir}`, '--no-first-run', '--hide-scrollbars', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'pipe'] },
  );
  return new Promise((resolve, reject) => {
    let log = '';
    child.stderr.on('data', (chunk) => {
      log += chunk;
      const found = log.match(/DevTools listening on (ws:\/\/\S+)/);
      if (found) resolve({ child, wsUrl: found[1] });
    });
    child.on('exit', () => reject(new Error(`Chrome exited before it was ready:\n${log}`)));
  });
}

/** Chrome 调试协议的最小封装：发一条命令，等它的结果 */
function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  let seq = 0;
  ws.addEventListener('message', (event) => {
    const msg = JSON.parse(event.data);
    const waiting = pending.get(msg.id);
    if (!waiting) return;
    pending.delete(msg.id);
    if (msg.error) waiting.reject(new Error(msg.error.message));
    else waiting.resolve(msg.result);
  });
  const send = (method, params = {}, sessionId) =>
    new Promise((resolve, reject) => {
      const id = ++seq;
      pending.set(id, { resolve, reject });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  return new Promise((resolve, reject) => {
    ws.addEventListener('open', () => resolve({ send, close: () => ws.close() }));
    ws.addEventListener('error', () => reject(new Error('Cannot connect to Chrome.')));
  });
}

async function shoot(page, appUrl, { lang, theme, file, scene, output }) {
  const evaluate = async (expression) => {
    const { result, exceptionDetails } = await page('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
    return result.value;
  };
  const waitFor = async (expression, what) => {
    for (let i = 0; i < 200; i++) {
      if (await evaluate(expression)) return;
      await sleep(100);
    }
    throw new Error(`Timed out waiting for ${what}.`);
  };
  const app = {
    waitFor,
    key: (key) => evaluate(`window.dispatchEvent(new KeyboardEvent('keydown', { key: ${JSON.stringify(key)} })), true`),
    // 把正文里第一个匹配的块滚到离视口顶端 offset 像素的位置
    scrollTo: async (selector, offset) => {
      const top = `document.querySelector(${JSON.stringify(`#reader-article ${selector}`)}).getBoundingClientRect().top`;
      await evaluate(`window.scrollTo(0, Math.round(${top} + window.scrollY - ${offset})), true`);
      await waitFor(`Math.abs(${top} - ${offset}) < 2`, 'the page to scroll');
    },
  };

  // 每张都从干净的本地数据开始，再写入这一张要的主题和语言
  await page('Storage.clearDataForOrigin', { origin: new URL(appUrl).origin, storageTypes: 'all' });
  await page('Page.navigate', { url: appUrl });
  await waitFor(`!!document.getElementById('input-file')`, 'the landing page');
  const prefs = JSON.stringify({ theme, lang, ...scene.prefs });
  await evaluate(`localStorage.setItem('calmd.prefs.v1', ${JSON.stringify(prefs)})`);
  await page('Page.reload');
  await waitFor(
    `document.documentElement.dataset.theme === '${theme}' && !!document.getElementById('input-file')`,
    'the landing page',
  );

  // 走「选择文件」那条路打开演示文档
  const { root: doc } = await page('DOM.getDocument');
  const { nodeId } = await page('DOM.querySelector', { nodeId: doc.nodeId, selector: '#input-file' });
  await page('DOM.setFileInputFiles', { nodeId, files: [file] });
  await waitFor(`!!document.querySelector('#reader-article h1')`, 'the document');
  await evaluate(`document.fonts.ready.then(() => true)`);
  // 图表画完，文档才算打开完：应用这时会把页面滚回顶端，等它做完再摆画面
  await waitFor(
    `[...document.querySelectorAll('.calmd-mermaid')].every((el) => el.classList.contains('is-rendered') || el.classList.contains('is-error'))`,
    'diagrams',
  );
  await sleep(400);
  await scene.prepare?.(app);
  await sleep(600);

  const { data } = await page('Page.captureScreenshot', { format: 'png' });
  writeFileSync(output, Buffer.from(data, 'base64'));
  console.log(`wrote ${output}`);
}

const wanted = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(SCENES);
const unknown = wanted.filter((name) => !(name in SCENES));
if (unknown.length) throw new Error(`Unknown scene: ${unknown.join(', ')}. Scenes: ${Object.keys(SCENES).join(', ')}.`);

const workDir = mkdtempSync(join(tmpdir(), 'calmd-shots-'));
const server = await createServer({ root, logLevel: 'error', server: { host: '127.0.0.1' } });
let chrome;
try {
  await server.listen();
  const appUrl = server.resolvedUrls.local[0];
  chrome = await launchChrome(join(workDir, 'profile'));
  const cdp = await connect(chrome.wsUrl);
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const page = (method, params) => cdp.send(method, params, sessionId);
  await page('Page.enable');
  await page('Runtime.enable');
  await page('Emulation.setDeviceMetricsOverride', VIEWPORT);

  for (const [lang, { source, name }] of Object.entries(DOCS)) {
    const file = join(workDir, name);
    copyFileSync(join(root, source), file);
    for (const sceneName of wanted) {
      for (const [mode, theme] of Object.entries(THEMES)) {
        const output = join(root, 'docs/assets', `calmd-${sceneName}-${lang}-${mode}.png`);
        await shoot(page, appUrl, { lang, theme, file, scene: SCENES[sceneName], output });
      }
    }
  }
  cdp.close();
} finally {
  chrome?.child.kill();
  await server.close();
  // Chrome 退出时还会往配置目录里写几下，稍等再删
  await sleep(300);
  rmSync(workDir, { recursive: true, force: true });
}
