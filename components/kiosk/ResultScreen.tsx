'use client';

import { Gear, GearLoader, SnakeLine } from '@/components/brand';
import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { ensureFonts, renderStrip } from '@/lib/strip';
import { pickedClips, stripOptions, type Session } from './session';
import { blobToDataUrl, encodeGif, motionFrames, recordVideo } from '@/lib/motion';
import { TopBar } from './ui';

const AUTO_RESET_SEC = 60;

type Upload = { state: 'uploading' } | { state: 'done'; id: string; url: string; qr: string } | { state: 'error' };

export default function ResultScreen({ session, onDone, onBack }: { session: Session; onDone: () => void; onBack: () => void }) {
  const [png, setPng] = useState<string | null>(null);
  const [jpg, setJpg] = useState<string | null>(null);
  const [upload, setUpload] = useState<Upload>({ state: 'uploading' });
  const [gallery, setGallery] = useState(false);
  const [left, setLeft] = useState(AUTO_RESET_SEC);
  const started = useRef(false);
  // 움직이는 네컷 (GIF · 영상)
  const [motion, setMotion] = useState<{ state: 'idle' | 'making' | 'done' | 'none'; gif?: string; video?: string; videoExt?: string }>({ state: 'idle' });
  const [showMotion, setShowMotion] = useState(false);
  const motionStarted = useRef(false);

  // 1) 최종 이미지 합성
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    (async () => {
      const opts = stripOptions(session);
      await ensureFonts(opts.message);
      const c = document.createElement('canvas');
      renderStrip(c, opts);
      setPng(c.toDataURL('image/png'));
      setJpg(c.toDataURL('image/jpeg', 0.92));
    })();
  }, [session]);

  // 2) 업로드 → QR
  async function doUpload(image: string) {
    setUpload({ state: 'uploading' });
    try {
      const res = await fetch('/api/photos', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image, gallery, frame: session.frame }),
      });
      if (!res.ok) throw new Error(String(res.status));
      const { id, url } = (await res.json()) as { id: string; url: string };
      const qr = await QRCode.toDataURL(url, { margin: 1, width: 320, color: { dark: '#0a0a0a', light: '#ffffff' } });
      setUpload({ state: 'done', id, url, qr });
    } catch {
      setUpload({ state: 'error' });
    }
  }

  useEffect(() => {
    if (jpg) doUpload(jpg);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jpg]);

  // 3) 움짤(GIF) + 영상: 업로드를 기다리지 않고 사진이 완성되자마자 바로 만들기 시작
  const made = useRef<{ png?: string; gif?: string; video?: string }>({});
  const pushed = useRef(new Set<string>());
  const uploadRef = useRef(upload);
  uploadRef.current = upload;
  // 만들어진 것 중 아직 안 올린 걸 올림 (업로드가 끝난 뒤에만)
  const flush = () => {
    const u = uploadRef.current;
    if (u.state !== 'done') return;
    for (const [k, data] of Object.entries(made.current)) {
      if (!data || pushed.current.has(k) || data.length >= 5_400_000) continue;
      pushed.current.add(k);
      fetch(`/api/photos/${u.id}/assets`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data }) }).catch(() => undefined);
    }
  };
  useEffect(() => {
    if (upload.state === 'done') flush();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upload]);

  useEffect(() => {
    if (!png || motionStarted.current) return;
    motionStarted.current = true;
    made.current.png = png;
    flush();
    (async () => {
      const clips = pickedClips(session);
      if (!clips.some((c) => c?.length)) {
        setMotion({ state: 'none' });
        return;
      }
      setMotion({ state: 'making' });
      try {
        await new Promise((r) => setTimeout(r, 60)); // 완성 사진이 먼저 화면에 뜨게
        const { frames, seq } = await motionFrames(stripOptions(session), clips);
        const gifBlob = await encodeGif(frames, seq);
        const gif = URL.createObjectURL(gifBlob);
        setMotion((m) => ({ ...m, state: 'making', gif }));
        setShowMotion(true);
        made.current.gif = await blobToDataUrl(gifBlob);
        flush();
        const vid = await recordVideo(frames, seq);
        if (vid) {
          setMotion({ state: 'done', gif, video: URL.createObjectURL(vid.blob), videoExt: vid.ext });
          made.current.video = await blobToDataUrl(vid.blob);
          flush();
        } else setMotion({ state: 'done', gif });
      } catch (e) {
        console.error(e);
        setMotion({ state: 'none' });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [png]);

  // 갤러리 동의 변경
  async function toggleGallery(v: boolean) {
    setGallery(v);
    if (upload.state === 'done') {
      await fetch(`/api/photos/${upload.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ gallery: v }),
      }).catch(() => undefined);
    }
  }

  // 자동 복귀 카운트다운 (터치하면 다시 60초)
  useEffect(() => {
    const t = setInterval(() => setLeft((s) => s - 1), 1000);
    const bump = () => setLeft(AUTO_RESET_SEC);
    window.addEventListener('pointerdown', bump);
    return () => {
      clearInterval(t);
      window.removeEventListener('pointerdown', bump);
    };
  }, []);
  useEffect(() => {
    if (left <= 0) onDone();
  }, [left, onDone]);

  return (
    <div className="kiosk">
      <TopBar
        onBack={onBack}
        right={
          <div>
            BUILD #{session.hash} · <b>{png ? 'SUCCESS' : 'RUNNING'}</b>
          </div>
        }
      />
      <main className="body">
        <section className="result-left">
          <SnakeLine className="result-snake" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {png ? <img src={showMotion && motion.gif ? motion.gif : png} alt="완성된 네컷 사진" /> : <GearLoader label="building..." className="on-dark" />}
          {motion.gif && (
            <div className="motion-toggle" role="group" aria-label="사진 / 움직이는 네컷">
              <button className={!showMotion ? 'on' : ''} aria-pressed={!showMotion} onClick={() => setShowMotion(false)}>사진</button>
              <button className={showMotion ? 'on' : ''} aria-pressed={showMotion} onClick={() => setShowMotion(true)}>움짤</button>
            </div>
          )}
        </section>

        <section className="pad result-right" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 32, padding: '40px 56px' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="prompt">&gt; build complete in 4 shots</div>
            <div className="result-gears" aria-hidden="true">
              <Gear size={46} fill spin="slow" />
              <Gear size={30} spin="rev" />
              <Gear size={38} fill spin="slow" />
            </div>
            <h1 className="h1 result-h1" style={{ fontSize: 60, lineHeight: 1.05, letterSpacing: '-0.04em' }}>
              빌드 성공!
              <br />
              추억이 배포됐어요.
            </h1>
          </div>

          {/* 인쇄 없이 QR 하나: 폰으로 찍으면 사진·PDF·움짤·영상을 받는 페이지로 */}
          <div className="qr-hero">
            <div className="qr qr-big">
              {upload.state === 'done' && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={upload.qr} alt="휴대폰으로 받기 QR 코드" />
              )}
              {upload.state === 'uploading' && <GearLoader label="pushing..." size={56} />}
              {upload.state === 'error' && 'QR 생성 실패'}
            </div>
            <div className="qr-copy">
              <div className="mono" style={{ fontSize: 14, fontWeight: 600 }}>SCAN TO DOWNLOAD</div>
              {upload.state === 'error' ? (
                <>
                  <div style={{ fontSize: 18 }}>업로드에 실패했어요.</div>
                  <button className="btn" style={{ minHeight: 52 }} onClick={() => jpg && doUpload(jpg)}>다시 시도</button>
                </>
              ) : (
                <>
                  <b className="qr-title">폰 카메라로 QR을 찍어주세요</b>
                  <ul className="qr-list">
                    <li>사진 (PNG)</li>
                    <li>PDF</li>
                    <li>움짤 (GIF)</li>
                    <li>영상</li>
                  </ul>
                  <span className="muted" style={{ fontSize: 15 }}>링크에서 바로 저장할 수 있어요. 7일 동안 열려요.</span>
                </>
              )}
              {motion.state === 'making' && <span className="mono muted" style={{ fontSize: 13 }}>움짤·영상 만드는 중...</span>}
            </div>
          </div>

          <label className="check" style={{ fontSize: 17 }}>
            <input type="checkbox" checked={gallery} onChange={(e) => toggleGallery(e.target.checked)} />
            전시장 갤러리 월에 우리 사진 띄우기 (선택)
          </label>

          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="mono muted" style={{ fontSize: 14 }}>{left}초 후 처음 화면으로 돌아가요</span>
            <div style={{ display: 'flex', gap: 10 }}>
              <button className="btn" onClick={onBack}>← 꾸미기로</button>
              <button className="btn" onClick={onDone}>처음으로</button>
            </div>
          </div>
        </section>
      </main>

    </div>
  );
}
