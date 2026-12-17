import { resolveTankAnim, TankAssetLoader } from '../catalog/tanks/catalog';
import { getAllTankSpriteUrls } from './tankSpriteCatalog';
import { ZORO_SKINS } from '../catalog/zoroCatalog';
import { drawHumanoidHero, getHeroAccentTint } from './heroCharacters';
import { createSeededRng } from './rules';
import type {
  AfterImage,
  Chest,
  Enemy,
  FloatingText,
  Obstacle,
  Particle,
  Player,
  Projectile,
  SlashEffect,
  SpriteEffect,
  WorldData,
  ZoneEffect,
} from './types';

export interface RenderFrameState {
  time: number;
  cameraX: number;
  cameraY: number;
  shakeX: number;
  shakeY: number;
  viewW: number;
  viewH: number;
  world: WorldData;
  player: Player;
  bot: Player | null;
  enemies: Enemy[];
  chests: Chest[];
  projectiles: Projectile[];
  slashes: SlashEffect[];
  afterImages: AfterImage[];
  spriteEffects: SpriteEffect[];
  zones: ZoneEffect[];
  particles: Particle[];
  floatingTexts: FloatingText[];
  mouseWorldX: number;
  mouseWorldY: number;
  isPlaying: boolean;
}

const DIRECTIONAL_ANIMS = new Set([
  'skill_suolong01',
  'skill_suolong02',
  'skill_suolong03',
  'skill_tianqi01',
  'buff_xuanwo_r01',
  'buff_xuanwo_b01',
  'buff_leiqie',
  'leiqie',
]);

function makeRadialSprite(size: number, innerColor: string, midColor: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  if (gctx) {
    const r = size * 0.5;
    const g = gctx.createRadialGradient(r, r, 1, r, r, r);
    g.addColorStop(0, innerColor);
    g.addColorStop(0.45, midColor);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    gctx.fillStyle = g;
    gctx.fillRect(0, 0, size, size);
  }
  return c;
}

export class GameRenderer {
  private terrainCanvas: HTMLCanvasElement;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private terrainBuilt = false;
  private assetsPreloaded = false;
  private tankAssets = new TankAssetLoader();

  private cutoutSprite: HTMLCanvasElement;
  private warmGlowSprite: HTMLCanvasElement;
  private cyanGlowSprite: HTMLCanvasElement;
  private emeraldGlowSprite: HTMLCanvasElement;
  private crimsonGlowSprite: HTMLCanvasElement;

  constructor() {
    this.terrainCanvas = document.createElement('canvas');
    this.lightCanvas = document.createElement('canvas');
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) {
      throw new Error('Could not initialize lighting 2D context');
    }
    this.lightCtx = lctx;

