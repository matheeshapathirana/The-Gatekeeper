import type { Achievement, AchievementId } from '@/api/game';

export const CARD_SIZE = 1080;
export const GAME_URL = 'https://gatekeeper.matheeshapathirana.dev';

export type ShareCard =
  | { kind: 'achievement'; achievement: Achievement; rank: number | null; score: number; displayName: string }
  | { kind: 'rank'; rank: number; score: number; displayName: string };

// Same tokens as src/index.css, hard-coded because a canvas cannot read CSS variables.
const INK = '#1b1b2f';
const PAPER = '#fffbf0';
const SUN = '#ffd23f';
const ROYAL = '#3d5afe';
const MINT = '#2ecc71';
const ALARM = '#ff4d4d';
const ORANGE = '#ff9f1c';
const MUTED = '#5b5b73';
const WALL = '#9ed8f0';

const TITLE_FONT = '"Lilita One"';
const BODY_FONT = 'Nunito';
const MONO_FONT = '"Space Mono"';

export function cardHeadline(card: ShareCard): { title: string; subtitle: string } {
  if (card.kind === 'rank') {
    return { title: `RANK #${card.rank}`, subtitle: `${card.score.toLocaleString('en-GB')} points` };
  }
  const { achievement } = card;
  const title = achievement.title.toUpperCase();
  const plain = achievement.description.replace(/\.$/, '');
  if (achievement.days.length === 0) return { title, subtitle: plain };

  const label = `Day ${achievement.days.join(', ')}`;
  return { title, subtitle: `${label} cleared` };
}

function statsLine(card: ShareCard): string {
  const points = `${card.score.toLocaleString('en-GB')} pts`;
  return card.rank === null ? points : `Rank #${card.rank} · ${points}`;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function wordmark(ctx: CanvasRenderingContext2D) {
  ctx.fillStyle = SUN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  roundedRect(ctx, 96, 96, 84, 84, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = INK;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `64px ${TITLE_FONT}`;
  ctx.fillText('G', 138, 142);

  ctx.textAlign = 'left';
  ctx.font = `44px ${TITLE_FONT}`;
  ctx.fillText('THE GATEKEEPER', 204, 140);
}

// A simple glyph per achievement, centred on (cx, cy) inside a ~140px radius disc.
function glyph(ctx: CanvasRenderingContext2D, id: AchievementId | 'rank', cx: number, cy: number) {
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 12;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  switch (id) {
    case 'first_shift': // a door key-card: a "1" mark
      ctx.beginPath();
      ctx.moveTo(cx - 40, cy - 40);
      ctx.lineTo(cx, cy - 70);
      ctx.lineTo(cx, cy + 70);
      ctx.stroke();
      break;
    case 'zero_breach': // a shield
      ctx.beginPath();
      ctx.moveTo(cx - 70, cy - 70);
      ctx.lineTo(cx + 70, cy - 70);
      ctx.lineTo(cx + 70, cy + 10);
      ctx.lineTo(cx, cy + 80);
      ctx.lineTo(cx - 70, cy + 10);
      ctx.closePath();
      ctx.stroke();
      break;
    case 'perfect_shift': // a tick
      ctx.beginPath();
      ctx.moveTo(cx - 70, cy);
      ctx.lineTo(cx - 20, cy + 50);
      ctx.lineTo(cx + 70, cy - 55);
      ctx.stroke();
      break;
    case 'ransomware_survivor': // a padlock
      ctx.strokeRect(cx - 60, cy - 10, 120, 85);
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 40, Math.PI, 0);
      ctx.stroke();
      break;
    case 'gatekeeper': // a gate: two posts and a crossbar
      ctx.beginPath();
      ctx.moveTo(cx - 65, cy + 75);
      ctx.lineTo(cx - 65, cy - 75);
      ctx.moveTo(cx + 65, cy + 75);
      ctx.lineTo(cx + 65, cy - 75);
      ctx.moveTo(cx - 65, cy - 20);
      ctx.lineTo(cx + 65, cy - 20);
      ctx.stroke();
      break;
    case 'untouchable': // a star
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const outer = (Math.PI * 2 * i) / 5 - Math.PI / 2;
        const inner = outer + Math.PI / 5;
        ctx.lineTo(cx + Math.cos(outer) * 80, cy + Math.sin(outer) * 80);
        ctx.lineTo(cx + Math.cos(inner) * 36, cy + Math.sin(inner) * 36);
      }
      ctx.closePath();
      ctx.stroke();
      break;
    case 'rank': // a podium
      ctx.fillRect(cx - 90, cy + 10, 60, 60);
      ctx.fillRect(cx - 30, cy - 50, 60, 120);
      ctx.fillRect(cx + 30, cy - 10, 60, 80);
      break;
  }
}

