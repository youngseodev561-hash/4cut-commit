'use client';

import { useEffect, useMemo, useState } from 'react';
import { zip } from 'fflate';

interface Item {
  id: string;
  at: string;
  kind: 'photo' | 'png' | 'gif' | 'video';
  ext: string;
  path: string;
}
interface Shot {
  id: string;
  at: string;
  files: Partial<Record<Item['kind'], Item>>;
}

const KEY = '4cut:admin-key';
const CHUNK = 40; // ZIP 하나에 넣는 사진 수 (아이패드 메모리 고려)
const pad = (n: number) => String(n).padStart(2, '0');
const dayOf = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
};
const stamp = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}_${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
};

export default function ArchiveClient() {
  const [key, setKey] = useState('');
  const [items, setItems] = useState<Item[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState<{ label: string; done: number; total: number } | null>(null);
  const [withVideo, setWithVideo] = useState(false);

  async function load(k = key) {
    setErr('');
    const r = await fetch('/api/archive', { headers: { 'x-admin-key': k }, cache: 'no-store' });
    if (!r.ok) {
      const j = await r.json().catch(() => ({}));
      setItems(null);
      setErr(j.error === 'ADMIN_KEY not set' ? 'Vercel에 ADMIN_KEY가 아직 없어요. 환경변수를 먼저 넣어주세요.' : '비밀번호가 맞지 않아요.');
      return;
    }
    try {
      localStorage.setItem(KEY, k);
    } catch {
      /* 무시 */
    }
    setItems((await r.json()).items);
  }
  useEffect(() => {
    let k = '';
    try {
      k = localStorage.getItem(KEY) ?? '';
    } catch {
      /* 무시 */
    }
    setKey(k);
    load(k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const days = useMemo(() => {
    const shots = new Map<string, Shot>();
    for (const it of items ?? []) {
      const s = shots.get(it.id) ?? { id: it.id, at: it.at, files: {} };
      s.files[it.kind] = it;
      shots.set(it.id, s);
    }
    const byDay = new Map<string, Shot[]>();
    for (const s of shots.values()) {
      const d = dayOf(s.at);
      byDay.set(d, [...(byDay.get(d) ?? []), s]);
    }
    return [...byDay.entries()].map(([day, list]) => ({ day, list: list.sort((a, b) => (a.at < b.at ? -1 : 1)) }));
  }, [items]);

  async function download(label: string, shots: Shot[]) {
    const want = shots.flatMap((s) => {
      const out: { it: Item; name: string }[] = [];
      const main = s.files.png ?? s.files.photo;
      if (main) out.push({ it: main, name: `${stamp(s.at)}_${s.id}.${main.ext}` });
      if (s.files.gif) out.push({ it: s.files.gif, name: `${stamp(s.at)}_${s.id}.gif` });
      if (withVideo && s.files.video) out.push({ it: s.files.video, name: `${stamp(s.at)}_${s.id}.${s.files.video.ext}` });
      return out;
    });
    setBusy({ label, done: 0, total: want.length });
    const files: Record<string, [Uint8Array, { level: 0 }]> = {};
    let done = 0;
    const queue = [...want];
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        const r = await fetch(`/api/archive/file?path=${encodeURIComponent(job.it.path)}`, { headers: { 'x-admin-key': key } });
        if (r.ok) files[job.name] = [new Uint8Array(await r.arrayBuffer()), { level: 0 }];
        setBusy((b) => b && { ...b, done: ++done });
      }
    };
    await Promise.all([worker(), worker(), worker(), worker()]);
    zip(files, (e, data) => {
      setBusy(null);
      if (e) return setErr('ZIP을 만들다가 실패했어요. 다시 시도해 주세요.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([data as BlobPart], { type: 'application/zip' }));
      a.download = `4cut_${label}.zip`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    });
  }

  const total = days.reduce((n, d) => n + d.list.length, 0);

  return (
    <main className="archive">
      <header>
        <p className="prompt">&gt; ls ./archive</p>
        <h1>기록 보관함</h1>
        <p className="muted">부스에서 만든 네컷이 전부 자동으로 여기에 쌓여요 (PNG · 움짤 · 영상). 날짜별로 ZIP으로 받을 수 있어요.</p>
      </header>

      {!items && (
        <form
          className="archive-login"
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
        >
          <input type="password" placeholder="관리자 비밀번호 (ADMIN_KEY)" value={key} onChange={(e) => setKey(e.target.value)} autoComplete="current-password" />
          <button className="btn btn-primary" type="submit">
            열기
          </button>
        </form>
      )}
      {err && <p className="archive-err">{err}</p>}

      {items && (
        <>
          <div className="archive-bar">
            <b>총 {total}장</b>
            <label className="check">
              <input type="checkbox" checked={withVideo} onChange={(e) => setWithVideo(e.target.checked)} /> 영상도 같이 받기
            </label>
            <button className="btn" onClick={() => load()}>
              새로고침
            </button>
          </div>
          {busy && (
            <div className="archive-busy">
              {busy.label} 받는 중… {busy.done}/{busy.total}
              <i style={{ width: `${(busy.done / Math.max(1, busy.total)) * 100}%` }} />
            </div>
          )}
          {!days.length && <p className="muted">아직 찍힌 사진이 없어요.</p>}
          <ul className="archive-days">
            {days.map(({ day, list }) => {
              const parts = Math.ceil(list.length / CHUNK);
              return (
                <li key={day}>
                  <div>
                    <b>{day}</b>
                    <span className="muted">
                      {list.length}장 · 움짤 {list.filter((s) => s.files.gif).length}개
                    </span>
                  </div>
                  <div className="archive-btns">
                    {Array.from({ length: parts }, (_, i) => {
                      const label = `${day.replaceAll('.', '')}${parts > 1 ? `_${i + 1}` : ''}`;
                      return (
                        <button key={i} className="btn" disabled={!!busy} onClick={() => download(label, list.slice(i * CHUNK, (i + 1) * CHUNK))}>
                          ZIP 받기{parts > 1 ? ` ${i + 1}/${parts}` : ''}
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </main>
  );
}
