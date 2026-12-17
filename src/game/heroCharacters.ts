import { getZoroSpriteFrameSpec, ZORO_SKINS } from '../catalog/zoroCatalog';
import {
  getTankSpriteFrameSpec,
  isTankSpriteHero,
  type TankSpriteDirection,
  type TankSpriteHeroId,
} from './tankSpriteCatalog';
import type { Player, ZoroSkinId } from './types';

let hitFlashScratch: HTMLCanvasElement | null = null;

function getWhiteFlashSprite(img: HTMLImageElement): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  if (!hitFlashScratch) {
    hitFlashScratch = document.createElement('canvas');
  }
  const w = img.naturalWidth || 68;
  const h = img.naturalHeight || 68;
  if (hitFlashScratch.width !== w || hitFlashScratch.height !== h) {
    hitFlashScratch.width = w;
    hitFlashScratch.height = h;
  }
  const sctx = hitFlashScratch.getContext('2d');
  if (!sctx) return null;
  sctx.clearRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';
  sctx.drawImage(img, 0, 0, w, h);
  sctx.globalCompositeOperation = 'source-atop';
  sctx.fillStyle = '#ffffff';
  sctx.fillRect(0, 0, w, h);
  sctx.globalCompositeOperation = 'source-over';
  return hitFlashScratch;
}

export function getHeroAccentTint(player: Player): string {
  switch (player.heroId) {
    case 'zoro':
      return ZORO_SKINS[player.zoroSkin].accentColor;
    case 'chopper':
      return '#8bcf76';
    case 'thor':
      return '#60a5fa';
    case 'panda':
      return '#f59e0b';
    case 'apocalypse':
      return '#fb923c';
    case 'naruto':
      return '#f97316';
    case 'kakashi':
      return '#38bdf8';
    case 'doraemon':
      return '#38bdf8';
    case 'luffy':
      return '#ef4444';
    case 'sasuke':
      return '#a855f7';
    default:
      return '#3bf0e4';
  }
}

interface ZoroPalette {
  coat: string;
  coatDark: string;
  shirt: string;
  sash: string;
  hair: string;
  trousers: string;
  blade: string;
  hilt: string;
  aura: string;
}

const ZORO_PALETTES: Record<ZoroSkinId, ZoroPalette> = {
  '593': {
    coat: '#1f6b43',
    coatDark: '#13462b',
    shirt: '#e2e8f0',
    sash: '#4ade80',
    hair: '#22c55e',
    trousers: '#16221c',
    blade: '#bbf7d0',
    hilt: '#facc15',
    aura: '#4ade80',
  },
  '595': {
    coat: '#ca8a04',
    coatDark: '#854d0e',
    shirt: '#1e293b',
    sash: '#fde047',
    hair: '#4ade80',
    trousers: '#111827',
    blade: '#fef08a',
    hilt: '#f59e0b',
    aura: '#facc15',
  },
  '10641': {
    coat: '#581c87',
    coatDark: '#3b0764',
    shirt: '#cbd5e1',
    sash: '#e879f9',
    hair: '#2dd4bf',
    trousers: '#1e1b4b',
    blade: '#f5d0fe',
    hilt: '#c084fc',
    aura: '#e879f9',
  },
  '10642': {
    coat: '#991b1b',
    coatDark: '#5b0e0e',
    shirt: '#18181b',
    sash: '#fb7185',
    hair: '#22c55e',
    trousers: '#0f1014',
    blade: '#fecdd3',
    hilt: '#f43f5e',
    aura: '#fb7185',
  },
};

