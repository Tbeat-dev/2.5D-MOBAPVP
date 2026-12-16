import { TANK_CATALOG_DATA } from './catalogData';
import { getAllZoroSpriteUrls, ZORO_SKIN_LIST } from '../zoroCatalog';

export type TankId =
  | '10000077'
  | '10000072'
  | '10000029'
  | '10000003'
  | '10000039'
  | '10000044'
  | '10000055'
  | '10000080'
  | '10000046'
  | '10000093';
export type HeroId =
  | 'zoro'
  | 'apocalypse'
  | 'chopper'
  | 'panda'
  | 'thor'
  | 'naruto'
  | 'kakashi'
  | 'doraemon'
  | 'luffy'
  | 'sasuke';

export interface SpriteSheetFrameSpec {
  assetUrl: string;
  sx: number;
  sy: number;
  w: number;
  h: number;
  offsetX: number;
  offsetY: number;
  sourceFrame: number;
}

export interface BulletSpriteSpec {
  url: string;
  frameWidth: number;
  frameHeight: number;
  frameCount: number;
  fps: number;
  renderWidth: number;
  renderHeight: number;
}

export interface TankAnimFrame {
  sx: number;
  sy: number;
  w: number;
  h: number;
  offsetX: number;
  offsetY: number;
  empty: boolean;
  atlasUrl: string;
}

export interface TankAnimDef {
  atlasUrl: string;
  fps: number;
  frames: TankAnimFrame[];
}

export interface TankCatalogEntry {
  tankId: TankId;
  name: string;
  nativeModule: string;
  avatarUrl: string;
  bodyFrames: readonly SpriteSheetFrameSpec[];
  framesPerDirection: number;
  ticksPerFrame: number;
  nominalTickMs: number;
  cannonFrames: readonly SpriteSheetFrameSpec[];
  cannonSize: number;
  basicBullet: BulletSpriteSpec;
  sounds: {
    basic: string | null;
    basicImpact: string | null;
    death: string | null;
    q: string | null;
    e: string | null;
    eBuff: string | null;
    r: string | null;
    rProjectile: string | null;
  };
  skillBullets: {
    q: BulletSpriteSpec | null;
    e: BulletSpriteSpec | null;
    r: BulletSpriteSpec | null;
    reflect: BulletSpriteSpec | null;
  };
  animations: Record<string, TankAnimDef>;
}

export const HERO_TO_TANK_ID: Partial<Record<HeroId, TankId>> = {
  zoro: '10000077',
  apocalypse: '10000072',
  chopper: '10000029',
  panda: '10000003',
  thor: '10000039',
  naruto: '10000044',
  kakashi: '10000055',
  doraemon: '10000080',
  luffy: '10000046',
  sasuke: '10000093',
};

export const TANK_ID_TO_HERO: Record<TankId, HeroId> = {
  '10000077': 'zoro',
  '10000072': 'apocalypse',
  '10000029': 'chopper',
  '10000003': 'panda',
  '10000039': 'thor',
  '10000044': 'naruto',
  '10000055': 'kakashi',
  '10000080': 'doraemon',
  '10000046': 'luffy',
  '10000093': 'sasuke',
};

export const TANK_CATALOG = TANK_CATALOG_DATA as unknown as Record<TankId, TankCatalogEntry>;

export function getTankCatalog(heroId?: HeroId): TankCatalogEntry | null {
  if (!heroId) return null;
  const tankId = HERO_TO_TANK_ID[heroId];
  return tankId ? TANK_CATALOG[tankId] : null;
}

export function resolveTankAnim(animKey: string, tankId?: TankId): TankAnimDef | null {
  if (tankId) {
    const entry = TANK_CATALOG[tankId];
    if (entry?.animations[animKey]) return entry.animations[animKey];
  }
  for (const entry of Object.values(TANK_CATALOG)) {
    if (entry.animations[animKey]) return entry.animations[animKey];
  }
  return null;
}

export function getAllTankSoundUrls(): string[] {
  const urls = new Set<string>();
  for (const entry of Object.values(TANK_CATALOG)) {
    for (const s of Object.values(entry.sounds)) {
      if (s) urls.add(s);
    }
  }
  return Array.from(urls);
}

export class TankAssetLoader {
  private images = new Map<string, HTMLImageElement>();
  private loading = new Set<string>();

  public preloadAll(): void {
    for (const entry of Object.values(TANK_CATALOG)) {
      this.getImage(entry.avatarUrl);
      for (const f of entry.bodyFrames) this.getImage(f.assetUrl);
      for (const f of entry.cannonFrames) this.getImage(f.assetUrl);
      this.getImage(entry.basicBullet.url);
      for (const sb of Object.values(entry.skillBullets)) {
        if (sb) this.getImage(sb.url);
      }
      for (const anim of Object.values(entry.animations)) {
        this.getImage(anim.atlasUrl);
        for (const frame of anim.frames) {
          this.getImage(frame.atlasUrl);
        }
      }
    }
    for (const skin of ZORO_SKIN_LIST) {
      this.getImage(skin.bodyUrl);
      this.getImage(skin.cannonUrl);
      this.getImage(skin.bullet1Url);
      this.getImage(skin.bullet2Url);
      this.getImage(skin.bullet3Url);
    }
    for (const url of getAllZoroSpriteUrls()) {
      this.getImage(url);
    }
  }

  public getImage(url: string): HTMLImageElement | null {
    const existing = this.images.get(url);
    if (existing) {
      return existing.complete && existing.naturalWidth > 0 ? existing : null;
    }
    if (!this.loading.has(url) && typeof Image !== 'undefined') {
      this.loading.add(url);
      const img = new Image();
      img.onload = () => {
        this.images.set(url, img);
        this.loading.delete(url);
      };
      img.onerror = () => {
        this.loading.delete(url);
      };
      img.src = url;
      this.images.set(url, img);
    }
    return null;
  }
}
