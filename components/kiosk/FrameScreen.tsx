'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { CONCEPTS, FRAMES, conceptOf, type ConceptId, type FrameId, type StripOptions } from '@/lib/strip';
import type { Patch, Session } from './session';
import { ArrowLeft, ArrowRight, StripCanvas, TopBar } from './ui';

function preview(frame: FrameId, message: string): StripOptions {
  return { frame, photos: [null, null, null, null], filter: 'mono', stickers: [], message, showDate: true, showHash: true, hash: 'a3f9c21', date: '2026.11.07', cameos: [0, 6, 13, 15] };
}

export default function FrameScreen({ session, patch, onBack, onNext }: { session: Session; patch: Patch; onBack: () => void; onNext: () => void }) {
  const [concept, setConcept] = useState<ConceptId>(conceptOf(session.frame));
  const cur = CONCEPTS.find((c) => c.id === concept)!;
  const frames = FRAMES.filter((f) => f.concept === concept);
  const previews = useMemo(
    () => Object.fromEntries(FRAMES.map((f) => [f.id, preview(f.id, CONCEPTS.find((c) => c.id === f.concept)!.defaultMessage)])) as Record<FrameId, StripOptions>,
    [],
  );
  const selected = FRAMES.find((f) => f.id === session.frame);

  // ----- 가로 스크롤: 손가락 스와이프 + 마우스 드래그 + 휠 + 화살표 버튼 -----
  const rowRef = useRef<HTMLElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [edge, setEdge] = useState({ l: false, r: false });
  const syncEdge = () => {
    const el = rowRef.current;
    if (!el) return;
    setEdge({ l: el.scrollLeft > 4, r: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    el.scrollTo({ left: 0 });
    syncEdge();
    const onWheel = (e: WheelEvent) => {
      if (el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      el.scrollLeft += e.deltaY;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    addEventListener('resize', syncEdge);
    return () => {
      el.removeEventListener('wheel', onWheel);
      removeEventListener('resize', syncEdge);
    };
  }, [concept]);
  const page = (dir: 1 | -1) => {
    const el = rowRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: 'smooth' });
  };

  function pickConcept(id: ConceptId) {
    const c = CONCEPTS.find((x) => x.id === id)!;
    setConcept(id);
    patch({ frame: c.frames[0], filter: c.defaultFilter, message: c.defaultMessage });
  }

  return (
    <div className="kiosk">
      <TopBar step={1} onBack={onBack} />
      <div className="frame-head" style={{ padding: '28px 56px 0', display: 'flex', flexDirection: 'column', gap: 18 }}>
        <div className="head-row" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="prompt">&gt; select --concept</div>
            <h1 className="h1">오늘의 컨셉은?</h1>
          </div>
          <div className="prompt">
            선택: {cur.name} · {selected?.name}
          </div>
        </div>
        <div className="concept-tabs" role="tablist">
          {CONCEPTS.map((c) => (
            <button key={c.id} role="tab" aria-selected={c.id === concept} className={c.id === concept ? 'on' : ''} onClick={() => pickConcept(c.id)}>
              <b>{c.name}</b>
              <span>{c.sub}</span>
            </button>
          ))}
        </div>
      </div>
      <div className={`frame-scroll${edge.l ? ' can-l' : ''}${edge.r ? ' can-r' : ''}`}>
      <main
        className="frame-row"
        ref={rowRef}
        onScroll={syncEdge}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse' || !rowRef.current) return;
          drag.current = { x: e.clientX, left: rowRef.current.scrollLeft, moved: false };
        }}
        onPointerMove={(e) => {
          const d = drag.current;
          if (!d || !rowRef.current) return;
          const dx = e.clientX - d.x;
          if (Math.abs(dx) > 6 && !d.moved) {
            d.moved = true;
            rowRef.current.classList.add('is-drag');
          }
          if (d.moved) rowRef.current.scrollLeft = d.left - dx;
        }}
        onPointerUp={() => {
          rowRef.current?.classList.remove('is-drag');
          setTimeout(() => (drag.current = null), 0);
        }}
        onPointerLeave={() => {
          rowRef.current?.classList.remove('is-drag');
          drag.current = null;
        }}
        onClickCapture={(e) => {
          if (drag.current?.moved) {
            e.stopPropagation();
            e.preventDefault();
          }
        }}
      >
        {frames.map((f) => {
          const on = session.frame === f.id;
          return (
            <button key={f.id} className={`frame-card${on ? ' on' : ''}`} aria-pressed={on} onClick={() => patch({ frame: f.id })}>
              {on && <span className="badge">SELECTED</span>}
              <StripCanvas options={previews[f.id]} label={`${f.name} 프레임`} />
              <div className="meta">
                <span className="name">{f.name}</span>
                <span className="muted" style={{ fontSize: 14 }}>{f.desc}</span>
              </div>
            </button>
          );
        })}
      </main>
        <button type="button" className="frame-arrow is-l" aria-label="이전 프레임 보기" onClick={() => page(-1)}>
          <ArrowLeft />
        </button>
        <button type="button" className="frame-arrow is-r" aria-label="다음 프레임 보기" onClick={() => page(1)}>
          <ArrowRight />
        </button>
      </div>
      <footer className="footbar">
        <button className="btn" onClick={onBack}>
          <ArrowLeft /> 처음으로
        </button>
        <button className="btn btn-primary" onClick={onNext}>
          이 프레임으로 촬영 <ArrowRight />
        </button>
      </footer>
    </div>
  );
}
