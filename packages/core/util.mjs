// @ts-nocheck
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {EsError} from './errors.mjs';

export const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
export const stable = value => JSON.stringify(normalize(value));
function normalize(v) { if (Array.isArray(v)) return v.map(normalize); if (v !== null && typeof v === 'object') return Object.fromEntries(Object.keys(v).sort().map(k => [k, normalize(v[k])])); return v; }
export const integrity = payload => sha256(stable(payload));
// Checks and reads the same open descriptor, so the file cannot be swapped in between.
export function readRegular(file, max, message) {
 const {O_RDONLY, O_NOFOLLOW = 0, O_NONBLOCK = 0} = fs.constants;
 let fd; try { fd = fs.openSync(file, O_RDONLY | O_NOFOLLOW | O_NONBLOCK); } catch (e) { if (e.code === 'ELOOP') throw new EsError('ES-E2002', message); throw e; }
 try {
  // Windows has no O_NOFOLLOW: the path must be a non-link naming the file that was opened.
  const st = fs.fstatSync(fd, {bigint:true}), named = fs.lstatSync(file, {bigint:true});
  assert(st.isFile() && !named.isSymbolicLink() && named.ino === st.ino && named.dev === st.dev && st.size <= BigInt(max), message, 'ES-E2002');
  const buf = Buffer.alloc(Number(st.size)); let n = 0, got;
  while (n < buf.length && (got = fs.readSync(fd, buf, n, buf.length - n, null)) > 0) n += got;
  return buf.subarray(0, n);
 } finally { fs.closeSync(fd); }
}
export function readJson(file, max = 2_000_000) {
 const bytes = readRegular(file, max, 'Unsafe, missing, or oversized JSON input');
 try { return JSON.parse(bytes.toString('utf8')); } catch (e) { throw new EsError('ES-E2003', `Invalid JSON: ${e.message}`); }
}
export function writeJson(file, obj) { fs.mkdirSync(path.dirname(path.resolve(file)), {recursive:true}); fs.writeFileSync(file, JSON.stringify(obj, null, 2)+'\n', {mode:0o600}); }
export function validateHash(body) { return Boolean(body && typeof body === 'object' && /^[0-9a-f]{64}$/.test(body.integrity) && integrity(Object.fromEntries(Object.entries(body).filter(([k])=>k!=='integrity'))) === body.integrity); }
export function sealed(body) { return {...body, integrity: integrity(body)}; }
export const isNonEmpty = v => typeof v==='string' && v.trim().length>0;
export const isNonNeg = n => typeof n==='number' && Number.isFinite(n) && n>=0;
export function assert(condition, msg, code='ES-E9999') {if (!condition) throw new EsError(code, msg);}
export function pctl(sorted, p) {if (!sorted.length) return null; const idx=(sorted.length-1)*p, lo=Math.floor(idx), hi=Math.ceil(idx);return sorted[lo]+(sorted[hi]-sorted[lo])*(idx-lo);}