const EMBLEM_FILL: Record<AchievementId | 'rank', string> = {
  first_shift: WALL,
  zero_breach: MINT,
  perfect_shift: SUN,
  ransomware_survivor: ORANGE,
  gatekeeper: ROYAL,
  untouchable: ALARM,
  rank: SUN,
};

export function drawShareCard(ctx: CanvasRenderingContext2D, card: ShareCard): void {
  const { title, subtitle } = cardHeadline(card);
  const emblemId = card.kind === 'rank' ? 'rank' : card.achievement.id;
  const mid = CARD_SIZE / 2;

  // Paper background with an offset ink shadow, then the thick border.
  ctx.fillStyle = WALL;
  ctx.fillRect(0, 0, CARD_SIZE, CARD_SIZE);
  ctx.fillStyle = INK;
  roundedRect(ctx, 40 + 16, 40 + 16, CARD_SIZE - 80, CARD_SIZE - 80, 36);
  ctx.fill();
  ctx.fillStyle = PAPER;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  roundedRect(ctx, 40, 40, CARD_SIZE - 80, CARD_SIZE - 80, 36);
  ctx.fill();
  ctx.stroke();

  wordmark(ctx);

  // Emblem disc.
  ctx.fillStyle = EMBLEM_FILL[emblemId];
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(mid, 380, 150, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  glyph(ctx, emblemId, mid, 380);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.fillStyle = INK;
  // Long titles ("RANSOMWARE SURVIVOR") shrink to fit inside the border instead of spilling out.
  const maxTitleWidth = CARD_SIZE - 240;
  let titleSize = 96;
  ctx.font = `${titleSize}px ${TITLE_FONT}`;
  const measured = ctx.measureText?.(title)?.width;
  if (measured && measured > maxTitleWidth) {
    titleSize = Math.floor((titleSize * maxTitleWidth) / measured);
    ctx.font = `${titleSize}px ${TITLE_FONT}`;
  }
  ctx.fillText(title, mid, 620);

  ctx.fillStyle = MUTED;
  ctx.font = `44px ${BODY_FONT}`;
  ctx.fillText(subtitle, mid, 700);

  // Stats strip.
  ctx.fillStyle = SUN;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  roundedRect(ctx, 180, 760, CARD_SIZE - 360, 84, 20);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.font = `bold 40px ${MONO_FONT}`;
  ctx.fillText(statsLine(card), mid, 803);

  ctx.font = `bold 48px ${BODY_FONT}`;
  ctx.fillText(card.displayName, mid, 900);

  ctx.fillStyle = MUTED;
  ctx.font = `28px ${MONO_FONT}`;
  ctx.fillText(new URL(GAME_URL).host, mid, 970);
}

const FONTS = [`96px ${TITLE_FONT}`, `44px ${BODY_FONT}`, `bold 48px ${BODY_FONT}`, `bold 40px ${MONO_FONT}`];

export async function renderShareCard(card: ShareCard): Promise<Blob> {
  // A canvas draws with whatever is loaded right now, so wait for all three faces first.
  await Promise.all(FONTS.map((font) => document.fonts.load(font)));

  const canvas = document.createElement('canvas');
  canvas.width = CARD_SIZE;
  canvas.height = CARD_SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas is not available.');
  drawShareCard(ctx, card);

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('Could not render the card.'))), 'image/png');
  });
}
