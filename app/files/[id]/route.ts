import { NextRequest } from 'next/server';
import { readBlobFile, readLocalAsset, readLocalPhoto } from '@/lib/storage';

export const runtime = 'nodejs';

// 사진·움짤·영상 내려주기 (배포: Vercel Blob에서 읽어옴 / 로컬: data 폴더)
export async function GET(req: NextRequest, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const asset = req.nextUrl.searchParams.get('asset');
  const dl = req.nextUrl.searchParams.has('download');
  const blob = await readBlobFile(id, asset).catch(() => null);
  if (blob) {
    // 파일이 작아서(≤4MB) 통째로 읽고, 아이폰 영상 재생에 필요한 Range 요청도 처리
    const buf = new Uint8Array(await new Response(blob.stream).arrayBuffer());
    const headers: Record<string, string> = {
      'Content-Type': blob.type,
      'Cache-Control': 'private, max-age=3600',
      'Accept-Ranges': 'bytes',
      ...(dl ? { 'Content-Disposition': `attachment; filename="4cut-${id}${asset && asset !== 'png' ? `-${asset}` : ''}.${blob.ext}"` } : {}),
    };
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') ?? '');
    if (m && (m[1] || m[2])) {
      const size = buf.length;
      let start = m[1] ? Number(m[1]) : size - Number(m[2]);
      let end = m[1] && m[2] ? Number(m[2]) : size - 1;
      start = Math.max(0, start);
      end = Math.min(size - 1, end);
      if (start > end) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${size}` } });
      return new Response(buf.slice(start, end + 1), { status: 206, headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${size}`, 'Content-Length': String(end - start + 1) } });
    }
    return new Response(buf, { headers: { ...headers, 'Content-Length': String(buf.length) } });
  }
  const f = asset ? await readLocalAsset(id, asset) : await readLocalPhoto(id).then((p) => (p ? { ...p, ext: p.type === 'image/png' ? 'png' : 'jpg' } : null));
  if (!f) return new Response('not found', { status: 404 });
  return new Response(new Uint8Array(f.data), {
    headers: {
      'Content-Type': f.type,
      'Cache-Control': 'private, max-age=3600',
      ...(req.nextUrl.searchParams.has('download') ? { 'Content-Disposition': `attachment; filename="4cut-${id}${asset && asset !== 'png' ? `-${asset}` : ''}.${f.ext}"` } : {}),
    },
  });
}
