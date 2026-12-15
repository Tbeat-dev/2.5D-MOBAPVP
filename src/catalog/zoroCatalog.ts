export type HeroId = 'zoro' | 'naruto' | 'kakashi';
export type ZoroSkinId = '593' | '595' | '10641' | '10642';
export type ZoroAnimKey =
  | 'skill_suolong01'
  | 'skill_suolong02'
  | 'skill_suolong03'
  | 'skill_suolong04'
  | 'skill_suolong05'
  | 'buff_suolong01';

export interface ZoroAnimFrame {
  sx: number;
  sy: number;
  w: number;
  h: number;
  offsetX: number;
  offsetY: number;
  empty: boolean;
}

export interface ZoroAnimDef {
  atlasUrl: string;
  fps: number;
  frames: ZoroAnimFrame[];
}

export interface ZoroSkinSpec {
  id: ZoroSkinId;
  name: string;
  subtitle: string;
  accentColor: string;
  bodyUrl: string;
  bodyCols: number;
  bodyFrameSize: number;
  cannonUrl: string;
  cannonCols: number;
  cannonFrameSize: number;
  bullet1Url: string;
  bullet1Cols: number;
  bullet2Url: string;
  bullet2Cols: number;
  bullet3Url: string;
  bullet3Cols: number;
  iconQUrl: string;
  iconEUrl: string;
  avatarUrl: string;
}

export const ZORO_AVATAR_URL = '/zoro/avatar/suolong_small.png';

export const ZORO_SKINS: Record<ZoroSkinId, ZoroSkinSpec> = {
  '593': {
    id: '593',
    name: 'Lục Kiếm Mặc Định',
    subtitle: 'Tam Đao Lưu · Nguyên Bản',
    accentColor: '#4ade80',
    bodyUrl: '/zoro/body/suolong03_body.png',
    bodyCols: 1,
    bodyFrameSize: 200,
    cannonUrl: '/zoro/cannon/suolong03_cannon.png',
    cannonCols: 1,
    cannonFrameSize: 200,
    bullet1Url: '/zoro/bullet/bullet_suolong01.png',
    bullet1Cols: 1,
    bullet2Url: '/zoro/bullet/bullet_suolong02.png',
    bullet2Cols: 6,
    bullet3Url: '/zoro/bullet/bullet_suolong03.png',
    bullet3Cols: 4,
    iconQUrl: '/zoro/icon/buff_suolong01.jpg',
    iconEUrl: '/zoro/icon/buff_suolong03.jpg',
    avatarUrl: ZORO_AVATAR_URL,
  },
  '595': {
    id: '595',
    name: 'Hoàng Kim Kiếm Đế',
    subtitle: 'Thiết Giáp Hoàng Kim',
    accentColor: '#fbbf24',
    bodyUrl: '/zoro/body/suolong05_body.png',
    bodyCols: 8,
    bodyFrameSize: 200,
    cannonUrl: '/zoro/cannon/suolong05_cannon.png',
    cannonCols: 8,
    cannonFrameSize: 200,
    bullet1Url: '/zoro/bullet/bullet_suolong01.png',
    bullet1Cols: 1,
    bullet2Url: '/zoro/bullet/bullet_suolong02.png',
    bullet2Cols: 6,
    bullet3Url: '/zoro/bullet/bullet_suolong03.png',
    bullet3Cols: 4,
    iconQUrl: '/zoro/icon/buff_suolong01.jpg',
    iconEUrl: '/zoro/icon/buff_suolong03.jpg',
    avatarUrl: ZORO_AVATAR_URL,
  },
  '10641': {
    id: '10641',
    name: 'Tử Ảnh Ma Kiếm',
    subtitle: 'Huyết Nguyệt Ma Tôn',
    accentColor: '#c084fc',
    bodyUrl: '/zoro/body/suolong_pf01_body.png',
    bodyCols: 8,
    bodyFrameSize: 200,
    cannonUrl: '/zoro/cannon/suolong_pf01_cannon.png',
    cannonCols: 8,
    cannonFrameSize: 200,
    bullet1Url: '/zoro/bullet/bullet_suolong01_pf01.png',
    bullet1Cols: 4,
    bullet2Url: '/zoro/bullet/bullet_suolong02_pf01.png',
    bullet2Cols: 6,
    bullet3Url: '/zoro/bullet/bullet_suolong03_pf01.png',
    bullet3Cols: 4,
    iconQUrl: '/zoro/icon/buff_suolong01_pf01.jpg',
    iconEUrl: '/zoro/icon/buff_suolong03_pf01.jpg',
    avatarUrl: ZORO_AVATAR_URL,
  },
  '10642': {
    id: '10642',
    name: 'Huyết Sát Tu La',
    subtitle: 'Tu La Thánh Kiếm',
    accentColor: '#fb7185',
    bodyUrl: '/zoro/body/suolong_pf02_body.png',
    bodyCols: 6,
    bodyFrameSize: 200,
    cannonUrl: '/zoro/cannon/suolong_pf02_cannon.png',
    cannonCols: 6,
    cannonFrameSize: 220,
    bullet1Url: '/zoro/bullet/bullet_suolong01_pf02.png',
    bullet1Cols: 4,
    bullet2Url: '/zoro/bullet/bullet_suolong02_pf02.png',
    bullet2Cols: 6,
    bullet3Url: '/zoro/bullet/bullet_suolong03_pf02.png',
    bullet3Cols: 4,
    iconQUrl: '/zoro/icon/buff_suolong01_pf02.jpg',
    iconEUrl: '/zoro/icon/buff_suolong03_pf02.jpg',
    avatarUrl: ZORO_AVATAR_URL,
  },
};

