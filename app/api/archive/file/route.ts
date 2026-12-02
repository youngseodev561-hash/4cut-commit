import { NextRequest, NextResponse } from 'next/server';
import { archiveAllowed, readArchiveFile } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 보관함 파일 하나 내려받기 (관리자 비밀번호 필요)
export async function GET(req: NextRequest) {
  if (!archiveAllowed(req.headers.get('x-admin-key'))) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  const f = await readArchiveFile(req.nextUrl.searchParams.get('path') ?? '');
  if (!f) return NextResponse.json({ error: 'not found' }, { status: 404 });
  return new Response(f.data as BodyInit, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'Cache-Control': 'no-store' } });
}
