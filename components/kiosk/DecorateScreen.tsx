'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { ART_IDS, ART_NAMES, ART_PREFIX, BUBBLE_PREFIX, CONCEPTS, FILTERS, STRIP_H, STRIP_W, conceptOf, isArt, isBubble, isEmoji, isLogoStamp, LOGO_STAMP, LOGO_STAMP_WHITE, slotRects, stickerSize, type ConceptId, type Sticker, type Stroke } from '@/lib/strip';
import { drawArt, type ArtId } from '@/lib/art';
import { DEAN_FILES, DEAN_PREFIX, deanSrc, isDean } from '@/lib/strip';
import { stripOptions, type Patch, type Session } from './session';
import { ArrowLeft, ArrowRight, StripCanvas, TopBar } from './ui';
import { boing } from '@/lib/sfx';

type Tab = 'filter' | 'pen' | 'stamp' | 'sticker' | 'text';

const PINK = '#ff5fa2';
const XRED = '#a8101c';

const STICKER_SETS: Record<ConceptId, { list: string[]; tone?: string }> = {
  dean: { list: [...DEAN_FILES.map((_, i) => `${DEAN_PREFIX}${i}`), '학과장님 최고', '감사합니다♡', '졸업 축하해요', '사랑해요 교수님'], tone: '#ff7eb6' },
  cs: { list: [LOGO_STAMP, LOGO_STAMP_WHITE, '</>', '{ }', ';', 'Hello, World!', 'sudo graduate', 'git push', '// TODO: 취업', 'while(alive)', '404', 'NULL', 'exit(0)', '#include <us>'] },
  gyaru: { list: ['ギャル最強', 'ずっ友だよ', '♡ = true', '盛れすぎ', 'sudo kawaii', '4人組', 'ぴえん', 'ありがと♡', 'NO.1 ギャル', 'LOVE♡'], tone: PINK },
  xmas: { list: ['Merry X-mas', 'Ho Ho Ho', '★ Noel ★', '산타 왔다감', '선물 = 우리', 'Let it snow', 'XOXO', '12.25'], tone: XRED },
  last: { list: ['BYE 2026', 'HELLO 2027', 'D-DAY', '12/31', '새해 복 많이', '올해도 고마워', 'git tag v2027', '마지막 학기'] },
  cute: { list: ['말랑', '꼬물꼬물', '귀여워', '♡', '오늘도 행복', '냠냠', 'zzZ', '헤헤', 'bug-free', 'LEVEL UP!', 'GAME CLEAR', '1UP'], tone: '#f78fb3' },
  basic: { list: ['BEST', 'FRIENDS', 'smile', '우정', '오늘의 우리', '찰칵', 'LOVE', '졸업 축하해'] },
};
const art = (id: ArtId) => ART_PREFIX + id;
const STAMPS = [LOGO_STAMP, LOGO_STAMP_WHITE, art('heart'), art('star'), art('sparkle'), art('flower'), art('paw'), art('cherry'), '♡', '☆', '✦', '★', '♪', '✿', '💖', '✨', '🎓', '🌸', 'ずっ友', '最強', '盛れた', 'LOVE', '</>', 'bug 0'];
const EMOJIS = ['🎓', '🎉', '🥳', '💖', '✨', '🌸', '⭐', '🔥', '👑', '🎀', '🦋', '💯', '😎', '🫶', '🍀', '🐱', '🐶', '🐰', '🍓', '🌈', '📸', '💻', '🧸', '🎈', '🍰', '😍', '🤍', '🌟'];
const BUBBLES = ['최고!', '졸업 축하해', '사랑해♡', 'ㅋㅋㅋ', 'Hi!', '찰칵!', '우리 짱', '배고파…', '내가 제일 예뻐', '행복해', 'Hello World', 'LOVE♡'];
const BUBBLE_TONES = [undefined, '#ff5fa2', '#6c8cff', '#0a0a0a'];
type Group = 'art' | 'emoji' | 'bubble' | ConceptId;
const PEN_COLORS = ['#ffffff', PINK, '#c2185b', '#0a0a0a', '#bdbdbd', '#f2c94c', XRED, '#1f6b3a'];
const PEN_SIZES = [6, 12, 22];
const MAX_STICKERS = 40;
const MAX_MSG = 24;

