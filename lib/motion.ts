// 움직이는 네컷: 촬영 직전 1.2초 영상 조각으로 네 칸이 움직이는 GIF / 영상 만들기
'use client';

import { GIFEncoder, applyPalette, quantize } from 'gifenc';
import { renderStrip, STRIP_W, STRIP_H, type StripOptions } from './strip';

const tick = () => new Promise((r) => setTimeout(r, 0));

/**
 * 네 칸 각각의 움직이는 조각으로 띠 프레임을 만든다.
 * 서로 다른 장면만 한 번씩 그리고(frames), 재생 순서(seq)는 앞→뒤→앞 왕복으로 인덱스만 돌려쓴다.
 */
export async function motionFrames(base: StripOptions, clips: (CanvasImageSource[] | null)[]): Promise<{ frames: HTMLCanvasElement[]; seq: number[] }> {
  const n = Math.min(...clips.map((c) => (c?.length ? c.length : Infinity)));
  const len = Number.isFinite(n) ? n : 1;
  const seq = len > 1 ? [...Array(len).keys(), ...Array.from({ length: len - 2 }, (_, i) => len - 2 - i)] : [0];
  const frames: HTMLCanvasElement[] = [];
  for (let k = 0; k < len; k++) {
    const c = document.createElement('canvas');
    renderStrip(c, { ...base, photos: base.photos.map((p, i) => clips[i]?.[k] ?? p) });
    frames.push(c);
    await tick(); // 화면이 멈추지 않게 한 장씩 쉬어감
  }
  return { frames, seq };
}

/** GIF 만들기: 작게 줄인 뒤, 색상표는 몇 장에서 한 번만 뽑아 모든 프레임에 같이 씀(훨씬 빠름) */
export async function encodeGif(frames: HTMLCanvasElement[], seq: number[], width = 300, delay = 90): Promise<Blob> {
  const w = width;
  const h = Math.round((STRIP_H * width) / STRIP_W);
  const small = frames.map((f) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(f, 0, 0, w, h);
    return ctx.getImageData(0, 0, w, h).data;
  });
  // 처음·가운데·끝 장면을 이어붙여 공통 색상표 만들기
  const picks = [...new Set([0, Math.floor(small.length / 2), small.length - 1])].map((i) => small[i]);
  const all = new Uint8ClampedArray(picks.reduce((a, d) => a + d.length, 0));
  let o = 0;
  for (const d of picks) {
    all.set(d, o);
    o += d.length;
  }
  const palette = quantize(all, 256);
  await tick();
  const indexed: Uint8Array[] = [];
  for (const d of small) {
    indexed.push(applyPalette(d, palette));
    await tick();
  }
  const gif = GIFEncoder();
  seq.forEach((k, i) => gif.writeFrame(indexed[k], w, h, i === 0 ? { palette, delay } : { delay }));
  gif.finish();
  return new Blob([gif.bytes() as BlobPart], { type: 'image/gif' });
}

/** 영상 만들기: 프레임을 순서대로 캔버스에 그리면서 녹화 (MP4가 되면 MP4, 아니면 WebM) */
export async function recordVideo(frames: HTMLCanvasElement[], seq: number[], fps = 11, loops = 2): Promise<{ blob: Blob; ext: 'mp4' | 'webm' } | null> {
  if (typeof MediaRecorder === 'undefined' || !frames.length) return null;
  const types = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mime = types.find((t) => MediaRecorder.isTypeSupported(t));
  if (!mime) return null;
  const c = document.createElement('canvas');
  c.width = frames[0].width;
  c.height = frames[0].height;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(frames[0], 0, 0);
  const stream = c.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 2_200_000 });
  const chunks: Blob[] = [];
  rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
  const done = new Promise<void>((r) => (rec.onstop = () => r()));
  rec.start();
  for (let l = 0; l < loops; l++)
    for (const k of seq) {
      ctx.drawImage(frames[k], 0, 0);
      await new Promise((r) => setTimeout(r, 1000 / fps));
    }
  rec.stop();
  await done;
  stream.getTracks().forEach((t) => t.stop());
  const ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm';
  return { blob: new Blob(chunks, { type: mime.split(';')[0] }), ext };
}

export const blobToDataUrl = (b: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(String(r.result));
    r.onerror = rej;
    r.readAsDataURL(b);
  });
