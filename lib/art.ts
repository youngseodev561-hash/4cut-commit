// 그림 스티커 (직접 그린 벡터) · 이모지 · 말풍선 — 저작권 걱정 없는 오리지널 도형
export const ART_PREFIX = '@art:';
export const BUBBLE_PREFIX = '@bubble:';
export const ART_IDS = ['heart', 'star', 'sparkle', 'crown', 'bow', 'cloud', 'bolt', 'flower', 'cap', 'note', 'cherry', 'paw'] as const;
export type ArtId = (typeof ART_IDS)[number];
export const isArt = (t: string) => t.startsWith(ART_PREFIX);
export const isBubble = (t: string) => t.startsWith(BUBBLE_PREFIX);
export const isEmoji = (t: string) => /\p{Extended_Pictographic}/u.test(t) && !/[A-Za-z0-9가-힣ぁ-んァ-ン]/.test(t);
export const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
export const ART_NAMES: Record<ArtId, string> = {
  heart: '하트', star: '별', sparkle: '반짝', crown: '왕관', bow: '리본', cloud: '구름',
  bolt: '번개', flower: '꽃', cap: '학사모', note: '음표', cherry: '체리', paw: '발바닥',
};
export const ART_COLOR: Record<ArtId, string> = {
  heart: '#ff5fa2', star: '#ffd23f', sparkle: '#ffffff', crown: '#f5c542', bow: '#ff7eb6', cloud: '#ffffff',
  bolt: '#ffe14d', flower: '#ff9ecb', cap: '#1a1a1a', note: '#6c8cff', cherry: '#e8364f', paw: '#ffb3c7',
};

function heartPath(ctx: CanvasRenderingContext2D, r: number) {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.75);
  ctx.bezierCurveTo(-r * 1.25, -r * 0.05, -r * 0.7, -r * 1.05, 0, -r * 0.45);
  ctx.bezierCurveTo(r * 0.7, -r * 1.05, r * 1.25, -r * 0.05, 0, r * 0.75);
  ctx.closePath();
}
function starPath(ctx: CanvasRenderingContext2D, r: number, points = 5, inner = 0.45) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rr = i % 2 ? r * inner : r;
    ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
  }
  ctx.closePath();
}
/** 스티커 느낌: 흰 테두리 → 색 채우기 → 얇은 진한 선 */
function shape(ctx: CanvasRenderingContext2D, path: () => void, fill: string, line = '#0a0a0a') {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  path();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
  path();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = line;
  ctx.stroke();
}
function shine(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.beginPath();
  ctx.ellipse(x, y, r, r * 0.55, -0.6, 0, Math.PI * 2);
  ctx.fill();
}
const circle = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => () => {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
};

