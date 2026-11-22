import 'katex/dist/katex.min.css';
import './styles/tokens.css';
import './styles/prose.css';
import './styles/base.css';
import './styles/landing.css';
import './styles/reader.css';
import './styles/settings.css';
import './styles/overlays.css';
import './styles/responsive.css';

import { ensureHandleReadable } from './core/files';
import { listRecentDocs, loadActiveSession, loadSessionScroll } from './core/storage';
import { openDocument } from './app/document';
import { bindGlobalEvents } from './app/keyboard';
import { applyPrefsToDocument, state } from './app/state';
import { renderApp } from './app/views';

async function init(): Promise<void> {
  applyPrefsToDocument();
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
    await openDocument(
      {
        id: session.id,
        name: session.name,
        path: session.path,
        content,
        lastModified,
        fileHandle: session.fileHandle,
      },
      { bundle: null, restoreScrollRatio, persistRecent: false },
    );
    return;
  }

  renderApp();
}

void init();
