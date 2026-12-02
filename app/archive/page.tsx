import type { Metadata } from 'next';
import ArchiveClient from './ArchiveClient';

export const metadata: Metadata = { title: '기록 보관함 — 4CUT.COMMIT', robots: { index: false } };

export default function ArchivePage() {
  return <ArchiveClient />;
}