let measureCtx: CanvasRenderingContext2D | null = null;
function measure(s: Sticker) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  return measureCtx ? stickerSize(measureCtx, s) : { w: 120, h: 58 };
}
const uid = () => Math.random().toString(36).slice(2, 9);
/** 버튼 안에 들어가는 라벨: 로고 도장은 이미지로 */
function ArtIcon({ id, size = 46 }: { id: ArtId; size?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const d = 2;
    c.width = c.height = size * d;
    const ctx = c.getContext('2d')!;
    ctx.scale(d, d);
    ctx.translate(size / 2, size / 2);
    ctx.scale(size / 120, size / 120);
    drawArt(ctx, id, 120);
  }, [id, size]);
  return <canvas ref={ref} className="art-icon" style={{ width: size, height: size }} aria-label={ART_NAMES[id]} />;
}
function Label({ t }: { t: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (isDean(t)) return <img className="dean-chip" src={deanSrc(Number(t.slice(DEAN_PREFIX.length)))} alt="학과장님" />;
  if (isArt(t)) return <ArtIcon id={t.slice(ART_PREFIX.length) as ArtId} />;
  if (isBubble(t)) return <>{t.slice(BUBBLE_PREFIX.length)}</>;
  if (!isLogoStamp(t)) return <>{t}</>;
  const white = t === LOGO_STAMP_WHITE;
  return (
    <span className={`logo-chip${white ? ' w' : ''}`}>
      <img src={white ? '/brand/logo-white.png' : '/brand/logo-black.png'} alt={white ? '과 로고 (흰색)' : '과 로고'} />
    </span>
  );
}

function stickerList(g: Group): { t: string; tone?: string }[] {
  if (g === 'art') return ART_IDS.map((id) => ({ t: ART_PREFIX + id }));
  if (g === 'emoji') return EMOJIS.map((t) => ({ t }));
  if (g === 'bubble') return BUBBLES.map((t, i) => ({ t: BUBBLE_PREFIX + t, tone: BUBBLE_TONES[i % BUBBLE_TONES.length] }));
  const set = STICKER_SETS[g];
  return set.list.map((t) => ({ t, tone: set.tone }));
}

export default function DecorateScreen({ session, patch, onBack, onNext }: { session: Session; patch: Patch; onBack: () => void; onNext: () => void }) {
  const concept = conceptOf(session.frame);
  const conceptInfo = CONCEPTS.find((c) => c.id === concept)!;
  const [tab, setTab] = useState<Tab>(concept === 'gyaru' ? 'pen' : 'filter');
  const [sel, setSel] = useState<string | null>(null);
  const [scale, setScale] = useState(0.3);
  const [penColor, setPenColor] = useState(concept === 'gyaru' ? '#ffffff' : '#0a0a0a');
  const [penSize, setPenSize] = useState(12);
  const [stamp, setStamp] = useState<string | null>(null);
  const [stickerSet, setStickerSet] = useState<Group>('art');
  // 되돌리기 기록: 펜 한 획 / 붙인 스티커·도장 id
  const [history, setHistory] = useState<({ k: 'doodle' } | { k: 'sticker'; id: string })[]>([]);
  const ink = useRef<HTMLCanvasElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const [big, setBig] = useState(true); // 넓어진 꾸미기 영역을 꽉 채우도록 처음부터 크게
  const [cut, setCut] = useState(0);
  const drag = useRef<{ id: string; px: number; py: number; x: number; y: number } | null>(null);
  const drawing = useRef<Stroke | null>(null);

  const options = useMemo(() => stripOptions(session), [session]);
  const sampleThumb = session.shots[session.picked[0]]?.thumb;

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setScale(el.clientWidth / STRIP_W));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const toStrip = (e: React.PointerEvent) => {
    const r = stageRef.current!.getBoundingClientRect();
    return { x: Math.max(0, Math.min(STRIP_W, (e.clientX - r.left) / scale)), y: Math.max(0, Math.min(STRIP_H, (e.clientY - r.top) / scale)) };
  };

  function addSticker(s: Omit<Sticker, 'id'>) {
    if (session.stickers.length >= MAX_STICKERS) return;
    const full = { ...s, id: uid() };
    boing();
    patch({ stickers: [...session.stickers, full] });
    setHistory((h) => [...h, { k: 'sticker', id: full.id }]);
    return full.id;
  }

  // ----- 펜 / 도장 레이어 -----
  // 그리는 중인 획은 사진 위 투명 캔버스 두 장(테두리 / 색)에 새로 생긴 조각만 바로 그림
  // → 사진 전체를 다시 그리지 않고, 화면 갱신을 기다리지도 않아서 펜을 따라 바로 나옴
  const inkOut = useRef<HTMLCanvasElement>(null);
  const inkCtx = useRef<{ out: CanvasRenderingContext2D; col: CanvasRenderingContext2D } | null>(null);
  function prepInk(d: Stroke) {
    const a = inkOut.current;
    const b = ink.current;
    if (!a || !b) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(b.clientWidth * dpr);
    const h = Math.round(b.clientHeight * dpr);
    const k = (b.clientWidth / STRIP_W) * dpr;
    const get = (c: HTMLCanvasElement) => {
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      const ctx = c.getContext('2d', { desynchronized: true })!;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, w, h);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      return ctx;
    };
    const out = get(a);
    const col = get(b);
    out.strokeStyle = d.color === '#0a0a0a' ? '#ffffff' : 'rgba(10,10,10,0.35)';
    out.lineWidth = d.width + 6;
    col.strokeStyle = d.color;
    col.lineWidth = d.width;
    inkCtx.current = { out, col };
  }
  function inkSeg(x0: number, y0: number, x1: number, y1: number) {
    const c = inkCtx.current;
    if (!c) return;
    for (const ctx of [c.out, c.col]) {
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1 === x0 && y1 === y0 ? x1 + 0.1 : x1, y1);
      ctx.stroke();
    }
  }
  function clearInk() {
    inkCtx.current = null;
    for (const c of [inkOut.current, ink.current]) c?.getContext('2d')?.clearRect(0, 0, c.width, c.height);
  }
  function onLayerDown(e: React.PointerEvent) {
    const p = toStrip(e);
    if (tab === 'stamp') {
      if (stamp) {
        const isPic = isArt(stamp) || isEmoji(stamp);
        addSticker({ text: stamp, x: p.x, y: p.y, rot: Math.round((Math.random() - 0.5) * 20), dark: false, bare: true, scale: isLogoStamp(stamp) ? 1 : isPic ? 0.75 : stamp.length <= 2 ? 1.9 : 1.3 });
      }
      return;
    }
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const d: Stroke = { color: penColor, width: penSize, points: [Math.round(p.x), Math.round(p.y)] };
    drawing.current = d;
    rectRef.current = stageRef.current!.getBoundingClientRect();
    prepInk(d);
    inkSeg(d.points[0], d.points[1], d.points[0], d.points[1]);
  }
  const rectRef = useRef<DOMRect | null>(null);
  function onLayerMove(e: React.PointerEvent) {
    const d = drawing.current;
    const r = rectRef.current;
    if (!d || !r) return;
    // 애플펜슬은 한 번에 여러 점을 보내줌 → 빠짐없이 바로 그림
    const ne = e.nativeEvent as PointerEvent;
    const evs = ne.getCoalescedEvents?.() ?? [];
    for (const ev of evs.length ? evs : [ne]) {
      const x = Math.round(Math.max(0, Math.min(STRIP_W, (ev.clientX - r.left) / scale)));
      const y = Math.round(Math.max(0, Math.min(STRIP_H, (ev.clientY - r.top) / scale)));
      const lx = d.points[d.points.length - 2];
      const ly = d.points[d.points.length - 1];
      if (Math.abs(x - lx) + Math.abs(y - ly) < 2) continue;
      inkSeg(lx, ly, x, y);
      d.points.push(x, y);
    }
  }
  function onLayerUp() {
    const d = drawing.current;
    drawing.current = null;
    rectRef.current = null;
    if (d) {
      patch({ doodles: [...session.doodles, d] });
      setHistory((h) => [...h, { k: 'doodle' }]);
    }
    // 본 캔버스가 새 획까지 그린 다음 프레임에 임시 획 지우기
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!drawing.current) clearInk();
    }));
  }

  // ----- 되돌리기 -----
  const canUndo = history.length > 0 || session.doodles.length > 0 || session.stickers.length > 0;
  function undo() {
    const h = [...history];
    let last = h.pop();
    // 화면을 왔다 갔다 해서 기록이 없으면: 펜 탭은 마지막 획, 그 외엔 마지막 스티커
    if (!last) last = tab === 'pen' && session.doodles.length ? { k: 'doodle' } : session.stickers.length ? { k: 'sticker', id: session.stickers[session.stickers.length - 1].id } : session.doodles.length ? { k: 'doodle' } : undefined;
    if (!last) return;
    if (last.k === 'doodle') patch({ doodles: session.doodles.slice(0, -1) });
    else {
      const id = last.id;
      patch({ stickers: session.stickers.filter((x) => x.id !== id) });
      if (sel === id) setSel(null);
    }
    setHistory(h);
  }
  const stampCount = session.stickers.filter((x) => x.bare).length;

  // ----- 선택한 스티커 크기·회전 -----
  const selSticker = session.stickers.find((x) => x.id === sel);
  function tweak(d: { scale?: number; rot?: number }) {
    if (!selSticker) return;
    patch({
      stickers: session.stickers.map((x) =>
        x.id === selSticker.id ? { ...x, scale: Math.max(0.4, Math.min(3, Math.round(((x.scale ?? 1) * (d.scale ?? 1)) * 100) / 100)), rot: x.rot + (d.rot ?? 0) } : x,
      ),
    });
  }

  const penMode = tab === 'pen' || tab === 'stamp';

  // 크게 보기: 한 컷씩 화면 가득 보여주고, 컷 번호로 이동
  function goCut(i: number) {
    setCut(i);
    const v = viewRef.current;
    const r = slotRects(session.frame)[i];
    if (!v || !r) return;
    const top = (r.y + r.h / 2) * scale - v.clientHeight / 2 + 24;
    v.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
  }
  function toggleBig() {
    const next = !big;
    setBig(next);
    if (next) requestAnimationFrame(() => requestAnimationFrame(() => goCut(cut)));
    else viewRef.current?.scrollTo({ top: 0 });
  }

  return (
    <div className="kiosk">
      <TopBar step={4} onBack={onBack} />
      <main className="body">
        <section className="deco-left">
          <div className={`deco-view${big ? ' big' : ''}`} ref={viewRef} onPointerDown={(e) => e.target === e.currentTarget && setSel(null)}>
          <div className={`stage${big ? ' big' : ''}`} ref={stageRef}>
            <StripCanvas options={options} />
            <canvas ref={inkOut} className="ink-layer" aria-hidden="true" />
            <canvas ref={ink} className="ink-layer" aria-hidden="true" />
            {penMode && <div className="pen-layer" onPointerDown={onLayerDown} onPointerMove={onLayerMove} onPointerUp={onLayerUp} onPointerCancel={onLayerUp} aria-label="사진 위에 그리기" />}
            {session.stickers.map((s) => {
              const { w, h } = measure(s);
              return (
                <div
                  key={s.id}
                  className={`handle${sel === s.id ? ' sel' : ''}`}
                  style={{ left: s.x * scale, top: s.y * scale, width: w * scale, height: h * scale, rotate: `${s.rot}deg`, pointerEvents: penMode ? 'none' : undefined }}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setSel(s.id);
                    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                    drag.current = { id: s.id, px: e.clientX, py: e.clientY, x: s.x, y: s.y };
                  }}
                  onPointerMove={(e) => {
                    const d = drag.current;
                    if (!d || d.id !== s.id) return;
                    const nx = Math.max(0, Math.min(STRIP_W, d.x + (e.clientX - d.px) / scale));
                    const ny = Math.max(0, Math.min(STRIP_H, d.y + (e.clientY - d.py) / scale));
                    patch({ stickers: session.stickers.map((x) => (x.id === s.id ? { ...x, x: nx, y: ny } : x)) });
                  }}
                  onPointerUp={() => (drag.current = null)}
                  onPointerCancel={() => (drag.current = null)}
                >
                  {sel === s.id && !penMode && (
                    <button
                      className="del"
                      aria-label={`${s.text} 삭제`}
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={() => {
                        patch({ stickers: session.stickers.filter((x) => x.id !== s.id) });
                        setSel(null);
                      }}
                    >
                      ×
                    </button>
                  )}
                </div>
              );
            })}
          </div>
          </div>
          <div className="deco-zoom">
            <button className={`zbtn${big ? ' on' : ''}`} aria-pressed={big} onClick={toggleBig}>
              {big ? '전체 보기' : '크게 보기'}
            </button>
            {big &&
              slotRects(session.frame).map((_, i) => (
                <button key={i} className={`zbtn num${cut === i ? ' on' : ''}`} aria-label={`${i + 1}번 컷 크게 보기`} onClick={() => goCut(i)}>
                  {i + 1}
                </button>
              ))}
          </div>
        </section>

        <section className="pad deco-right" style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <div className="prompt">&gt; {concept === 'gyaru' ? './brush.exe --mode=gal' : 'npm run decorate'}</div>
            <h1 className="h1">{concept === 'gyaru' ? '마음껏 낙서하세요 ♡' : '마지막으로 꾸며볼까요?'}</h1>
          </div>

          <div className="tabs" role="tablist">
            {(
              [
                ['filter', '필터'],
                ['pen', '펜'],
                ['stamp', '도장'],
                ['sticker', '스티커'],
                ['text', '문구'],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>
                {label}
              </button>
            ))}
          </div>

          {tab === 'filter' && (
            <div className="filter-grid">
              {FILTERS.map((f) => (
                <button key={f.id} className={session.filter === f.id ? 'on' : ''} aria-pressed={session.filter === f.id} onClick={() => patch({ filter: f.id })}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {sampleThumb && <img src={sampleThumb} alt="" style={{ filter: f.css }} />}
                  <span>{f.name}</span>
                </button>
              ))}
            </div>
          )}

          {tab === 'pen' && (
            <>
              <span className="sublabel">COLOR</span>
              <div className="swatches">
                {PEN_COLORS.map((c) => (
                  <button key={c} aria-label={`펜 색 ${c}`} aria-pressed={penColor === c} className={penColor === c ? 'on' : ''} style={{ background: c }} onClick={() => setPenColor(c)} />
                ))}
              </div>
              <span className="sublabel">SIZE</span>
              <div className="sizes">
                {PEN_SIZES.map((s) => (
                  <button key={s} className={`size${penSize === s ? ' on' : ''}`} aria-label={`굵기 ${s}`} aria-pressed={penSize === s} onClick={() => setPenSize(s)}>
                    <i style={{ width: s * 1.3, height: s * 1.3 }} />
                  </button>
                ))}
                <button className="btn" style={{ minHeight: 64 }} disabled={!canUndo} onClick={undo}>
                  ↶ 되돌리기
                </button>
                <button className="btn" style={{ minHeight: 64 }} disabled={!session.doodles.length} onClick={() => { patch({ doodles: [] }); setHistory((h) => h.filter((x) => x.k !== 'doodle')); }}>
                  펜 전체 지우기
                </button>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: 15 }}>왼쪽 사진 위에 손가락이나 애플펜슬로 직접 그려요.</p>
            </>
          )}

          {tab === 'stamp' && (
            <>
              <div className="stamp-grid">
                {STAMPS.map((s) => (
                  <button key={s} className={stamp === s ? 'on' : ''} aria-pressed={stamp === s} onClick={() => setStamp(s)}>
                    <Label t={s} />
                  </button>
                ))}
              </div>
              <div className="undo-row">
                <button className="btn" disabled={!canUndo} onClick={undo}>
                  ↶ 되돌리기
                </button>
                <button className="btn" disabled={!stampCount} onClick={() => { const ids = new Set(session.stickers.filter((x) => x.bare).map((x) => x.id)); patch({ stickers: session.stickers.filter((x) => !x.bare) }); setHistory((h) => h.filter((x) => x.k !== 'sticker' || !ids.has(x.id))); }}>
                  도장 전체 지우기
                </button>
              </div>
              <p className="muted" style={{ margin: 0, fontSize: 15 }}>도장을 고르고 사진 위를 톡 누르면 찍혀요. 잘못 찍었으면 ↶ 되돌리기! 옮기거나 크기를 바꾸려면 스티커 탭에서 눌러요.</p>
            </>
          )}

          {tab === 'sticker' && (
            <>
              <div className="chips group-chips">
                {(
                  [
                    ['art', '그림'],
                    ['emoji', '이모지'],
                    ['bubble', '말풍선'],
                    ...CONCEPTS.map((c) => [c.id, c.name]),
                  ] as [Group, string][]
                ).map(([id, name]) => (
                  <button key={id} className={`chip${stickerSet === id ? ' on' : ''}`} onClick={() => setStickerSet(id)}>
                    {name}
                  </button>
                ))}
              </div>
              <div className={`chips sticker-pick is-${stickerSet === 'art' || stickerSet === 'emoji' || stickerSet === 'dean' ? 'icons' : 'words'}`}>
                {stickerList(stickerSet).map(({ t, tone }, i) => (
                  <button
                    key={t + i}
                    className={`chip${tone && !isLogoStamp(t) && !isArt(t) && !isDean(t) ? ' tone' : ''}${isLogoStamp(t) ? ' logo' : ''}${isArt(t) || isEmoji(t) || isDean(t) ? ' pic' : ''}${isBubble(t) ? ' bubble' : ''}`}
                    style={tone && !isLogoStamp(t) && !isArt(t) && !isDean(t) ? { background: tone } : undefined}
                    disabled={session.stickers.length >= MAX_STICKERS}
                    onClick={() => {
                      const pic = isArt(t) || isEmoji(t) || isDean(t);
                      const id = addSticker({ text: t, x: STRIP_W / 2 + (Math.random() - 0.5) * 200, y: STRIP_H * (0.15 + Math.random() * 0.65), rot: Math.round((Math.random() - 0.5) * 16), dark: i % 2 === 0, tone, scale: pic ? 1 : undefined });
                      if (id) setSel(id);
                    }}
                  >
                    {isEmoji(t) ? <span className="emoji">{t}</span> : <Label t={t} />}
                  </button>
                ))}
              </div>
              {selSticker ? (
                <div className="sel-tools">
                  <span className="sublabel">선택한 스티커</span>
                  <button className="btn" onClick={() => tweak({ scale: 0.85 })} aria-label="작게">－ 작게</button>
                  <button className="btn" onClick={() => tweak({ scale: 1.18 })} aria-label="크게">＋ 크게</button>
                  <button className="btn" onClick={() => tweak({ rot: -15 })} aria-label="왼쪽으로 돌리기">↺</button>
                  <button className="btn" onClick={() => tweak({ rot: 15 })} aria-label="오른쪽으로 돌리기">↻</button>
                  <button className="btn" onClick={() => { patch({ stickers: session.stickers.filter((x) => x.id !== selSticker.id) }); setSel(null); }}>삭제</button>
                </div>
              ) : (
                <div className="undo-row">
                  <button className="btn" disabled={!canUndo} onClick={undo}>
                    ↶ 되돌리기
                  </button>
                </div>
              )}
              <p className="muted" style={{ margin: 0, fontSize: 15 }}>
                누르면 붙어요. 왼쪽에서 끌어서 옮기고, 눌러서 선택하면 크기·회전을 바꿀 수 있어요. ({session.stickers.length}/{MAX_STICKERS})
              </p>
            </>
          )}

          {tab === 'text' && (
            <>
              <div className="field">
                <label htmlFor="commit-msg">하단 문구</label>
                <input id="commit-msg" value={session.message} maxLength={MAX_MSG} onChange={(e) => patch({ message: e.target.value })} />
                <span className="muted" style={{ fontSize: 14 }}>{session.message.length}/{MAX_MSG}자</span>
              </div>
              <div className="chips">
                {[conceptInfo.defaultMessage, '졸업 축하해', 'Hello, World!', '버그 없는 인생', 'ずっ友だよ♡', '안녕 2026'].map((p) => (
                  <button key={p} className={`chip${session.message === p ? ' on' : ''}`} onClick={() => patch({ message: p })}>
                    {p}
                  </button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 24 }}>
                <label className="check">
                  <input type="checkbox" checked={session.showDate} onChange={(e) => patch({ showDate: e.target.checked })} />
                  날짜 표시
                </label>
                <label className="check">
                  <input type="checkbox" checked={session.showHash} onChange={(e) => patch({ showHash: e.target.checked })} />
                  커밋 해시 표시
                </label>
              </div>
            </>
          )}

          <div style={{ flex: 1 }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <button className="btn" onClick={onBack}>
              <ArrowLeft /> 이전
            </button>
            <button className="btn btn-primary" onClick={onNext}>
              완성하기 <ArrowRight />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
}
