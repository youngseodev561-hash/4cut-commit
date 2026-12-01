// 사진 저장소
// - 배포(Vercel): 이미지 = Vercel Blob (BLOB_READ_WRITE_TOKEN), 정보 = kv(Redis)
// - 로컬: 이미지 = data/photos 폴더, 정보 = data/kv.json
import 'server-only';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { get, put } from '@vercel/blob';
import { getJSON, setJSON, listPush, listRange, listRemove, del } from './kv';

const DATA_DIR = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.DATA_DIR ?? 'data');
const PHOTO_DIR = path.join(DATA_DIR, 'photos');
export const retentionDays = Number(process.env.RETENTION_DAYS ?? 7);
// 새 Blob 저장소는 토큰 대신 BLOB_STORE_ID + Vercel OIDC로 연결됨
const usingBlob = !!(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
// Blob 저장소가 비공개(Private)면 파일을 /files/[id] 경로로 대신 내려준다. 공개 저장소도 같은 방식으로 동작.
const BLOB_ACCESS: 'public' | 'private' = process.env.BLOB_ACCESS === 'public' ? 'public' : 'private';
const ID_RE = /^[A-Za-z0-9]{10}$/;

export interface PhotoMeta {
  id: string;
  createdAt: string;
  gallery: boolean;
  frame: string;
  url: string; // 이미지 주소
  downloadUrl: string; // 저장용 주소
  /** Blob 저장소 안 경로 (배포 모드) */
  blobPath?: string;
  /** 같이 저장한 PNG · 움짤(GIF) · 영상 */
  assets?: Partial<Record<AssetKind, { url: string; downloadUrl: string; ext: string; blobPath?: string; type?: string }>>;
}

export type AssetKind = 'png' | 'gif' | 'video';
export const ASSET_TYPES: Record<string, { kind: AssetKind; ext: string }> = {
  'image/png': { kind: 'png', ext: 'png' },
  'image/gif': { kind: 'gif', ext: 'gif' },
  'video/mp4': { kind: 'video', ext: 'mp4' },
  'video/webm': { kind: 'video', ext: 'webm' },
};

function newId() {
  const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  return Array.from(crypto.randomBytes(10), (b) => abc[b % abc.length]).join('');
}

export const isValidId = (id: string) => ID_RE.test(id);

export async function savePhoto(img: Buffer, contentType: 'image/png' | 'image/jpeg', meta: { gallery: boolean; frame: string }): Promise<PhotoMeta> {
  const id = newId();
  const ext = contentType === 'image/png' ? 'png' : 'jpg';
  const url = `/files/${id}`;
  const downloadUrl = `/files/${id}?download`;
  let blobPath: string | undefined;
  if (usingBlob) {
    blobPath = `photos/${id}.${ext}`;
    await put(blobPath, img, { access: BLOB_ACCESS, contentType, addRandomSuffix: false });
  } else {
    await fs.mkdir(PHOTO_DIR, { recursive: true });
    await fs.writeFile(path.join(PHOTO_DIR, `${id}.${ext}`), img);
  }
  const full: PhotoMeta = { id, createdAt: new Date().toISOString(), ...meta, url, downloadUrl, ...(blobPath ? { blobPath } : {}) };
  await setJSON(`photo:${id}`, full, retentionDays * 86400);
  await listPush('photos', id, 2000);
  if (!usingBlob) cleanupLocal().catch(() => undefined);
  return full;
}

export async function getMeta(id: string): Promise<PhotoMeta | null> {
  if (!isValidId(id)) return null;
  return getJSON<PhotoMeta>(`photo:${id}`);
}

export async function setGallery(id: string, gallery: boolean) {
  const meta = await getMeta(id);
  if (!meta) return null;
  const next = { ...meta, gallery };
  const left = Math.max(60, Math.round((Date.parse(meta.createdAt) + retentionDays * 86400_000 - Date.now()) / 1000));
  await setJSON(`photo:${id}`, next, left);
  return next;
}

export async function listGallery(limit = 60): Promise<PhotoMeta[]> {
  const ids = await listRange<string>('photos', 0, 299);
  const metas = await Promise.all(ids.map((id) => getMeta(id)));
  return metas.filter((m): m is PhotoMeta => !!m && m.gallery).slice(0, limit);
}

/** 사진에 딸린 파일(PNG·GIF·영상) 저장 */
export async function saveAsset(id: string, data: Buffer, contentType: string): Promise<PhotoMeta | null> {
  const meta = await getMeta(id);
  const t = ASSET_TYPES[contentType];
  if (!meta || !t) return null;
  const url = `/files/${id}?asset=${t.kind}`;
  const downloadUrl = `/files/${id}?asset=${t.kind}&download`;
  let blobPath: string | undefined;
  if (usingBlob) {
    blobPath = `photos/${id}-${t.kind}.${t.ext}`;
    await put(blobPath, data, { access: BLOB_ACCESS, contentType, addRandomSuffix: false, allowOverwrite: true });
  } else {
    await fs.mkdir(PHOTO_DIR, { recursive: true });
    await fs.writeFile(path.join(PHOTO_DIR, `${id}-${t.kind}.${t.ext}`), data);
  }
  // 동시에 여러 개 올라와도 서로 덮어쓰지 않게 최신 정보를 다시 읽어서 합침
  const latest = (await getMeta(id)) ?? meta;
  const next: PhotoMeta = { ...latest, assets: { ...latest.assets, [t.kind]: { url, downloadUrl, ext: t.ext, type: contentType, ...(blobPath ? { blobPath } : {}) } } };
  const left = Math.max(60, Math.round((Date.parse(meta.createdAt) + retentionDays * 86400_000 - Date.now()) / 1000));
  await setJSON(`photo:${id}`, next, left);
  return next;
}

/** 로컬 모드 전용: 딸린 파일 읽기 */
export async function readLocalAsset(id: string, kind: string): Promise<{ data: Buffer; type: string; ext: string } | null> {
  if (!isValidId(id)) return null;
  for (const [type, t] of Object.entries(ASSET_TYPES)) {
    if (t.kind !== kind) continue;
    try {
      return { data: await fs.readFile(path.join(PHOTO_DIR, `${id}-${t.kind}.${t.ext}`)), type, ext: t.ext };
    } catch {
      /* next */
    }
  }
  return null;
}

/** 로컬 모드 전용: 파일 읽기 */
export async function readLocalPhoto(id: string): Promise<{ data: Buffer; type: string } | null> {
  if (!isValidId(id)) return null;
  for (const [ext, type] of [['jpg', 'image/jpeg'], ['png', 'image/png']] as const) {
    try {
      return { data: await fs.readFile(path.join(PHOTO_DIR, `${id}.${ext}`)), type };
    } catch {
      /* next */
    }
  }
  return null;
}

async function cleanupLocal() {
  const cutoff = Date.now() - retentionDays * 86400_000;
  const ids = await listRange<string>('photos', 0, -1);
  for (const id of ids) {
    const m = await getMeta(id);
    if (!m || Date.parse(m.createdAt) < cutoff) {
      await fs.rm(path.join(PHOTO_DIR, `${id}.jpg`), { force: true });
      await fs.rm(path.join(PHOTO_DIR, `${id}.png`), { force: true });
      for (const t of Object.values(ASSET_TYPES)) await fs.rm(path.join(PHOTO_DIR, `${id}-${t.kind}.${t.ext}`), { force: true });
      await del(`photo:${id}`);
      await listRemove('photos', id);
    }
  }
}


/** 배포 모드: Blob 저장소에서 사진 또는 딸린 파일을 스트림으로 읽기 */
export async function readBlobFile(id: string, kind: string | null): Promise<{ stream: ReadableStream<Uint8Array>; type: string; ext: string } | null> {
  if (!usingBlob) return null;
  const meta = await getMeta(id);
  if (!meta) return null;
  let blobPath: string | undefined;
  let ext: string;
  if (kind) {
    const a = meta.assets?.[kind as AssetKind];
    if (!a) return null;
    blobPath = a.blobPath;
    ext = a.ext;
  } else {
    blobPath = meta.blobPath;
    ext = blobPath?.endsWith('.png') ? 'png' : 'jpg';
  }
  if (!blobPath) return null;
  const r = await get(blobPath, { access: BLOB_ACCESS });
  if (!r || r.statusCode !== 200) return null;
  return { stream: r.stream, type: r.blob.contentType, ext };
}