/** (0,0) 중심, size 크기 안에 그림 */
export function drawArt(ctx: CanvasRenderingContext2D, id: ArtId, size: number, color?: string) {
  const r = size / 2 - 9;
  const c = color ?? ART_COLOR[id];
  switch (id) {
    case 'heart':
      shape(ctx, () => heartPath(ctx, r * 1.05), c);
      shine(ctx, -r * 0.42, -r * 0.35, r * 0.16);
      break;
    case 'star':
      shape(ctx, () => starPath(ctx, r), c);
      shine(ctx, -r * 0.2, -r * 0.25, r * 0.12);
      break;
    case 'sparkle':
      shape(ctx, () => starPath(ctx, r * 0.95, 4, 0.28), c);
      ctx.save();
      ctx.translate(r * 0.62, -r * 0.62);
      shape(ctx, () => starPath(ctx, r * 0.32, 4, 0.3), c);
      ctx.restore();
      break;
    case 'crown':
      shape(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-r, r * 0.55);
        ctx.lineTo(-r, -r * 0.35);
        ctx.lineTo(-r * 0.5, r * 0.05);
        ctx.lineTo(0, -r * 0.7);
        ctx.lineTo(r * 0.5, r * 0.05);
        ctx.lineTo(r, -r * 0.35);
        ctx.lineTo(r, r * 0.55);
        ctx.closePath();
      }, c);
      [-r * 0.5, 0, r * 0.5].forEach((x) => shape(ctx, circle(ctx, x, r * 0.3, r * 0.1), '#ff5fa2'));
      break;
    case 'bow': {
      const wing = (sg: number) => () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(sg * r * 0.5, -r * 0.9, sg * r * 1.15, -r * 0.6, sg * r, 0);
        ctx.bezierCurveTo(sg * r * 1.15, r * 0.6, sg * r * 0.5, r * 0.9, 0, 0);
        ctx.closePath();
      };
      const tail = (sg: number) => () => {
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(sg * r * 0.55, r);
        ctx.lineTo(sg * r * 0.2, r * 0.85);
        ctx.closePath();
      };
      shape(ctx, tail(-1), c);
      shape(ctx, tail(1), c);
      shape(ctx, wing(-1), c);
      shape(ctx, wing(1), c);
      shape(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, 0, r * 0.22, r * 0.28, 0, 0, Math.PI * 2);
      }, c);
      break;
    }
    case 'cloud':
      shape(ctx, () => {
        ctx.beginPath();
        ctx.arc(-r * 0.5, r * 0.15, r * 0.42, Math.PI * 0.5, Math.PI * 1.5);
        ctx.arc(-r * 0.1, -r * 0.22, r * 0.48, Math.PI * 1.05, Math.PI * 1.9);
        ctx.arc(r * 0.5, r * 0.05, r * 0.46, Math.PI * 1.35, Math.PI * 0.5);
        ctx.closePath();
      }, c);
      ctx.fillStyle = '#0a0a0a';
      [-r * 0.22, r * 0.22].forEach((x) => {
        ctx.beginPath();
        ctx.arc(x, r * 0.1, r * 0.065, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.fillStyle = '#ff9ecb';
      [-r * 0.45, r * 0.45].forEach((x) => {
        ctx.beginPath();
        ctx.ellipse(x, r * 0.26, r * 0.11, r * 0.065, 0, 0, Math.PI * 2);
        ctx.fill();
      });
      break;
    case 'bolt':
      shape(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(r * 0.2, -r);
        ctx.lineTo(-r * 0.6, r * 0.15);
        ctx.lineTo(-r * 0.02, r * 0.15);
        ctx.lineTo(-r * 0.25, r);
        ctx.lineTo(r * 0.62, -r * 0.2);
        ctx.lineTo(r * 0.05, -r * 0.2);
        ctx.closePath();
      }, c);
      break;
    case 'flower':
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        shape(ctx, () => {
          ctx.beginPath();
          ctx.ellipse(Math.cos(a) * r * 0.52, Math.sin(a) * r * 0.52, r * 0.42, r * 0.32, a, 0, Math.PI * 2);
        }, c);
      }
      shape(ctx, circle(ctx, 0, 0, r * 0.3), '#ffd23f');
      break;
    case 'cap':
      shape(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.55, -r * 0.05);
        ctx.lineTo(-r * 0.55, r * 0.45);
        ctx.quadraticCurveTo(0, r * 0.72, r * 0.55, r * 0.45);
        ctx.lineTo(r * 0.55, -r * 0.05);
        ctx.closePath();
      }, c);
      shape(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.65);
        ctx.lineTo(r, -r * 0.2);
        ctx.lineTo(0, r * 0.25);
        ctx.lineTo(-r, -r * 0.2);
        ctx.closePath();
      }, c);
      ctx.strokeStyle = '#ffd23f';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.2);
      ctx.lineTo(r * 0.75, 0);
      ctx.lineTo(r * 0.75, r * 0.55);
      ctx.stroke();
      ctx.fillStyle = '#ffd23f';
      ctx.fillRect(r * 0.66, r * 0.5, r * 0.18, r * 0.28);
      break;
    case 'note':
      shape(ctx, () => {
        ctx.beginPath();
        ctx.moveTo(-r * 0.25, r * 0.55);
        ctx.lineTo(-r * 0.25, -r * 0.55);
        ctx.lineTo(r * 0.7, -r * 0.85);
        ctx.lineTo(r * 0.7, r * 0.35);
      }, c);
      shape(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(-r * 0.48, r * 0.58, r * 0.3, r * 0.22, -0.4, 0, Math.PI * 2);
      }, c);
      shape(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(r * 0.47, r * 0.38, r * 0.3, r * 0.22, -0.4, 0, Math.PI * 2);
      }, c);
      break;
    case 'cherry':
      ctx.strokeStyle = '#2e7d32';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-r * 0.4, r * 0.2);
      ctx.quadraticCurveTo(0, -r * 0.6, r * 0.25, -r * 0.85);
      ctx.moveTo(r * 0.42, r * 0.3);
      ctx.quadraticCurveTo(r * 0.3, -r * 0.4, r * 0.25, -r * 0.85);
      ctx.stroke();
      [[-r * 0.42, r * 0.45], [r * 0.42, r * 0.5]].forEach(([x, y]) => {
        shape(ctx, circle(ctx, x, y, r * 0.36), c);
        shine(ctx, x - r * 0.12, y - r * 0.12, r * 0.08);
      });
      break;
    case 'paw':
      shape(ctx, () => {
        ctx.beginPath();
        ctx.ellipse(0, r * 0.3, r * 0.5, r * 0.42, 0, 0, Math.PI * 2);
      }, c);
      [[-r * 0.62, -r * 0.2], [-r * 0.22, -r * 0.55], [r * 0.22, -r * 0.55], [r * 0.62, -r * 0.2]].forEach(([x, y]) =>
        shape(ctx, () => {
          ctx.beginPath();
          ctx.ellipse(x, y, r * 0.2, r * 0.25, 0, 0, Math.PI * 2);
        }, c),
      );
      break;
  }
}

/** 말풍선 (글자 폰트는 미리 ctx.font에 지정) */
export function drawBubble(ctx: CanvasRenderingContext2D, text: string, w: number, h: number, tone?: string) {
  const bw = w - 16;
  const bh = h - 34;
  const top = -h / 2 + 8;
  shape(ctx, () => {
    ctx.beginPath();
    ctx.roundRect(-bw / 2, top, bw, bh, bh / 2);
  }, tone ?? '#ffffff');
  shape(ctx, () => {
    ctx.beginPath();
    ctx.moveTo(-bw * 0.2, top + bh - 4);
    ctx.lineTo(-bw * 0.3, h / 2 - 6);
    ctx.lineTo(-bw * 0.04, top + bh - 4);
  }, tone ?? '#ffffff');
  // 꼬리와 몸통 사이 선 가리기
  ctx.fillStyle = tone ?? '#ffffff';
  ctx.fillRect(-bw * 0.2 + 2, top + bh - 8, bw * 0.16 - 4, 6);
  ctx.fillStyle = tone ? '#ffffff' : '#0a0a0a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, top + bh / 2 + 2);
}