    this.cutoutSprite = makeRadialSprite(160, 'rgba(0,0,0,1)', 'rgba(0,0,0,0.62)');
    this.warmGlowSprite = makeRadialSprite(160, 'rgba(255,180,86,0.34)', 'rgba(255,120,42,0.12)');
    this.cyanGlowSprite = makeRadialSprite(140, 'rgba(72,245,232,0.34)', 'rgba(35,195,210,0.1)');
    this.emeraldGlowSprite = makeRadialSprite(110, 'rgba(130,255,105,0.28)', 'rgba(80,220,90,0.08)');
    this.crimsonGlowSprite = makeRadialSprite(110, 'rgba(255,80,120,0.32)', 'rgba(220,50,90,0.1)');
  }

  private buildTerrainCache(world: WorldData): void {
    this.terrainCanvas.width = world.width;
    this.terrainCanvas.height = world.height;
    const ctx = this.terrainCanvas.getContext('2d');
    if (!ctx) return;

    const rng = createSeededRng(7331);

    ctx.fillStyle = '#111b24';
    ctx.fillRect(0, 0, world.width, world.height);

    for (let i = 0; i < 110; i++) {
      const px = rng() * world.width;
      const py = rng() * world.height;
      const r = 70 + rng() * 140;
      const g = ctx.createRadialGradient(px, py, 10, px, py, r);
      const isMoss = rng() > 0.38;
      g.addColorStop(0, isMoss ? 'rgba(32, 68, 60, 0.45)' : 'rgba(22, 36, 50, 0.5)');
      g.addColorStop(1, 'rgba(17, 27, 36, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.save();
    ctx.strokeStyle = 'rgba(42, 54, 64, 0.72)';
    ctx.lineCap = 'round';
    ctx.lineWidth = 64;
    ctx.beginPath();
    ctx.moveTo(900, 680);
    ctx.lineTo(350, 380);
    ctx.moveTo(900, 680);
    ctx.lineTo(1480, 360);
    ctx.moveTo(900, 680);
    ctx.lineTo(420, 1060);
    ctx.moveTo(900, 680);
    ctx.lineTo(1460, 1030);
    ctx.stroke();
    ctx.restore();

    for (let i = 0; i < 650; i++) {
      const sx = rng() * world.width;
      const sy = rng() * world.height;
      ctx.fillStyle = rng() > 0.5 ? 'rgba(64, 106, 92, 0.3)' : 'rgba(10, 15, 21, 0.4)';
      ctx.fillRect(Math.floor(sx), Math.floor(sy), 2 + Math.floor(rng() * 3), 2);
    }

    ctx.fillStyle = '#1b2633';
    ctx.fillRect(635, 430, 530, 515);

    for (const stone of world.flagstones) {
      const baseLum = Math.round(42 * stone.shade);
      ctx.fillStyle = `rgb(${baseLum}, ${baseLum + 12}, ${baseLum + 22})`;
      ctx.fillRect(stone.x, stone.y, stone.w, stone.h);
      ctx.strokeStyle = 'rgba(10, 14, 20, 0.55)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(stone.x, stone.y, stone.w, stone.h);
      ctx.fillStyle = 'rgba(135, 165, 192, 0.16)';
      ctx.fillRect(stone.x + 2, stone.y + 2, stone.w - 4, 2);
    }

    ctx.save();
    ctx.translate(900, 700);
    ctx.strokeStyle = 'rgba(59, 240, 228, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 92, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 2);
    ctx.stroke();
    for (let a = 0; a < 8; a++) {
      const ang = (a * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 68, Math.sin(ang) * 68);
      ctx.lineTo(Math.cos(ang) * 92, Math.sin(ang) * 92);
      ctx.stroke();
    }
    ctx.restore();

    for (const pool of world.waterPools) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(pool.cx, pool.cy, pool.rx + 8, pool.ry + 7, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#1f393d';
      ctx.fill();

      ctx.beginPath();
      ctx.ellipse(pool.cx, pool.cy, pool.rx, pool.ry, 0, 0, Math.PI * 2);
      const wg = ctx.createRadialGradient(
        pool.cx,
        pool.cy - pool.ry * 0.2,
        15,
        pool.cx,
        pool.cy,
        pool.rx
      );
      wg.addColorStop(0, '#184b61');
      wg.addColorStop(0.65, '#0e3044');
      wg.addColorStop(1, '#081b28');
      ctx.fillStyle = wg;
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = 'rgba(7, 11, 16, 0.85)';
    ctx.lineWidth = 68;
    ctx.strokeRect(0, 0, world.width, world.height);

    this.terrainBuilt = true;
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
    const { world, viewW, viewH, cameraX, cameraY, shakeX, shakeY, time } = state;
    if (!this.assetsPreloaded) {
      this.assetsPreloaded = true;
      this.tankAssets.preloadAll();
      for (const url of getAllTankSpriteUrls()) this.tankAssets.getImage(url);
    }
    if (!this.terrainBuilt) {
      this.buildTerrainCache(world);
    }

    ctx.save();
    ctx.clearRect(0, 0, viewW, viewH);

    const camLeft = Math.round(cameraX - viewW * 0.5 + shakeX);
    const camTop = Math.round(cameraY - viewH * 0.5 + shakeY);

    ctx.translate(-camLeft, -camTop);

    const sx = Math.max(0, camLeft);
    const sy = Math.max(0, camTop);
    const sw = Math.min(world.width - sx, viewW - (sx - camLeft));
    const sh = Math.min(world.height - sy, viewH - (sy - camTop));
    if (sw > 0 && sh > 0) {
      ctx.drawImage(this.terrainCanvas, sx, sy, sw, sh, sx, sy, sw, sh);
    }

    const pulse = 0.28 + 0.16 * Math.sin(time * 2.2);
    ctx.save();
    ctx.strokeStyle = `rgba(59, 240, 228, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(900, 700, 80, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    this.renderWaterReflections(ctx, state);
    this.renderGrass(ctx, state, camLeft, camTop);
    this.renderZones(ctx, state.zones, time);

    for (const ghost of state.afterImages) {
      this.drawPlayerSilhouette(ctx, ghost.x, ghost.y, ghost.facingAngle, ghost.alpha, ghost.tint);
    }

    this.renderEnemyTelegraphs(ctx, state);
    this.renderYSortedEntities(ctx, state, camLeft, camTop);
    this.renderSlashes(ctx, state.slashes);
    this.renderProjectiles(ctx, state.projectiles, time);
    this.renderParticles(ctx, state.particles, false);

    ctx.restore();
    this.renderDynamicLighting(ctx, state, camLeft, camTop);

    ctx.save();
    ctx.translate(-camLeft, -camTop);
    this.renderColoredLightHalos(ctx, state);
    this.renderSpriteEffects(ctx, state.spriteEffects);
    this.renderFireflies(ctx, state, camLeft, camTop);
    this.renderParticles(ctx, state.particles, true);
    this.renderFloatingTexts(ctx, state.floatingTexts);
    if (state.isPlaying) {
      this.renderAimReticle(ctx, state.mouseWorldX, state.mouseWorldY, time);
    }
    ctx.restore();
  }

  private renderWaterReflections(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
    const { world, time, player, bot, projectiles } = state;

    for (const pool of world.waterPools) {
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(pool.cx, pool.cy, pool.rx, pool.ry, 0, 0, Math.PI * 2);
      ctx.clip();

      ctx.fillStyle = 'rgba(90, 200, 220, 0.14)';
      for (let i = 0; i < 8; i++) {
        const wy = pool.cy - pool.ry + 18 + i * ((pool.ry * 1.7) / 8);
        const waveOff = Math.sin(time * 2.1 + i * 1.1) * 14;
        ctx.fillRect(pool.cx - pool.rx * 0.65 + waveOff, wy, pool.rx * 1.3, 2);
      }

      for (const ob of world.obstacles) {
        const ox = ob.x + ob.w * 0.5;
        const oy = ob.y + ob.h;
        if (Math.abs(ox - pool.cx) < pool.rx + 80 && Math.abs(oy - pool.cy) < pool.ry + 90) {
          const shimmer = Math.sin(time * 3 + ox * 0.05) * 4;
          ctx.fillStyle =
            ob.kind === 'obelisk' ? 'rgba(59, 240, 228, 0.2)' : 'rgba(10, 18, 26, 0.36)';
          ctx.beginPath();
          ctx.ellipse(ox + shimmer, oy + 24, ob.w * 0.48, 22, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      for (const fighter of bot && bot.hp > 0 ? [player, bot] : [player]) {
        if (
          Math.abs(fighter.x - pool.cx) < pool.rx + 60 &&
          Math.abs(fighter.y - pool.cy) < pool.ry + 75
        ) {
          const shimmer = Math.sin(time * 6 + fighter.y * 0.1) * 3;
          ctx.save();
          ctx.globalAlpha = 0.28;
          ctx.fillStyle = getHeroAccentTint(fighter);
          ctx.beginPath();
          ctx.ellipse(fighter.x + shimmer, fighter.y + 28, 12, 16, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      for (const p of projectiles) {
        if (Math.abs(p.x - pool.cx) < pool.rx + 40 && Math.abs(p.y - pool.cy) < pool.ry + 50) {
          ctx.fillStyle = p.fromPlayer ? 'rgba(59, 240, 228, 0.36)' : 'rgba(255, 71, 105, 0.34)';
          ctx.beginPath();
          ctx.arc(p.x, p.y + 22, p.radius * 1.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      const distPlayer = Math.hypot((player.x - pool.cx) / pool.rx, (player.y - pool.cy) / pool.ry);
      if (distPlayer < 1.12) {
        const rPhase = (time * 1.8) % 1;
        ctx.strokeStyle = `rgba(166, 255, 248, ${(1 - rPhase) * 0.38})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 10, 10 + rPhase * 24, 6 + rPhase * 14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.strokeStyle = 'rgba(166, 255, 248, 0.24)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(pool.cx, pool.cy, pool.rx - 2, pool.ry - 2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private renderGrass(
    ctx: CanvasRenderingContext2D,
    state: RenderFrameState,
    camLeft: number,
    camTop: number
  ): void {
    const { world, time, player, viewW, viewH } = state;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2;

    for (const tuft of world.grass) {
      if (
        tuft.x < camLeft - 30 ||
        tuft.x > camLeft + viewW + 30 ||
        tuft.y < camTop - 30 ||
        tuft.y > camTop + viewH + 30
      ) {
        continue;
      }

      let bend = Math.sin(time * 2.5 + tuft.x * 0.015 + tuft.y * 0.01 + tuft.phase) * 4.5;
      const dx = tuft.x - player.x;
      const dy = tuft.y - player.y;
      const dSq = dx * dx + dy * dy;
      if (dSq < 1200 && dSq > 1) {
        const push = (1 - Math.sqrt(dSq) / 35) * 9;
        bend += dx > 0 ? push : -push;
      }

      ctx.strokeStyle = tuft.tint > 0.5 ? '#35846d' : '#2a6c5f';
      for (let b = 0; b < tuft.blades; b++) {
        const off = (b - 1) * 4;
        const h = tuft.height - (b % 2) * 2;
        ctx.beginPath();
        ctx.moveTo(tuft.x + off, tuft.y);
        ctx.quadraticCurveTo(
          tuft.x + off + bend * 0.5,
          tuft.y - h * 0.55,
          tuft.x + off + bend,
          tuft.y - h
        );
        ctx.stroke();
      }
    }
  }

  private renderZones(ctx: CanvasRenderingContext2D, zones: ZoneEffect[], time: number): void {
    for (const z of zones) {
      if (z.kind === 'thorStrikeCue' && !z.detonated) {
        const prog = 1 - Math.max(0, z.delay / 0.6);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = prog > 0.7 ? '#fef08a' : '#38bdf8';
        ctx.lineWidth = 3;
        ctx.setLineDash([10, 5]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, time * 2.4, time * 2.4 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * prog, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (z.kind === 'thorStrikeCue' && z.detonated) {
        const detProg = 1 - Math.max(0, z.life / Math.max(0.001, z.maxLife));
        const fade = Math.max(0, 1 - detProg);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 4 * fade + 1;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (0.65 + detProg * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'chopperAura') {
        const fade = Math.min(1, z.life / 0.45);
        const ripple = (time * 0.85) % 1;
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade * 0.72;
        ctx.fillStyle = 'rgba(34, 197, 94, 0.1)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, time * 1.6, time * 1.6 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = fade * (1 - ripple) * 0.6;
        ctx.strokeStyle = '#86efac';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (0.28 + ripple * 0.72), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'thorField') {
        const fade = Math.min(1, z.life / 0.5);
        const ripple = (time * 1.15) % 1;
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade * 0.78;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, -time * 2.1, -time * 2.1 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = fade * (1 - ripple) * 0.7;
        ctx.strokeStyle = '#bae6fd';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (0.35 + ripple * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'narutoVortex') {
        const fade = Math.min(1, z.life / 0.5);
        const ripple = (time * 1.45) % 1;
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade * 0.78;
        ctx.fillStyle = 'rgba(249, 115, 22, 0.14)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.88)';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([14, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, time * 3.2, time * 3.2 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.globalAlpha = fade * (1 - ripple) * 0.68;
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (1 - ripple * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'doraemonTrap') {
        const armed = z.detonated;
        const fade = armed ? Math.min(1, z.life / 0.4) : 1;
        const halfSpan = z.radius * 0.88;
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.rotate(z.facingAngle ?? 0);
        ctx.globalAlpha = fade * (armed ? 0.92 : 0.72);
        ctx.strokeStyle = armed ? '#38bdf8' : '#fde047';
        ctx.lineWidth = armed ? 5.5 : 2.5;
        if (!armed) ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.moveTo(-halfSpan, 0);
        ctx.lineTo(halfSpan, 0);
        ctx.stroke();
        ctx.setLineDash([]);
        if (armed) {
          ctx.strokeStyle = '#e0f2fe';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(-halfSpan, 0);
          for (let s = 1; s < 10; s++) {
            const lx = -halfSpan + (s / 10) * (halfSpan * 2);
            const ly = Math.sin(time * 28 + s * 2.1 + z.id) * 6;
            ctx.lineTo(lx, ly);
          }
          ctx.lineTo(halfSpan, 0);
          ctx.stroke();
        }
        ctx.fillStyle = armed ? '#7dd3fc' : '#fef08a';
        for (const ex of [-halfSpan, halfSpan]) {
          ctx.beginPath();
          ctx.arc(ex, 0, armed ? 7 : 5, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      } else if (z.kind === 'doraemonSpaceCue') {
        const prog = 1 - Math.max(0, z.life / Math.max(0.001, z.maxLife));
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.fillStyle = 'rgba(99, 102, 241, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#818cf8';
        ctx.lineWidth = 2.4;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, -time * 2.5, -time * 2.5 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (1 - prog * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'doraemonPortal') {
        const fade = Math.min(1, z.life / 0.45);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade * 0.85;
        ctx.fillStyle = 'rgba(232, 121, 249, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * 0.68, time * 2, time * 2 + Math.PI * 1.4);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'sasukeSusanooRing') {
        const fade = Math.max(0, z.life / Math.max(0.001, z.maxLife));
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#f472b6';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'sasukeIndraCue' && !z.detonated) {
        const prog = 1 - Math.max(0, z.delay / 0.45);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.fillStyle = 'rgba(147, 51, 234, 0.16)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a855f7';
        ctx.lineWidth = 2.6;
        ctx.setLineDash([12, 6]);
        ctx.beginPath();
        ctx.arc(0, 0, z.radius, -time * 2.8, -time * 2.8 + Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(192, 132, 252, 0.25)';
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * prog, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (z.kind === 'sasukeIndraCue' && z.detonated) {
        const detProg = 1 - Math.max(0, z.life / Math.max(0.001, z.maxLife));
        const fade = Math.max(0, 1 - detProg);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade;
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 4 * fade + 1;
        ctx.beginPath();
        ctx.arc(0, 0, z.radius * (0.7 + detProg * 0.55), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (z.kind === 'sasukeDecoy') {
        const ratio = Math.max(0, Math.min(1, z.life / Math.max(0.001, z.maxLife)));
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.65)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 2, 24, 0, Math.PI * 2);
        ctx.stroke();
        const barW = 46;
        ctx.fillStyle = 'rgba(8, 12, 20, 0.86)';
        ctx.fillRect(-barW * 0.5 - 1, -46, barW + 2, 7);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-barW * 0.5, -45, barW * ratio, 5);
        ctx.restore();
      } else if (z.kind === 'kakashiKamui') {
        const fade = Math.min(1, z.life / 0.35);
        ctx.save();
        ctx.translate(z.x, z.y);
        if (z.delay > 0) {
          const prog = 1 - Math.max(0, z.delay / 0.25);
          ctx.fillStyle = 'rgba(79, 70, 229, 0.14)';
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 2.4;
          ctx.setLineDash([10, 6]);
          ctx.beginPath();
          ctx.arc(0, 0, z.radius * (1 - prog * 0.2), time * 3, time * 3 + Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else {
          ctx.globalAlpha = fade * 0.85;
          ctx.fillStyle = 'rgba(79, 70, 229, 0.22)';
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#818cf8';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius, 0, Math.PI * 2);
          ctx.stroke();
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.arc(0, 0, z.radius * 0.65, -time * 2.5, -time * 2.5 + Math.PI * 1.35);
          ctx.stroke();
        }
        ctx.restore();
      } else if (z.kind === 'kakashiWood') {
        const fade = Math.min(1, z.life / 0.35);
        ctx.save();
        ctx.translate(z.x, z.y);
        ctx.globalAlpha = fade;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 8, 16, 6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#78492a';
        ctx.strokeStyle = '#3e2313';
        ctx.lineWidth = 1.8;
        ctx.fillRect(-10, -14, 20, 22);
        ctx.strokeRect(-10, -14, 20, 22);
        ctx.fillStyle = '#d6b48c';
        ctx.beginPath();
        ctx.ellipse(0, -14, 10, 4.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-10, -5, 20, 4);
        ctx.restore();
      }
    }
  }

  private renderEnemyTelegraphs(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
    for (const enemy of state.enemies) {
      if (enemy.aiState !== 'windup') continue;
      if (enemy.kind === 'slime') {
        const prog = 1 - Math.min(1, enemy.stateTimer / 0.36);
        ctx.save();
        ctx.strokeStyle = `rgba(124, 242, 91, ${0.45 + prog * 0.5})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(enemy.x, enemy.y + 4, 20 + prog * 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (enemy.kind === 'skeleton') {
        const prog = 1 - Math.min(1, enemy.stateTimer / 0.44);
        ctx.save();
        ctx.translate(enemy.x, enemy.y);
        ctx.rotate(enemy.aimAngle);
        ctx.fillStyle = `rgba(255, 71, 105, ${0.16 + prog * 0.26})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, 62, -Math.PI * 0.36, Math.PI * 0.36);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(255, 110, 130, ${0.55 + prog * 0.4})`;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      } else if (enemy.kind === 'acolyte') {
        const prog = 1 - Math.min(1, enemy.stateTimer / 0.56);
        ctx.save();
        ctx.strokeStyle = `rgba(255, 71, 105, ${0.3 + prog * 0.6})`;
        ctx.lineWidth = 1.5 + prog * 1.5;
        ctx.setLineDash([7, 5]);
        ctx.beginPath();
        ctx.moveTo(enemy.x, enemy.y - 6);
        ctx.lineTo(
          enemy.x + Math.cos(enemy.aimAngle) * 290,
          enemy.y - 6 + Math.sin(enemy.aimAngle) * 290
        );
        ctx.stroke();
        ctx.restore();
      }
    }
  }

  private renderYSortedEntities(
    ctx: CanvasRenderingContext2D,
    state: RenderFrameState,
    camLeft: number,
    camTop: number
  ): void {
    const items: Array<{ y: number; draw: () => void }> = [];
    const { world, player, bot, enemies, chests, viewW, viewH, time } = state;

    for (const ob of world.obstacles) {
      if (
        ob.x + ob.w < camLeft - 90 ||
        ob.x > camLeft + viewW + 90 ||
        ob.y + ob.h < camTop - 90 ||
        ob.y > camTop + viewH + 110
      ) {
        continue;
      }
      items.push({
        y: ob.y + ob.h,
        draw: () => this.drawObstacle(ctx, ob, time),
      });
    }

    for (const br of world.braziers) {
      items.push({
        y: br.y + 10,
        draw: () => this.drawBrazier(ctx, br.x, br.y, br.phase, time),
      });
    }

    for (const ch of chests) {
      items.push({
        y: ch.y + 12,
        draw: () => this.drawChest(ctx, ch, time),
      });
    }

    for (const en of enemies) {
      items.push({
        y: en.y + en.radius,
        draw: () => this.drawEnemy(ctx, en, time),
      });
    }

    const isPvpDuel = Boolean(bot);
    items.push({
      y: player.y + player.radius,
      draw: () => this.drawPlayer(ctx, player, time, isPvpDuel),
    });

    if (bot && bot.hp > 0) {
      items.push({
        y: bot.y + bot.radius,
        draw: () => this.drawPlayer(ctx, bot, time, true),
      });
    }

    items.sort((a, b) => a.y - b.y);
    for (const item of items) {
      item.draw();
    }
  }

  private drawObstacle(ctx: CanvasRenderingContext2D, ob: Obstacle, time: number): void {
    ctx.fillStyle = 'rgba(5, 9, 14, 0.48)';
    ctx.beginPath();
    ctx.ellipse(ob.x + ob.w * 0.5, ob.y + ob.h + 4, ob.w * 0.54, 10, 0, 0, Math.PI * 2);
    ctx.fill();

    if (ob.kind === 'wall') {
      ctx.fillStyle = '#283646';
      ctx.fillRect(ob.x, ob.y - 26, ob.w, ob.h + 26);
      ctx.fillStyle = '#405368';
      ctx.fillRect(ob.x, ob.y - 26, ob.w, 16);
      ctx.fillStyle = '#2e6656';
      ctx.fillRect(ob.x + 12, ob.y - 22, 24, 6);
      ctx.fillRect(ob.x + ob.w - 36, ob.y - 10, 18, 8);
      ctx.strokeStyle = '#121922';
      ctx.lineWidth = 2;
      ctx.strokeRect(ob.x, ob.y - 26, ob.w, ob.h + 26);
    } else if (ob.kind === 'pillar') {
      ctx.fillStyle = '#2b3a4a';
      ctx.fillRect(ob.x, ob.y - 38, ob.w, ob.h + 38);
      ctx.fillStyle = '#4c6278';
      ctx.fillRect(ob.x - 3, ob.y - 42, ob.w + 6, 12);
      ctx.fillStyle = '#2e6656';
      ctx.fillRect(ob.x + 4, ob.y + 4, 14, 10);
      ctx.strokeStyle = '#111720';
      ctx.lineWidth = 2;
      ctx.strokeRect(ob.x, ob.y - 38, ob.w, ob.h + 38);
    } else if (ob.kind === 'obelisk') {
      const cx = ob.x + ob.w * 0.5;
      ctx.fillStyle = '#243140';
      ctx.beginPath();
      ctx.moveTo(ob.x, ob.y + ob.h);
      ctx.lineTo(ob.x + 5, ob.y - 42);
      ctx.lineTo(cx, ob.y - 58);
      ctx.lineTo(ob.x + ob.w - 5, ob.y - 42);
      ctx.lineTo(ob.x + ob.w, ob.y + ob.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#101720';
      ctx.lineWidth = 2;
      ctx.stroke();

      const glow = 0.65 + 0.3 * Math.sin(time * 3 + ob.x);
      ctx.fillStyle = `rgba(59, 240, 228, ${glow})`;
      ctx.fillRect(cx - 2, ob.y - 34, 4, 24);
      ctx.fillRect(cx - 7, ob.y - 24, 14, 3);
    } else {
      const cx = ob.x + ob.w * 0.5;
      const sway = Math.sin(time * 1.4 + ob.x * 0.02) * 2.5;
      ctx.fillStyle = '#332620';
      ctx.fillRect(cx - 8, ob.y - 8, 16, ob.h + 6);
      ctx.fillStyle = '#4c3a30';
      ctx.fillRect(cx - 5, ob.y - 6, 5, ob.h + 2);
      ctx.fillStyle = '#143030';
      ctx.beginPath();
      ctx.arc(cx + sway, ob.y - 22, 40, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#204e48';
      ctx.beginPath();
      ctx.arc(cx - 12 + sway, ob.y - 26, 26, 0, Math.PI * 2);
      ctx.arc(cx + 14 + sway, ob.y - 20, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#317265';
      ctx.beginPath();
      ctx.arc(cx - 4 + sway, ob.y - 36, 20, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawBrazier(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    phase: number,
    time: number
  ): void {
    ctx.fillStyle = 'rgba(5, 9, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 16, 7, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2f3d4d';
    ctx.fillRect(x - 11, y - 10, 22, 16);
    ctx.fillStyle = '#53677c';
    ctx.fillRect(x - 13, y - 13, 26, 5);

    const f1 = Math.sin(time * 11 + phase) * 2.5;
    const f2 = Math.cos(time * 15 + phase) * 2;
    ctx.fillStyle = '#ff6d2e';
    ctx.beginPath();
    ctx.moveTo(x - 8, y - 13);
    ctx.quadraticCurveTo(x + f1, y - 34, x + 8, y - 13);
    ctx.fill();

    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x - 4, y - 13);
    ctx.quadraticCurveTo(x + f2, y - 27, x + 4, y - 13);
    ctx.fill();
  }

  private drawChest(ctx: CanvasRenderingContext2D, chest: Chest, time: number): void {
    ctx.save();
    ctx.translate(chest.x, chest.y);

    ctx.fillStyle = 'rgba(5, 8, 14, 0.5)';
    ctx.beginPath();
    ctx.ellipse(0, 10, 19, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    if (!chest.opened) {
      const pulse = 0.4 + 0.3 * Math.sin(time * 4 + chest.x);
      ctx.strokeStyle =
        chest.reward === 'sword'
          ? `rgba(59, 240, 228, ${pulse})`
          : `rgba(255, 209, 102, ${pulse})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 8, 22, 10, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = '#684326';
    ctx.fillRect(-14, -8, 28, 18);
    ctx.strokeStyle = '#1b110a';
    ctx.lineWidth = 2;
    ctx.strokeRect(-14, -8, 28, 18);

    ctx.fillStyle = chest.reward === 'sword' ? '#3bf0e4' : '#f4b942';
    ctx.fillRect(-14, -2, 28, 3);
    ctx.fillRect(-3, -4, 6, 7);

    if (chest.opened) {
      ctx.fillStyle = '#332013';
      ctx.fillRect(-14, -18, 28, 10);
      ctx.fillStyle = 'rgba(255, 232, 130, 0.5)';
      ctx.fillRect(-10, -8, 20, 4);
    } else {
      ctx.fillStyle = '#835731';
      ctx.fillRect(-15, -14, 30, 8);
      ctx.strokeRect(-15, -14, 30, 8);
    }
    ctx.restore();
  }

  private drawPlayerSilhouette(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    angle: number,
    alpha: number,
    tint: string
  ): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(x, y);
    ctx.fillStyle = tint;
    ctx.beginPath();
    ctx.ellipse(0, -4, 11, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 2, -16, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  private drawPlayer(
    ctx: CanvasRenderingContext2D,
    player: Player,
    time: number,
    showTeamRing = false
  ): void {
    ctx.save();
    ctx.translate(player.x, player.y);

    if (showTeamRing) {
      ctx.strokeStyle = player.isBot
        ? 'rgba(255, 71, 105, 0.72)'
        : 'rgba(59, 240, 228, 0.58)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 10, player.radius + 6, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Status ground rings for tank skills
    if (player.shield > 0) {
      ctx.strokeStyle =
        player.shieldSource === 'pandaQ'
          ? 'rgba(56, 189, 248, 0.85)'
          : player.shieldSource === 'luffyR'
            ? 'rgba(239, 68, 68, 0.88)'
            : 'rgba(226, 232, 240, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.parryTimer > 0) {
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 11, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.oniMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 9, -time * 3, -time * 3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (player.thorMarkStacks > 0) {
      for (let s = 0; s < player.thorMarkStacks; s++) {
        const a = time * 4 + s * Math.PI;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (player.radius + 8), Math.sin(a) * (player.radius + 8), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (player.narutoEMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 9, time * 3.5, time * 3.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (player.narutoCloneStacks > 0) {
      for (let s = 0; s < player.narutoCloneStacks; s++) {
        const a = -time * 4.5 + (s * Math.PI * 2) / Math.max(3, player.narutoCloneStacks);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (player.radius + 9), Math.sin(a) * (player.radius + 9), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (player.doraemonEMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 9, time * 3.5, time * 3.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (player.doraemonSpaceMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 12, -time * 4, -time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (player.doraemonFlightTimer > 0 || player.doraemonPortalTimer > 0) {
      ctx.strokeStyle = player.doraemonPortalTimer > 0 ? '#e879f9' : '#38bdf8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.luffyChannelTimer > 0) {
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.sasukeSusanooTimer > 0 || player.sasukeCounterStanceTimer > 0) {
      ctx.strokeStyle = player.sasukeSusanooTimer > 0 ? '#a855f7' : '#818cf8';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 10, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.sasukeCounterMarkTimer > 0 || player.sasukeEMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 12, -time * 4, -time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (player.amaterasuTimer > 0) {
      ctx.strokeStyle = 'rgba(147, 51, 234, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (player.sasukeWardCount > 0) {
      for (let s = 0; s < player.sasukeWardCount; s++) {
        const a = time * 4.5 + (s * Math.PI * 2) / Math.max(3, player.sasukeWardCount);
        ctx.fillStyle = '#c084fc';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (player.radius + 10), Math.sin(a) * (player.radius + 10), 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (player.rootTimer > 0) {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.92)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 3, player.radius + 7, 0, Math.PI * 2);
      ctx.stroke();
    }

    const drawOverheadFighterStatus = () => {
      if (player.stunTimer > 0) {
        ctx.strokeStyle = '#ffd166';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -34, 13, 4.5, time * 8, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (player.silenceTimer > 0) {
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, -42, 11, 4, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (player.isBot && player.hp > 0) {
        const barW = 46;
        const hpRatio = Math.max(0, Math.min(1, player.hp / player.maxHp));
        const shieldRatio = Math.max(0, Math.min(1, player.shield / player.maxHp));
        ctx.fillStyle = 'rgba(8, 12, 20, 0.86)';
        ctx.fillRect(-barW * 0.5 - 1, -46, barW + 2, 7);
        ctx.fillStyle = '#ff4769';
        ctx.fillRect(-barW * 0.5, -45, barW * hpRatio, 5);
        if (shieldRatio > 0) {
          ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
          ctx.fillRect(-barW * 0.5 + barW * (1 - shieldRatio), -45, barW * shieldRatio, 5);
        }
        ctx.font = "700 10px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fda4af';
        ctx.fillText('BOT', 0, -50);
      }
    };

    drawHumanoidHero(ctx, player, time, (url) => this.tankAssets.getImage(url));
    if (player.kakashiStealthTimer > 0 || player.sasukeStealthTimer > 0) {
      ctx.strokeStyle =
        player.sasukeStealthTimer > 0 ? 'rgba(168, 85, 247, 0.78)' : 'rgba(56, 189, 248, 0.78)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, player.radius + 8, time * 4, time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    drawOverheadFighterStatus();
    ctx.restore();
    return;
  }

  private drawEnemy(ctx: CanvasRenderingContext2D, enemy: Enemy, time: number): void {
    ctx.save();
    ctx.translate(enemy.x, enemy.y);

    if (enemy.aiState === 'ko') {
      const alpha = Math.max(0, enemy.koTimer / 0.35);
      ctx.globalAlpha = alpha;
      ctx.scale(1 + (1 - alpha) * 0.4, alpha);
    }

    if (enemy.oniMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(244, 63, 94, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, enemy.radius + 7, -time * 3, -time * 3 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (enemy.thorMarkStacks > 0) {
      for (let s = 0; s < enemy.thorMarkStacks; s++) {
        const a = time * 4 + s * Math.PI;
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (enemy.radius + 7), Math.sin(a) * (enemy.radius + 7), 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (enemy.narutoEMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, enemy.radius + 7, time * 3.5, time * 3.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (enemy.narutoCloneStacks > 0) {
      for (let s = 0; s < enemy.narutoCloneStacks; s++) {
        const a = -time * 4.5 + (s * Math.PI * 2) / Math.max(3, enemy.narutoCloneStacks);
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (enemy.radius + 8), Math.sin(a) * (enemy.radius + 8), 3.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (enemy.doraemonEMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, enemy.radius + 8, time * 3.5, time * 3.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (enemy.doraemonSpaceMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, enemy.radius + 11, -time * 4, -time * 4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (enemy.sasukeEMarkTimer > 0) {
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.95)';
      ctx.lineWidth = 2.2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(0, 2, enemy.radius + 9, time * 3.8, time * 3.8 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    if (enemy.amaterasuTimer > 0) {
      ctx.strokeStyle = 'rgba(147, 51, 234, 0.95)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, enemy.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(4, 7, 12, 0.52)';
    ctx.beginPath();
    ctx.ellipse(0, 11, enemy.radius * 0.9, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const flash = enemy.hitFlashTimer > 0;
    ctx.scale(enemy.squashX, enemy.squashY);

    if (enemy.kind === 'slime') {
      const pulse = Math.sin(time * 6 + enemy.id) * 1.4;
      ctx.fillStyle = flash
        ? '#ffffff'
        : enemy.slowTimer > 0
          ? 'rgba(105, 215, 255, 0.9)'
          : 'rgba(95, 240, 112, 0.9)';
      ctx.beginPath();
      ctx.arc(0, -2, enemy.radius + pulse * 0.5, Math.PI, 0);
      ctx.quadraticCurveTo(enemy.radius + 2, 10, 0, 10);
      ctx.quadraticCurveTo(-enemy.radius - 2, 10, -enemy.radius, -2);
      ctx.fill();
      ctx.strokeStyle = flash ? '#ffffff' : '#266b38';
      ctx.lineWidth = 2;
      ctx.stroke();

      if (!flash) {
        ctx.fillStyle = '#dcff88';
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0c1c12';
        ctx.fillRect(-6, -3, 3, 4);
        ctx.fillRect(3, -3, 3, 4);
      }
    } else if (enemy.kind === 'skeleton') {
      const bob = Math.sin(enemy.walkDist * 0.16) * 2;
      ctx.fillStyle = flash ? '#ffffff' : enemy.slowTimer > 0 ? '#bae6fd' : '#d5dee8';
      ctx.fillRect(-9, -8 + bob, 18, 17);
      ctx.strokeStyle = '#18202c';
      ctx.lineWidth = 2;
      ctx.strokeRect(-9, -8 + bob, 18, 17);
      if (!flash) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(-6, -3 + bob, 12, 2);
        ctx.fillRect(-6, 2 + bob, 12, 2);
      }
      ctx.fillStyle = flash ? '#ffffff' : '#e8eef5';
      ctx.beginPath();
      ctx.arc(0, -15 + bob, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      if (!flash) {
        ctx.fillStyle = enemy.aiState === 'windup' ? '#ff3b5c' : '#ff6b81';
        ctx.fillRect(-4, -17 + bob, 3, 3);
        ctx.fillRect(1, -17 + bob, 3, 3);
      }
      ctx.save();
      ctx.translate(Math.cos(enemy.aimAngle) * 10, Math.sin(enemy.aimAngle) * 8 - 2 + bob);
      ctx.rotate(enemy.aimAngle + (enemy.aiState === 'windup' ? -0.9 : 0.3));
      ctx.fillStyle = flash ? '#ffffff' : '#9fb0c4';
      ctx.fillRect(0, -2, 18, 4);
      ctx.restore();
    } else {
      const hover = Math.sin(time * 4 + enemy.id) * 3;
      ctx.fillStyle = flash ? '#ffffff' : enemy.slowTimer > 0 ? '#3b4a7a' : '#422754';
      ctx.beginPath();
      ctx.moveTo(0, -22 + hover);
      ctx.lineTo(12, 9 + hover);
      ctx.lineTo(-12, 9 + hover);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#160c20';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = flash ? '#ffffff' : '#2a163b';
      ctx.beginPath();
      ctx.arc(0, -15 + hover, 8, 0, Math.PI * 2);
      ctx.fill();
      if (!flash) {
        ctx.fillStyle = '#ff4769';
        ctx.fillRect(-3.5, -16 + hover, 2.5, 2.5);
        ctx.fillRect(1, -16 + hover, 2.5, 2.5);
        const orbX = Math.cos(enemy.aimAngle) * 14;
        const orbY = Math.sin(enemy.aimAngle) * 10 - 6 + hover;
        ctx.fillStyle = enemy.aiState === 'windup' ? '#ff4769' : '#c084fc';
        ctx.beginPath();
        ctx.arc(orbX, orbY, enemy.aiState === 'windup' ? 5.5 : 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (enemy.rootTimer > 0 && enemy.aiState !== 'ko') {
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.92)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 4, enemy.radius + 6, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (enemy.stunTimer > 0 && enemy.aiState !== 'ko') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -26, 12, 4, time * 8, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (enemy.silenceTimer > 0 && enemy.aiState !== 'ko') {
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -34, 10, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (enemy.hp < enemy.maxHp && enemy.aiState !== 'ko') {
      const ratio = Math.max(0, enemy.hp / enemy.maxHp);
      ctx.fillStyle = 'rgba(10, 14, 22, 0.8)';
      ctx.fillRect(-16, -32, 32, 5);
      ctx.fillStyle = enemy.kind === 'slime' ? '#7cf25b' : '#ff4769';
      ctx.fillRect(-15, -31, 30 * ratio, 3);
    }

    ctx.restore();
  }

  private renderSlashes(ctx: CanvasRenderingContext2D, slashes: SlashEffect[]): void {
    for (const s of slashes) {
      const t = s.life / s.maxLife;
      const progress = 1 - t;
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = Math.min(1, t * 1.4);

      const isFinisher = s.comboStep === 3;
      const outerColor = s.color ?? (isFinisher || s.swordLevel > 1 ? '#ffd166' : '#3bf0e4');
      const innerColor = '#ffffff';
      const r = s.radius * (0.9 + progress * 0.14);

      ctx.strokeStyle = outerColor;
      ctx.lineWidth = (isFinisher ? 13 : 9) * t;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, r, -s.arc * 0.5, s.arc * 0.5);
      ctx.stroke();

      ctx.strokeStyle = innerColor;
      ctx.lineWidth = (isFinisher ? 5 : 3.5) * t;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.02, -s.arc * 0.42, s.arc * 0.42);
      ctx.stroke();

      ctx.restore();
    }
  }

  private renderProjectiles(
    ctx: CanvasRenderingContext2D,
    projectiles: Projectile[],
    time: number
  ): void {
    for (const p of projectiles) {
      let url = p.bulletUrl;
      let cols = p.bulletCols ?? 1;
      const frameW = p.bulletFrameWidth;
      const frameH = p.bulletFrameHeight;
      let rw = p.bulletRenderWidth ?? p.radius * 2.4;
      let rh = p.bulletRenderHeight ?? p.radius * 2.4;

      if (p.zoroSkin && p.tankId === '10000077') {
        const skin = ZORO_SKINS[p.zoroSkin];
        if (p.isZoroBasic) {
          url = skin.bullet1Url;
          cols = skin.bullet1Cols;
          rw = 22;
          rh = 36;
        } else if (p.trueDmgMissingPct) {
          url = skin.bullet2Url;
          cols = skin.bullet2Cols;
          rw = 177;
          rh = 156;
        } else {
          url = skin.bullet3Url;
          cols = skin.bullet3Cols;
          rw = 144;
          rh = 116;
        }
      }

      if (url) {
        const img = this.tankAssets.getImage(url);
        if (img) {
          const safeCols = Math.max(1, cols);
          const fps = p.bulletFps ?? 24;
          const frameIdx = Math.floor(p.elapsed * fps) % safeCols;
          const sw = frameW ?? img.naturalWidth / safeCols;
          const sh = frameH ?? img.naturalHeight;
          const sx = frameIdx * sw;
          const angle = Math.atan2(p.vy, p.vx) + Math.PI / 2;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          if (p.isNarutoEnhanced) {
            ctx.globalCompositeOperation = 'lighter';
          }
          ctx.drawImage(img, sx, 0, sw, sh, -rw * 0.5, -rh * 0.5, rw, rh);
          ctx.restore();
          continue;
        }
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, p.radius * 0.75, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(time * 8 + p.id);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(-p.radius, -p.radius, p.radius * 2, p.radius * 2);
      ctx.restore();
    }
  }

  private renderSpriteEffects(ctx: CanvasRenderingContext2D, effects: SpriteEffect[]): void {
    for (const fx of effects) {
      const def = resolveTankAnim(fx.anim, fx.tankId);
      if (!def || def.frames.length === 0) continue;

      const rawIdx = Math.floor(fx.elapsed * def.fps);
      const idx = fx.loop
        ? rawIdx % def.frames.length
        : Math.min(def.frames.length - 1, Math.max(0, rawIdx));
      const frame = def.frames[idx];
      if (!frame || frame.empty) continue;

      const img = this.tankAssets.getImage(frame.atlasUrl);
      if (!img) continue;

      ctx.save();
      ctx.translate(fx.x, fx.y);
      if (
        (fx.tankId === '10000039' &&
          (fx.anim === 'si_leishenr' || fx.anim === 'normal_bullet_blow02' || fx.anim === 'slow01')) ||
        (fx.tankId === '10000072' &&
          (fx.anim === 'si_tianqi01_blow' ||
            fx.anim === 'skill_tianqi01' ||
            fx.anim === 'skill_tianqi02' ||
            fx.anim === 'skill_tianqi03' ||
            fx.anim === 'tianqi02_blow' ||
            fx.anim === 'slow01')) ||
        (fx.tankId === '10000029' &&
          (fx.anim === 'skill_xiaolimao01' ||
            fx.anim === 'skill_xiaolimao02' ||
            fx.anim === 'buff_xiaolimao01' ||
            fx.anim === 'normal_bullet_blow02' ||
            fx.anim === 'slow01')) ||
        (fx.tankId === '10000044' &&
          (fx.anim === 'si_xuanwo_k01' ||
            fx.anim === 'buff_xuanwo_b01' ||
            fx.anim === 'buff_xuanwo_r01' ||
            fx.anim === 'xuanwo_buff' ||
            fx.anim === 'yingfenshenjiansu' ||
            fx.anim === 'buff_speed' ||
            fx.anim === 'slow01' ||
            fx.anim === 'skill_xuanwo_k01' ||
            fx.anim === 'skill_xuanwo_r01' ||
            fx.anim === 'normal_bullet_blow')) ||
        (fx.tankId === '10000055' && fx.anim !== 'fxstart_tishenshu') ||
        (fx.tankId === '10000080' && fx.anim !== 'si_lanpangzi01')
      ) {
        ctx.globalCompositeOperation = 'lighter';
      }
      if (DIRECTIONAL_ANIMS.has(fx.anim)) {
        ctx.rotate(fx.angle + Math.PI / 2);
      }
      const isNineTailsTail = fx.tankId === '10000044' && fx.anim === 'buff_xuanwo_b01';
      ctx.drawImage(
        img,
        frame.sx,
        frame.sy,
        frame.w,
        frame.h,
        frame.offsetX * fx.scale,
        isNineTailsTail ? -24 * fx.scale : frame.offsetY * fx.scale,
        frame.w * fx.scale,
        frame.h * fx.scale
      );
      ctx.restore();
    }
  }

  private renderParticles(
    ctx: CanvasRenderingContext2D,
    particles: Particle[],
    glowOnly: boolean
  ): void {
    ctx.save();
    if (glowOnly) {
      ctx.globalCompositeOperation = 'lighter';
    }
    for (const pt of particles) {
      if (!pt.active || pt.glow !== glowOnly) continue;
      const ratio = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = pt.alpha * ratio;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + ratio * 0.6), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderDynamicLighting(
    ctx: CanvasRenderingContext2D,
    state: RenderFrameState,
    camLeft: number,
    camTop: number
  ): void {
    const { viewW, viewH, world, player, bot, enemies, projectiles, zones, time } = state;
    const scale = 0.25;
    const lw = Math.max(1, Math.floor(viewW * scale));
    const lh = Math.max(1, Math.floor(viewH * scale));
    if (this.lightCanvas.width !== lw || this.lightCanvas.height !== lh) {
      this.lightCanvas.width = lw;
      this.lightCanvas.height = lh;
    }

    const lctx = this.lightCtx;
    lctx.save();
    lctx.globalCompositeOperation = 'source-over';
    lctx.clearRect(0, 0, lw, lh);
    lctx.fillStyle = 'rgba(8, 12, 24, 0.58)';
    lctx.fillRect(0, 0, lw, lh);

    lctx.globalCompositeOperation = 'destination-out';

    const punchLight = (wx: number, wy: number, radius: number) => {
      const sx = (wx - camLeft) * scale;
      const sy = (wy - camTop) * scale;
      const r = radius * scale;
      if (sx + r < 0 || sx - r > lw || sy + r < 0 || sy - r > lh) return;
      lctx.drawImage(this.cutoutSprite, sx - r, sy - r, r * 2, r * 2);
    };

    punchLight(player.x, player.y - 6, 240 + Math.sin(time * 12) * 8);
    if (bot && bot.hp > 0) {
      punchLight(bot.x, bot.y - 6, 175 + Math.sin(time * 10) * 6);
    }

    for (const br of world.braziers) {
      punchLight(br.x, br.y - 14, br.radius + Math.sin(time * 9 + br.phase) * 9);
    }

    for (const ob of world.obstacles) {
      if (ob.kind === 'obelisk') {
        punchLight(ob.x + ob.w * 0.5, ob.y - 14, 130);
      }
    }

    for (const en of enemies) {
      if ((en.kind === 'slime' || en.kind === 'acolyte') && en.aiState !== 'ko') {
        punchLight(en.x, en.y, 70);
      }
    }

    for (const p of projectiles) {
      punchLight(p.x, p.y, 92);
    }

    for (const z of zones) {
      punchLight(z.x, z.y, z.radius * 1.15);
    }

    lctx.restore();
    ctx.drawImage(this.lightCanvas, 0, 0, viewW, viewH);
  }

  private renderColoredLightHalos(ctx: CanvasRenderingContext2D, state: RenderFrameState): void {
    const { world, player, bot, enemies, projectiles, time } = state;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    const blitHalo = (sprite: HTMLCanvasElement, wx: number, wy: number, radius: number) => {
      ctx.drawImage(sprite, wx - radius, wy - radius, radius * 2, radius * 2);
    };

    blitHalo(this.warmGlowSprite, player.x, player.y - 6, 155 + Math.sin(time * 12) * 6);
    if (bot && bot.hp > 0) {
      blitHalo(this.crimsonGlowSprite, bot.x, bot.y - 6, 115 + Math.sin(time * 10) * 5);
    }
    for (const br of world.braziers) {
      blitHalo(this.warmGlowSprite, br.x, br.y - 16, 128 + Math.sin(time * 9 + br.phase) * 7);
    }
    for (const ob of world.obstacles) {
      if (ob.kind === 'obelisk') {
        blitHalo(this.cyanGlowSprite, ob.x + ob.w * 0.5, ob.y - 18, 92);
      }
    }
    for (const en of enemies) {
      if (en.aiState === 'ko') continue;
      if (en.kind === 'slime') {
        blitHalo(this.emeraldGlowSprite, en.x, en.y, 52);
      } else if (en.kind === 'acolyte') {
        blitHalo(this.crimsonGlowSprite, en.x, en.y - 4, 52);
      }
    }
    for (const p of projectiles) {
      blitHalo(p.fromPlayer ? this.cyanGlowSprite : this.crimsonGlowSprite, p.x, p.y, 62);
    }
    ctx.restore();
  }

  private renderFireflies(
    ctx: CanvasRenderingContext2D,
    state: RenderFrameState,
    camLeft: number,
    camTop: number
  ): void {
    const { world, time, viewW, viewH } = state;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const ff of world.fireflies) {
      if (
        ff.x < camLeft - 20 ||
        ff.x > camLeft + viewW + 20 ||
        ff.y < camTop - 20 ||
        ff.y > camTop + viewH + 20
      ) {
        continue;
      }
      const blink = 0.35 + 0.65 * Math.max(0, Math.sin(time * 2.6 + ff.phase));
      ctx.globalAlpha = blink * 0.5;
      ctx.fillStyle = ff.color;
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = blink * 0.95;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ff.x, ff.y, 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderFloatingTexts(ctx: CanvasRenderingContext2D, texts: FloatingText[]): void {
    ctx.save();
    ctx.textAlign = 'center';
    for (const ft of texts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.5);
      ctx.globalAlpha = alpha;
      const fontSize = Math.round(15 * ft.scale);
      ctx.font = `700 ${fontSize}px ui-monospace, 'Cascadia Mono', monospace`;
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#090d14';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
    }
    ctx.restore();
  }

  private renderAimReticle(
    ctx: CanvasRenderingContext2D,
    wx: number,
    wy: number,
    time: number
  ): void {
    ctx.save();
    ctx.translate(wx, wy);
    ctx.rotate(time * 1.2);
    ctx.strokeStyle = 'rgba(166, 255, 248, 0.72)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3bf0e4';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
