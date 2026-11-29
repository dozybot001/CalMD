import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/prose.css';
import './styles/base.css';
import './styles/landing.css';
import './styles/reader.css';
import './styles/settings.css';
import './styles/overlays.css';
import './styles/responsive.css';

import { stripEntryParams } from './core/entry';
import { buildBundleFromFiles, ensureHandleReadable, type DocumentBundle } from './core/files';
import {
  clearSessionBundle,
  listRecentDocs,
  loadActiveSession,
  loadSessionAnchor,
  loadSessionBundle,
  loadSessionScroll,
} from './core/storage';
import { openDocument } from './app/document';
import { bindGlobalEvents } from './app/keyboard';
import { applyPrefsToDocument, state } from './app/state';
import { renderApp } from './app/views';

/** 还原上次打开的文件夹；里面找不到当前文档时作废 */
async function restoreBundle(docId: string): Promise<DocumentBundle | null> {
  const stored = await loadSessionBundle();
  if (!stored) return null;
  const bundle = await buildBundleFromFiles(stored.files, stored.rootName);
  if (bundle?.docs.some((d) => d.id === docId)) return bundle;
  bundle?.dispose();
  void clearSessionBundle();
  return null;
}

async function init(): Promise<void> {
  applyPrefsToDocument();
  // 地址里的主题、语言参数已经存进偏好，从地址里去掉
  const cleanHref = stripEntryParams(window.location.href);
  if (cleanHref !== window.location.href) {
    window.history.replaceState(window.history.state, '', cleanHref);
  }
  state.recentDocs = await listRecentDocs();
  bindGlobalEvents();

  const session = await loadActiveSession();
  if (session) {
    let content = session.content;
    let lastModified = session.lastModified;
    if (session.fileHandle && (await ensureHandleReadable(session.fileHandle, false))) {
      try {
        const file = await session.fileHandle.getFile();
        content = await file.text();
        lastModified = file.lastModified || lastModified;
      } catch {
        // 磁盘文件不可达时回退到会话缓存正文
      }
    }
    const restoreScrollRatio = loadSessionScroll(session.id) ?? session.scrollRatio;
    const restoreAnchor = loadSessionAnchor(session.id);
    const bundle = session.fromBundle ? await restoreBundle(session.id) : null;
    const doc = bundle?.docs.find((d) => d.id === session.id) ?? {
      id: session.id,
      name: session.name,
      path: session.path,
      content,
      lastModified,
    };
    // 当前文档以会话里的最新正文为准，文件夹快照里的可能是打开时的旧内容
    Object.assign(doc, {
      content,
      lastModified,
      fileHandle: session.fileHandle ?? doc.fileHandle,
    });
    await openDocument(doc, { bundle, restoreScrollRatio, restoreAnchor, persistRecent: false });
    return;
  }

  renderApp();
}

void init();
