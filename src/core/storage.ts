import { detectDefaultLang, type Lang } from './i18n';
import {
  attachMetaToFile,
  ensureHandleReadable,
  isMarkdownFileName,
  type BundleSourceFile,
  type FileSystemFileHandleLike,
  type FileWithHandle,
} from './files';

export type ThemeId = 'paper' | 'sepia' | 'mist' | 'ink';
export type FontId = 'serif' | 'sans' | 'mono';
export type MeasureId = 'compact' | 'narrow' | 'standard' | 'wide' | 'full';
export type LineHeightId = 'tight' | 'normal' | 'relaxed';

export interface ReaderPrefs {
  theme: ThemeId;
  font: FontId;
  fontSize: number; // 15..24
  measure: MeasureId;
  lineHeight: LineHeightId;
  focusMode: boolean;
  lang: Lang;
}

/** 阅读位置的锚点：视口顶端落在正文第几个块、块内多深 */
export interface ReadingAnchor {
  /** 正文（#reader-article）的第几个直接子元素 */
  index: number;
  /** 视口顶端在这个块里的相对深度：0 是块顶，1 是块底 */
  offset: number;
  /** 视口顶端不在块内时离块的像素距离：在块上方的间距里为负，越过块底为正 */
  shift: number;
}

export interface RecentDoc {
  id: string;
  name: string;
  content: string;
  updatedAt: number;
  scrollRatio: number;
  wordCount: number;
  fileHandle?: FileSystemFileHandleLike;
}

export interface ActiveSession {
  id: string;
  name: string;
  path: string;
  content: string;
  lastModified: number;
  scrollRatio: number;
  fileHandle?: FileSystemFileHandleLike;
  /** 这篇文档是从文件夹里打开的，刷新后要连同文件夹一起还原 */
  fromBundle?: boolean;
}

interface StoredBundleFile {
  path: string;
  name: string;
  type: string;
  lastModified: number;
  blob?: Blob;
  handle?: FileSystemFileHandleLike;
}

interface StoredBundle {
  rootName: string;
  files: StoredBundleFile[];
}

const PREFS_STORAGE_NAME = 'calmd.prefs.v1';
const SESSION_SCROLL_KEY = 'calmd.session.scroll.v1';
const DB_NAME = 'calmd-local-db';
const DB_VERSION = 2;
const STORE_NAME = 'recent_docs';
const SESSION_STORE_NAME = 'active_session';
const ACTIVE_SESSION_KEY = 'current';
const SESSION_BUNDLE_KEY = 'bundle';
/** 文件夹快照最多存这么多字节的文件内容；超出的文件只记磁盘句柄，没有句柄的不记 */
const MAX_BUNDLE_SNAPSHOT_BYTES = 64 * 1024 * 1024;
const MAX_RECENT = 10;

export const DEFAULT_PREFS: ReaderPrefs = {
  theme: 'paper',
  font: 'serif',
  fontSize: 18,
  measure: 'standard',
  lineHeight: 'normal',
  focusMode: false,
  lang: detectDefaultLang(),
};

function migrateLineHeight(val: unknown): LineHeightId {
  if (isOneOf(val, ['tight', 'normal', 'relaxed'])) return val;
  if (typeof val === 'number') {
    if (val <= 1.7) return 'tight';
    if (val >= 1.95) return 'relaxed';
    return 'normal';
  }
  return DEFAULT_PREFS.lineHeight;
}

