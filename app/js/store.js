// Stockage local (hors-ligne) + synchronisation optionnelle avec Supabase.
// Chaque enregistrement : { id, kind, data, updated_at, deleted }
import { CONFIG } from '../config.js';

const LS_RECORDS = 'rdb_records_v1';
const LS_QUEUE = 'rdb_queue_v1';
const LS_CFG = 'rdb_cfg_v1';
const LS_PULL = 'rdb_lastpull_v1';

function readJSON(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}
function writeJSON(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { console.error('Stockage plein ?', e); }
}

let records = readJSON(LS_RECORDS, {});
let queue = new Set(readJSON(LS_QUEUE, []));
const listeners = new Set();

function persist() {
  writeJSON(LS_RECORDS, records);
  writeJSON(LS_QUEUE, [...queue]);
}
function emit() { listeners.forEach(fn => { try { fn(); } catch (e) { console.error(e); } }); }

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }

export function uid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
  });
}

export function all(kind) {
  return Object.values(records)
    .filter(r => r.kind === kind && !r.deleted)
    .map(r => ({ id: r.id, ...r.data }));
}
export function get(id) {
  const r = records[id];
  return r && !r.deleted ? { id: r.id, ...r.data } : null;
}

export function save(kind, data, id) {
  const clean = { ...data };
  delete clean.id;
  id = id || uid();
  records[id] = { id, kind, data: clean, updated_at: new Date().toISOString(), deleted: false };
  queue.add(id);
  persist(); emit(); scheduleSync();
  return id;
}
export function patch(id, changes) {
  const r = records[id];
  if (!r) return;
  return save(r.kind, { ...r.data, ...changes }, id);
}
export function remove(id) {
  const r = records[id];
  if (!r) return;
  records[id] = { ...r, deleted: true, updated_at: new Date().toISOString() };
  queue.add(id);
  persist(); emit(); scheduleSync();
}

// ---------- Sauvegarde / restauration ----------
export function exportAll() {
  return JSON.stringify({ app: 'rucherdesbaous', version: 1, exported_at: new Date().toISOString(), records: Object.values(records) }, null, 1);
}
export function importAll(json) {
  const parsed = JSON.parse(json);
  const list = parsed.records || [];
  let n = 0;
  for (const r of list) {
    if (!r.id || !r.kind) continue;
    const local = records[r.id];
    if (!local || (r.updated_at || '') > (local.updated_at || '')) {
      records[r.id] = r; queue.add(r.id); n++;
    }
  }
  persist(); emit(); scheduleSync();
  return n;
}

// ---------- Configuration de la synchro ----------
export function getConfig() {
  const local = readJSON(LS_CFG, {});
  return {
    supabaseUrl: local.supabaseUrl || CONFIG.supabaseUrl || '',
    supabaseKey: local.supabaseKey || CONFIG.supabaseAnonKey || '',
  };
}
export function setConfig(cfg) { writeJSON(LS_CFG, cfg); client = null; }

let client = null;
async function getClient() {
  const { supabaseUrl, supabaseKey } = getConfig();
  if (!supabaseUrl || !supabaseKey) return null;
  if (client) return client;
  const mod = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm');
  client = mod.createClient(supabaseUrl, supabaseKey, { auth: { persistSession: true } });
  return client;
}

export const syncState = { status: 'local', message: 'Données sur cet appareil uniquement', last: null, user: null };
function setSync(status, message) { syncState.status = status; syncState.message = message; emit(); }

export async function currentUser() {
  const c = await getClient();
  if (!c) return null;
  const { data } = await c.auth.getSession();
  syncState.user = data.session?.user?.email || null;
  return data.session?.user || null;
}
export async function signIn(email, password) {
  const c = await getClient();
  if (!c) throw new Error('Supabase non configuré');
  const { error } = await c.auth.signInWithPassword({ email, password });
  if (error) throw error;
  await sync();
}
export async function signOut() {
  const c = await getClient();
  if (c) await c.auth.signOut();
  syncState.user = null;
  setSync('local', 'Déconnecté — données conservées sur cet appareil');
}

let syncTimer = null;
let syncing = false;
export function scheduleSync(delay = 1500) {
  clearTimeout(syncTimer);
  syncTimer = setTimeout(() => sync().catch(() => {}), delay);
}

export async function sync() {
  if (syncing) return;
  const c = await getClient().catch(() => null);
  if (!c) { setSync('local', 'Données sur cet appareil uniquement'); return; }
  const user = await currentUser();
  if (!user) { setSync('auth', 'Connexion nécessaire pour synchroniser'); return; }
  if (!navigator.onLine) { setSync('offline', `Hors-ligne — ${queue.size} modification(s) en attente`); return; }
  syncing = true;
  setSync('syncing', 'Synchronisation…');
  try {
    // 1. Envoi des modifications locales
    const ids = [...queue];
    for (let i = 0; i < ids.length; i += 200) {
      const batch = ids.slice(i, i + 200).map(id => records[id]).filter(Boolean)
        .map(r => ({ id: r.id, kind: r.kind, data: r.data, updated_at: r.updated_at, deleted: !!r.deleted }));
      if (!batch.length) continue;
      const { error } = await c.from('records').upsert(batch, { onConflict: 'id' });
      if (error) throw error;
      batch.forEach(r => { if (records[r.id]?.updated_at === r.updated_at) queue.delete(r.id); });
      persist();
    }
    // 2. Récupération des modifications des autres appareils
    let since = localStorage.getItem(LS_PULL) || '1970-01-01T00:00:00Z';
    for (;;) {
      const { data, error } = await c.from('records').select('*')
        .gt('synced_at', since).order('synced_at', { ascending: true }).limit(1000);
      if (error) throw error;
      for (const r of data) {
        const local = records[r.id];
        if (queue.has(r.id) && local && local.updated_at > r.updated_at) continue;
        records[r.id] = { id: r.id, kind: r.kind, data: r.data, updated_at: r.updated_at, deleted: r.deleted };
      }
      if (data.length) since = data[data.length - 1].synced_at;
      if (data.length < 1000) break;
    }
    localStorage.setItem(LS_PULL, since);
    persist();
    syncState.last = new Date();
    setSync('ok', `Synchronisé à ${syncState.last.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`);
  } catch (e) {
    console.error(e);
    setSync('error', 'Erreur de synchro : ' + (e.message || e));
  } finally {
    syncing = false;
  }
}

window.addEventListener('online', () => scheduleSync(200));
document.addEventListener('visibilitychange', () => { if (!document.hidden) scheduleSync(200); });
setInterval(() => { if (!document.hidden) sync().catch(() => {}); }, 60000);
