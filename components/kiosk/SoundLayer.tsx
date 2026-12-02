'use client';

import { useEffect, useState } from 'react';
import { backBlip, fanfare, nextChime, pop, select } from '@/lib/sfx';
import { bgmMuted, setBgmLevel, setBgmMuted, startBgm } from '@/lib/bgm';
import type { Step } from './session';

// 화면별 배경음악 크기 (촬영 중엔 카운트다운·셔터가 잘 들리게 작게)
const LEVEL: Record<Step, number> = { start: 1, frame: 1, shoot: 0.3, select: 0.9, decorate: 0.9, result: 1 };
const BACK = /이전|처음으로|다시|돌아가|취소/;
const SELECTABLE = '.frame-card, .shot, .concept-tabs button, .filter-grid button, .tabs button, .chip, .swatches button, .sizes button, .seg button, .stamp-grid button, .deco-zoom button, .motion-toggle button';

/** 터치 효과음 + 배경음악 + 소리 끄기 버튼 */
export default function SoundLayer({ step }: { step: Step }) {
  const [muted, setMuted] = useState(false);
  useEffect(() => setMuted(bgmMuted()), []);

  // 첫 터치 때 음악 시작 (브라우저는 사용자 동작 전엔 소리를 막음) + 버튼 효과음
  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      startBgm();
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('button, a.btn, [role="button"], .frame-card, .shot');
      if (!el || el.matches(':disabled, .is-disabled, .sound-toggle')) return;
      if (el.matches('.btn-primary')) nextChime();
      else if (BACK.test(el.textContent ?? '')) backBlip();
      else if (el.matches(SELECTABLE)) select();
      else pop();
    };
    window.addEventListener('pointerdown', onDown, { capture: true });
    return () => window.removeEventListener('pointerdown', onDown, { capture: true });
  }, []);

  useEffect(() => {
    setBgmLevel(LEVEL[step]);
    if (step === 'result') fanfare();
  }, [step]);

  return (
    <button
      type="button"
      className={`sound-toggle${muted ? ' is-off' : ''}`}
      aria-label={muted ? '배경음악 켜기' : '배경음악 끄기'}
      onClick={(e) => {
        e.stopPropagation();
        const m = !muted;
        setMuted(m);
        setBgmMuted(m);
      }}
    >
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M9 18V5l11-2v13" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <circle cx="6.5" cy="18" r="2.5" fill="currentColor" />
        <circle cx="17.5" cy="16" r="2.5" fill="currentColor" />
        {muted && <path d="M3 3l18 18" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />}
      </svg>
    </button>
  );
}
