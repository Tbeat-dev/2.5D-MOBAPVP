import * as THREE from 'three';
import {
  getAllTankSpriteUrls,
  getTankSpriteFrameUrl,
  isTankSpriteHero,
  TANK_SPRITE_CONFIG,
  type TankSpriteHeroId,
} from '../game/tankSpriteCatalog';
import { TANK_CATALOG } from '../catalog/tanks/catalog';
import { ZORO_ANIMATIONS, ZORO_SKINS } from '../catalog/zoroCatalog';
import type { EnemyKind, HeroId, ZoroSkinId } from '../game/types';

export const DIRS_8 = [
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
  'north',
  'north-east',
] as const;

export type Dir8 = (typeof DIRS_8)[number];
export type SpriteAnimKey = 'idle' | 'running' | 'attack';

export const ZORO_FRAME_WIDTH = 68;
export const ZORO_FRAME_HEIGHT = 68;
export const ZORO_BOTTOM_MARGIN = 11;
export const ZORO_ANCHOR_Y = ZORO_BOTTOM_MARGIN / ZORO_FRAME_HEIGHT;

const ZORO_CLIP_COUNTS: Record<SpriteAnimKey, number> = {
  idle: 8,
  running: 8,
  attack: 9,
};

/** a = Math.atan2(dz, dx) */
export const angleToDir8 = (a: number): Dir8 =>
  DIRS_8[((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8];

const MAX_FLOAT_TEXT_CACHE = 160;

export interface FloatingTextTextureEntry {
  texture: THREE.CanvasTexture;
  aspect: number;
}

/**
 * Cập nhật 4 đỉnh UV của PlaneGeometry(1, 1) để cắt đúng 1 frame trong atlas/spritesheet.
 * Không tạo mới attribute hay array mỗi frame.
 */
export function setPlaneSubRectUV(
  geometry: THREE.BufferGeometry,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  imgW: number,
  imgH: number,
  flipV = false
): void {
  const uv = geometry.getAttribute('uv');
  if (!(uv instanceof THREE.BufferAttribute) || uv.count < 4 || imgW <= 0 || imgH <= 0) return;

  const padX = sw > 2 ? 0.25 : 0;
  const padY = sh > 2 ? 0.25 : 0;
  const u0 = (sx + padX) / imgW;
  const u1 = (sx + sw - padX) / imgW;
  const vTopRaw = 1 - (sy + padY) / imgH;
  const vBotRaw = 1 - (sy + sh - padY) / imgH;
  const vTop = flipV ? vBotRaw : vTopRaw;
  const vBot = flipV ? vTopRaw : vBotRaw;

  // PlaneGeometry vertex order: 0 = top-left, 1 = top-right, 2 = bottom-left, 3 = bottom-right
  uv.setXY(0, u0, vTop);
  uv.setXY(1, u1, vTop);
  uv.setXY(2, u0, vBot);
  uv.setXY(3, u1, vBot);
  uv.needsUpdate = true;
}

export class SpriteAssetBank {
  private loader = new THREE.TextureLoader();
  private cache = new Map<string, THREE.Texture>();
  private vfxCache = new Map<string, THREE.Texture>();
  private floatingTextCache = new Map<string, FloatingTextTextureEntry>();
  private fallbackTex: THREE.CanvasTexture;
  private contactShadowTex: THREE.CanvasTexture;
  private glowDiscTex: THREE.CanvasTexture;
  private slashArcTex: THREE.CanvasTexture;
  private proceduralTextures = new Map<string, THREE.Texture>();
  private preloadAllPromise: Promise<void> | null = null;
  private disposed = false;

  constructor() {
    this.fallbackTex = this.createFallbackTexture();
    this.contactShadowTex = this.createContactShadowTexture();
    this.glowDiscTex = this.createGlowDiscTexture();
    this.slashArcTex = this.createSlashArcTexture();
  }

  public getFallbackTexture(): THREE.Texture {
    return this.fallbackTex;
  }

  public getContactShadowTexture(): THREE.Texture {
    return this.contactShadowTex;
  }

  public getGlowDiscTexture(): THREE.Texture {
    return this.glowDiscTex;
  }

  public getSlashArcTexture(): THREE.Texture {
    return this.slashArcTex;
  }

  public getAllLoadedTextures(): THREE.Texture[] {
    const out: THREE.Texture[] = [
      this.fallbackTex,
      this.contactShadowTex,
      this.glowDiscTex,
      this.slashArcTex,
    ];
    for (const tex of this.vfxCache.values()) {
      const img = tex.image as HTMLImageElement | undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        out.push(tex);
      }
    }
    for (const tex of this.cache.values()) {
      const img = tex.image as HTMLImageElement | undefined;
      if (img && img.complete && img.naturalWidth > 0) {
        out.push(tex);
      }
    }
    return out;
  }

  public async preloadEssentialSprites(): Promise<void> {
    if (this.disposed) return;
    const essentialUrls: string[] = [];
    for (const dir of DIRS_8) {
      essentialUrls.push(`/zoro/animations/idle/${dir}/frame_000.png`);
      for (const heroId of Object.keys(TANK_SPRITE_CONFIG) as TankSpriteHeroId[]) {
        essentialUrls.push(getTankSpriteFrameUrl(heroId, 'idle', dir, 0));
      }
    }
    const essentialVfxUrls: string[] = [
      ZORO_SKINS['593'].bullet1Url,
      TANK_CATALOG['10000029'].basicBullet.url,
      TANK_CATALOG['10000072'].basicBullet.url,
      TANK_CATALOG['10000003'].basicBullet.url,
      TANK_CATALOG['10000039'].basicBullet.url,
      TANK_CATALOG['10000044'].basicBullet.url,
      TANK_CATALOG['10000080'].basicBullet.url,
      TANK_CATALOG['10000046'].basicBullet.url,
      TANK_CATALOG['10000093'].basicBullet.url,
      ...(TANK_CATALOG['10000093'].skillBullets.e ? [TANK_CATALOG['10000093'].skillBullets.e.url] : []),
      '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/body/lanpangzi03_body.png',
      '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/cannon/lanpangzi03_cannon.png',
    ];

    const tasks: Array<() => Promise<void>> = [
      ...essentialUrls.map((url) => () => this.preloadSinglePixel(url)),
      ...essentialVfxUrls.map((url) => () => this.preloadSingleVfx(url)),
    ];

    const CONCURRENCY = 6;
    let cursor = 0;
    const worker = async () => {
      while (!this.disposed && cursor < tasks.length) {
        const idx = cursor++;
        await tasks[idx]();
      }
    };
    const workers = Math.min(CONCURRENCY, tasks.length);
    await Promise.all(Array.from({ length: workers }, () => worker()));
  }

  public preloadAll(onProgress?: (loaded: number, total: number) => void): Promise<void> {
    if (this.disposed) return Promise.resolve();
    if (this.preloadAllPromise) return this.preloadAllPromise;

    const tasks: Array<() => Promise<void>> = [];
    const seen = new Set<string>();

    const queueVfx = (url: string) => {
      if (!url || seen.has(`v:${url}`) || this.vfxCache.has(url)) return;
      seen.add(`v:${url}`);
      tasks.push(() => this.preloadSingleVfx(url));
    };

    const queuePixel = (url: string) => {
      if (!url || seen.has(`p:${url}`) || this.cache.has(url)) return;
      seen.add(`p:${url}`);
      tasks.push(() => this.preloadSinglePixel(url));
    };

    // 1. ALL VFX bullet sheets & skill atlases FIRST so skill casts never stutter in combat
    for (const skin of Object.values(ZORO_SKINS)) {
      queueVfx(skin.bullet1Url);
      queueVfx(skin.bullet2Url);
      queueVfx(skin.bullet3Url);
    }
    for (const anim of Object.values(ZORO_ANIMATIONS)) {
      queueVfx(anim.atlasUrl);
    }
    for (const entry of Object.values(TANK_CATALOG)) {
      queueVfx(entry.basicBullet.url);
      for (const sb of Object.values(entry.skillBullets)) {
        if (sb) queueVfx(sb.url);
      }
      for (const anim of Object.values(entry.animations)) {
        queueVfx(anim.atlasUrl);
        for (const frame of anim.frames) {
          queueVfx(frame.atlasUrl);
        }
      }
    }
    queueVfx('/tanks/10000080_Doraemon/assets/source/zh_CN/tank/body/lanpangzi03_body.png');
    queueVfx('/tanks/10000080_Doraemon/assets/source/zh_CN/tank/cannon/lanpangzi03_cannon.png');

    // 2. Hero idle 8-dir frames so every playable hero displays immediately
    for (const dir of DIRS_8) {
      for (let i = 0; i < ZORO_CLIP_COUNTS.idle; i++) {
        queuePixel(`/zoro/animations/idle/${dir}/frame_${String(i).padStart(3, '0')}.png`);
      }
      for (const heroId of Object.keys(TANK_SPRITE_CONFIG) as TankSpriteHeroId[]) {
        const cfg = TANK_SPRITE_CONFIG[heroId];
        for (let i = 0; i < cfg.clips.idle.frameCount; i++) {
          queuePixel(getTankSpriteFrameUrl(heroId, 'idle', dir, i));
        }
      }
    }

    // 3. Key first frames of running/attack so transitions never flash invisible
    for (const anim of ['running', 'attack'] as const) {
      for (const dir of DIRS_8) {
        queuePixel(`/zoro/animations/${anim}/${dir}/frame_000.png`);
        for (const heroId of Object.keys(TANK_SPRITE_CONFIG) as TankSpriteHeroId[]) {
          queuePixel(getTankSpriteFrameUrl(heroId, anim, dir, 0));
        }
      }
    }

    // 4. Remaining Zoro running & attack frames
    for (const anim of ['running', 'attack'] as const) {
      const count = ZORO_CLIP_COUNTS[anim];
      for (const dir of DIRS_8) {
        for (let i = 1; i < count; i++) {
          queuePixel(`/zoro/animations/${anim}/${dir}/frame_${String(i).padStart(3, '0')}.png`);
        }
      }
    }

    // 5. Remaining Tank sprite frames (Chopper, Apocalypse, Panda, Thor)
    for (const url of getAllTankSpriteUrls()) {
      queuePixel(url);
    }

    const total = tasks.length;
    if (total === 0) {
      onProgress?.(1, 1);
      this.preloadAllPromise = Promise.resolve();
      return this.preloadAllPromise;
    }

    const CONCURRENCY = 8;
    let cursor = 0;
    let completed = 0;
    const worker = async () => {
      while (!this.disposed && cursor < tasks.length) {
        const idx = cursor++;
        await tasks[idx]();
        completed++;
        if (completed === total || completed % 8 === 0) {
          onProgress?.(completed, total);
        }
      }
    };
    const workers = Math.min(CONCURRENCY, tasks.length);
    this.preloadAllPromise = Promise.all(Array.from({ length: workers }, () => worker())).then(
      () => undefined
    );
    return this.preloadAllPromise;
  }

  private preloadSinglePixel(url: string): Promise<void> {
    if (this.disposed || this.cache.has(url)) return Promise.resolve();
    return new Promise((resolve) => {
      const tex = this.loader.load(
        url,
        (loaded) => {
          if (this.disposed) {
            loaded.dispose();
            resolve();
            return;
          }
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.magFilter = THREE.NearestFilter;
          loaded.minFilter = THREE.NearestFilter;
          loaded.generateMipmaps = false;
          loaded.needsUpdate = true;
          resolve();
        },
        undefined,
        () => resolve()
      );
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      this.cache.set(url, tex);
    });
  }

  private preloadSingleVfx(url: string): Promise<void> {
    if (this.disposed || this.vfxCache.has(url)) return Promise.resolve();
    return new Promise((resolve) => {
      const tex = this.loader.load(
        url,
        (loaded) => {
          if (this.disposed) {
            loaded.dispose();
            resolve();
            return;
          }
          loaded.colorSpace = THREE.SRGBColorSpace;
          loaded.magFilter = THREE.LinearFilter;
          loaded.minFilter = THREE.LinearFilter;
          loaded.wrapS = THREE.ClampToEdgeWrapping;
          loaded.wrapT = THREE.ClampToEdgeWrapping;
          loaded.generateMipmaps = false;
          loaded.needsUpdate = true;
          resolve();
        },
        undefined,
        () => resolve()
      );
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.generateMipmaps = false;
      this.vfxCache.set(url, tex);
    });
  }

  private loadPixelSpriteTexture(url: string): THREE.Texture {
    const existing = this.cache.get(url);
    if (existing) return existing;

    const tex = this.loader.load(url, (loaded) => {
      if (this.disposed) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.magFilter = THREE.NearestFilter;
      loaded.minFilter = THREE.NearestFilter;
      loaded.generateMipmaps = false;
      loaded.needsUpdate = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.cache.set(url, tex);
    return tex;
  }

  private loadVfxTexture(url: string): THREE.Texture {
    const existing = this.vfxCache.get(url);
    if (existing) return existing;

    const tex = this.loader.load(url, (loaded) => {
      if (this.disposed) {
        loaded.dispose();
        return;
      }
      loaded.colorSpace = THREE.SRGBColorSpace;
      loaded.magFilter = THREE.LinearFilter;
      loaded.minFilter = THREE.LinearFilter;
      loaded.wrapS = THREE.ClampToEdgeWrapping;
      loaded.wrapT = THREE.ClampToEdgeWrapping;
      loaded.generateMipmaps = false;
      loaded.needsUpdate = true;
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.generateMipmaps = false;
    this.vfxCache.set(url, tex);
    return tex;
  }

  public getVfxAtlasTexture(url: string): THREE.Texture | null {
    const tex = this.loadVfxTexture(url);
    const img = tex.image as HTMLImageElement | undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      return tex;
    }
    return null;
  }

  /**
   * Doraemon beam sprite sheets (`si_lanpangzi021_beam`, `si_lanpangzi022_beam`) contain
   * a baked SWF bounding-rectangle stroke and outer rectangular glow around each frame.
   * Mask each beam frame once into a clean capsule covering the two end orbs + central arc.
   */
  public getDoraemonCleanBeamTexture(
    atlasUrl: string,
    frames: readonly { sx: number; sy: number; w: number; h: number; empty?: boolean }[]
  ): THREE.Texture | null {
    const cacheKey = `cleanBeam:${atlasUrl}`;
    const cached = this.proceduralTextures.get(cacheKey);
    if (cached) return cached;

    const baseTex = this.getVfxAtlasTexture(atlasUrl);
    if (!baseTex) return null;
    const img = baseTex.image as HTMLImageElement;
    const imgW = img.naturalWidth;
    const imgH = img.naturalHeight;
    if (imgW <= 0 || imgH <= 0) return null;

    const canvas = document.createElement('canvas');
    canvas.width = imgW;
    canvas.height = imgH;
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    ctx.clearRect(0, 0, imgW, imgH);
    ctx.drawImage(img, 0, 0);

    const smoothstep = (edge0: number, edge1: number, x: number): number => {
      const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
      return t * t * (3 - 2 * t);
    };

    for (let fi = 0; fi < frames.length; fi++) {
      const f = frames[fi];
      if (!f || f.empty || f.w <= 0 || f.h <= 0) continue;
      const sx = Math.max(0, Math.floor(f.sx));
      const sy = Math.max(0, Math.floor(f.sy));
      const fw = Math.min(imgW - sx, Math.floor(f.w));
      const fh = Math.min(imgH - sy, Math.floor(f.h));
      if (fw <= 40 || fh <= 40) continue;

      const imgData = ctx.getImageData(sx, sy, fw, fh);
      const data = imgData.data;
      const cy = (fh - 1) * 0.5;
      const cxL = fw < 260 ? 27 : 33;
      const cxR = fw - 1 - cxL;

      for (let py = 0; py < fh; py++) {
        const dy = Math.abs(py - cy);
        const stripZero = py <= 18 || py >= fh - 19;
        for (let px = 0; px < fw; px++) {
          const idx = (py * fw + px) * 4;
          if (stripZero) {
            data[idx] = 0;
            data[idx + 1] = 0;
            data[idx + 2] = 0;
            data[idx + 3] = 0;
            continue;
          }

          const dL = Math.hypot(px - cxL, py - cy);
          const dR = Math.hypot(px - cxR, py - cy);
          const mL = 1 - smoothstep(16.0, 19.5, dL);
          const mR = 1 - smoothstep(16.0, 19.5, dR);
          const mBeam = px >= cxL && px <= cxR ? 1 - smoothstep(19.0, 25.5, dy) : 0;
          const mask = Math.max(mL, mR, mBeam);

          if (mask <= 0.004) {
            data[idx] = 0;
            data[idx + 1] = 0;
            data[idx + 2] = 0;
            data[idx + 3] = 0;
          } else if (mask < 0.996) {
            data[idx + 3] = Math.round(data[idx + 3] * mask);
          }
        }
      }
      ctx.putImageData(imgData, sx, sy);
    }

    const cleanTex = new THREE.CanvasTexture(canvas);
    cleanTex.colorSpace = THREE.SRGBColorSpace;
    cleanTex.magFilter = THREE.LinearFilter;
    cleanTex.minFilter = THREE.LinearFilter;
    cleanTex.wrapS = THREE.ClampToEdgeWrapping;
    cleanTex.wrapT = THREE.ClampToEdgeWrapping;
    cleanTex.generateMipmaps = false;
    cleanTex.needsUpdate = true;
    this.proceduralTextures.set(cacheKey, cleanTex);
    return cleanTex;
  }

  public getFloatingTextTexture(text: string, color: string): FloatingTextTextureEntry {
    const key = `${color}|${text}`;
    const existing = this.floatingTextCache.get(key);
    if (existing) {
      // Refresh LRU order
      this.floatingTextCache.delete(key);
      this.floatingTextCache.set(key, existing);
      return existing;
    }

    const canvas = document.createElement('canvas');
    const tmpCtx = canvas.getContext('2d')!;
    const font = `800 28px ui-monospace, 'Cascadia Mono', system-ui, sans-serif`;
    tmpCtx.font = font;
    const measuredW = Math.ceil(tmpCtx.measureText(text).width);
    canvas.width = Math.max(64, Math.min(360, measuredW + 20));
    canvas.height = 44;

    const ctx = canvas.getContext('2d')!;
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#070b12';
    ctx.strokeText(text, canvas.width * 0.5, canvas.height * 0.5 + 1);
    ctx.fillStyle = color || '#ffffff';
    ctx.fillText(text, canvas.width * 0.5, canvas.height * 0.5 + 1);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.magFilter = THREE.LinearFilter;
    texture.minFilter = THREE.LinearFilter;
    texture.generateMipmaps = false;

    const entry: FloatingTextTextureEntry = {
      texture,
      aspect: canvas.width / canvas.height,
    };

    if (this.floatingTextCache.size >= MAX_FLOAT_TEXT_CACHE) {
      const oldestKey = this.floatingTextCache.keys().next().value;
      if (oldestKey !== undefined) {
        const oldest = this.floatingTextCache.get(oldestKey);
        oldest?.texture.dispose();
        this.floatingTextCache.delete(oldestKey);
      }
    }
    this.floatingTextCache.set(key, entry);
    return entry;
  }

  private getReadyTexture(url: string, fallbackUrls?: readonly string[]): THREE.Texture {
    const tex = this.loadPixelSpriteTexture(url);
    const img = tex.image as HTMLImageElement | undefined;
    if (img && img.complete && img.naturalWidth > 0) {
      return tex;
    }
    if (fallbackUrls) {
      for (let i = 0; i < fallbackUrls.length; i++) {
        const candidate = this.cache.get(fallbackUrls[i]);
        const cImg = candidate?.image as HTMLImageElement | undefined;
        if (candidate && cImg && cImg.complete && cImg.naturalWidth > 0) {
          return candidate;
        }
      }
    }
    return this.fallbackTex;
  }

  public getZoroFrameTexture(
    anim: SpriteAnimKey,
    dir: Dir8,
    frameIndex: number
  ): THREE.Texture {
    const max = ZORO_CLIP_COUNTS[anim];
    const safeIdx = Math.max(0, Math.min(max - 1, Math.floor(frameIndex)));
    const url = `/zoro/animations/${anim}/${dir}/frame_${String(safeIdx).padStart(3, '0')}.png`;
    return this.getReadyTexture(url, [
      `/zoro/animations/${anim}/${dir}/frame_000.png`,
      `/zoro/animations/idle/${dir}/frame_000.png`,
      '/zoro/animations/idle/south/frame_000.png',
    ]);
  }

  public getTankFrameTexture(
    heroId: TankSpriteHeroId,
    anim: SpriteAnimKey,
    dir: Dir8,
    frameIndex: number
  ): THREE.Texture {
    const cfg = TANK_SPRITE_CONFIG[heroId];
    const max = cfg.clips[anim].frameCount;
    const safeIdx = Math.max(0, Math.min(max - 1, Math.floor(frameIndex)));
    const url = getTankSpriteFrameUrl(heroId, anim, dir, safeIdx);
    return this.getReadyTexture(url, [
      getTankSpriteFrameUrl(heroId, anim, dir, 0),
      getTankSpriteFrameUrl(heroId, 'idle', dir, 0),
      getTankSpriteFrameUrl(heroId, 'idle', 'south', 0),
    ]);
  }

  public getHeroSpriteClipInfo(
    heroId: HeroId,
    anim: SpriteAnimKey
  ): { frameCount: number; anchorY: number; heightMeters: number } {
    if (heroId === 'chopper') {
      return {
        frameCount: TANK_SPRITE_CONFIG.chopper.clips[anim].frameCount,
        anchorY: 6 / 60,
        heightMeters: 3.1,
      };
    }
    if (heroId === 'apocalypse') {
      return {
        frameCount: TANK_SPRITE_CONFIG.apocalypse.clips[anim].frameCount,
        anchorY: 10 / 68,
        heightMeters: 3.2,
      };
    }
    if (heroId === 'panda') {
      return {
        frameCount: TANK_SPRITE_CONFIG.panda.clips[anim].frameCount,
        anchorY: 10 / 64,
        heightMeters: 3.25,
      };
    }
    if (heroId === 'thor') {
      return {
        frameCount: TANK_SPRITE_CONFIG.thor.clips[anim].frameCount,
        anchorY: 11 / 68,
        heightMeters: 3.4,
      };
    }
    if (heroId === 'kakashi') {
      return {
        frameCount: TANK_SPRITE_CONFIG.kakashi.clips[anim].frameCount,
        anchorY: 10 / 64,
        heightMeters: 3.3,
      };
    }
    if (heroId === 'naruto') {
      return {
        frameCount: TANK_SPRITE_CONFIG.naruto.clips[anim].frameCount,
        anchorY: 10 / 68,
        heightMeters: 3.35,
      };
    }
    if (heroId === 'doraemon') {
      return {
        frameCount: 8,
        anchorY: 48 / 200,
        heightMeters: 4.65,
      };
    }
    if (heroId === 'luffy' || heroId === 'sasuke') {
      return {
        frameCount: 4,
        anchorY: 11 / 68,
        heightMeters: 3.35,
      };
    }
    return {
      frameCount: ZORO_CLIP_COUNTS[anim],
      anchorY: ZORO_ANCHOR_Y,
      heightMeters: 3.35,
    };
  }

  public getDoraemonFrameTexture(
    anim: SpriteAnimKey,
    dir: Dir8,
    frameIndex: number
  ): THREE.Texture {
    const bodyUrl = '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/body/lanpangzi03_body.png';
    const cannonUrl = '/tanks/10000080_Doraemon/assets/source/zh_CN/tank/cannon/lanpangzi03_cannon.png';
    const bodyTex = this.loadVfxTexture(bodyUrl);
    const cannonTex = this.loadVfxTexture(cannonUrl);
    const bodyImg = bodyTex.image as HTMLImageElement | undefined;
    const cannonImg = cannonTex.image as HTMLImageElement | undefined;

    if (
      !bodyImg ||
      !bodyImg.complete ||
      bodyImg.naturalWidth <= 0 ||
      !cannonImg ||
      !cannonImg.complete ||
      cannonImg.naturalWidth <= 0
    ) {
      return this.getProceduralHeroTexture('doraemon', '593', anim, frameIndex);
    }

    const cannonFrame = ((Math.floor(frameIndex) % 8) + 8) % 8;
    const key = `hero:doraemon:img:${dir}:${cannonFrame}`;
    const existing = this.proceduralTextures.get(key);
    if (existing) return existing;

    const dirToRow: Record<Dir8, number> = {
      north: 0,
      'north-east': 1,
      east: 2,
      'south-east': 3,
      south: 4,
      'south-west': 5,
      west: 6,
      'north-west': 7,
    };
    const dirToScreenAngle: Record<Dir8, number> = {
      east: 0,
      'south-east': Math.PI / 4,
      south: Math.PI / 2,
      'south-west': (3 * Math.PI) / 4,
      west: Math.PI,
      'north-west': (-3 * Math.PI) / 4,
      north: -Math.PI / 2,
      'north-east': -Math.PI / 4,
    };

    const size = 200;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);

    const row = dirToRow[dir];
    ctx.drawImage(bodyImg, 0, row * size, size, size, 0, 0, size, size);

    ctx.save();
    ctx.translate(100, 100);
    ctx.rotate(dirToScreenAngle[dir] + Math.PI / 2);
    ctx.drawImage(cannonImg, cannonFrame * size, 0, size, size, -100, -100, size, size);
    ctx.restore();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    this.proceduralTextures.set(key, tex);
    return tex;
  }

  public getHeroTexture(
    heroId: HeroId,
    zoroSkin: ZoroSkinId,
    anim: SpriteAnimKey,
    dir: Dir8,
    frameIndex: number
  ): THREE.Texture {
    if (heroId === 'zoro') {
      return this.getZoroFrameTexture(anim, dir, frameIndex);
    }
    if (heroId === 'doraemon') {
      return this.getDoraemonFrameTexture(anim, dir, frameIndex);
    }
    if (isTankSpriteHero(heroId)) {
      return this.getTankFrameTexture(heroId, anim, dir, frameIndex);
    }
    return this.getProceduralHeroTexture(heroId, zoroSkin, anim, frameIndex);
  }

  public getEnemyTexture(
    kind: EnemyKind,
    anim: SpriteAnimKey,
    frameIndex: number
  ): THREE.Texture {
    const phase = frameIndex % 2;
    const key = `enemy:${kind}:${anim}:${phase}`;
    const existing = this.proceduralTextures.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const bobY = anim === 'running' ? (phase === 0 ? -2 : 1) : anim === 'attack' ? -3 : 0;

    if (kind === 'slime') {
      const squish = anim === 'attack' ? 1.15 : phase === 1 ? 0.94 : 1.03;
      ctx.save();
      ctx.translate(32, 50 + bobY);
      ctx.scale(squish, 2 - squish);
      ctx.fillStyle = '#4be366';
      ctx.strokeStyle = '#1d5e2f';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -10, 18, Math.PI, 0);
      ctx.quadraticCurveTo(20, 4, 0, 4);
      ctx.quadraticCurveTo(-20, 4, -18, -10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#dcff88';
      ctx.beginPath();
      ctx.arc(-4, -12, 6, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0c1c12';
      ctx.fillRect(-7, -14, 4, 5);
      ctx.fillRect(3, -14, 4, 5);
      ctx.restore();
    } else if (kind === 'skeleton') {
      ctx.save();
      ctx.translate(32, 52 + bobY);
      // Legs
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-7 + (phase === 0 ? -2 : 2), -10, 4, 10);
      ctx.fillRect(3 + (phase === 0 ? 2 : -2), -10, 4, 10);
      // Ribcage
      ctx.fillStyle = '#e2e8f0';
      ctx.strokeStyle = '#18202c';
      ctx.lineWidth = 2.5;
      ctx.fillRect(-10, -28, 20, 18);
      ctx.strokeRect(-10, -28, 20, 18);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-6, -22, 12, 2);
      ctx.fillRect(-6, -17, 12, 2);
      // Skull
      ctx.fillStyle = '#f1f5f9';
      ctx.beginPath();
      ctx.arc(0, -36, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = anim === 'attack' ? '#ff3b5c' : '#ff6b81';
      ctx.fillRect(-5, -39, 3.5, 3.5);
      ctx.fillRect(1.5, -39, 3.5, 3.5);
      // Blade
      ctx.fillStyle = '#9fb0c4';
      ctx.fillRect(10, anim === 'attack' ? -30 : -24, 16, 4);
      ctx.restore();
    } else {
      // Acolyte cultist
      ctx.save();
      ctx.translate(32, 52 + bobY);
      ctx.fillStyle = '#4c2668';
      ctx.strokeStyle = '#160c20';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(0, -44);
      ctx.lineTo(15, 0);
      ctx.lineTo(-15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Hood
      ctx.fillStyle = '#2a163b';
      ctx.beginPath();
      ctx.arc(0, -34, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ff4769';
      ctx.fillRect(-4, -36, 3, 3);
      ctx.fillRect(1, -36, 3, 3);
      // Floating orb
      ctx.fillStyle = anim === 'attack' ? '#ff4769' : '#c084fc';
      ctx.beginPath();
      ctx.arc(14, -24, anim === 'attack' ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.proceduralTextures.set(key, tex);
    return tex;
  }

  public getChestTexture(reward: 'heal' | 'sword', opened: boolean): THREE.Texture {
    const key = `chest:${reward}:${opened ? 'open' : 'closed'}`;
    const existing = this.proceduralTextures.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    ctx.translate(32, 52);
    // Base box
    ctx.fillStyle = '#684326';
    ctx.fillRect(-18, -20, 36, 20);
    ctx.strokeStyle = '#1b110a';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(-18, -20, 36, 20);
    // Trim
    ctx.fillStyle = reward === 'sword' ? '#3bf0e4' : '#f4b942';
    ctx.fillRect(-18, -12, 36, 4);
    ctx.fillRect(-4, -15, 8, 9);

    if (opened) {
      ctx.fillStyle = '#332013';
      ctx.fillRect(-18, -32, 36, 12);
      ctx.strokeRect(-18, -32, 36, 12);
      ctx.fillStyle = reward === 'sword' ? 'rgba(59, 240, 228, 0.7)' : 'rgba(255, 232, 130, 0.7)';
      ctx.fillRect(-12, -22, 24, 5);
    } else {
      ctx.fillStyle = '#835731';
      ctx.fillRect(-19, -28, 38, 10);
      ctx.strokeRect(-19, -28, 38, 10);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.proceduralTextures.set(key, tex);
    return tex;
  }

  private getProceduralHeroTexture(
    heroId: HeroId,
    _zoroSkin: ZoroSkinId,
    anim: SpriteAnimKey,
    frameIndex: number
  ): THREE.Texture {
    const phase = frameIndex % 2;
    const key = `hero:${heroId}:${anim}:${phase}`;
    const existing = this.proceduralTextures.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 68;
    canvas.height = 68;
    const ctx = canvas.getContext('2d')!;
    ctx.imageSmoothingEnabled = false;

    const bob = anim === 'running' ? (phase === 0 ? -2 : 1) : 0;
    const primary =
      heroId === 'doraemon'
        ? '#0284c7'
        : heroId === 'naruto'
          ? '#ea580c'
          : heroId === 'kakashi'
            ? '#1e3a5f'
            : heroId === 'luffy'
              ? '#dc2626'
              : heroId === 'sasuke'
                ? '#e2e8f0'
                : heroId === 'thor'
                  ? '#3b82f6'
                  : heroId === 'panda'
                    ? '#f8fafc'
                    : '#e04562';
    const trim =
      heroId === 'doraemon'
        ? '#facc15'
        : heroId === 'naruto'
          ? '#facc15'
          : heroId === 'kakashi'
            ? '#38bdf8'
            : heroId === 'luffy'
              ? '#facc15'
              : heroId === 'sasuke'
                ? '#9333ea'
                : heroId === 'thor'
                  ? '#93c5fd'
                  : heroId === 'panda'
                    ? '#1e293b'
                    : '#3bf0e4';

    ctx.translate(34, 57 + bob);
    // Legs
    ctx.fillStyle = heroId === 'luffy' ? '#1d4ed8' : heroId === 'sasuke' ? '#1e1b4b' : '#1e293b';
    ctx.fillRect(-7 + (anim === 'running' && phase === 0 ? -2 : 0), -10, 5, 10);
    ctx.fillRect(2 + (anim === 'running' && phase === 1 ? 2 : 0), -10, 5, 10);
    // Torso
    ctx.fillStyle = primary;
    ctx.strokeStyle = '#0e1620';
    ctx.lineWidth = 2.5;
    ctx.fillRect(-11, -30, 22, 22);
    ctx.strokeRect(-11, -30, 22, 22);
    if (heroId === 'naruto') {
      ctx.fillStyle = '#18181b';
      ctx.fillRect(-11, -30, 22, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(-1.5, -28, 3, 19);
    } else if (heroId === 'kakashi') {
      // Jonin green tactical vest + Uzumaki red swirl pocket
      ctx.fillStyle = '#2d4a3e';
      ctx.fillRect(-10, -29, 20, 18);
      ctx.fillStyle = '#334155';
      ctx.fillRect(-10, -29, 20, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-8, -22, 3, 3);
    } else if (heroId === 'luffy') {
      // Open red vest revealing chest + X-scar + yellow sash
      ctx.fillStyle = '#f1d2b6';
      ctx.fillRect(-5, -29, 10, 17);
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-3.5, -25);
      ctx.lineTo(3.5, -18);
      ctx.moveTo(3.5, -25);
      ctx.lineTo(-3.5, -18);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-11, -13, 22, 4);
      ctx.strokeStyle = '#0e1620';
      ctx.lineWidth = 2.5;
    } else if (heroId === 'sasuke') {
      // Purple shimenawa rope belt + navy skirt apron
      ctx.fillStyle = '#312e81';
      ctx.fillRect(-11, -15, 22, 7);
      ctx.fillStyle = '#9333ea';
      ctx.fillRect(-12, -18, 24, 5);
    }
    // Head
    ctx.fillStyle = heroId === 'panda' ? '#ffffff' : '#f1d2b6';
    ctx.beginPath();
    ctx.arc(0, -37, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Accent/weapon
    ctx.fillStyle = trim;
    if (heroId === 'kakashi') {
      // Ninja mask covering lower face + spiky silver hair + tilted Konoha headband
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-9, -37, 18, 9);
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.moveTo(-10, -40);
      ctx.lineTo(-13, -50);
      ctx.lineTo(-6, -46);
      ctx.lineTo(-2, -55);
      ctx.lineTo(4, -47);
      ctx.lineTo(13, -51);
      ctx.lineTo(10, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Tilted headband + crimson Sharingan peek
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.moveTo(-10, -44);
      ctx.lineTo(10, -41);
      ctx.lineTo(10, -37);
      ctx.lineTo(-10, -40);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(-3, -43, 8, 3.5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-6, -39, 3, 2.5);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(3, -39, 3, 2.5);
      if (anim === 'attack') {
        // Glowing Raikiri hand
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(16, -27, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.arc(16, -27, 3.2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(11, -24, 11, 3.5);
      }
    } else if (heroId === 'naruto') {
      // Spiky yellow hair + Konoha headband + whiskers + kunai/Rasengan orb
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(-10, -40);
      ctx.lineTo(-12, -49);
      ctx.lineTo(-5, -45);
      ctx.lineTo(0, -53);
      ctx.lineTo(5, -45);
      ctx.lineTo(12, -49);
      ctx.lineTo(10, -40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(-10, -43, 20, 4);
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(-5, -43, 10, 4);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-5, -38, 2.5, 2.5);
      ctx.fillRect(2.5, -38, 2.5, 2.5);
      if (anim === 'attack') {
        ctx.fillStyle = '#fb923c';
        ctx.beginPath();
        ctx.arc(16, -27, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(16, -27, 3.5, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(11, -24, 11, 3.5);
      }
    } else if (heroId === 'doraemon') {
      // Blue robot cat head/belly fallback + red collar + golden bell + Take-copter
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.arc(0, -35, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#f8fafc';
      ctx.beginPath();
      ctx.arc(0, -33, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-9, -23, 18, 3.5);
      ctx.beginPath();
      ctx.arc(0, -36, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(0, -21, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-10, -50, 20, 2.5);
      ctx.fillRect(-1.5, -49, 3, 4);
    } else if (heroId === 'luffy') {
      // Black hair + Straw Hat with crimson band + rubber punch fist
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(0, -40, 10, Math.PI, 0);
      ctx.fill();
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(-5, -38, 2.5, 2.5);
      ctx.fillRect(2.5, -38, 2.5, 2.5);
      // Straw hat brim & crown
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#0e1620';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, -44, 17, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -45, 9.5, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(-9, -47.5, 18, 3);
      // Rubber arm & fist
      ctx.fillStyle = '#f1d2b6';
      ctx.fillRect(10, -25, anim === 'attack' ? 14 : 6, 4);
      ctx.beginPath();
      ctx.arc(anim === 'attack' ? 24 : 16, -23, anim === 'attack' ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else if (heroId === 'sasuke') {
      // Spiky dark-navy Uchiha hair + crimson Sharingan eyes + Kusanagi sword
      ctx.fillStyle = '#0f172a';
      ctx.strokeStyle = '#020617';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(-11, -39);
      ctx.lineTo(-15, -49);
      ctx.lineTo(-7, -45);
      ctx.lineTo(-4, -55);
      ctx.lineTo(1, -47);
      ctx.lineTo(7, -54);
      ctx.lineTo(10, -45);
      ctx.lineTo(15, -48);
      ctx.lineTo(11, -39);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(-5, -38, 2.8, 2.5);
      ctx.fillRect(2.2, -38, 2.8, 2.5);
      // Kusanagi sword + Chidori glow when attacking
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(11, -24, 15, 3.5);
      if (anim === 'attack') {
        ctx.fillStyle = '#a855f7';
        ctx.beginPath();
        ctx.arc(20, -22, 6.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(20, -22, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (heroId === 'thor') {
      ctx.fillRect(10, anim === 'attack' ? -36 : -26, 10, 12);
    } else if (heroId === 'panda') {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(-7, -45, 4, 0, Math.PI * 2);
      ctx.arc(7, -45, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(10, -28, 6, 18);
    } else {
      ctx.fillRect(10, anim === 'attack' ? -34 : -26, 16, 4);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    this.proceduralTextures.set(key, tex);
    return tex;
  }

  private createFallbackTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 68;
    canvas.height = 68;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 68, 68);
    ctx.fillStyle = 'rgba(59, 240, 228, 0.25)';
    ctx.beginPath();
    ctx.ellipse(34, 42, 12, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    return tex;
  }

  private createContactShadowTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(3, 6, 10, 0.92)');
    grad.addColorStop(0.55, 'rgba(3, 6, 10, 0.55)');
    grad.addColorStop(1, 'rgba(3, 6, 10, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createGlowDiscTexture(): THREE.CanvasTexture {
    const size = 64;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.45, 'rgba(255, 255, 255, 0.65)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createSlashArcTexture(): THREE.CanvasTexture {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, size, size);
    ctx.translate(64, 64);

    // Outer glow arc spanning -0.45PI to +0.45PI along +X
    const grad = ctx.createRadialGradient(0, 0, 32, 0, 0, 60);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.45)');
    grad.addColorStop(0.82, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.strokeStyle = grad;
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 44, -Math.PI * 0.42, Math.PI * 0.42);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, 48, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  public dispose(): void {
    this.disposed = true;
    for (const tex of this.cache.values()) tex.dispose();
    this.cache.clear();
    for (const tex of this.vfxCache.values()) tex.dispose();
    this.vfxCache.clear();
    for (const entry of this.floatingTextCache.values()) entry.texture.dispose();
    this.floatingTextCache.clear();
    for (const tex of this.proceduralTextures.values()) tex.dispose();
    this.proceduralTextures.clear();
    this.fallbackTex.dispose();
    this.contactShadowTex.dispose();
    this.glowDiscTex.dispose();
    this.slashArcTex.dispose();
  }
}