export function loadPrefs(): ReaderPrefs {
  try {
    const raw = localStorage.getItem(PREFS_STORAGE_NAME);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      theme: isOneOf(parsed.theme, ['paper', 'sepia', 'mist', 'ink'])
        ? parsed.theme
        : DEFAULT_PREFS.theme,
      font: isOneOf(parsed.font, ['serif', 'sans', 'mono']) ? parsed.font : DEFAULT_PREFS.font,
      fontSize:
        typeof parsed.fontSize === 'number'
          ? Math.min(24, Math.max(15, Math.round(parsed.fontSize)))
          : DEFAULT_PREFS.fontSize,
      measure: isOneOf(parsed.measure, ['compact', 'narrow', 'standard', 'wide', 'full'])
        ? parsed.measure
        : DEFAULT_PREFS.measure,
      lineHeight: migrateLineHeight(parsed.lineHeight),
      focusMode: Boolean(parsed.focusMode),
      lang: isOneOf(parsed.lang, ['zh', 'en']) ? parsed.lang : DEFAULT_PREFS.lang,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: ReaderPrefs): void {
  try {
    localStorage.setItem(PREFS_STORAGE_NAME, JSON.stringify(prefs));
  } catch {
    // 隐私模式可能禁用存储，静默降级
  }
}

function isOneOf<const T>(val: unknown, list: readonly T[]): val is T {
  return list.includes(val as T);
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(SESSION_STORE_NAME)) {
        db.createObjectStore(SESSION_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function listRecentDocs(): Promise<RecentDoc[]> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const items = (req.result as RecentDoc[]).sort((a, b) => b.updatedAt - a.updatedAt);
        resolve(items.slice(0, MAX_RECENT));
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    return [];
  }
}

export async function saveRecentDoc(doc: RecentDoc): Promise<void> {
  try {
    // 超过 2 MB 的巨型文档不写入本地缓存，避免占用空间
    if (doc.content.length > 2_000_000) return;
    const db = await openDb();
    const putRecord = (record: RecentDoc) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const getAllReq = store.getAll();
        getAllReq.onsuccess = () => {
          const existing = (getAllReq.result as RecentDoc[]).sort(
            (a, b) => b.updatedAt - a.updatedAt,
          );
          store.put(record);
          const overflow = existing
            .filter((item) => item.id !== record.id)
            .slice(MAX_RECENT - 1);
          for (const old of overflow) {
            store.delete(old.id);
          }
        };
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    try {
      await putRecord(doc);
    } catch {
      const { fileHandle: _ignored, ...plain } = doc;
      await putRecord(plain);
    }
  } catch {
    // 忽略本地缓存异常
  }
}

export async function updateRecentScroll(id: string, scrollRatio: number): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => {
        const item = req.result as RecentDoc | undefined;
        if (item) {
          item.scrollRatio = Math.max(0, Math.min(1, scrollRatio));
          store.put(item);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // 忽略
  }
}

export async function clearRecentDocs(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // 忽略
  }
}

export function saveSessionScroll(
  docId: string,
  scrollRatio: number,
  anchor?: ReadingAnchor | null,
): void {
  try {
    const record: { id: string; ratio: number; anchor?: ReadingAnchor } = {
      id: docId,
      ratio: Math.max(0, Math.min(1, scrollRatio)),
    };
    if (anchor) record.anchor = anchor;
    sessionStorage.setItem(SESSION_SCROLL_KEY, JSON.stringify(record));
  } catch {
    // 忽略
  }
}

export function loadSessionScroll(docId: string): number | null {
  try {
    const raw = sessionStorage.getItem(SESSION_SCROLL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: string; ratio?: number };
    if (parsed.id === docId && typeof parsed.ratio === 'number') {
      return Math.max(0, Math.min(1, parsed.ratio));
    }
    return null;
  } catch {
    return null;
  }
}

