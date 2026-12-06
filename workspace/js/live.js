/* Tubeline workspace: live adapter (Supabase). Builder B.
 * One row per owner in public.workspaces (backend/supabase/001_workspace.sql). Row-level security means
 * the signed-in owner can only ever read or write their own row, and only while their email is invited.
 * Nothing token-like is ever saved: save() strips suspicious keys before sending, as a second line of defence.
 */

const SECRETISH = /(token|secret|password|api[_-]?key|apikey|refresh|access[_-]?key|authorization|cookie|session)/i;

/** Deep copy without any key that looks like a secret. */
export function scrub(v, depth = 0) {
  if (depth > 12 || v == null) return v ?? null;
  if (Array.isArray(v)) return v.map(x => scrub(x, depth + 1));
  if (typeof v === 'object') {
    const o = {};
    for (const [k, x] of Object.entries(v)) { if (!SECRETISH.test(k)) o[k] = scrub(x, depth + 1); }
    return o;
  }
  if (typeof v === 'string' && /^(eyJ[\w-]{10,}\.|sk_[\w]{16,}|ya29\.)/.test(v)) return ''; // JWTs, ElevenLabs/Google key shapes
  return v;
}

function plain(err, fallback) {
  const status = err?.status ?? err?.code;
  const msg = String(err?.message || '');
  if (!navigator.onLine) { const e = new Error('You are offline. Your changes are kept on this page and saved when you are back online.'); e.code = 'offline'; return e; }
  if (status === 401 || status === 403 || /jwt|expired|not authenticated|invalid claim/i.test(msg)) {
    const e = new Error('Your sign-in has expired. Please sign in again.'); e.code = 'expired'; return e;
  }
  if (/row-level security|permission denied|42501/i.test(msg) || status === '42501') {
    const e = new Error('This account is not on the beta invite list, so the workspace cannot be opened.'); e.code = 'not_invited'; return e;
  }
  const e = new Error(fallback); e.code = 'failed'; return e;
}

export function createLiveAdapter(supabase) {
  async function user() {
    const { data, error } = await supabase.auth.getUser();
    if (error || !data?.user) throw plain(error || { status: 401 }, 'Your sign-in has expired. Please sign in again.');
    return data.user;
  }
  return {
    kind: 'supabase',
    /** Read the owner's workspace document. Creates an empty row the first time. */
    async load() {
      const u = await user();
      const { data, error } = await supabase.from('workspaces').select('doc, updated_at').eq('owner', u.id).maybeSingle();
      if (error) throw plain(error, 'Could not open your workspace. Try again in a minute.');
      if (data) return data.doc || null;
      const { error: insErr } = await supabase.from('workspaces').insert({ owner: u.id, doc: {} });
      if (insErr && !/duplicate/i.test(insErr.message || '')) throw plain(insErr, 'Could not create your workspace. Try again in a minute.');
      return null;
    },
    /** Save the whole document (jsonb). */
    async save(doc) {
      const u = await user();
      const clean = scrub(doc);
      const { error } = await supabase.from('workspaces').upsert({ owner: u.id, doc: clean, updated_at: new Date().toISOString() }, { onConflict: 'owner' });
      if (error) throw plain(error, 'Could not save to your account. Your changes are kept on this page; we will retry.');
    },
    async signOut() {
      try { await supabase.auth.signOut(); } catch { /* signing out locally is enough */ }
    },
    async email() { try { return (await user()).email || ''; } catch { return ''; } }
  };
}