function drawGroundShadow(ctx: CanvasRenderingContext2D, rx: number, ry: number, y = 13): void {
  ctx.fillStyle = 'rgba(4, 7, 12, 0.56)';
  ctx.beginPath();
  ctx.ellipse(0, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

const TANK_CHARACTER_SCALE = 1.3;

const TANK_SPRITE_FOOT_ANCHOR_Y: Record<TankSpriteHeroId, Record<TankSpriteDirection, number>> = {
  chopper: {
    east: 50,
    'south-east': 50,
    south: 50,
    'south-west': 50,
    west: 50,
    'north-west': 50,
    north: 49,
    'north-east': 50,
  },
  apocalypse: {
    east: 56,
    'south-east': 56,
    south: 56,
    'south-west': 56,
    west: 56,
    'north-west': 53,
    north: 54,
    'north-east': 53,
  },
  panda: {
    east: 53,
    'south-east': 53,
    south: 54,
    'south-west': 53,
    west: 53,
    'north-west': 52,
    north: 51,
    'north-east': 52,
  },
  thor: {
    east: 56,
    'south-east': 56,
    south: 56,
    'south-west': 56,
    west: 56,
    'north-west': 56,
    north: 55,
    'north-east': 56,
  },
  kakashi: {
    east: 53,
    'south-east': 53,
    south: 53,
    'south-west': 53,
    west: 53,
    'north-west': 53,
    north: 52,
    'north-east': 53,
  },
  naruto: {
    east: 57,
    'south-east': 57,
    south: 57,
    'south-west': 57,
    west: 57,
    'north-west': 57,
    north: 56,
    'north-east': 57,
  },
};

function drawTankAnimationSprite(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage: (url: string) => HTMLImageElement | null,
  shadowRx: number,
  shadowRy: number,
  shadowY: number
): boolean {
  const frameSpec = getTankSpriteFrameSpec(player, time);
  if (!frameSpec || !isTankSpriteHero(player.heroId)) return false;
  const spriteImg = getImage(frameSpec.url);
  if (!spriteImg) return false;

  drawGroundShadow(ctx, shadowRx, shadowRy, shadowY);
  ctx.save();
  ctx.scale(player.squashX, player.squashY);
  ctx.imageSmoothingEnabled = false;

  const scale = TANK_CHARACTER_SCALE;
  const sourceW = spriteImg.naturalWidth || 48;
  const sourceH = spriteImg.naturalHeight || 48;
  const dw = sourceW * scale;
  const dh = sourceH * scale;
  const dx = -dw * 0.5;
  const footAnchorY = TANK_SPRITE_FOOT_ANCHOR_Y[player.heroId][frameSpec.direction];
  const dy = 11.5 / Math.max(0.01, player.squashY) - footAnchorY * scale;

  if (player.hitFlashTimer > 0) {
    const flashCanvas = getWhiteFlashSprite(spriteImg);
    if (flashCanvas) {
      ctx.drawImage(flashCanvas, dx, dy, dw, dh);
    } else {
      ctx.drawImage(spriteImg, dx, dy, dw, dh);
    }
  } else {
    ctx.drawImage(spriteImg, dx, dy, dw, dh);
  }

  ctx.restore();
  return true;
}

function drawStrideFeet(
  ctx: CanvasRenderingContext2D,
  walkDist: number,
  isMoving: boolean,
  color: string,
  outline: string,
  yBase = 9
): void {
  const stride = isMoving ? Math.sin(walkDist * 0.2) * 3.5 : 0;
  ctx.fillStyle = color;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;

  ctx.beginPath();
  ctx.ellipse(-4.5, yBase + stride, 3.6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(4.5, yBase - stride, 3.6, 2.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

function drawZoro(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  const frameSpec = getZoroSpriteFrameSpec(player, time);
  const spriteImg = getImage ? getImage(frameSpec.url) : null;
  if (spriteImg) {
    drawGroundShadow(ctx, 15, 6.5, 13);
    ctx.save();
    ctx.scale(player.squashX, player.squashY);
    ctx.imageSmoothingEnabled = false;

    const scale = TANK_CHARACTER_SCALE;
    const dw = (spriteImg.naturalWidth || 68) * scale;
    const dh = (spriteImg.naturalHeight || 68) * scale;
    const dx = -dw * 0.5;
    const dy = 11.5 - 56.5 * scale;

    if (player.hitFlashTimer > 0) {
      const flashCanvas = getWhiteFlashSprite(spriteImg);
      if (flashCanvas) {
        ctx.drawImage(flashCanvas, dx, dy, dw, dh);
      } else {
        ctx.drawImage(spriteImg, dx, dy, dw, dh);
      }
    } else {
      ctx.drawImage(spriteImg, dx, dy, dw, dh);
    }

    ctx.restore();
    return;
  }

  const pal = ZORO_PALETTES[player.zoroSkin] ?? ZORO_PALETTES['593'];
  const flash = player.hitFlashTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 2 : Math.sin(time * 3) * 0.6;
  const outline = '#0d151d';
  const facing = player.facingAngle;
  const backAngle = facing + Math.PI;
  const flutter = Math.sin(time * 10 + player.walkDist * 0.12) * 2.5;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.26) : 0;

  drawGroundShadow(ctx, 15, 6.5, 13);
  ctx.scale(player.squashX, player.squashY);
  ctx.scale(TANK_CHARACTER_SCALE, TANK_CHARACTER_SCALE);

  // Haori coat tail behind shoulders
  ctx.fillStyle = flash ? '#ffffff' : pal.coatDark;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-7, -7 + bob);
  ctx.lineTo(Math.cos(backAngle - 0.35) * 18 + flutter * 0.35, Math.sin(backAngle - 0.35) * 12 + 7 + bob);
  ctx.lineTo(Math.cos(backAngle + 0.35) * 18 + flutter * 0.35, Math.sin(backAngle + 0.35) * 12 + 7 + bob);
  ctx.lineTo(7, -7 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Legs/boots
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : pal.trousers, outline, 10);

  // Hip scabbard duo
  ctx.save();
  ctx.translate(-9, 3 + bob);
  ctx.rotate(-0.45);
  ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
  ctx.fillRect(-10, -2, 16, 3);
  ctx.fillStyle = flash ? '#ffffff' : pal.hilt;
  ctx.fillRect(5, -2.5, 3, 4);
  ctx.restore();

  // Torso + Haori + Haramaki Sash
  ctx.fillStyle = flash ? '#ffffff' : pal.shirt;
  ctx.beginPath();
  ctx.roundRect(-9.5, -9 + bob, 19, 18, 5);
  ctx.fill();
  ctx.stroke();

  // Open coat lapels
  ctx.fillStyle = flash ? '#ffffff' : pal.coat;
  ctx.beginPath();
  ctx.roundRect(-10.5, -9 + bob, 7.5, 17, 3);
  ctx.roundRect(3, -9 + bob, 7.5, 17, 3);
  ctx.fill();
  ctx.stroke();

  // Haramaki waist sash
  ctx.fillStyle = flash ? '#ffffff' : pal.sash;
  ctx.fillRect(-9.5, 2 + bob, 19, 4.5);

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f1c7a4';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Bandana or spiky moss-green hair
  const bandanaMode = player.scatterShots > 0 || player.parryTimer > 0;
  ctx.fillStyle = flash ? '#ffffff' : bandanaMode ? '#14261c' : pal.hair;
  ctx.beginPath();
  ctx.arc(0, -17.2 + bob, 8.8, Math.PI * 0.96, Math.PI * 2.04);
  if (!bandanaMode) {
    ctx.lineTo(9, -18 + bob);
    ctx.lineTo(5, -25 + bob);
    ctx.lineTo(1, -22 + bob);
    ctx.lineTo(-2, -26.5 + bob);
    ctx.lineTo(-5, -22 + bob);
    ctx.lineTo(-9.5, -24 + bob);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  if (bandanaMode && !flash) {
    // Fluttering bandana knot tails
    ctx.strokeStyle = '#14261c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(backAngle) * 7, -18 + bob + Math.sin(backAngle) * 3);
    ctx.lineTo(Math.cos(backAngle) * 16 + flutter * 0.4, -15 + bob + Math.sin(backAngle) * 6);
    ctx.stroke();
  }

  // Face details + scar
  if (!flash) {
    const ex = Math.cos(facing) * 3.8;
    const ey = Math.sin(facing) * 2.2;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ex - 3.2, -16 + ey + bob, 2.2, 2.2);
    ctx.fillRect(ex + 1.2, -16 + ey + bob, 2.2, 2.2);
    // Left eye scar
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(ex - 3.6, -18 + ey + bob);
    ctx.lineTo(ex - 1.2, -13 + ey + bob);
    ctx.stroke();
  }

  // Third Sword (Wado Ichimonji in mouth!)
  const mouthAngle = facing + 0.42;
  ctx.save();
  ctx.translate(Math.cos(facing) * 4, -12 + Math.sin(facing) * 2 + bob);
  ctx.rotate(mouthAngle);
  ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
  ctx.fillRect(-4, -1.2, 20, 2.2);
  ctx.fillStyle = flash ? '#ffffff' : '#eab308';
  ctx.fillRect(0, -2.2, 2.4, 4.4);
  ctx.restore();

  // Two Hand Katanas
  if (player.parryTimer > 0) {
    // Crossed-blades guard pose
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.translate(Math.cos(facing) * 11, -3 + Math.sin(facing) * 8 + bob);
      ctx.rotate(facing + side * 0.72);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(-4, -1.5, 22, 3);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-1, -3.5, 3, 7);
      ctx.restore();
    }
  } else {
    const swingOff =
      atkProg > 0 ? (player.comboStep % 2 === 0 ? -1.4 + atkProg * 2.4 : 1.4 - atkProg * 2.4) : 0;
    for (const side of [-1, 1]) {
      const armAng = facing + side * 0.62 + swingOff * 0.65;
      const hx = Math.cos(armAng) * 11;
      const hy = Math.sin(armAng) * 8 - 2 + bob;
      ctx.save();
      ctx.translate(hx, hy);
      ctx.rotate(armAng);
      ctx.fillStyle = flash ? '#ffffff' : pal.blade;
      ctx.strokeStyle = outline;
      ctx.lineWidth = 1;
      ctx.fillRect(0, -1.4, 21, 2.8);
      ctx.strokeRect(0, -1.4, 21, 2.8);
      ctx.fillStyle = flash ? '#ffffff' : pal.hilt;
      ctx.fillRect(-2, -3, 3.2, 6);
      ctx.restore();
    }
  }
}

function drawChopper(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  if (getImage && drawTankAnimationSprite(ctx, player, time, getImage, 13.5, 6, 12)) return;
  const flash = player.hitFlashTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.18) * 2.1 : Math.sin(time * 3.5) * 0.7;
  const outline = '#1b130e';
  const facing = player.facingAngle;
  const backAngle = facing + Math.PI;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.24) : 0;

  drawGroundShadow(ctx, 13.5, 6, 12);
  ctx.scale(player.squashX, player.squashY);

  // Cute medical backpack behind torso
  const bx = Math.cos(backAngle) * 7;
  const by = Math.sin(backAngle) * 5 - 1 + bob;
  ctx.fillStyle = flash ? '#ffffff' : '#9a5b32';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(bx - 6.5, by - 7, 13, 13, 4);
  ctx.fill();
  ctx.stroke();

  // Hooves
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#3e2723', outline, 9);

  // Chibi reindeer torso + blue shorts
  ctx.fillStyle = flash ? '#ffffff' : '#b87c4c';
  ctx.beginPath();
  ctx.roundRect(-8.5, -7 + bob, 17, 15, 6);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Belly patch
    ctx.fillStyle = '#ead0b3';
    ctx.beginPath();
    ctx.ellipse(0, -1 + bob, 5, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Blue shorts
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-8, 2.5 + bob, 16, 5.5);
    ctx.strokeRect(-8, 2.5 + bob, 16, 5.5);
  }

  // Reindeer head
  ctx.fillStyle = flash ? '#ffffff' : '#c68a58';
  ctx.beginPath();
  ctx.arc(0, -13.5 + bob, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    const ex = Math.cos(facing) * 3.5;
    const ey = Math.sin(facing) * 2;
    // Cream muzzle
    ctx.fillStyle = '#f3dcc4';
    ctx.beginPath();
    ctx.ellipse(ex, -11.2 + ey + bob, 4.8, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();
    // Eyes
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(ex - 3, -13.8 + ey + bob, 1.4, 0, Math.PI * 2);
    ctx.arc(ex + 3, -13.8 + ey + bob, 1.4, 0, Math.PI * 2);
    ctx.fill();
    // Signature bright blue nose!
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(ex, -12 + ey + bob, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Reindeer antlers left & right
  ctx.strokeStyle = flash ? '#ffffff' : '#6b4226';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 7, -18 + bob);
    ctx.lineTo(s * 13.5, -24 + bob);
    ctx.moveTo(s * 10.5, -21 + bob);
    ctx.lineTo(s * 10.5, -26 + bob);
    ctx.stroke();
  }

  // Iconic large pink/sky-blue doctor hat + white X cross
  ctx.fillStyle = flash ? '#ffffff' : '#f472b6';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.roundRect(-10, -28 + bob, 20, 12, 6);
  ctx.fill();
  ctx.stroke();

  // Wide pale-blue hat brim
  ctx.fillStyle = flash ? '#ffffff' : '#bae6fd';
  ctx.beginPath();
  ctx.ellipse(0, -17.5 + bob, 12, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // White X cross on front of hat
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-3, -25 + bob);
    ctx.lineTo(3, -19.5 + bob);
    ctx.moveTo(3, -25 + bob);
    ctx.lineTo(-3, -19.5 + bob);
    ctx.stroke();
  }

  // Healing Herb Wand aimed toward cursor
  const wandAng = facing + (atkProg > 0 ? Math.sin(atkProg * Math.PI) * 0.45 : -0.35);
  const wx = Math.cos(wandAng) * 11;
  const wy = Math.sin(wandAng) * 8 - 1 + bob;
  ctx.save();
  ctx.translate(wx, wy);
  ctx.rotate(wandAng);
  ctx.fillStyle = flash ? '#ffffff' : '#78350f';
  ctx.fillRect(0, -1.5, 13, 3);
  const auraBoost = player.chopperAura ? 1.5 + Math.sin(time * 12) * 0.8 : 0;
  ctx.fillStyle = flash ? '#ffffff' : '#4ade80';
  ctx.beginPath();
  ctx.arc(14, 0, 4.3 + auraBoost, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawThor(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  if (getImage && drawTankAnimationSprite(ctx, player, time, getImage, 16, 7, 13)) return;
  const flash = player.hitFlashTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.15) * 2.1 : Math.sin(time * 2.8) * 0.6;
  const outline = '#0d1522';
  const facing = player.facingAngle;
  const backAngle = facing + Math.PI;
  const flutter = Math.sin(time * 9 + player.walkDist * 0.1) * 3;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.28) : 0;

  drawGroundShadow(ctx, 16, 7, 13);
  ctx.scale(player.squashX, player.squashY);

  // Flowing crimson Asgardian cape
  ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-8, -9 + bob);
  ctx.lineTo(Math.cos(backAngle - 0.36) * 21 + flutter * 0.45, Math.sin(backAngle - 0.36) * 14 + 8 + bob);
  ctx.lineTo(Math.cos(backAngle + 0.36) * 21 + flutter * 0.45, Math.sin(backAngle + 0.36) * 14 + 8 + bob);
  ctx.lineTo(8, -9 + bob);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Armored boots
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#334155', outline, 10);

  // Broad armored navy-steel torso
  ctx.fillStyle = flash ? '#ffffff' : '#1e3a5f';
  ctx.beginPath();
  ctx.roundRect(-11, -10 + bob, 22, 19, 5);
  ctx.fill();
  ctx.stroke();

  // Shoulder pauldrons
  ctx.fillStyle = flash ? '#ffffff' : '#94a3b8';
  ctx.beginPath();
  ctx.arc(-10.5, -7 + bob, 4.5, 0, Math.PI * 2);
  ctx.arc(10.5, -7 + bob, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // 4 iconic glowing chest discs
    for (const [dx, dy] of [
      [-4.2, -5.5],
      [4.2, -5.5],
      [-4.2, 0.5],
      [4.2, 0.5],
    ]) {
      ctx.fillStyle = '#cbd5e1';
      ctx.beginPath();
      ctx.arc(dx, dy + bob, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.arc(dx, dy + bob, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    // Belt buckle
    ctx.fillStyle = '#eab308';
    ctx.fillRect(-10.5, 4.5 + bob, 21, 3);
  }

  // Golden hair back
  ctx.fillStyle = flash ? '#ffffff' : '#facc15';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 10, 0, Math.PI * 2);
  ctx.fill();

  // Face
  ctx.fillStyle = flash ? '#ffffff' : '#f3c69f';
  ctx.beginPath();
  ctx.arc(0, -15.5 + bob, 8.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    const ex = Math.cos(facing) * 3.4;
    const ey = Math.sin(facing) * 2;
    // Blond beard
    ctx.fillStyle = '#eab308';
    ctx.beginPath();
    ctx.arc(ex * 0.4, -12.5 + ey * 0.4 + bob, 6.2, 0.2, Math.PI - 0.2);
    ctx.fill();
    // Lightning blue eyes
    ctx.fillStyle = '#7dd3fc';
    ctx.fillRect(ex - 3.2, -16.8 + ey + bob, 2.4, 2.4);
    ctx.fillRect(ex + 1, -16.8 + ey + bob, 2.4, 2.4);
  }

  // Silver Winged Norse Helmet
  ctx.fillStyle = flash ? '#ffffff' : '#cbd5e1';
  ctx.beginPath();
  ctx.arc(0, -17.5 + bob, 8.7, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Helmet wings
  ctx.fillStyle = flash ? '#ffffff' : '#f1f5f9';
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * 8, -17.5 + bob);
    ctx.lineTo(s * 14.5, -24 + bob);
    ctx.lineTo(s * 12, -16 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Mjolnir aimed toward cursor + swinging arc on attack
  const swingOff = atkProg > 0 ? -1.1 + atkProg * 2.2 : -0.45;
  const hAng = facing + swingOff;
  const hx = Math.cos(hAng) * 12;
  const hy = Math.sin(hAng) * 9 - 2 + bob;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(hAng);
  // Leather handle
  ctx.fillStyle = flash ? '#ffffff' : '#78350f';
  ctx.fillRect(-1, -1.6, 12, 3.2);
  // Heavy Uru hammer head
  ctx.fillStyle = flash ? '#ffffff' : '#94a3b8';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(9, -7.5, 10, 15, 2);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    // Crackling lightning rune on Mjolnir
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(12.5, -4, 3, 8);
    if (atkProg > 0 || Math.sin(time * 18) > 0.7) {
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(14, -7.5);
      ctx.lineTo(18, -11);
      ctx.moveTo(14, 7.5);
      ctx.lineTo(18, 11);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPanda(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  const flash = player.hitFlashTimer > 0;
  const outline = '#0d131a';

  // Special tucked rolling ball state during Panda R!
  if (player.forcedMotion?.kind === 'pandaRoll') {
    drawGroundShadow(ctx, 16, 7, 13);
    ctx.save();
    ctx.rotate(time * 22);
    ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -4, 15.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!flash) {
      ctx.fillStyle = '#18181b';
      ctx.beginPath();
      ctx.arc(0, -4, 15.5, -0.4, 1.3);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.arc(0, -4, 15.5, 2.5, 4.1);
      ctx.lineTo(0, -4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, -4, 18.5, 0, Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  if (getImage && drawTankAnimationSprite(ctx, player, time, getImage, 15.5, 6.8, 13)) return;

  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 2 : Math.sin(time * 3.2) * 0.6;
  const facing = player.facingAngle;
  const backAngle = facing + Math.PI;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.25) : 0;

  drawGroundShadow(ctx, 15.5, 6.8, 13);
  ctx.scale(player.squashX, player.squashY);

  // Woven conical bamboo hat slung behind shoulders
  const hatX = Math.cos(backAngle) * 7.5;
  const hatY = Math.sin(backAngle) * 5 - 3 + bob;
  ctx.fillStyle = flash ? '#ffffff' : '#d9a441';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(hatX, hatY, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Paws / feet
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#18181b', outline, 10);

  // Plump white panda belly + black martial shoulders + blue/amber Kung Fu vest
  ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(-10.5, -8.5 + bob, 21, 18, 7);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Black panda shoulders
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-11, -9 + bob, 22, 5.5);
    // Royal-blue Kung Fu vest sides
    ctx.fillStyle = '#2563eb';
    ctx.fillRect(-10.5, -5 + bob, 5.5, 11);
    ctx.fillRect(5, -5 + bob, 5.5, 11);
    // Amber belt sash
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-10.5, 3 + bob, 21, 4);
  }

  // Round black panda ears
  ctx.fillStyle = flash ? '#ffffff' : '#18181b';
  ctx.beginPath();
  ctx.arc(-7.5, -22 + bob, 4.2, 0, Math.PI * 2);
  ctx.arc(7.5, -22 + bob, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Round white panda head
  ctx.fillStyle = flash ? '#ffffff' : '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 9.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Amber martial headband
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-9, -20.5 + bob, 18, 2.8);

    const ex = Math.cos(facing) * 3.5;
    const ey = Math.sin(facing) * 2;
    // Iconic black panda eye patches
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(ex - 3.6, -15.2 + ey + bob, 2.8, 3.3, -0.25, 0, Math.PI * 2);
    ctx.ellipse(ex + 3.6, -15.2 + ey + bob, 2.8, 3.3, 0.25, 0, Math.PI * 2);
    ctx.fill();
    // Bright eyes
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(ex - 4.2, -16 + ey + bob, 1.8, 1.8);
    ctx.fillRect(ex + 2.5, -16 + ey + bob, 1.8, 1.8);
    // Cute panda nose
    ctx.fillStyle = '#18181b';
    ctx.beginPath();
    ctx.ellipse(ex, -12.2 + ey + bob, 2, 1.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Off-hand golden steamed baozi (màn thầu)
  const offSide = facing - 1.1;
  const bx = Math.cos(offSide) * 11;
  const by = Math.sin(offSide) * 8 - 1 + bob;
  ctx.fillStyle = flash ? '#ffffff' : '#fde68a';
  ctx.beginPath();
  ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Main-hand bamboo Kung Fu staff / palm lunge
  const lunge = atkProg > 0 ? Math.sin(atkProg * Math.PI) * 7 : 0;
  const stAng = facing + (atkProg > 0 ? -0.15 : 0.45);
  const sx = Math.cos(stAng) * (10 + lunge);
  const sy = Math.sin(stAng) * (8 + lunge * 0.7) - 1 + bob;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(stAng);
  ctx.fillStyle = flash ? '#ffffff' : '#65a30d';
  ctx.fillRect(-3, -2, 18, 4);
  ctx.strokeRect(-3, -2, 18, 4);
  if (!flash) {
    ctx.fillStyle = '#bef264';
    ctx.fillRect(3, -2, 2, 4);
    ctx.fillRect(10, -2, 2, 4);
  }
  ctx.restore();
}

function drawApocalypse(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  if (getImage && drawTankAnimationSprite(ctx, player, time, getImage, 15, 6.5, 13)) return;
  const flash = player.hitFlashTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 1.9 : Math.sin(time * 2.5) * 0.5;
  const outline = '#0b1218';
  const facing = player.facingAngle;
  const backAngle = facing + Math.PI;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.18) : 0;
  const recoil = atkProg > 0 ? -atkProg * 4.5 : 0;

  drawGroundShadow(ctx, 15, 6.5, 13);
  ctx.scale(player.squashX, player.squashY);

  // Tactical power backpack behind torso
  const px = Math.cos(backAngle) * 7;
  const py = Math.sin(backAngle) * 5 - 3 + bob;
  ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(px - 6, py - 6, 12, 12, 3);
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#f97316';
    ctx.fillRect(px - 3.5, py - 2, 2.5, 4);
    ctx.fillRect(px + 1, py - 2, 2.5, 4);
  }

  // Combat boots
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#1e293b', outline, 10);

  // Dark teal-slate armored exo-suit torso
  ctx.fillStyle = flash ? '#ffffff' : '#264d59';
  ctx.beginPath();
  ctx.roundRect(-10, -9 + bob, 20, 18, 4.5);
  ctx.fill();
  ctx.stroke();

  // Tactical shoulder armor
  ctx.fillStyle = flash ? '#ffffff' : '#334155';
  ctx.beginPath();
  ctx.roundRect(-12, -9 + bob, 5, 8, 2);
  ctx.roundRect(7, -9 + bob, 5, 8, 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Amber chest arc core & straps
    ctx.fillStyle = '#fb923c';
    ctx.fillRect(-10, -3 + bob, 20, 2.5);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, -4.5 + bob, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Modern tactical combat helmet
  ctx.fillStyle = flash ? '#ffffff' : '#27414d';
  ctx.beginPath();
  ctx.arc(0, -15.5 + bob, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Glowing amber-orange tactical visor facing aim direction
    const vx = Math.cos(facing) * 3.5;
    const vy = Math.sin(facing) * 2.2;
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(vx - 5.5, -17.5 + vy + bob, 11, 4.8, 2);
    ctx.fill();
    ctx.fillStyle = player.apocBurstReady || player.apocCastBurstCount > 0 ? '#38bdf8' : '#fb923c';
    ctx.fillRect(vx - 4.2, -16.4 + vy + bob, 8.4, 2.4);
  }

  // Modern Two-Handed Assault Rifle / Railgun aimed cleanly along facingAngle
  const gx = Math.cos(facing) * (6 + recoil);
  const gy = Math.sin(facing) * (4 + recoil * 0.7) - 2 + bob;
  ctx.save();
  ctx.translate(gx, gy);
  ctx.rotate(facing);

  // Rifle stock + receiver
  ctx.fillStyle = flash ? '#ffffff' : '#1e293b';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(-5, -3.2, 24, 6.4, 1.5);
  ctx.fill();
  ctx.stroke();

  // Heavy rail barrel shroud & muzzle
  ctx.fillStyle = flash ? '#ffffff' : '#475569';
  ctx.fillRect(10, -2.5, 14, 5);
  ctx.strokeRect(10, -2.5, 14, 5);

  if (!flash) {
    // Glowing rail core + holographic sight
    ctx.fillStyle = player.apocBurstReady || player.apocCastBurstCount > 0 ? '#38bdf8' : '#f97316';
    ctx.fillRect(11, -1, 11, 2);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(3, -4.5, 4, 1.8);

    // Crisp muzzle flash on basic attack
    if (atkProg > 0.35) {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(25, 0);
      ctx.lineTo(31, -3.5);
      ctx.lineTo(29, 0);
      ctx.lineTo(31, 3.5);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawNaruto(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  if (getImage && drawTankAnimationSprite(ctx, player, time, getImage, 14.5, 6.4, 13)) return;
  const flash = player.hitFlashTimer > 0;
  const nineTails = player.narutoNineTailsTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 2.1 : Math.sin(time * 3.1) * 0.6;
  const outline = '#0e131b';
  const facing = player.facingAngle;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.22) : 0;

  drawGroundShadow(ctx, 14.5, 6.4, 13);
  ctx.scale(player.squashX, player.squashY);

  // Nine-Tails golden chakra cloak aura
  if (nineTails && !flash) {
    const pulse = 0.72 + Math.sin(time * 14) * 0.2;
    ctx.save();
    ctx.globalAlpha = 0.52 * pulse;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(0, -10 + bob, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // Ninja boots
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#1e293b', outline, 10);

  // Shippuden orange & black ninja tracksuit torso
  ctx.fillStyle = flash ? '#ffffff' : nineTails ? '#fb923c' : '#ea580c';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-9.5, -8.5 + bob, 19, 17.5, 5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Black jacket upper chest & collar
    ctx.fillStyle = '#18181b';
    ctx.fillRect(-9.5, -9 + bob, 19, 6.5);
    // White zipper strip & Uzumaki red swirl on back/shoulder
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(-1, -8 + bob, 2, 16);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(0, 1 + bob, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb0';
  ctx.beginPath();
  ctx.arc(0, -15.5 + bob, 8.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Spiky golden hair
    ctx.fillStyle = nineTails ? '#fef08a' : '#facc15';
    ctx.beginPath();
    ctx.moveTo(-9, -18 + bob);
    ctx.lineTo(-10.5, -24 + bob);
    ctx.lineTo(-5, -22 + bob);
    ctx.lineTo(-2, -28 + bob);
    ctx.lineTo(2, -23 + bob);
    ctx.lineTo(6.5, -27.5 + bob);
    ctx.lineTo(8, -22 + bob);
    ctx.lineTo(10.5, -23 + bob);
    ctx.lineTo(9, -17.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Konoha headband + steel plate
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-9, -20.5 + bob, 18, 3.2);
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(-4.5, -20.6 + bob, 9, 3.4);

    // Eyes & whisker marks
    const ex = Math.cos(facing) * 3.2;
    const ey = Math.sin(facing) * 2;
    ctx.fillStyle = nineTails ? '#dc2626' : '#0284c7';
    ctx.fillRect(ex - 3.6, -16 + ey + bob, 2.3, 2.3);
    ctx.fillRect(ex + 1.4, -16 + ey + bob, 2.3, 2.3);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(ex - 6.5, -14 + ey + bob, 2.4, 0.9);
    ctx.fillRect(ex - 6.5, -12.4 + ey + bob, 2.4, 0.9);
    ctx.fillRect(ex + 4.1, -14 + ey + bob, 2.4, 0.9);
    ctx.fillRect(ex + 4.1, -12.4 + ey + bob, 2.4, 0.9);
  }

  // Hand holding kunai or glowing orange chakra orb
  const handDist = atkProg > 0 ? 13 : 10;
  const hx = Math.cos(facing) * handDist;
  const hy = Math.sin(facing) * (handDist * 0.78) - 2 + bob;
  if (player.narutoShots > 0 || nineTails || player.forcedMotion?.kind === 'narutoDash') {
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(hx, hy, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  } else {
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(facing);
    ctx.fillStyle = flash ? '#ffffff' : '#cbd5e1';
    ctx.beginPath();
    ctx.moveTo(0, -2.5);
    ctx.lineTo(10, 0);
    ctx.lineTo(0, 2.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
}

function drawKakashi(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  if (getImage && drawTankAnimationSprite(ctx, player, time, getImage, 14.5, 6.4, 13)) return;
  const flash = player.hitFlashTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 2.1 : Math.sin(time * 3.0) * 0.6;
  const outline = '#0e131b';
  const facing = player.facingAngle;

  drawGroundShadow(ctx, 14.5, 6.4, 13);
  ctx.scale(player.squashX, player.squashY);

  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#1e293b', outline, 10);

  ctx.fillStyle = flash ? '#ffffff' : '#334155';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-9.5, -8.5 + bob, 19, 17.5, 5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#475569';
    ctx.fillRect(-9.5, -8.5 + bob, 19, 9.5);
  }

  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb0';
  ctx.beginPath();
  ctx.arc(0, -15.5 + bob, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(-9, -18 + bob);
    ctx.lineTo(-10, -25 + bob);
    ctx.lineTo(-3, -24 + bob);
    ctx.lineTo(1, -28 + bob);
    ctx.lineTo(6, -24 + bob);
    ctx.lineTo(9.5, -18 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-8.5, -15 + bob, 17, 6);
    const ex = Math.cos(facing) * 2.5;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(ex + 1.5, -17.5 + bob, 2.2, 2.2);
  }
}

function drawDoraemon(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  const flash = player.hitFlashTimer > 0;
  const flying = player.doraemonFlightTimer > 0;
  const liftY = flying ? -7 + Math.sin(time * 11) * 2.2 : 0;

  drawGroundShadow(ctx, 16, 6.8, 13);
  ctx.scale(player.squashX, player.squashY);

  const bodyUrl = '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/body/lanpangzi03_body.png';
  const cannonUrl = '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/cannon/lanpangzi03_cannon.png';
  const bodyImg = getImage?.(bodyUrl);
  const cannonImg = getImage?.(cannonUrl);

  if (
    bodyImg &&
    bodyImg.complete &&
    bodyImg.naturalWidth > 0 &&
    cannonImg &&
    cannonImg.complete &&
    cannonImg.naturalWidth > 0
  ) {
    // 8-direction row index matching lanpangzi03_body.png (0=N, 1=NE, 2=E, 3=SE, 4=S, 5=SW, 6=W, 7=NW)
    const dirRows = [2, 3, 4, 5, 6, 7, 0, 1];
    const octant = ((Math.round(player.facingAngle / (Math.PI / 4)) % 8) + 8) % 8;
    const row = dirRows[octant];
    const cannonFrame =
      flying || player.isMoving || player.attackTimer > 0
        ? Math.floor(time * (flying ? 18 : 12)) % 7
        : 7;

    ctx.save();
    if (player.doraemonPortalTimer > 0) {
      ctx.globalAlpha = 0.72;
    }
    ctx.translate(0, liftY - 6);
    ctx.drawImage(bodyImg, 0, row * 200, 200, 200, -25, -25, 50, 50);
    ctx.save();
    ctx.rotate(player.facingAngle + Math.PI / 2);
    ctx.drawImage(cannonImg, cannonFrame * 200, 0, 200, 200, -25, -25, 50, 50);
    ctx.restore();
    if (flash) {
      ctx.globalAlpha = 0.72;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  // Procedural fallback while sprite sheets load
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 1.6 : Math.sin(time * 2.8) * 0.5;
  ctx.save();
  ctx.translate(0, liftY + bob);
  ctx.fillStyle = flash ? '#ffffff' : '#0ea5e9';
  ctx.strokeStyle = '#0c1c2c';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, -8, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(0, -6.5, 8.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(-8, -1, 16, 2.6);
    ctx.beginPath();
    ctx.arc(0, -9, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(0, 1.5, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-9, -22, 18, 2.4);
  }
  ctx.restore();
}

export function drawHumanoidHero(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number,
  getImage?: (url: string) => HTMLImageElement | null
): void {
  ctx.save();
  ctx.scale(1.08, 1.08);
  switch (player.heroId) {
    case 'zoro':
      drawZoro(ctx, player, time, getImage);
      break;
    case 'chopper':
      drawChopper(ctx, player, time, getImage);
      break;
    case 'thor':
      drawThor(ctx, player, time, getImage);
      break;
    case 'panda':
      drawPanda(ctx, player, time, getImage);
      break;
    case 'apocalypse':
      drawApocalypse(ctx, player, time, getImage);
      break;
    case 'naruto':
      drawNaruto(ctx, player, time, getImage);
      break;
    case 'kakashi':
      drawKakashi(ctx, player, time, getImage);
      break;
    case 'doraemon':
      drawDoraemon(ctx, player, time, getImage);
      break;
    case 'luffy':
      drawLuffy(ctx, player, time);
      break;
    case 'sasuke':
      drawSasuke(ctx, player, time);
      break;
    default:
      break;
  }
  ctx.restore();
}

function drawLuffy(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number
): void {
  const flash = player.hitFlashTimer > 0;
  const channeling = player.luffyChannelTimer > 0;
  const lastStand = player.hp > 0 && player.hp < player.maxHp * 0.3;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 2.1 : Math.sin(time * 3.1) * 0.6;
  const outline = '#120e12';
  const facing = player.facingAngle;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.25) : 0;

  drawGroundShadow(ctx, 14.5, 6.4, 13);
  ctx.scale(player.squashX, player.squashY);

  if ((channeling || lastStand) && !flash) {
    ctx.save();
    ctx.globalAlpha = 0.42 + 0.18 * Math.sin(time * 14);
    ctx.fillStyle = lastStand ? '#ef4444' : '#f97316';
    ctx.beginPath();
    ctx.ellipse(0, -10 + bob, 16, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Sandals & blue denim shorts
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#d97706', outline, 10);
  ctx.fillStyle = flash ? '#ffffff' : '#1d4ed8';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.fillRect(-8, 1 + bob, 16, 7);
  ctx.strokeRect(-8, 1 + bob, 16, 7);

  // Bare chest + X scar + red vest + yellow sash
  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb0';
  ctx.fillRect(-8.5, -9 + bob, 17, 11);
  if (!flash) {
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-3.2, -6 + bob);
    ctx.lineTo(3.2, -1 + bob);
    ctx.moveTo(3.2, -6 + bob);
    ctx.lineTo(-3.2, -1 + bob);
    ctx.stroke();
  }

  ctx.fillStyle = flash ? '#ffffff' : '#dc2626';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.fillRect(-10, -9.5 + bob, 5, 11.5);
  ctx.strokeRect(-10, -9.5 + bob, 5, 11.5);
  ctx.fillRect(5, -9.5 + bob, 5, 11.5);
  ctx.strokeRect(5, -9.5 + bob, 5, 11.5);

  if (!flash) {
    ctx.fillStyle = '#facc15';
    ctx.fillRect(-9.5, 0 + bob, 19, 3);
  }

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb0';
  ctx.beginPath();
  ctx.arc(0, -15 + bob, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Black hair tuft & confident grin
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -17.5 + bob, 8.4, Math.PI, 0);
    ctx.fill();

    const ex = Math.cos(facing) * 3.0;
    const ey = Math.sin(facing) * 1.8;
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(ex - 3.4, -15.5 + ey + bob, 2.2, 2.2);
    ctx.fillRect(ex + 1.2, -15.5 + ey + bob, 2.2, 2.2);
    ctx.strokeStyle = '#7f1d1d';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(ex, -12.5 + ey + bob, 3.2, 0.2, Math.PI - 0.2);
    ctx.stroke();
  }

  // Iconic Straw Hat
  ctx.fillStyle = flash ? '#ffffff' : '#facc15';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, -21 + bob, 14.5, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, -21.5 + bob, 8.2, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (!flash) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(-7.8, -23.4 + bob, 15.6, 2.4);
  }

  // Rubber punch / Gatling fists
  const reach = channeling ? 14 + Math.sin(time * 38) * 5 : atkProg > 0 ? 15 : 9;
  const fx = Math.cos(facing) * reach;
  const fy = Math.sin(facing) * (reach * 0.78) - 2 + bob;
  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb0';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(fx, fy, channeling || atkProg > 0 ? 5 : 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  if (channeling) {
    const fx2 = Math.cos(facing + 0.35) * (12 + Math.cos(time * 42) * 5);
    const fy2 = Math.sin(facing + 0.35) * 10 - 4 + bob;
    ctx.beginPath();
    ctx.arc(fx2, fy2, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
}

function drawSasuke(
  ctx: CanvasRenderingContext2D,
  player: Player,
  time: number
): void {
  const flash = player.hitFlashTimer > 0;
  const susanoo = player.sasukeSusanooTimer > 0;
  const stealth = player.sasukeStealthTimer > 0;
  const bob = player.isMoving ? Math.sin(player.walkDist * 0.16) * 2.0 : Math.sin(time * 3.0) * 0.6;
  const outline = '#0b0e18';
  const facing = player.facingAngle;
  const atkProg = player.attackTimer > 0 ? Math.min(1, player.attackTimer / 0.24) : 0;

  drawGroundShadow(ctx, 14.5, 6.4, 13);
  ctx.scale(player.squashX, player.squashY);

  if (stealth) {
    ctx.globalAlpha = 0.38;
  }

  // Susanoo violet chakra ribcage aura
  if (susanoo && !flash) {
    const pulse = 0.78 + Math.sin(time * 12) * 0.18;
    ctx.save();
    ctx.globalAlpha = (stealth ? 0.25 : 0.48) * pulse;
    ctx.fillStyle = '#9333ea';
    ctx.beginPath();
    ctx.ellipse(0, -10 + bob, 17, 21, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Shinobi boots & dark pants
  drawStrideFeet(ctx, player.walkDist, player.isMoving, flash ? '#ffffff' : '#1e1b4b', outline, 10);

  // High-collar Uchiha white-slate tunic + purple shimenawa rope sash
  ctx.fillStyle = flash ? '#ffffff' : '#e2e8f0';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(-9.5, -9.5 + bob, 19, 18, 4.5);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Purple rope sash & blue waist apron
    ctx.fillStyle = '#312e81';
    ctx.fillRect(-9.5, 2 + bob, 19, 6.5);
    ctx.fillStyle = '#9333ea';
    ctx.fillRect(-10, -1 + bob, 20, 3.6);
  }

  // Head
  ctx.fillStyle = flash ? '#ffffff' : '#f4cfb0';
  ctx.beginPath();
  ctx.arc(0, -15.5 + bob, 8.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!flash) {
    // Spiky raven Uchiha hair
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.moveTo(-9.5, -17 + bob);
    ctx.lineTo(-12.5, -24 + bob);
    ctx.lineTo(-6, -22 + bob);
    ctx.lineTo(-4, -29 + bob);
    ctx.lineTo(1, -24 + bob);
    ctx.lineTo(6.5, -28.5 + bob);
    ctx.lineTo(8.5, -22 + bob);
    ctx.lineTo(12, -23.5 + bob);
    ctx.lineTo(9.5, -16.5 + bob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Sharingan crimson eyes
    const ex = Math.cos(facing) * 3.1;
    const ey = Math.sin(facing) * 1.9;
    ctx.fillStyle = susanoo || player.sasukeIndraReadyTimer > 0 ? '#f43f5e' : '#dc2626';
    ctx.fillRect(ex - 3.6, -16 + ey + bob, 2.3, 2.3);
    ctx.fillRect(ex + 1.3, -16 + ey + bob, 2.3, 2.3);
  }

  // Kusanagi blade + Chidori lightning glow
  const reach = atkProg > 0 ? 12 : 9;
  const hx = Math.cos(facing) * reach;
  const hy = Math.sin(facing) * (reach * 0.78) - 2 + bob;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(facing);
  ctx.fillStyle = flash ? '#ffffff' : '#cbd5e1';
  ctx.fillRect(0, -1.8, 16, 3.6);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1.1;
  ctx.strokeRect(0, -1.8, 16, 3.6);
  if (!flash && (susanoo || atkProg > 0 || player.sasukeCounterStanceTimer > 0)) {
    ctx.fillStyle = susanoo ? 'rgba(168, 85, 247, 0.7)' : 'rgba(56, 189, 248, 0.75)';
    ctx.beginPath();
    ctx.arc(10, 0, 5.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

