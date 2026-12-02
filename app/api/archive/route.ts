import { NextRequest, NextResponse } from 'next/server';
import { archiveAllowed, listArchive } from '@/lib/storage';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 기록 보관함 목록 (관리자 비밀번호 필요)
export async function GET(req: NextRequest) {
  if (!archiveAllowed(req.headers.get('x-admin-key'))) {
    return NextResponse.json({ error: process.env.ADMIN_KEY ? 'wrong key' : 'ADMIN_KEY not set' }, { status: 401 });
  }
  return NextResponse.json({ items: await listArchive() }, { headers: { 'Cache-Control': 'no-store' } });
}
