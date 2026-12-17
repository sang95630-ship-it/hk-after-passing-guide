#!/usr/bin/env node
// Check every URL in data/*.json returns HTTP 200, and list sources/items not verified for over 90 days.
// Usage: node scripts/check-links.mjs [--days=90]
import { readFile } from 'node:fs/promises';

const DAYS = Number((process.argv.find((a) => a.startsWith('--days=')) || '--days=90').split('=')[1]);
const root = new URL('../data/', import.meta.url);
const load = async (f) => JSON.parse(await readFile(new URL(f, root), 'utf8'));
const [sources, steps, places] = await Promise.all([load('sources.json'), load('steps.json'), load('places.json')]);

const urls = new Set(Object.values(sources).map((s) => s.url).filter(Boolean));
const walk = (o) => { if (typeof o === 'string') { (o.match(/https?:\/\/[^\s"'）)]+/g) || []).forEach((u) => urls.add(u)); } else if (o && typeof o === 'object') Object.values(o).forEach(walk); };
walk(steps); walk(places);

async function check(url) {
  const opts = { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0 (link-check; hk-after-passing-guide)' }, signal: AbortSignal.timeout(30000) };
  // HEAD first; some servers mishandle HEAD (or loop without cookies), so retry with GET.
  try {
    const r = await fetch(url, { ...opts, method: 'HEAD' });
    if (r.status === 200) return 200;
  } catch { /* fall through to GET */ }
  try {
    const r = await fetch(url, { ...opts, method: 'GET', signal: AbortSignal.timeout(30000) });
    return r.status;
  } catch (e) { return 'ERR ' + (e.cause?.code || e.name); }
}

const results = [];
const list = [...urls];
for (let i = 0; i < list.length; i += 6) {
  const batch = list.slice(i, i + 6);
  results.push(...await Promise.all(batch.map(async (u) => ({ url: u, status: await check(u) }))));
}
const now = Date.now();
const age = (d) => Math.floor((now - Date.parse(d + 'T00:00:00+08:00')) / 864e5);

// Hosts behind a bot challenge (e.g. Cloudflare) that refuse automated checks with 403/503.
// Each URL on these hosts must be opened by a person in a normal browser; record the date here.
// Only 202 (captcha page), 403 and 503 are excused: any other status (e.g. 404) still fails.
const BOT_PROTECTED = {
  'education.ia.org.hk': { reason: 'Cloudflare challenge', manuallyVerified: '2026-12-12' },
  'www.ia.org.hk': { reason: 'Cloudflare challenge', manuallyVerified: '2026-12-12' },
  'memorialpark.hk': { reason: 'SiteGround captcha (202)', manuallyVerified: '2026-12-17' },
};
const botHost = (u) => BOT_PROTECTED[new URL(u).hostname];
const excused = results.filter((r) => r.status !== 200 && [202, 403, 503].includes(r.status) && botHost(r.url));
const bad = results.filter((r) => r.status !== 200 && !excused.includes(r));
console.log(`Checked ${results.length} URLs: ${results.length - bad.length - excused.length} OK, ${excused.length} bot-protected (manually verified), ${bad.length} not 200`);
bad.forEach((r) => console.log(`  [${r.status}] ${r.url}`));
excused.forEach((r) => { const h = botHost(r.url); console.log(`  [${r.status} bot-protected: ${h.reason}; manually verified ${h.manuallyVerified}] ${r.url}`); if (age(h.manuallyVerified) > DAYS) { console.log(`    manual verification older than ${DAYS} days: re-check in a browser and update BOT_PROTECTED`); bad.push(r); } });

const stale = [];
for (const [id, s] of Object.entries(sources)) if (age(s.verifiedAt) > DAYS) stale.push(`source ${id} (${s.verifiedAt})`);
for (const p of steps.phases) for (const it of p.items) if (age(it.verifiedAt) > DAYS) stale.push(`step ${it.id} (${it.verifiedAt})`);
for (const p of places.places) if (age(p.verifiedAt) > DAYS) stale.push(`place ${p.id} (${p.verifiedAt})`);
console.log(`\nNot verified for over ${DAYS} days: ${stale.length}`);
stale.forEach((s) => console.log('  ' + s));

const pending = [];
for (const p of steps.phases) for (const it of p.items) if (it.status && it.status !== 'verified') pending.push(`step ${it.id}: ${it.pendingNote || it.status}`);
for (const p of places.places) {
  if (p.addrStatus === 'pending') pending.push(`place ${p.id}: 地址待核實`);
  if (p.addrEnStatus === 'pending' || !p.addrEn) pending.push(`place ${p.id}: 英文地址待核實`);
  if (p.transportStatus === 'pending') pending.push(`place ${p.id}: 交通待核實`);
}
console.log(`\nPending verification (待核實): ${pending.length}`);
pending.forEach((s) => console.log('  ' + s));

process.exitCode = bad.length ? 1 : 0;