/** 刷新前存下的阅读锚点；没有存过或内容不成形时返回 null，由调用方按比例还原 */
export function loadSessionAnchor(docId: string): ReadingAnchor | null {
  try {
    const raw = sessionStorage.getItem(SESSION_SCROLL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { id?: string; anchor?: Partial<ReadingAnchor> };
    const anchor = parsed.anchor;
    if (parsed.id !== docId || !anchor) return null;
    const { index, offset, shift } = anchor;
    if (typeof index !== 'number' || !Number.isInteger(index) || index < 0) return null;
    if (typeof offset !== 'number' || !Number.isFinite(offset)) return null;
    if (typeof shift !== 'number' || !Number.isFinite(shift)) return null;
    return { index, offset: Math.max(0, Math.min(1, offset)), shift };
  } catch {
    return null;
  }
}

export function clearSessionScroll(): void {
  try {
    sessionStorage.removeItem(SESSION_SCROLL_KEY);
  } catch {
    // 忽略
  }
}

export async function saveActiveSession(
  session: ActiveSession,
  anchor?: ReadingAnchor | null,
): Promise<void> {
  try {
    if (session.content.length > 5_000_000) return;
    saveSessionScroll(session.id, session.scrollRatio, anchor);
    const db = await openDb();
    const putRecord = (record: ActiveSession) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSION_STORE_NAME, 'readwrite');
        tx.objectStore(SESSION_STORE_NAME).put(record, ACTIVE_SESSION_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    try {
      await putRecord(session);
    } catch {
      // 某些环境无法序列化 fileHandle，降级为纯文本快照持久化
      const { fileHandle: _ignored, ...plain } = session;
      await putRecord(plain);
    }
  } catch {
    // 忽略本地会话存储异常
  }
}

export async function loadActiveSession(): Promise<ActiveSession | null> {
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(SESSION_STORE_NAME, 'readonly');
      const req = tx.objectStore(SESSION_STORE_NAME).get(ACTIVE_SESSION_KEY);
      req.onsuccess = () => resolve((req.result as ActiveSession | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function clearActiveSession(): Promise<void> {
  clearSessionScroll();
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SESSION_STORE_NAME, 'readwrite');
      tx.objectStore(SESSION_STORE_NAME).delete(ACTIVE_SESSION_KEY);
      tx.objectStore(SESSION_STORE_NAME).delete(SESSION_BUNDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // 忽略
  }
}

/** 把打开的文件夹存进本地，页面刷新后图片、文档互链和文件列表还在 */
export async function saveSessionBundle(
  rootName: string,
  sources: BundleSourceFile[],
): Promise<void> {
  try {
    // 文档排在图片前面，容量不够时先保住文档
    const ordered = [...sources].sort(
      (a, b) =>
        Number(!isMarkdownFileName(a.file.name)) - Number(!isMarkdownFileName(b.file.name)),
    );
    let used = 0;
    const files: StoredBundleFile[] = [];
    for (const { path, file } of ordered) {
      const entry: StoredBundleFile = {
        path,
        name: file.name,
        type: file.type,
        lastModified: file.lastModified,
        handle: file.__calmdHandle,
      };
      if (used + file.size <= MAX_BUNDLE_SNAPSHOT_BYTES) {
        entry.blob = file;
        used += file.size;
      } else if (!entry.handle) {
        continue;
      }
      files.push(entry);
    }

    const db = await openDb();
    const putRecord = (record: StoredBundle) =>
      new Promise<void>((resolve, reject) => {
        const tx = db.transaction(SESSION_STORE_NAME, 'readwrite');
        tx.objectStore(SESSION_STORE_NAME).put(record, SESSION_BUNDLE_KEY);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    try {
      await putRecord({ rootName, files });
    } catch {
      // 某些环境无法序列化句柄，只存文件内容
      await putRecord({
        rootName,
        files: files.filter((f) => f.blob).map(({ handle: _ignored, ...plain }) => plain),
      });
    }
  } catch {
    // 存不下就不存，刷新后退回只恢复当前文档
  }
}

export async function loadSessionBundle(): Promise<{
  rootName: string;
  files: FileWithHandle[];
} | null> {
  try {
    const db = await openDb();
    const stored = await new Promise<StoredBundle | undefined>((resolve, reject) => {
      const tx = db.transaction(SESSION_STORE_NAME, 'readonly');
      const req = tx.objectStore(SESSION_STORE_NAME).get(SESSION_BUNDLE_KEY);
      req.onsuccess = () => resolve(req.result as StoredBundle | undefined);
      req.onerror = () => reject(req.error);
    });
    if (!stored) return null;

    const files: FileWithHandle[] = [];
    for (const entry of stored.files) {
      let file: File | null = null;
      if (entry.blob) {
        file = new File([entry.blob], entry.name, {
          type: entry.type,
          lastModified: entry.lastModified,
        });
      } else if (entry.handle && (await ensureHandleReadable(entry.handle, false))) {
        file = await entry.handle.getFile().catch(() => null);
      }
      if (file) files.push(attachMetaToFile(file, entry.path, entry.handle));
    }
    return { rootName: stored.rootName, files };
  } catch {
    return null;
  }
}

export async function clearSessionBundle(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(SESSION_STORE_NAME, 'readwrite');
      tx.objectStore(SESSION_STORE_NAME).delete(SESSION_BUNDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // 忽略
  }
}
