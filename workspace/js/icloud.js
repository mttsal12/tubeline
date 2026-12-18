/* Tubeline workspace: the iCloud Drive folder for his phone (R80, the owner's answer of 13 Dec 2026). LIVE MODE ONLY.
 * Finished videos for his phone are to go into iCloud Drive › Tubeline › <brand> › <date> (schedule.phonePath, worked out once, when the
 * file is saved, and kept on the video: macCopy.saved), and that file is deleted once the video is posted on every account it was
 * approved for (schedule.macCopyState 'auto'). A file in iCloud Drive is one synced file: deleting it removes it from the Mac AND from
 * his iPhone (Recently Deleted keeps it 30 days); every sentence says so.
 * NOT WIRED YET (said plainly in Settings, schedule.phoneFolder): nothing calls saveFinished, because Studio's export (export.js, not
 * Tubeline's file to change) still saves to Downloads. So no video has macCopy.saved, and deletePostedCopy never runs until it does.
 * Honest limit: a web page may save or delete files only inside a folder he gave it in Chrome or Edge (File System Access: he picks the
 * folder once and allows Tubeline to change files there). Safari cannot. The folder's handle stays in this browser (IndexedDB); the
 * workspace keeps only its name (store.ACTIONS.setPhoneFolder).
 * In the demo there are no files: every function here refuses at once, before touching any folder, and nothing is saved or deleted.
 * Nothing here downloads, uploads, fetches or posts anything. Every change to data goes through store.ACTIONS.
 */
import { MODE } from './contracts.js';
import * as S from './schedule.js';

const DB = 'tubeline-icloud', STORE = 'handles', KEY = 'folder';
const DEMO_NO = 'Demo: there are no video files, so nothing is saved to iCloud Drive or deleted.';
/** Can this browser pick a folder at all (Chrome or Edge on a Mac)? */
export const canPickFolder = () => typeof globalThis.showDirectoryPicker === 'function';
const isDemo = (doc) => !doc || doc.mode !== MODE.LIVE;

function idb(mode, fn) {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onerror = () => rej(r.error);
    r.onsuccess = () => { const tx = r.result.transaction(STORE, mode), q = fn(tx.objectStore(STORE)); tx.oncomplete = () => { res(q?.result); r.result.close(); }; tx.onerror = () => rej(tx.error); };
  });
}
/** The picked folder, with permission to change files in it ('' when none, or he said no). Asking needs his press (a click). */
async function folder(ask = true) {
  const h = await idb('readonly', (s) => s.get(KEY)).catch(() => null); if (!h) return null;
  const opts = { mode: 'readwrite' };
  if ((await h.queryPermission?.(opts)) === 'granted') return h;
  return ask && (await h.requestPermission?.(opts)) === 'granted' ? h : null;
}
/** He picks his iCloud Drive folder (from his press in Settings). Returns '' or one sentence. */
export async function pickFolder(store) {
  const doc = store.get(); if (isDemo(doc)) return DEMO_NO;
  if (!canPickFolder()) return 'This browser cannot pick a folder. Open Tubeline in Chrome or Edge on your Mac to pick it.';
  let h; try { h = await globalThis.showDirectoryPicker({ id: 'tubeline-icloud', mode: 'readwrite' }); } catch { return 'No folder was picked. Nothing changed.'; }
  await idb('readwrite', (s) => s.put(h, KEY));
  return store.ACTIONS.setPhoneFolder(h.name);
}
async function dirOf(root, parts, create) { let d = root; for (const p of parts) d = await d.getDirectoryHandle(p, { create }); return d; }
/** Save a finished video's file into Tubeline › <brand> › <date> (for a caller that has the file: Studio's export). '' or a sentence. */
export async function saveFinished(store, finishedId, blob, fileName) {
  const doc = store.get(); if (isDemo(doc)) return DEMO_NO;
  const f = (doc.finished || []).find(x => x.id === finishedId); if (!f) return 'That video is no longer in the workspace.';
  const h = await folder(true); if (!h) return 'Tubeline may not change files in your iCloud Drive folder. Pick it again in Settings and allow it.';
  try {
    const d = await dirOf(h, S.phonePath(doc, f).parts, true), fh = await d.getFileHandle(fileName || f.fileName || `${f.id}.mp4`, { create: true }), w = await fh.createWritable();
    await w.write(blob); await w.close();
  } catch (e) { return `Could not save it into iCloud Drive: ${e?.message || e}.`; }
  /* R80: where it was saved is kept on the video, so only this file, at this place, is ever deleted by Tubeline later */
  return store.ACTIONS.recordPhoneSave(finishedId, S.phonePath(doc, f).parts, fileName || f.fileName || `${f.id}.mp4`);
}
/** Delete the Mac's copy of a video posted on all its accounts (macCopyState 'auto'), then record it (forgetMacCopy, actor 'tubeline').
 *  R83 (owner, 13 Dec 2026: "copies on the Mac are deleted automatically once a video is posted on all its accounts"): autoDeletePosted
 *  calls this by itself (ask: false, so Chrome is never asked without his press); Today's Delete it now calls it from his press when
 *  Chrome needs his OK again (ask: true). '' or a sentence. Never in the demo. */
