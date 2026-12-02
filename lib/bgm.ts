// 배경음악 — 스티커 사진기 느낌의 밝은 8마디 칩튠 루프. Web Audio로 직접 연주 (직접 작곡, 음원 파일 없음)
import { audio } from './sfx';

const BPM = 128;
const STEP = 60 / BPM / 4; // 16분음표 길이(초)
const BAR = 16;

// 코드 진행 (마디마다 근음 MIDI) : C G Am F | C G F G
const ROOTS = [48, 43, 45, 41, 48, 43, 41, 43];
const CHORDS = [
  [60, 64, 67], [59, 62, 67], [57, 60, 64], [57, 60, 65],
  [60, 64, 67], [59, 62, 67], [57, 60, 65], [59, 62, 67],
];
// 멜로디: [마디 안 위치(16분), MIDI, 길이(16분)]
const MELODY: [number, number, number][][] = [
  [[0, 76, 2], [2, 79, 2], [4, 84, 4], [8, 83, 2], [10, 79, 2], [12, 76, 4]],
  [[0, 74, 2], [2, 79, 2], [4, 83, 2], [6, 86, 2], [8, 84, 4], [12, 83, 4]],
  [[0, 81, 2], [2, 84, 2], [4, 88, 4], [8, 86, 2], [10, 84, 2], [12, 81, 4]],
  [[0, 77, 2], [2, 81, 2], [4, 84, 2], [6, 81, 2], [8, 79, 6], [14, 81, 1], [15, 83, 1]],
  [[0, 84, 2], [2, 84, 2], [4, 86, 2], [6, 88, 2], [8, 91, 4], [12, 88, 4]],
  [[0, 86, 2], [2, 83, 2], [4, 79, 4], [8, 81, 2], [10, 83, 2], [12, 86, 4]],
  [[0, 84, 2], [2, 81, 2], [4, 77, 4], [8, 79, 2], [10, 81, 2], [12, 84, 4]],
  [[0, 83, 2], [2, 86, 2], [4, 91, 4], [8, 89, 2], [10, 86, 2], [12, 83, 2]],
];

const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

let master: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextTime = 0;
let step = 0;
let level = 1; // 화면별 볼륨 배율
let noiseBuf: AudioBuffer | null = null;
const BASE_VOL = 0.16;
const MUTE_KEY = '4cut:bgm-muted';

export function bgmMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

function note(c: AudioContext, out: AudioNode, t: number, freq: number, len: number, vol: number, type: OscillatorType, cutoff = 0) {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(vol * 0.5, t + Math.min(len, 0.12));
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  let node: AudioNode = o;
  if (cutoff) {
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    node = o.connect(f);
  }
  node.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}

function drum(c: AudioContext, out: AudioNode, t: number, kind: 'kick' | 'clap' | 'hat') {
  if (kind === 'kick') {
    const o = c.createOscillator();
    o.frequency.setValueAtTime(140, t);
    o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
    const g = c.createGain();
    g.gain.setValueAtTime(0.7, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + 0.18);
    return;
  }
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, Math.floor(c.sampleRate * 0.2), c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const n = c.createBufferSource();
  n.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = kind === 'hat' ? 'highpass' : 'bandpass';
  f.frequency.value = kind === 'hat' ? 7000 : 1500;
  const g = c.createGain();
  const v = kind === 'hat' ? 0.12 : 0.35;
  const len = kind === 'hat' ? 0.04 : 0.12;
  g.gain.setValueAtTime(v, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  n.connect(f).connect(g).connect(out);
  n.start(t);
  n.stop(t + len + 0.01);
}

function schedule(c: AudioContext, out: AudioNode, s: number, t: number) {
  const bar = Math.floor(s / BAR) % MELODY.length;
  const pos = s % BAR;
  // 멜로디 (부드러운 스퀘어 + 한 옥타브 위 반짝이)
  for (const [p, m, l] of MELODY[bar]) {
    if (p !== pos) continue;
    note(c, out, t, hz(m), l * STEP * 0.95, 0.22, 'square', 2600);
    note(c, out, t, hz(m + 12), l * STEP * 0.6, 0.05, 'triangle');
  }
  // 베이스: 8분음표 통통
  if (pos % 2 === 0) {
    const r = ROOTS[bar] + (pos % 4 === 2 ? 12 : 0);
    note(c, out, t, hz(r), STEP * 1.7, 0.32, 'triangle');
  }
  // 아르페지오: 16분음표로 코드 반짝반짝
  const ch = CHORDS[bar];
  note(c, out, t, hz(ch[pos % 3] + 12), STEP * 0.8, 0.045, 'square', 4000);
  // 드럼
  if (pos === 0 || pos === 8 || pos === 10) drum(c, out, t, 'kick');
  if (pos === 4 || pos === 12) drum(c, out, t, 'clap');
  if (pos % 2 === 1) drum(c, out, t, 'hat');
}

function tick() {
  const c = audio();
  if (!c || !master) return;
  while (nextTime < c.currentTime + 0.15) {
    schedule(c, master, step, nextTime);
    step++;
    nextTime += STEP;
  }
}

/** 재생 시작 (화면 터치 같은 사용자 동작 안에서 불러야 소리가 남) */
export function startBgm() {
  if (timer || bgmMuted()) return;
  const c = audio();
  if (!c) return;
  master = c.createGain();
  master.gain.value = 0.0001;
  master.connect(c.destination);
  master.gain.exponentialRampToValueAtTime(BASE_VOL * level, c.currentTime + 1.2);
  nextTime = c.currentTime + 0.08;
  step = 0;
  timer = setInterval(tick, 40);
  tick();
}

export function stopBgm() {
  const c = audio();
  if (timer) clearInterval(timer);
  timer = null;
  if (master && c) {
    const m = master;
    m.gain.cancelScheduledValues(c.currentTime);
    m.gain.setValueAtTime(Math.max(m.gain.value, 0.0001), c.currentTime);
    m.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.4);
    setTimeout(() => m.disconnect(), 500);
  }
  master = null;
}

/** 화면별 볼륨 (촬영 중엔 카운트다운이 잘 들리게 줄임) */
export function setBgmLevel(v: number) {
  level = v;
  const c = audio();
  if (master && c) master.gain.setTargetAtTime(Math.max(BASE_VOL * v, 0.0001), c.currentTime, 0.25);
}

export function setBgmMuted(m: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    /* 무시 */
  }
  if (m) stopBgm();
  else startBgm();
}

export const bgmPlaying = () => !!timer;
