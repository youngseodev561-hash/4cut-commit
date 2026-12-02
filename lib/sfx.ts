// 효과음 — 전부 Web Audio로 합성 (음원 파일 없음, 저작권 걱정 없음)
let ctx: AudioContext | null = null;

export function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => undefined);
  return ctx;
}

function noise(c: AudioContext, seconds: number) {
  const buf = c.createBuffer(1, Math.floor(c.sampleRate * seconds), c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  return src;
}

/** 발사: 슈우욱 (노이즈 + 올라가는 필터 + 피치 업 톤) */
export function whoosh(duration = 0.9, volume = 0.6) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const n = noise(c, duration);
  const bp = c.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(300, t);
  bp.frequency.exponentialRampToValueAtTime(4200, t + duration * 0.85);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + duration * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  n.connect(bp).connect(g).connect(c.destination);
  n.start(t);
  n.stop(t + duration);

  const o = c.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(140, t);
  o.frequency.exponentialRampToValueAtTime(900, t + duration);
  const og = c.createGain();
  og.gain.setValueAtTime(0.0001, t);
  og.gain.exponentialRampToValueAtTime(volume * 0.12, t + duration * 0.4);
  og.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  o.connect(lp).connect(og).connect(c.destination);
  o.start(t);
  o.stop(t + duration);
}

/** 도착: 쾅 (저음 킥 + 노이즈 버스트) + 반짝 차임 */
export function boom(volume = 0.9) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(38, t + 0.55);
  const g = c.createGain();
  g.gain.setValueAtTime(volume, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.75);

  const n = noise(c, 0.5);
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2500, t);
  lp.frequency.exponentialRampToValueAtTime(200, t + 0.45);
  const ng = c.createGain();
  ng.gain.setValueAtTime(volume * 0.5, t);
  ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  n.connect(lp).connect(ng).connect(c.destination);
  n.start(t);
  n.stop(t + 0.5);

  [1568, 2349, 3136].forEach((f, i) => {
    const s = c.createOscillator();
    s.type = 'triangle';
    s.frequency.value = f;
    const sg = c.createGain();
    const st = t + 0.05 + i * 0.06;
    sg.gain.setValueAtTime(0.0001, st);
    sg.gain.exponentialRampToValueAtTime(volume * 0.12, st + 0.01);
    sg.gain.exponentialRampToValueAtTime(0.0001, st + 0.5);
    s.connect(sg).connect(c.destination);
    s.start(st);
    s.stop(st + 0.55);
  });
}

/** 새 연결선: 띵띵 */
export function ding(volume = 0.4) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [880, 1318.5].forEach((f, i) => {
    const s = c.createOscillator();
    s.type = 'sine';
    s.frequency.value = f;
    const g = c.createGain();
    const st = t + i * 0.14;
    g.gain.setValueAtTime(0.0001, st);
    g.gain.exponentialRampToValueAtTime(volume, st + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, st + 0.6);
    s.connect(g).connect(c.destination);
    s.start(st);
    s.stop(st + 0.65);
  });
}

/** 카운트다운 삑 (last=true면 높은 음) */
export function beep(last = false, volume = 0.35) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.value = last ? 1320 : 880;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + (last ? 0.35 : 0.15));
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + 0.4);
}

/** 셔터: 찰-칵 (짧은 노이즈 두 번) */
export function shutter(volume = 0.7) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [0, 0.07].forEach((d, i) => {
    const n = noise(c, 0.06);
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = i ? 2600 : 1800;
    bp.Q.value = 0.8;
    const g = c.createGain();
    g.gain.setValueAtTime(volume, t + d);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.05);
    n.connect(bp).connect(g).connect(c.destination);
    n.start(t + d);
    n.stop(t + d + 0.06);
  });
}

// ---------- 귀여운 터치 사운드 ----------
function blip(c: AudioContext, t: number, f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine') {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(c.destination);
  o.start(t);
  o.stop(t + dur + 0.02);
}

let popN = 0;
/** 일반 버튼: 뽁 (누를 때마다 음이 살짝 달라짐) */
export function pop(volume = 0.32) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const base = [660, 740, 830, 880, 990][popN++ % 5];
  blip(c, t, base * 0.75, base * 1.6, 0.11, volume);
  blip(c, t + 0.005, base * 2, base * 3, 0.05, volume * 0.15, 'triangle');
}

/** 다음 단계: 또로롱 ↗ */
export function nextChime(volume = 0.28) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  [1047, 1319, 1568, 2093].forEach((f, i) => blip(c, t + i * 0.055, f, f * 1.01, 0.22, volume * (i === 3 ? 0.9 : 0.7), 'triangle'));
}

/** 뒤로/취소: 뿅 ↘ */
export function backBlip(volume = 0.3) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  blip(c, t, 900, 380, 0.16, volume);
}

/** 고르기/선택: 퐁 + 반짝 */
export function select(volume = 0.3) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  blip(c, t, 520, 1040, 0.1, volume);
  blip(c, t + 0.06, 1568, 1580, 0.18, volume * 0.5, 'triangle');
}

/** 스티커·도장 붙이기: 뾰옹 */
export function boing(volume = 0.32) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(300, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.08);
  o.frequency.exponentialRampToValueAtTime(600, t + 0.2);
  const lfo = c.createOscillator();
  lfo.frequency.value = 28;
  const lg = c.createGain();
  lg.gain.value = 40;
  lfo.connect(lg).connect(o.frequency);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(volume, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
  o.connect(g).connect(c.destination);
  o.start(t);
  lfo.start(t);
  o.stop(t + 0.3);
  lfo.stop(t + 0.3);
}

/** 완성: 짜잔 팡파레 */
export function fanfare(volume = 0.3) {
  const c = audio();
  if (!c) return;
  const t = c.currentTime;
  const notes: [number, number, number][] = [
    [784, 0, 0.12], [784, 0.13, 0.12], [784, 0.26, 0.12], [1047, 0.4, 0.5],
  ];
  for (const [f, d, len] of notes) {
    blip(c, t + d, f, f, len + 0.15, volume * 0.55, 'square');
    blip(c, t + d, f * 2, f * 2, len, volume * 0.2, 'triangle');
  }
  [1319, 1568, 2093, 2637].forEach((f, i) => blip(c, t + 0.45 + i * 0.05, f, f, 0.5, volume * 0.35, 'triangle'));
}