export async function deletePostedCopy(store, finishedId, { ask = true } = {}) {
  const doc = store.get(); if (isDemo(doc)) return DEMO_NO;
  const m = S.macCopyState(doc, finishedId); if (m.state !== 'auto') return m.words;
  const h = await folder(ask); if (!h) return 'Tubeline may not change files in your iCloud Drive folder. Pick it again in Settings and allow it, or delete the file in Finder and press I deleted it.';
  /* R80 (reviewers R80): a file or folder that is not there is NOT a deletion: nothing is recorded, and he is told where it looked */
  try { const d = await dirOf(h, m.path.parts, false); await d.removeEntry(m.file); }
  catch (e) {
    if (e?.name === 'NotFoundError') return `Tubeline could not find ${m.file} in ${m.where}, so nothing was deleted and nothing was recorded. If you moved or deleted it yourself, delete it in Finder if it is still there, then press I deleted it.`;
    return `Could not delete it: ${e?.message || e}. Nothing was recorded.`;
  }
  return store.ACTIONS.forgetMacCopy(finishedId, 'tubeline');
}

/* R83 (owner, 13 Dec 2026): the Mac's copy is deleted by itself once the video is posted on every account he did not skip, while
 * Tubeline is open in Chrome with the folder allowed. Only files Tubeline saved there itself (macCopyState 'auto'); each one is tried once
 * per page load, so a failure is never retried in a loop (Today then shows it with Delete it now and the reason). Chrome is never asked
 * for permission here (that needs his press): when it wants his OK again, nothing happens until he presses Delete it now. Never in the
 * demo: it returns before looking at any folder. */
const tried = new Set();
let busy = false;
export async function autoDeletePosted(store) {
  const doc = store.get(); if (isDemo(doc) || busy || !doc.schedule?.folder) return;
  const due = S.macCopyOffers(doc).filter(x => x.state === 'auto' && !tried.has(x.finished.id)); if (!due.length) return;
  busy = true;
  try {
    if (!(await folder(false))) return;
    for (const x of due) { tried.add(x.finished.id); await deletePostedCopy(store, x.finished.id, { ask: false }); }
  } catch { /* nothing recorded: Today keeps offering Delete it now */ } finally { busy = false; }
}
/** Start the automatic delete (app.js, once, after the workspace loads). Live mode only. */
export function startAutoDelete(store) {
  if (isDemo(store.get())) return;
  autoDeletePosted(store);
  store.subscribe((doc, why) => { if (why !== 'ui' && why !== 'status') autoDeletePosted(store); });
}