export const ZORO_SKIN_LIST: ZoroSkinSpec[] = [
  ZORO_SKINS['593'],
  ZORO_SKINS['595'],
  ZORO_SKINS['10641'],
  ZORO_SKINS['10642'],
];

export const ZORO_ANIMATIONS: Record<ZoroAnimKey, ZoroAnimDef> = {
  skill_suolong01: {
    atlasUrl: '/zoro/atlas/skill_suolong01.png',
    fps: 24,
    frames: [
      { sx: 1, sy: 1, w: 118, h: 142, offsetX: -58, offsetY: -56, empty: false },
      { sx: 121, sy: 1, w: 118, h: 142, offsetX: -58, offsetY: -56, empty: false },
      { sx: 241, sy: 1, w: 128, h: 163, offsetX: -63, offsetY: -44, empty: false },
      { sx: 371, sy: 1, w: 128, h: 163, offsetX: -63, offsetY: -44, empty: false },
      { sx: 1, sy: 166, w: 116, h: 83, offsetX: -59, offsetY: -26, empty: false },
      { sx: 119, sy: 166, w: 116, h: 83, offsetX: -59, offsetY: -26, empty: false },
      { sx: 237, sy: 166, w: 95, h: 55, offsetX: -53, offsetY: 8, empty: false },
      { sx: 334, sy: 166, w: 95, h: 55, offsetX: -53, offsetY: 8, empty: false },
      { sx: 431, sy: 166, w: 9, h: 5, offsetX: 6, offsetY: 45, empty: false },
      { sx: 442, sy: 166, w: 9, h: 5, offsetX: 6, offsetY: 45, empty: false },
      { sx: 453, sy: 166, w: 1, h: 1, offsetX: -79, offsetY: -72, empty: true },
      { sx: 456, sy: 166, w: 1, h: 1, offsetX: -79, offsetY: -72, empty: true },
      { sx: 459, sy: 166, w: 1, h: 1, offsetX: -79, offsetY: -72, empty: true },
      { sx: 462, sy: 166, w: 1, h: 1, offsetX: -79, offsetY: -72, empty: true },
      { sx: 465, sy: 166, w: 1, h: 1, offsetX: -79, offsetY: -72, empty: true },
      { sx: 468, sy: 166, w: 1, h: 1, offsetX: -79, offsetY: -72, empty: true },
    ],
  },
  skill_suolong02: {
    atlasUrl: '/zoro/atlas/skill_suolong02.png',
    fps: 24,
    frames: [
      { sx: 1, sy: 1, w: 155, h: 259, offsetX: -85, offsetY: 202, empty: false },
      { sx: 158, sy: 1, w: 155, h: 259, offsetX: -85, offsetY: 202, empty: false },
      { sx: 315, sy: 1, w: 131, h: 469, offsetX: -70, offsetY: -27, empty: false },
      { sx: 448, sy: 1, w: 131, h: 469, offsetX: -70, offsetY: -27, empty: false },
      { sx: 581, sy: 1, w: 130, h: 391, offsetX: -60, offsetY: -62, empty: false },
      { sx: 713, sy: 1, w: 130, h: 391, offsetX: -60, offsetY: -62, empty: false },
      { sx: 845, sy: 1, w: 123, h: 301, offsetX: -64, offsetY: -84, empty: false },
      { sx: 1, sy: 472, w: 123, h: 301, offsetX: -64, offsetY: -84, empty: false },
      { sx: 126, sy: 472, w: 125, h: 249, offsetX: -64, offsetY: -58, empty: false },
      { sx: 253, sy: 472, w: 125, h: 249, offsetX: -64, offsetY: -58, empty: false },
      { sx: 380, sy: 472, w: 116, h: 248, offsetX: -60, offsetY: -61, empty: false },
      { sx: 498, sy: 472, w: 116, h: 248, offsetX: -60, offsetY: -61, empty: false },
      { sx: 616, sy: 472, w: 120, h: 260, offsetX: -64, offsetY: -77, empty: false },
      { sx: 738, sy: 472, w: 120, h: 260, offsetX: -64, offsetY: -77, empty: false },
      { sx: 860, sy: 472, w: 125, h: 273, offsetX: -64, offsetY: -88, empty: false },
      { sx: 1, sy: 775, w: 125, h: 273, offsetX: -64, offsetY: -88, empty: false },
    ],
  },
  skill_suolong03: {
    atlasUrl: '/zoro/atlas/skill_suolong03.png',
    fps: 24,
    frames: [
      { sx: 1, sy: 1, w: 102, h: 153, offsetX: -46, offsetY: 3, empty: false },
      { sx: 105, sy: 1, w: 86, h: 139, offsetX: -28, offsetY: -44, empty: false },
      { sx: 193, sy: 1, w: 100, h: 183, offsetX: -58, offsetY: 2, empty: false },
      { sx: 295, sy: 1, w: 100, h: 183, offsetX: -58, offsetY: 2, empty: false },
      { sx: 397, sy: 1, w: 85, h: 191, offsetX: -41, offsetY: -40, empty: false },
      { sx: 484, sy: 1, w: 85, h: 191, offsetX: -41, offsetY: -40, empty: false },
      { sx: 571, sy: 1, w: 65, h: 113, offsetX: 36, offsetY: 41, empty: false },
      { sx: 638, sy: 1, w: 65, h: 113, offsetX: 36, offsetY: 41, empty: false },
      { sx: 705, sy: 1, w: 269, h: 320, offsetX: -133, offsetY: -185, empty: false },
      { sx: 1, sy: 323, w: 269, h: 320, offsetX: -133, offsetY: -185, empty: false },
      { sx: 272, sy: 323, w: 270, h: 270, offsetX: -133, offsetY: -190, empty: false },
      { sx: 544, sy: 323, w: 270, h: 270, offsetX: -133, offsetY: -190, empty: false },
      { sx: 1, sy: 645, w: 281, h: 277, offsetX: -140, offsetY: -193, empty: false },
      { sx: 284, sy: 645, w: 281, h: 277, offsetX: -140, offsetY: -193, empty: false },
      { sx: 567, sy: 645, w: 289, h: 285, offsetX: -144, offsetY: -197, empty: false },
      { sx: 1, sy: 932, w: 289, h: 285, offsetX: -144, offsetY: -197, empty: false },
      { sx: 292, sy: 932, w: 94, h: 59, offsetX: -57, offsetY: -120, empty: false },
      { sx: 388, sy: 932, w: 94, h: 59, offsetX: -57, offsetY: -120, empty: false },
      { sx: 484, sy: 932, w: 97, h: 61, offsetX: -60, offsetY: -127, empty: false },
      { sx: 583, sy: 932, w: 97, h: 61, offsetX: -60, offsetY: -127, empty: false },
    ],
  },
  skill_suolong04: {
    atlasUrl: '/zoro/atlas/skill_suolong04.png',
    fps: 24,
    frames: [
      { sx: 1, sy: 1, w: 218, h: 210, offsetX: -114, offsetY: -115, empty: false },
      { sx: 221, sy: 1, w: 218, h: 210, offsetX: -114, offsetY: -115, empty: false },
      { sx: 441, sy: 1, w: 251, h: 251, offsetX: -128, offsetY: -136, empty: false },
      { sx: 694, sy: 1, w: 251, h: 251, offsetX: -128, offsetY: -136, empty: false },
      { sx: 1, sy: 254, w: 241, h: 228, offsetX: -122, offsetY: -126, empty: false },
      { sx: 244, sy: 254, w: 241, h: 228, offsetX: -122, offsetY: -126, empty: false },
      { sx: 487, sy: 254, w: 221, h: 200, offsetX: -113, offsetY: -114, empty: false },
      { sx: 710, sy: 254, w: 221, h: 200, offsetX: -113, offsetY: -114, empty: false },
      { sx: 933, sy: 254, w: 1, h: 1, offsetX: -144, offsetY: -152, empty: true },
      { sx: 936, sy: 254, w: 1, h: 1, offsetX: -144, offsetY: -152, empty: true },
      { sx: 939, sy: 254, w: 1, h: 1, offsetX: -144, offsetY: -152, empty: true },
      { sx: 942, sy: 254, w: 1, h: 1, offsetX: -144, offsetY: -152, empty: true },
    ],
  },
  skill_suolong05: {
    atlasUrl: '/zoro/atlas/skill_suolong05.png',
    fps: 24,
    frames: [
      { sx: 1, sy: 1, w: 55, h: 58, offsetX: -28, offsetY: -92, empty: false },
      { sx: 58, sy: 1, w: 55, h: 58, offsetX: -28, offsetY: -92, empty: false },
      { sx: 115, sy: 1, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 172, sy: 1, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 1, sy: 63, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 58, sy: 63, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 115, sy: 63, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 172, sy: 63, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 1, sy: 125, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 58, sy: 125, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 115, sy: 125, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 172, sy: 125, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 1, sy: 187, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 58, sy: 187, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 115, sy: 187, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
      { sx: 172, sy: 187, w: 55, h: 60, offsetX: -28, offsetY: -94, empty: false },
    ],
  },
  buff_suolong01: {
    atlasUrl: '/zoro/atlas/buff_suolong01.png',
    fps: 24,
    frames: [
      { sx: 1, sy: 1, w: 187, h: 175, offsetX: -94, offsetY: -98, empty: false },
      { sx: 190, sy: 1, w: 187, h: 175, offsetX: -94, offsetY: -98, empty: false },
      { sx: 379, sy: 1, w: 184, h: 179, offsetX: -92, offsetY: -99, empty: false },
      { sx: 565, sy: 1, w: 184, h: 179, offsetX: -92, offsetY: -99, empty: false },
      { sx: 751, sy: 1, w: 167, h: 173, offsetX: -77, offsetY: -94, empty: false },
      { sx: 1, sy: 182, w: 167, h: 173, offsetX: -77, offsetY: -94, empty: false },
      { sx: 170, sy: 182, w: 175, h: 162, offsetX: -86, offsetY: -91, empty: false },
      { sx: 347, sy: 182, w: 175, h: 162, offsetX: -86, offsetY: -91, empty: false },
      { sx: 524, sy: 182, w: 178, h: 165, offsetX: -88, offsetY: -94, empty: false },
      { sx: 704, sy: 182, w: 178, h: 165, offsetX: -88, offsetY: -94, empty: false },
      { sx: 1, sy: 357, w: 152, h: 168, offsetX: -88, offsetY: -96, empty: false },
      { sx: 155, sy: 357, w: 152, h: 168, offsetX: -88, offsetY: -96, empty: false },
    ],
  },
};

export type ZoroSpriteState = 'idle' | 'running' | 'attack';
export type ZoroSpriteDirection =
  | 'east'
  | 'south-east'
  | 'south'
  | 'south-west'
  | 'west'
  | 'north-west'
  | 'north'
  | 'north-east';

export const ZORO_SPRITE_DIRECTIONS: readonly ZoroSpriteDirection[] = [
  'east',
  'south-east',
  'south',
  'south-west',
  'west',
  'north-west',
  'north',
  'north-east',
];

export const ZORO_SPRITE_CLIPS: Record<
  ZoroSpriteState,
  { folder: string; frameCount: number; fps: number }
> = {
  idle: { folder: 'idle', frameCount: 8, fps: 8 },
  running: { folder: 'running', frameCount: 8, fps: 13 },
  attack: { folder: 'attack', frameCount: 9, fps: 36 },
};

export function resolveZoroSpriteDirection(angleRad: number): ZoroSpriteDirection {
  const twoPi = Math.PI * 2;
  const norm = ((angleRad % twoPi) + twoPi) % twoPi;
  const octant = Math.round(norm / (Math.PI / 4)) % 8;
  return ZORO_SPRITE_DIRECTIONS[octant] ?? 'south';
}

export function getZoroSpriteFrameUrl(
  state: ZoroSpriteState,
  direction: ZoroSpriteDirection,
  frameIndex: number
): string {
  const clip = ZORO_SPRITE_CLIPS[state];
  const safeIndex = Math.max(0, Math.min(clip.frameCount - 1, Math.floor(frameIndex)));
  const padded = String(safeIndex).padStart(3, '0');
  return `/zoro/animations/${clip.folder}/${direction}/frame_${padded}.png`;
}

export function getZoroSpriteFrameSpec(
  actor: {
    facingAngle: number;
    isMoving: boolean;
    attackTimer: number;
    moveAnimTime: number;
  },
  time: number
): {
  state: ZoroSpriteState;
  direction: ZoroSpriteDirection;
  frameIndex: number;
  url: string;
} {
  const direction = resolveZoroSpriteDirection(actor.facingAngle);
  let state: ZoroSpriteState;
  let frameIndex: number;

  if (actor.attackTimer > 0) {
    state = 'attack';
    const progress = 1 - Math.min(1, Math.max(0, actor.attackTimer / 0.24));
    frameIndex = Math.min(ZORO_SPRITE_CLIPS.attack.frameCount - 1, Math.floor(progress * ZORO_SPRITE_CLIPS.attack.frameCount));
  } else if (actor.isMoving) {
    state = 'running';
    frameIndex =
      Math.floor(Math.max(0, actor.moveAnimTime) * ZORO_SPRITE_CLIPS.running.fps) %
      ZORO_SPRITE_CLIPS.running.frameCount;
  } else {
    state = 'idle';
    frameIndex =
      Math.floor(Math.max(0, time) * ZORO_SPRITE_CLIPS.idle.fps) %
      ZORO_SPRITE_CLIPS.idle.frameCount;
  }

  return {
    state,
    direction,
    frameIndex,
    url: getZoroSpriteFrameUrl(state, direction, frameIndex),
  };
}

export function getAllZoroSpriteUrls(): string[] {
  const urls: string[] = [];
  for (const state of Object.keys(ZORO_SPRITE_CLIPS) as ZoroSpriteState[]) {
    const clip = ZORO_SPRITE_CLIPS[state];
    for (const dir of ZORO_SPRITE_DIRECTIONS) {
      for (let i = 0; i < clip.frameCount; i++) {
        urls.push(getZoroSpriteFrameUrl(state, dir, i));
      }
    }
  }
  return urls;
}

export class ZoroAssetLoader {
  private images = new Map<string, HTMLImageElement>();
  private loading = new Set<string>();

  public preloadAll(): void {
    for (const skin of ZORO_SKIN_LIST) {
      this.getImage(skin.bodyUrl);
      this.getImage(skin.cannonUrl);
      this.getImage(skin.bullet1Url);
      this.getImage(skin.bullet2Url);
      this.getImage(skin.bullet3Url);
    }
    for (const anim of Object.values(ZORO_ANIMATIONS)) {
      this.getImage(anim.atlasUrl);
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
