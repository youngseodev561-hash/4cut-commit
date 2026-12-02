import type { FilterId, FrameId, Sticker, Stroke, StripOptions } from '@/lib/strip';
import { DEAN_FILES, randomHash, todayLabel } from '@/lib/strip';

export type Step = 'start' | 'frame' | 'shoot' | 'select' | 'decorate' | 'result';

export const TOTAL_SHOTS = 6;
export const PICK_COUNT = 4;

export interface Shot {
  canvas: HTMLCanvasElement;
  thumb: string; // 작은 JPEG data URL (목록 표시용)
  /** 셔터 직전 1.2초 영상 조각 (움짤/영상용, 작은 크기) */
  clip?: HTMLCanvasElement[];
}

export interface Session {
  frame: FrameId;
  timer: number;
  shots: Shot[];
  picked: number[];
  filter: FilterId;
  stickers: Sticker[];
  doodles: Stroke[];
  message: string;
  showDate: boolean;
  showHash: boolean;
  hash: string;
  date: string;
  /** 학과장님 프레임: 촬영 컷마다 같이 찍힐 학과장님 스티커 번호 */
  cameos: number[];
}

/** 겹치지 않게 학과장님 표정 6개 뽑기 */
export function pickCameos() {
  const all = DEAN_FILES.map((_, i) => i);
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  return all.slice(0, TOTAL_SHOTS);
}

export function newSession(): Session {
  return {
    frame: 'snake',
    timer: 3,
    shots: [],
    picked: [],
    filter: 'mono',
    stickers: [],
    doodles: [],
    message: '우리의 마지막 학기',
    showDate: true,
    showHash: true,
    hash: randomHash(),
    date: todayLabel(),
    cameos: pickCameos(),
  };
}

/** 고른 네 장의 영상 조각 (없으면 null) */
export const pickedClips = (s: Session) => [0, 1, 2, 3].map((i) => (s.picked[i] !== undefined ? s.shots[s.picked[i]]?.clip ?? null : null));

export function stripOptions(s: Session): StripOptions {
  return {
    frame: s.frame,
    photos: [0, 1, 2, 3].map((i) => (s.picked[i] !== undefined ? s.shots[s.picked[i]]?.canvas ?? null : null)),
    filter: s.filter,
    stickers: s.stickers,
    doodles: s.doodles,
    message: s.message,
    showDate: s.showDate,
    showHash: s.showHash,
    hash: s.hash,
    date: s.date,
    cameos: [0, 1, 2, 3].map((i) => (s.picked[i] !== undefined ? s.cameos[s.picked[i]] ?? null : null)),
  };
}

export type Patch = (p: Partial<Session>) => void;
