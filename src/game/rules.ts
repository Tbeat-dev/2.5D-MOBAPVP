import { HERO_TO_TANK_ID } from '../catalog/tanks/catalog';
import { FLASH_SPELL_COOLDOWN, HEAL_SPELL_COOLDOWN } from './keybindings';
import type {
  Chest,
  Enemy,
  EnemyKind,
  GameMode,
  HeroId,
  Obstacle,
  Player,
  WaterPool,
  WorldData,
  ZoneEffect,
  ZoroSkinId,
} from './types';

export const WORLD_WIDTH = 1800;
export const WORLD_HEIGHT = 1300;
export const MAX_WAVES = 3;
export const DASH_COST = 28;
export const SKILL_COST = 25;
export const PVP_HP_MULTIPLIER = 4;
export const PVP_PLAYER_SPAWN = { x: 560, y: 685 };
export const PVP_BOT_SPAWN = { x: 1220, y: 685 };

// Deterministic PRNG for procedural foliage & ruins placement
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function angleDiff(from: number, to: number): number {
  return normalizeAngle(to - from);
}

export function resolveMovementFacingAngle(
  currentFacing: number,
  moveX: number,
  moveY: number,
  attackTimer: number,
  windupTimer = 0
): number {
  if (attackTimer <= 0 && windupTimer <= 0 && (moveX !== 0 || moveY !== 0)) {
    return Math.atan2(moveY, moveX);
  }
  return currentFacing;
}

export function getRpgSkillCost(heroId: HeroId, slot: 'q' | 'e' | 'r'): number {
  switch (heroId) {
    case 'zoro':
      return slot === 'q' ? 25 : slot === 'e' ? 20 : 35;
    case 'apocalypse':
      return slot === 'q' ? 25 : slot === 'e' ? 35 : 40;
    case 'chopper':
      return slot === 'q' ? 25 : slot === 'e' ? 35 : 30;
    case 'panda':
      return slot === 'q' ? 25 : slot === 'e' ? 35 : 40;
    case 'thor':
      return slot === 'q' ? 20 : slot === 'e' ? 35 : 45;
    case 'kakashi':
      return slot === 'q' ? 10 : slot === 'e' ? 75 : 25;
    case 'doraemon':
      return slot === 'q' ? 25 : slot === 'e' ? 60 : 35;
    case 'luffy':
      return slot === 'q' ? 25 : slot === 'e' ? 55 : 40;
    case 'sasuke':
      return slot === 'e' ? 100 : 0;
    case 'naruto':
    default:
      return slot === 'q' ? 25 : slot === 'e' ? 50 : 25;
  }
}

export function getRpgEffectiveSkillCost(
  actor: Pick<Player, 'heroId' | 'sasukeIndraReadyTimer' | 'sasukeCounterMarkTimer'> & {
    kakashiBorrowedHeroId?: HeroId | null;
    kakashiKamuiActive?: boolean;
  },
  slot: 'q' | 'e' | 'r'
): number {
  if (actor.heroId === 'sasuke') {
    if (slot === 'e' && actor.sasukeIndraReadyTimer > 0) return 0;
    if (slot === 'r' && actor.sasukeCounterMarkTimer > 0) return 0;
  }
  if (actor.heroId === 'kakashi') {
    if (slot === 'q' && actor.kakashiBorrowedHeroId) return 0;
    if (slot === 'e' && actor.kakashiKamuiActive) return 0;
  }
  return getRpgSkillCost(actor.heroId, slot);
}

export function createInitialPlayer(
  heroId: HeroId = 'zoro',
  zoroSkin: ZoroSkinId = '593',
  mode: GameMode = 'pve'
): Player {
  const tankId = HERO_TO_TANK_ID[heroId];
  const baseMaxHp =
    heroId === 'panda' || heroId === 'luffy'
      ? 135
      : heroId === 'zoro' || heroId === 'chopper'
        ? 120
        : heroId === 'naruto'
          ? 115
          : heroId === 'apocalypse' || heroId === 'thor' || heroId === 'doraemon' || heroId === 'sasuke'
            ? 110
            : 100;
  const maxHp = mode === 'pvp' ? baseMaxHp * PVP_HP_MULTIPLIER : baseMaxHp;
  const maxMana =
    heroId === 'thor' || heroId === 'kakashi' || heroId === 'doraemon'
      ? 150
      : heroId === 'chopper'
        ? 140
        : heroId === 'naruto' || heroId === 'sasuke'
          ? 100
          : 120;
  const baseDamage =
    heroId === 'naruto'
      ? 25
      : heroId === 'zoro' || heroId === 'panda' || heroId === 'kakashi' || heroId === 'luffy' || heroId === 'sasuke'
        ? 24
        : heroId === 'thor'
          ? 23
          : 22;

  const chopperShield = heroId === 'chopper' ? Math.round(maxHp * 0.25) : 0;

  let qMaxCd = 6;
  let qMaxCharges = 1;
  let qRechargeInterval = 0;
  let eMaxCd = 10;
  let eMaxCharges = 1;
  let eRechargeInterval = 0;
  let rMaxCd = 8;
  let rMaxCharges = 1;
  let rRechargeInterval = 0;

  if (heroId === 'zoro') {
    qMaxCd = 10;
    eMaxCd = 1.5;
    eMaxCharges = 3;
    eRechargeInterval = 10;
    rMaxCd = 10;
  } else if (heroId === 'apocalypse') {
    qMaxCd = 6;
    eMaxCd = 25;
    rMaxCd = 8;
  } else if (heroId === 'chopper') {
    qMaxCd = 6;
    eMaxCd = 25;
    rMaxCd = 4;
    rMaxCharges = 2;
    rRechargeInterval = 8;
  } else if (heroId === 'panda') {
    qMaxCd = 8;
    eMaxCd = 20;
    rMaxCd = 6;
  } else if (heroId === 'thor') {
    qMaxCd = 3;
    qMaxCharges = 2;
    qRechargeInterval = 6;
    eMaxCd = 25;
    rMaxCd = 8;
  } else if (heroId === 'kakashi') {
    qMaxCd = 7;
    eMaxCd = 30;
    rMaxCd = 8;
  } else if (heroId === 'doraemon') {
    qMaxCd = 8;
    eMaxCd = 25;
    rMaxCd = 8;
  } else if (heroId === 'luffy') {
    qMaxCd = 8;
    eMaxCd = 25;
    rMaxCd = 10;
  } else if (heroId === 'sasuke') {
    qMaxCd = 6;
    eMaxCd = 20;
    rMaxCd = 8;
  } else {
    qMaxCd = 5;
    eMaxCd = 25;
    rMaxCd = 8;
  }

  const spawnX = mode === 'pvp' ? PVP_PLAYER_SPAWN.x : 900;
  const spawnY = mode === 'pvp' ? PVP_PLAYER_SPAWN.y : 720;
  const facingAngle = mode === 'pvp' ? 0 : Math.PI * 0.5;

  return {
    id: 1,
    isBot: false,
    team: 'player',
    heroId,
    tankId,
    zoroSkin,
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    radius: tankId ? 18 : 15,
    hp: maxHp,
    maxHp,
    ghostHp: maxHp,
    shield: chopperShield,
    shieldTimer: 0,
    shieldSource: heroId === 'chopper' ? 'chopperPassive' : undefined,
    chopperShieldReturnTimer: 0,
    stamina: 100,
    maxStamina: 100,
    mana: maxMana,
    maxMana,
    swordLevel: 1,
    baseDamage,
    facingAngle,
    walkDist: 0,
    moveAnimTime: 0,
    isMoving: false,
    squashX: 1,
    squashY: 1,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: Math.cos(facingAngle),
    dashDirY: Math.sin(facingAngle),
    dashSealedTimer: 0,
    iframeTimer: 0,
    hitFlashTimer: 0,
    attackTimer: 0,
    attackCooldown: 0,
    comboStep: 0,
    comboResetTimer: 0,
    skillCooldown: 0,
    attackBuffered: false,
    attackBufferTimer: 0,
    dashBuffered: false,
    dashBufferTimer: 0,
    afterImageTick: 0,

    qCd: 0,
    qMaxCd,
    qCharges: qMaxCharges,
    qMaxCharges,
    qRechargeTimer: 0,
    qRechargeInterval,
    eCd: 0,
    eMaxCd,
    eCharges: eMaxCharges,
    eMaxCharges,
    eRechargeTimer: 0,
    eRechargeInterval,
    rCd: 0,
    rMaxCd,
    rCharges: rMaxCharges,
    rMaxCharges,
    rRechargeTimer: 0,
    rRechargeInterval,

    healCd: 0,
    healMaxCd: HEAL_SPELL_COOLDOWN,
    flashCd: 0,
    flashMaxCd: FLASH_SPELL_COOLDOWN,

    windupTimer: 0,
    windupSlot: null,
    windupAimX: spawnX,
    windupAimY: spawnY,
    windupTargetId: undefined,
    speedBoostTimer: 0,
    speedBoostPct: 0,
    damageReduction: 0,
    damageReductionTimer: 0,
    forcedMotion: null,

    scatterShots: 0,
    parryTimer: 0,
    reflectCharges: 0,
    reflectWindowTimer: 0,

    apocReloadTimer: heroId === 'apocalypse' ? 3.0 : 0,
    apocBurstReady: false,
    apocCastBurstCount: 0,
    apocAspdBoostTimer: 0,
    apocPassiveCd: 0,
    apocHealTicks: 0,
    apocHealTickTimer: 0,

    chopperAura: null,
    pandaAura: null,

    stunTimer: 0,
    rootTimer: 0,
    silenceTimer: 0,
    slowTimer: 0,
    slowPct: 0,
    oniMarkTimer: 0,
    thorMarkStacks: 0,
    thorMarkTimer: 0,
    thorMarkImmunityTimer: 0,

    narutoShots: 0,
    narutoQBuffTimer: 0,
    narutoNineTailsTimer: 0,
    narutoEnergyTimer: heroId === 'naruto' ? 3.0 : 0,
    narutoEMarkTimer: 0,
    narutoCloneStacks: 0,
    narutoCloneMarkTimer: 0,

    kakashiQShots: 0,
    kakashiQBuffTimer: 0,
    kakashiBorrowedHeroId: null,
    kakashiEmpowerTimer: 0,
    kakashiVanishTimer: 0,
    kakashiPassiveStacks: 0,
    kakashiPassiveTimer: 0,
    kakashiSubCd: 0,
    kakashiStealthTimer: 0,
    kakashiEnergyTimer: heroId === 'kakashi' ? 1.0 : 0,

    doraemonFlightTimer: 0,
    doraemonPassiveCd: 0,
    doraemonPortalTimer: 0,
    doraemonTrapHealCd: 0,
    doraemonTrapTickCd: 0,
    doraemonEMarkTimer: 0,
    doraemonSpaceMarkTimer: 0,

    luffyPassiveCd: 0,
    luffyChannelTimer: 0,
    luffyChannelAngle: 0,

    sasukeSusanooTimer: 0,
    sasukeIndraReadyTimer: 0,
    sasukeCounterStanceTimer: 0,
    sasukeCounterMarkTimer: 0,
    sasukeCounterTargetId: 0,
    sasukeStealthTimer: 0,
    sasukeWardCount: 0,
    sasukeWardTimer: 0,
    sasukeEnergyTimer: heroId === 'sasuke' ? 1.0 : 0,
    sasukeEMarkTimer: 0,
    amaterasuTimer: 0,
    amaterasuTickTimer: 0,
    amaterasuSpreadTimer: 0,
    amaterasuChainEnd: 0,
    amaterasuPower: 0,
    amaterasuOwner: undefined,
    amaterasuForm: false,
  };
}

export function createPvpBot(
  heroId: HeroId = 'apocalypse',
  zoroSkin: ZoroSkinId = '593'
): Player {
  const bot = createInitialPlayer(heroId, zoroSkin, 'pvp');
  bot.id = 2;
  bot.isBot = true;
  bot.team = 'bot';
  bot.x = PVP_BOT_SPAWN.x;
  bot.y = PVP_BOT_SPAWN.y;
  bot.facingAngle = Math.PI;
  bot.dashDirX = -1;
  bot.dashDirY = 0;
  bot.windupAimX = PVP_PLAYER_SPAWN.x;
  bot.windupAimY = PVP_PLAYER_SPAWN.y;
  return bot;
}

export function getPlayerPower(p: Pick<Player, 'baseDamage' | 'swordLevel'>): number {
  return p.baseDamage * (1 + (p.swordLevel - 1) * 0.25);
}

export function getKakashiEffectivePower(
  p: Pick<Player, 'heroId' | 'baseDamage' | 'swordLevel' | 'kakashiPassiveStacks'>
): number {
  const base = getPlayerPower(p);
  if (p.heroId !== 'kakashi') return base;
  return base * getKakashiSkillMultiplier(p.kakashiPassiveStacks);
}

export function buildWorldData(): WorldData {
  const rng = createSeededRng(42091);

  const waterPools: WaterPool[] = [
    { cx: 520, cy: 840, rx: 165, ry: 105 },
    { cx: 1320, cy: 420, rx: 140, ry: 88 },
  ];

  const obstacles: Obstacle[] = [
    // Temple broken perimeter walls (leaving wide entrances >= 140px)
    { id: 'w-nw', x: 640, y: 420, w: 150, h: 38, kind: 'wall' },
    { id: 'w-ne', x: 1010, y: 420, w: 150, h: 38, kind: 'wall' },
    { id: 'w-sw', x: 640, y: 920, w: 150, h: 38, kind: 'wall' },
    { id: 'w-se', x: 1010, y: 920, w: 150, h: 38, kind: 'wall' },
    // Temple courtyard pillars
    { id: 'p-1', x: 700, y: 550, w: 38, h: 42, kind: 'pillar' },
    { id: 'p-2', x: 1062, y: 550, w: 38, h: 42, kind: 'pillar' },
    { id: 'p-3', x: 700, y: 785, w: 38, h: 42, kind: 'pillar' },
    { id: 'p-4', x: 1062, y: 785, w: 38, h: 42, kind: 'pillar' },
    // Runic obelisks
    { id: 'ob-1', x: 882, y: 520, w: 36, h: 40, kind: 'obelisk' },
    { id: 'ob-2', x: 310, y: 460, w: 36, h: 40, kind: 'obelisk' },
    { id: 'ob-3', x: 1450, y: 880, w: 36, h: 40, kind: 'obelisk' },
    // Ancient forest trees framing clearings
    { id: 't-1', x: 200, y: 200, w: 54, h: 52, kind: 'tree' },
    { id: 't-2', x: 430, y: 170, w: 54, h: 52, kind: 'tree' },
    { id: 't-3', x: 160, y: 630, w: 54, h: 52, kind: 'tree' },
    { id: 't-4', x: 240, y: 1040, w: 54, h: 52, kind: 'tree' },
    { id: 't-5', x: 560, y: 1120, w: 54, h: 52, kind: 'tree' },
    { id: 't-6', x: 1180, y: 1090, w: 54, h: 52, kind: 'tree' },
    { id: 't-7', x: 1560, y: 1030, w: 54, h: 52, kind: 'tree' },
    { id: 't-8', x: 1580, y: 640, w: 54, h: 52, kind: 'tree' },
    { id: 't-9', x: 1520, y: 220, w: 54, h: 52, kind: 'tree' },
    { id: 't-10', x: 1120, y: 190, w: 54, h: 52, kind: 'tree' },
    { id: 't-11', x: 860, y: 150, w: 54, h: 52, kind: 'tree' },
    { id: 't-12', x: 1320, y: 690, w: 54, h: 52, kind: 'tree' },
  ];

  const braziers = [
    { x: 785, y: 620, radius: 175, phase: 0.2 },
    { x: 1015, y: 620, radius: 175, phase: 1.9 },
    { x: 785, y: 780, radius: 175, phase: 3.1 },
    { x: 1015, y: 780, radius: 175, phase: 4.4 },
    { x: 350, y: 520, radius: 160, phase: 2.6 },
    { x: 1470, y: 840, radius: 160, phase: 5.0 },
  ];

  const flagstones: WorldData['flagstones'] = [];
  for (let gx = 650; gx <= 1130; gx += 48) {
    for (let gy = 450; gy <= 900; gy += 48) {
      if (rng() > 0.14) {
        flagstones.push({
          x: gx + (rng() - 0.5) * 4,
          y: gy + (rng() - 0.5) * 4,
          w: 40 + rng() * 5,
          h: 40 + rng() * 5,
          shade: 0.85 + rng() * 0.3,
        });
      }
    }
  }

  const grass: WorldData['grass'] = [];
  for (let i = 0; i < 420; i++) {
    const x = 90 + rng() * (WORLD_WIDTH - 180);
    const y = 90 + rng() * (WORLD_HEIGHT - 180);
    if (isPointInWater(x, y, waterPools, 18)) continue;
    if (x > 665 && x < 1135 && y > 455 && y < 915 && rng() < 0.78) continue;
    if (isPointInsideObstacle(x, y, obstacles, 14)) continue;
    grass.push({
      x,
      y,
      blades: 3 + Math.floor(rng() * 3),
      height: 11 + rng() * 9,
      phase: rng() * Math.PI * 2,
      tint: rng(),
    });
  }

  const fireflies: WorldData['fireflies'] = [];
  for (let i = 0; i < 46; i++) {
    const bx = 120 + rng() * (WORLD_WIDTH - 240);
    const by = 120 + rng() * (WORLD_HEIGHT - 240);
    fireflies.push({
      x: bx,
      y: by,
      baseX: bx,
      baseY: by,
      phase: rng() * Math.PI * 2,
      speed: 0.7 + rng() * 0.9,
      color: rng() > 0.35 ? '#d9ff70' : '#5af5e8',
    });
  }

  return {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,
    obstacles,
    waterPools,
    braziers,
    grass,
    fireflies,
    flagstones,
  };
}

export function createInitialChests(): Chest[] {
  return [
    {
      id: 'chest-1',
      x: 340,
      y: 350,
      opened: false,
      openAnim: 0,
      reward: 'sword',
      label: 'Cường Hóa Cổ Khí (+25% Sát thương)',
    },
    {
      id: 'chest-2',
      x: 1480,
      y: 320,
      opened: false,
      openAnim: 0,
      reward: 'heal',
      label: 'Suối Nguồn Cổ (+50 HP & +45 MP)',
    },
    {
      id: 'chest-3',
      x: 420,
      y: 1080,
      opened: false,
      openAnim: 0,
      reward: 'heal',
      label: 'Thuốc Trường Sinh (+50 HP & +45 MP)',
    },
    {
      id: 'chest-4',
      x: 1470,
      y: 1040,
      opened: false,
      openAnim: 0,
      reward: 'sword',
      label: 'Ấn Ký Chiến Thần (+25% Sát thương)',
    },
  ];
}

export function isPointInWater(
  x: number,
  y: number,
  pools: WaterPool[],
  pad = 0
): boolean {
  for (const p of pools) {
    const dx = (x - p.cx) / (p.rx + pad);
    const dy = (y - p.cy) / (p.ry + pad);
    if (dx * dx + dy * dy <= 1) return true;
  }
  return false;
}

export function isPointInsideObstacle(
  x: number,
  y: number,
  obstacles: Obstacle[],
  pad = 0
): boolean {
  for (const ob of obstacles) {
    if (
      x >= ob.x - pad &&
      x <= ob.x + ob.w + pad &&
      y >= ob.y - pad &&
      y <= ob.y + ob.h + pad
    ) {
      return true;
    }
  }
  return false;
}

export function resolveCircleObstacles(
  pos: { x: number; y: number },
  radius: number,
  obstacles: Obstacle[],
  worldW = WORLD_WIDTH,
  worldH = WORLD_HEIGHT
): void {
  const margin = 48;
  pos.x = clamp(pos.x, margin + radius, worldW - margin - radius);
  pos.y = clamp(pos.y, margin + radius, worldH - margin - radius);

  for (const ob of obstacles) {
    const closestX = clamp(pos.x, ob.x, ob.x + ob.w);
    const closestY = clamp(pos.y, ob.y, ob.y + ob.h);
    const dx = pos.x - closestX;
    const dy = pos.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq < radius * radius) {
      if (distSq > 0.0001) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        pos.x += (dx / dist) * push;
        pos.y += (dy / dist) * push;
      } else {
        const leftPen = pos.x - ob.x;
        const rightPen = ob.x + ob.w - pos.x;
        const topPen = pos.y - ob.y;
        const bottomPen = ob.y + ob.h - pos.y;
        const minPen = Math.min(leftPen, rightPen, topPen, bottomPen);
        if (minPen === leftPen) pos.x = ob.x - radius;
        else if (minPen === rightPen) pos.x = ob.x + ob.w + radius;
        else if (minPen === topPen) pos.y = ob.y - radius;
        else pos.y = ob.y + ob.h + radius;
      }
    }
  }
}

export function segmentIntersectsObstacle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  obstacles: Obstacle[],
  pad = 0
): boolean {
  const steps = Math.max(4, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = lerp(x1, x2, t);
    const py = lerp(y1, y2, t);
    if (isPointInsideObstacle(px, py, obstacles, pad)) return true;
  }
  return false;
}

export function computeObstacleSafeDestination(
  startX: number,
  startY: number,
  dirX: number,
  dirY: number,
  maxDist: number,
  radius: number,
  obstacles: Obstacle[],
  worldW = WORLD_WIDTH,
  worldH = WORLD_HEIGHT
): { x: number; y: number } {
  const len = Math.max(1e-6, Math.hypot(dirX, dirY));
  const ux = dirX / len;
  const uy = dirY / len;
  const step = 10;
  const steps = Math.max(1, Math.floor(maxDist / step));
  let safeX = startX;
  let safeY = startY;
  const margin = 48;

  for (let i = 1; i <= steps; i++) {
    const d = Math.min(maxDist, i * step);
    const tx = startX + ux * d;
    const ty = startY + uy * d;
    if (
      tx < margin + radius ||
      tx > worldW - margin - radius ||
      ty < margin + radius ||
      ty > worldH - margin - radius ||
      isPointInsideObstacle(tx, ty, obstacles, radius)
    ) {
      break;
    }
    safeX = tx;
    safeY = ty;
  }
  return { x: safeX, y: safeY };
}

export function computeBlinkDestination(
  startX: number,
  startY: number,
  aimX: number,
  aimY: number,
  maxDist: number,
  radius: number,
  obstacles: Obstacle[],
  worldW = WORLD_WIDTH,
  worldH = WORLD_HEIGHT
): { x: number; y: number } {
  const dx = aimX - startX;
  const dy = aimY - startY;
  const rawDist = Math.hypot(dx, dy);
  const angle = rawDist > 1 ? Math.atan2(dy, dx) : 0;
  const targetDist = Math.min(maxDist, Math.max(36, rawDist));
  const margin = 48;

  for (let d = targetDist; d >= 0; d -= 8) {
    const cand = {
      x: clamp(startX + Math.cos(angle) * d, margin + radius, worldW - margin - radius),
      y: clamp(startY + Math.sin(angle) * d, margin + radius, worldH - margin - radius),
    };
    if (!isPointInsideObstacle(cand.x, cand.y, obstacles, radius)) {
      return cand;
    }
  }
  return { x: startX, y: startY };
}

export function isPointInStrip(
  px: number,
  py: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  length: number,
  halfWidth: number
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const segLen = Math.hypot(dx, dy);
  if (segLen < 1e-6) return Math.hypot(px - x1, py - y1) <= halfWidth;
  const ux = dx / segLen;
  const uy = dy / segLen;
  const relX = px - x1;
  const relY = py - y1;
  const along = relX * ux + relY * uy;
  const perp = Math.abs(-relX * uy + relY * ux);
  return along >= -halfWidth * 0.5 && along <= Math.max(segLen, length) + halfWidth * 0.5 && perp <= halfWidth;
}

export function isPointInCone(
  px: number,
  py: number,
  ox: number,
  oy: number,
  aimX: number,
  aimY: number,
  range: number,
  angleDeg: number
): boolean {
  const dx = px - ox;
  const dy = py - oy;
  const dist = Math.hypot(dx, dy);
  if (dist > range) return false;
  if (dist < 10) return true;
  const aimAng = Math.atan2(aimY - oy, aimX - ox);
  const targetAng = Math.atan2(dy, dx);
  const halfRad = ((angleDeg * 0.5) * Math.PI) / 180;
  return Math.abs(angleDiff(aimAng, targetAng)) <= halfRad;
}

export function computeApocMissileDamage(power: number, dist: number): number {
  const t = clamp(dist / 840, 0, 1);
  return Math.round(power * (2.03 + 3.15 * t));
}

export function applyPlayerDamageWithShield(
  player: Player,
  rawAmount: number
): { hpLoss: number; shieldLoss: number; brokeChopperShield: boolean } {
  const mitigated =
    player.damageReductionTimer > 0
      ? Math.max(1, Math.round(rawAmount * (1 - clamp(player.damageReduction, 0, 0.85))))
      : Math.max(1, Math.round(rawAmount));

  let shieldLoss = 0;
  let hpLoss = mitigated;
  let brokeChopperShield = false;

  if (player.shield > 0) {
    shieldLoss = Math.min(player.shield, mitigated);
    player.shield -= shieldLoss;
    hpLoss = mitigated - shieldLoss;
    if (player.shield <= 0) {
      player.shield = 0;
      if (player.shieldSource === 'chopperPassive' && player.heroId === 'chopper') {
        brokeChopperShield = true;
        player.chopperShieldReturnTimer = 15.0;
      }
      player.shieldSource = undefined;
    }
  }

  if (hpLoss > 0) {
    player.hp = Math.max(0, player.hp - hpLoss);
  }
  return { hpLoss, shieldLoss, brokeChopperShield };
}

export interface ThorMarkableTarget {
  thorMarkStacks: number;
  thorMarkTimer: number;
  thorMarkImmunityTimer: number;
  stunTimer: number;
}

export function applyThorMarkToTarget(
  target: ThorMarkableTarget
): 'none' | 'mark1' | 'mark2' | 'stun' {
  if (target.thorMarkImmunityTimer > 0) return 'none';
  target.thorMarkStacks += 1;
  target.thorMarkTimer = 4.0;
  if (target.thorMarkStacks >= 3) {
    target.thorMarkStacks = 0;
    target.thorMarkTimer = 0;
    target.thorMarkImmunityTimer = 3.0;
    target.stunTimer = Math.max(target.stunTimer, 1.5);
    return 'stun';
  }
  return target.thorMarkStacks === 1 ? 'mark1' : 'mark2';
}

export function applyThorMarkToEnemy(
  enemy: Enemy
): 'none' | 'mark1' | 'mark2' | 'stun' {
  if (enemy.aiState === 'ko') return 'none';
  const res = applyThorMarkToTarget(enemy);
  if (res === 'stun' && (enemy.aiState === 'windup' || enemy.aiState === 'attack')) {
    enemy.aiState = 'chase';
    enemy.stateTimer = 0;
  }
  return res;
}

export function triggerZoroOniMarkHit(player: Player): number {
  const heal = Math.max(1, Math.round(getPlayerPower(player) * 0.25));
  player.hp = Math.min(player.maxHp, player.hp + heal);
  player.qCd = Math.max(0, player.qCd - 0.5);
  player.eCd = Math.max(0, player.eCd - 0.5);
  player.rCd = Math.max(0, player.rCd - 0.5);
  if (player.eRechargeTimer > 0) {
    player.eRechargeTimer = Math.max(0.01, player.eRechargeTimer - 0.5);
  }
  return heal;
}

export interface NarutoMeleeComboSpec {
  step: 1 | 2 | 3;
  animation: 'yingfenshenjiansu' | 'buff_xuanwo_r01' | 'skill_xuanwo_r01';
  scale: number;
  forwardOffset: number;
  playbackRate: number;
  isSpherical: boolean;
  reach: number;
  arc: number;
  damageMultiplier: number;
  knockback: number;
  lunge: number;
}

export const NARUTO_BASIC_COMBO_SPECS: readonly NarutoMeleeComboSpec[] = [
  {
    step: 1,
    animation: 'yingfenshenjiansu',
    scale: 0.92,
    forwardOffset: 40,
    playbackRate: 1.5,
    isSpherical: false,
    reach: 94,
    arc: Math.PI * 0.96,
    damageMultiplier: 1.0,
    knockback: 95,
    lunge: 135,
  },
  {
    step: 2,
    animation: 'buff_xuanwo_r01',
    scale: 0.48,
    forwardOffset: 22,
    playbackRate: 1.65,
    isSpherical: true,
    reach: 104,
    arc: Math.PI * 0.88,
    damageMultiplier: 1.18,
    knockback: 125,
    lunge: 155,
  },
  {
    step: 3,
    animation: 'skill_xuanwo_r01',
    scale: 0.62,
    forwardOffset: 46,
    playbackRate: 1.45,
    isSpherical: true,
    reach: 114,
    arc: Math.PI * 1.14,
    damageMultiplier: 1.42,
    knockback: 185,
    lunge: 180,
  },
];

export function getNarutoBasicComboSpec(comboStep: number): NarutoMeleeComboSpec {
  return NARUTO_BASIC_COMBO_SPECS[comboStep - 1] ?? NARUTO_BASIC_COMBO_SPECS[0];
}

export interface KakashiMeleeComboSpec {
  step: 1 | 2 | 3;
  animation: 'buff_leiqie' | 'normal_bullet_blow02' | 'leiqie';
  scale: number;
  forwardOffset: number;
  playbackRate: number;
  isSpherical: boolean;
  reach: number;
  arc: number;
  damageMultiplier: number;
  knockback: number;
  lunge: number;
}

export const KAKASHI_BASIC_COMBO_SPECS: readonly KakashiMeleeComboSpec[] = [
  {
    step: 1,
    animation: 'buff_leiqie',
    scale: 0.72,
    forwardOffset: 38,
    playbackRate: 1.5,
    isSpherical: false,
    reach: 94,
    arc: Math.PI * 0.96,
    damageMultiplier: 1.0,
    knockback: 95,
    lunge: 135,
  },
  {
    step: 2,
    animation: 'normal_bullet_blow02',
    scale: 0.88,
    forwardOffset: 42,
    playbackRate: 1.55,
    isSpherical: true,
    reach: 104,
    arc: Math.PI * 0.9,
    damageMultiplier: 1.18,
    knockback: 125,
    lunge: 155,
  },
  {
    step: 3,
    animation: 'leiqie',
    scale: 0.68,
    forwardOffset: 46,
    playbackRate: 1.45,
    isSpherical: true,
    reach: 114,
    arc: Math.PI * 1.14,
    damageMultiplier: 1.42,
    knockback: 185,
    lunge: 180,
  },
];

export function getKakashiBasicComboSpec(comboStep: number): KakashiMeleeComboSpec {
  return KAKASHI_BASIC_COMBO_SPECS[comboStep - 1] ?? KAKASHI_BASIC_COMBO_SPECS[0];
}

export interface SasukeMeleeComboSpec {
  step: 1 | 2 | 3;
  animation: 'normal_bullet_blow02' | 'buff_zuozhu03' | 'skill_zuozhu01';
  scale: number;
  forwardOffset: number;
  playbackRate: number;
  isSpherical: boolean;
  reach: number;
  arc: number;
  damageMultiplier: number;
  knockback: number;
  lunge: number;
}

export const SASUKE_BASIC_COMBO_SPECS: readonly SasukeMeleeComboSpec[] = [
  {
    step: 1,
    animation: 'normal_bullet_blow02',
    scale: 0.92,
    forwardOffset: 38,
    playbackRate: 1.55,
    isSpherical: true,
    reach: 96,
    arc: Math.PI * 0.96,
    damageMultiplier: 1.0,
    knockback: 90,
    lunge: 140,
  },
  {
    step: 2,
    animation: 'buff_zuozhu03',
    scale: 0.56,
    forwardOffset: 42,
    playbackRate: 1.65,
    isSpherical: true,
    reach: 106,
    arc: Math.PI * 0.94,
    damageMultiplier: 1.18,
    knockback: 120,
    lunge: 160,
  },
  {
    step: 3,
    animation: 'skill_zuozhu01',
    scale: 0.78,
    forwardOffset: 46,
    playbackRate: 1.5,
    isSpherical: true,
    reach: 118,
    arc: Math.PI * 1.16,
    damageMultiplier: 1.45,
    knockback: 185,
    lunge: 190,
  },
];

export function getSasukeBasicComboSpec(comboStep: number): SasukeMeleeComboSpec {
  return SASUKE_BASIC_COMBO_SPECS[comboStep - 1] ?? SASUKE_BASIC_COMBO_SPECS[0];
}

export function getKakashiSkillMultiplier(stacks: number): number {
  return 1 + 0.05 * clamp(stacks, 0, 5);
}

export function grantKakashiMasteryStack(attacker: Player): number {
  attacker.kakashiPassiveStacks = Math.min(5, attacker.kakashiPassiveStacks + 1);
  attacker.kakashiPassiveTimer = 5.0;
  attacker.mana = Math.min(attacker.maxMana, attacker.mana + 10);
  return attacker.kakashiPassiveStacks;
}

export function computeKakashiSkillPassiveTrueDamage(effectiveAttack: number): number {
  return Math.max(1, Math.round(effectiveAttack * 0.5));
}

export const KAKASHI_COPY_RANGE = 420;

export function resolveKakashiPveCopyHero(kind: EnemyKind): HeroId {
  switch (kind) {
    case 'slime':
      return 'chopper';
    case 'skeleton':
      return 'zoro';
    case 'acolyte':
    default:
      return 'apocalypse';
  }
}

export interface KakashiCopyTargetResult {
  heroId: HeroId;
  x: number;
  y: number;
}

export function findKakashiCopyTarget(
  caster: Pick<Player, 'x' | 'y'>,
  mode: GameMode,
  aimX: number,
  aimY: number,
  pvpOpponent: Pick<Player, 'heroId' | 'x' | 'y' | 'radius' | 'hp' | 'sasukeStealthTimer' | 'kakashiStealthTimer'> | null,
  enemies: readonly Pick<Enemy, 'kind' | 'x' | 'y' | 'radius' | 'aiState'>[]
): KakashiCopyTargetResult | null {
  if (mode === 'pvp') {
    if (!pvpOpponent || pvpOpponent.hp <= 0) return null;
    const isStealthed =
      (pvpOpponent.heroId === 'sasuke' && pvpOpponent.sasukeStealthTimer > 0) ||
      (pvpOpponent.heroId === 'kakashi' && pvpOpponent.kakashiStealthTimer > 0);
    if (isStealthed) return null;
    if (Math.hypot(pvpOpponent.x - caster.x, pvpOpponent.y - caster.y) > KAKASHI_COPY_RANGE + pvpOpponent.radius) {
      return null;
    }
    return {
      heroId: pvpOpponent.heroId,
      x: pvpOpponent.x,
      y: pvpOpponent.y,
    };
  }

  let bestScore = Infinity;
  let best: KakashiCopyTargetResult | null = null;
  for (const en of enemies) {
    if (en.aiState === 'ko') continue;
    if (Math.hypot(en.x - caster.x, en.y - caster.y) > KAKASHI_COPY_RANGE + en.radius) continue;
    const score = Math.hypot(en.x - aimX, en.y - aimY);
    if (score < bestScore) {
      bestScore = score;
      best = {
        heroId: resolveKakashiPveCopyHero(en.kind),
        x: en.x,
        y: en.y,
      };
    }
  }
  return best;
}

export interface DoraemonMarkableTarget {
  maxHp: number;
  doraemonEMarkTimer: number;
  doraemonSpaceMarkTimer: number;
}

export function applyDoraemonMark(
  target: DoraemonMarkableTarget,
  kind: 'e' | 'space'
): { pairedTriggered: boolean; trueDamage: number; rootDuration: number } {
  if (kind === 'e') {
    target.doraemonEMarkTimer = 3.0;
  } else {
    target.doraemonSpaceMarkTimer = 3.0;
  }
  if (target.doraemonEMarkTimer > 0 && target.doraemonSpaceMarkTimer > 0) {
    target.doraemonEMarkTimer = 0;
    target.doraemonSpaceMarkTimer = 0;
    return {
      pairedTriggered: true,
      trueDamage: Math.max(4, Math.round(target.maxHp * 0.1)),
      rootDuration: 2.0,
    };
  }
  return { pairedTriggered: false, trueDamage: 0, rootDuration: 0 };
}

export function triggerDoraemonDamageSpeedBoost(victim: Player): boolean {
  if (victim.heroId !== 'doraemon' || victim.hp <= 0) {
    return false;
  }
  victim.speedBoostTimer = Math.max(victim.speedBoostTimer, 2.0);
  victim.speedBoostPct = Math.max(victim.speedBoostPct, 0.25);
  return true;
}

export function getDoraemonTrapLineAngle(aimAngle: number): number {
  return aimAngle + Math.PI * 0.5;
}

export function triggerDoraemonFlightPassive(victim: Player): boolean {
  if (
    victim.heroId !== 'doraemon' ||
    victim.hp <= 0 ||
    victim.hp >= victim.maxHp * 0.3 ||
    victim.doraemonPassiveCd > 0
  ) {
    return false;
  }
  victim.doraemonPassiveCd = 30.0;
  victim.doraemonFlightTimer = 4.0;
  victim.iframeTimer = Math.max(victim.iframeTimer, 4.0);
  victim.stunTimer = 0;
  victim.rootTimer = 0;
  victim.silenceTimer = 0;
  victim.slowTimer = 0;
  victim.slowPct = 0;
  victim.speedBoostTimer = Math.max(victim.speedBoostTimer, 4.0);
  victim.speedBoostPct = Math.max(victim.speedBoostPct, 0.5);
  return true;
}

export function endDoraemonFlight(actor: Player): boolean {
  if (actor.doraemonFlightTimer <= 0) return false;
  actor.doraemonFlightTimer = 0;
  actor.iframeTimer = Math.min(actor.iframeTimer, 0.05);
  if (actor.speedBoostPct <= 0.5 && actor.speedBoostTimer <= 4.0) {
    actor.speedBoostTimer = 0;
    actor.speedBoostPct = 0;
  }
  return true;
}

export function computeNarutoEnhancedShotDamage(
  power: number,
  dist: number,
  nineTailsActive: boolean,
  vortexMarked: boolean
): number {
  const distScale = 0.75 + clamp(dist / 480, 0, 1);
  const nineTailsMult = nineTailsActive ? 1.5 : 1;
  const markMult = vortexMarked ? 1.5 : 1;
  return Math.max(1, Math.round(power * distScale * nineTailsMult * markMult));
}

export function applyNarutoBasicHitPassive(
  attacker: Player,
  target?: { mana: number }
): number {
  const stolen = target ? Math.min(target.mana, 5) : 0;
  if (target) {
    target.mana = Math.max(0, target.mana - 5);
  }
  attacker.mana = Math.min(attacker.maxMana, attacker.mana + 5);
  attacker.qCd = Math.max(0, attacker.qCd - attacker.qMaxCd * 0.05);
  attacker.eCd = Math.max(0, attacker.eCd - attacker.eMaxCd * 0.05);
  attacker.rCd = Math.max(0, attacker.rCd - attacker.rMaxCd * 0.05);
  return stolen;
}

export interface NarutoMarkableTarget {
  maxHp: number;
  narutoCloneStacks: number;
  narutoCloneMarkTimer: number;
  slowTimer: number;
  slowPct: number;
}

export function applyNarutoCloneStack(
  target: NarutoMarkableTarget
): { triggered: boolean; stacks: number; trueDamage: number } {
  target.narutoCloneStacks += 1;
  target.narutoCloneMarkTimer = 1.5;
  if (target.narutoCloneStacks >= 4) {
    target.narutoCloneStacks = 0;
    target.narutoCloneMarkTimer = 0;
    target.slowTimer = Math.max(target.slowTimer, 1.5);
    target.slowPct = Math.max(target.slowPct, 0.5);
    return {
      triggered: true,
      stacks: 0,
      trueDamage: Math.max(2, Math.round(target.maxHp * 0.1)),
    };
  }
  return {
    triggered: false,
    stacks: target.narutoCloneStacks,
    trueDamage: 0,
  };
}

export function applyLuffyPhysicalMitigation(amount: number, isSkill: boolean): number {
  if (isSkill || amount <= 0) return amount;
  return Math.max(1, Math.round(amount * 0.82));
}

export function tryTriggerLuffyLastStandPassive(
  victim: Player,
  incomingDamage: number
): boolean {
  if (
    victim.heroId !== 'luffy' ||
    victim.luffyPassiveCd > 0 ||
    victim.hp <= 0 ||
    incomingDamage <= 0
  ) {
    return false;
  }
  const threshold = victim.maxHp * 0.4;
  if (victim.hp - incomingDamage >= threshold) {
    return false;
  }
  victim.luffyPassiveCd = 30;
  victim.hp = Math.max(1, Math.min(victim.hp, Math.ceil(threshold)));
  victim.iframeTimer = Math.max(victim.iframeTimer, 1.5);
  victim.stunTimer = 0;
  victim.rootTimer = 0;
  victim.silenceTimer = 0;
  victim.slowTimer = 0;
  victim.slowPct = 0;
  victim.speedBoostTimer = Math.max(victim.speedBoostTimer, 1.5);
  victim.speedBoostPct = Math.max(victim.speedBoostPct, 0.35);
  return true;
}

export function computeLuffyPushCollisionDamage(targetMaxHp: number): number {
  return Math.max(4, Math.round(targetMaxHp * 0.05));
}

export interface AmaterasuTarget {
  amaterasuTimer: number;
  amaterasuTickTimer: number;
  amaterasuSpreadTimer: number;
  amaterasuChainEnd: number;
  amaterasuPower: number;
  amaterasuForm: boolean;
}

export function applyAmaterasuIgnite(
  target: AmaterasuTarget,
  power: number,
  form: boolean,
  remainingChain = 12.0
): number {
  const duration = Math.min(4.0, Math.max(0.5, remainingChain));
  target.amaterasuTimer = duration;
  target.amaterasuTickTimer = 1.0;
  target.amaterasuSpreadTimer = 0.9;
  target.amaterasuChainEnd = Math.max(target.amaterasuChainEnd, remainingChain);
  target.amaterasuPower = power;
  target.amaterasuForm = form;
  return Math.max(1, Math.round(power * 0.75));
}

export function activateSasukeCounter(defender: Player, attackerId: number): boolean {
  if (defender.heroId !== 'sasuke' || defender.sasukeCounterStanceTimer <= 0) return false;
  defender.sasukeCounterStanceTimer = 0;
  defender.sasukeStealthTimer = 3.0;
  defender.sasukeCounterMarkTimer = 3.0;
  defender.sasukeCounterTargetId = attackerId;
  defender.qCd = Number((defender.qCd * 0.25).toFixed(3));
  defender.rCd = 0;
  return true;
}

export function grantSasukeWards(sasuke: Player, count = 3, duration = 3.0): void {
  if (sasuke.heroId !== 'sasuke') return;
  sasuke.sasukeWardCount = count;
  sasuke.sasukeWardTimer = duration;
}

export function breakSasukeStealthToWards(sasuke: Player): boolean {
  if (sasuke.heroId !== 'sasuke' || sasuke.sasukeStealthTimer <= 0) return false;
  sasuke.sasukeStealthTimer = 0;
  sasuke.sasukeWardCount = 3;
  sasuke.sasukeWardTimer = 3.0;
  return true;
}

export function consumeSasukeWard(defender: Player, isPeriodic = false): boolean {
  if (isPeriodic || defender.heroId !== 'sasuke' || defender.sasukeWardCount <= 0) return false;
  defender.sasukeWardCount = Math.max(0, defender.sasukeWardCount - 1);
  if (defender.sasukeWardCount === 0) {
    defender.sasukeWardTimer = 0;
  }
  return true;
}

export const DEFAULT_ATTACK_SPEED_MULT = 0.6;

export function scaleAttackCooldown(baseCooldown: number): number {
  return Number((baseCooldown / DEFAULT_ATTACK_SPEED_MULT).toFixed(3));
}

export function getHeroBasicAttackCooldown(heroId: HeroId, apocBoosted = false): number {
  switch (heroId) {
    case 'zoro':
      return scaleAttackCooldown(0.42);
    case 'apocalypse':
      return scaleAttackCooldown(apocBoosted ? 0.3 : 0.45);
    case 'chopper':
      return scaleAttackCooldown(0.48);
    case 'panda':
      return scaleAttackCooldown(0.45);
    case 'thor':
      return scaleAttackCooldown(0.48);
    case 'kakashi':
      return scaleAttackCooldown(apocBoosted ? 0.36 : 0.45);
    case 'doraemon':
      return scaleAttackCooldown(0.45);
    case 'luffy':
      return scaleAttackCooldown(0.45);
    case 'sasuke':
      return scaleAttackCooldown(0.45);
    case 'naruto':
    default:
      return scaleAttackCooldown(apocBoosted ? 0.34 : 0.42);
  }
}

export interface ComboStats {
  step: number;
  damageMultiplier: number;
  arc: number;
  radius: number;
  knockback: number;
  hitstop: number;
  cooldown: number;
  lungeSpeed: number;
}

export function getComboStepStats(step: number, swordLevel: number): ComboStats {
  const normalized = ((step - 1) % 3) + 1;
  const reachBonus = (swordLevel - 1) * 6;
  if (normalized === 1) {
    return {
      step: 1,
      damageMultiplier: 1.0,
      arc: Math.PI * 0.78,
      radius: 58 + reachBonus,
      knockback: 210,
      hitstop: 0.032,
      cooldown: scaleAttackCooldown(0.25),
      lungeSpeed: 120,
    };
  }
  if (normalized === 2) {
    return {
      step: 2,
      damageMultiplier: 1.25,
      arc: Math.PI * 0.88,
      radius: 62 + reachBonus,
      knockback: 250,
      hitstop: 0.04,
      cooldown: scaleAttackCooldown(0.25),
      lungeSpeed: 145,
    };
  }
  return {
    step: 3,
    damageMultiplier: 1.75,
    arc: Math.PI * 1.25,
    radius: 74 + reachBonus,
    knockback: 380,
    hitstop: 0.068,
    cooldown: scaleAttackCooldown(0.42),
    lungeSpeed: 230,
  };
}

export function computeMeleeDamage(
  baseDamage: number,
  swordLevel: number,
  comboStep: number
): { damage: number; isCrit: boolean } {
  const stats = getComboStepStats(comboStep, swordLevel);
  const levelScale = 1 + (swordLevel - 1) * 0.25;
  const raw = Math.round(baseDamage * levelScale * stats.damageMultiplier);
  return {
    damage: raw,
    isCrit: stats.step === 3,
  };
}

export function isTargetInMeleeArc(
  attackerX: number,
  attackerY: number,
  facingAngle: number,
  targetX: number,
  targetY: number,
  targetRadius: number,
  reach: number,
  arcAngle: number
): boolean {
  const dx = targetX - attackerX;
  const dy = targetY - attackerY;
  const dist = Math.hypot(dx, dy);
  if (dist > reach + targetRadius) return false;
  if (dist < targetRadius * 0.75) return true;
  const angleToTarget = Math.atan2(dy, dx);
  return Math.abs(angleDiff(facingAngle, angleToTarget)) <= arcAngle * 0.5 + 0.14;
}

export function applyChestReward(
  player: Player,
  chest: Chest
): { applied: boolean; message: string } {
  if (chest.opened) return { applied: false, message: '' };
  chest.opened = true;
  if (chest.reward === 'heal') {
    player.hp = Math.min(player.maxHp, player.hp + 50);
    player.mana = Math.min(player.maxMana, player.mana + 45);
    player.stamina = player.maxStamina;
    return { applied: true, message: 'Hồi Phục +50 HP & +45 Năng Lượng' };
  }
  player.swordLevel += 1;
  return {
    applied: true,
    message: `Cổ Khí Cường Hóa Cấp ${player.swordLevel} (+25% Sát Thương)`,
  };
}

export function spawnEnemy(
  id: number,
  kind: EnemyKind,
  x: number,
  y: number,
  wave: number
): Enemy {
  const waveScale = 1 + (wave - 1) * 0.18;
  const baseStatuses = {
    stunTimer: 0,
    rootTimer: 0,
    silenceTimer: 0,
    slowTimer: 0,
    slowPct: 0,
    oniMarkTimer: 0,
    thorMarkStacks: 0,
    thorMarkTimer: 0,
    thorMarkImmunityTimer: 0,
    narutoEMarkTimer: 0,
    narutoCloneStacks: 0,
    narutoCloneMarkTimer: 0,
    doraemonTrapTickCd: 0,
    doraemonEMarkTimer: 0,
    doraemonSpaceMarkTimer: 0,
    amaterasuTimer: 0,
    amaterasuTickTimer: 0,
    amaterasuSpreadTimer: 0,
    amaterasuChainEnd: 0,
    amaterasuPower: 0,
    amaterasuForm: false,
    sasukeEMarkTimer: 0,
    luffyPushVx: 0,
    luffyPushVy: 0,
    luffyPushRemaining: 0,
  };

  if (kind === 'slime') {
    const hp = Math.round(46 * waveScale);
    return {
      id,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 15,
      hp,
      maxHp: hp,
      speed: 78 + (wave - 1) * 8,
      damage: 14,
      aggroRange: 270,
      attackRange: 105,
      homeX: x,
      homeY: y,
      patrolAngle: (id * 1.7) % (Math.PI * 2),
      patrolTimer: 1.5,
      aiState: 'patrol',
      stateTimer: 0,
      aimAngle: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      squashX: 1,
      squashY: 1,
      walkDist: 0,
      didDealAttackDamage: false,
      ...baseStatuses,
    };
  }
  if (kind === 'skeleton') {
    const hp = Math.round(76 * waveScale);
    return {
      id,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      radius: 16,
      hp,
      maxHp: hp,
      speed: 102 + (wave - 1) * 8,
      damage: 20,
      aggroRange: 330,
      attackRange: 54,
      homeX: x,
      homeY: y,
      patrolAngle: (id * 2.1) % (Math.PI * 2),
      patrolTimer: 1.2,
      aiState: 'patrol',
      stateTimer: 0,
      aimAngle: 0,
      hitFlashTimer: 0,
      koTimer: 0,
      squashX: 1,
      squashY: 1,
      walkDist: 0,
      didDealAttackDamage: false,
      ...baseStatuses,
    };
  }
  const hp = Math.round(58 * waveScale);
  return {
    id,
    kind: 'acolyte',
    x,
    y,
    vx: 0,
    vy: 0,
    radius: 15,
    hp,
    maxHp: hp,
    speed: 86 + (wave - 1) * 6,
    damage: 16,
    aggroRange: 380,
    attackRange: 275,
    homeX: x,
    homeY: y,
    patrolAngle: (id * 1.3) % (Math.PI * 2),
    patrolTimer: 1.4,
    aiState: 'patrol',
    stateTimer: 0,
    aimAngle: 0,
    hitFlashTimer: 0,
    koTimer: 0,
    squashX: 1,
    squashY: 1,
    walkDist: 0,
    didDealAttackDamage: false,
    ...baseStatuses,
  };
}

export function createWaveEnemies(wave: number, startId: number): Enemy[] {
  const spawns: Array<{ kind: EnemyKind; x: number; y: number }> =
    wave === 1
      ? [
          { kind: 'slime', x: 540, y: 500 },
          { kind: 'slime', x: 1220, y: 660 },
          { kind: 'slime', x: 960, y: 1060 },
          { kind: 'skeleton', x: 420, y: 740 },
          { kind: 'skeleton', x: 1260, y: 840 },
        ]
      : wave === 2
        ? [
            { kind: 'slime', x: 380, y: 400 },
            { kind: 'slime', x: 1420, y: 460 },
            { kind: 'skeleton', x: 520, y: 1040 },
            { kind: 'skeleton', x: 1300, y: 980 },
            { kind: 'acolyte', x: 880, y: 270 },
            { kind: 'acolyte', x: 1460, y: 720 },
          ]
        : [
            { kind: 'slime', x: 360, y: 600 },
            { kind: 'slime', x: 1440, y: 580 },
            { kind: 'skeleton', x: 650, y: 310 },
            { kind: 'skeleton', x: 1140, y: 310 },
            { kind: 'skeleton', x: 900, y: 1090 },
            { kind: 'acolyte', x: 340, y: 980 },
            { kind: 'acolyte', x: 1480, y: 960 },
          ];

  return spawns.map((s, idx) => spawnEnemy(startId + idx, s.kind, s.x, s.y, wave));
}

export function stepEnemyAI(
  enemy: Enemy,
  player: Player,
  dt: number,
  canClaimAttackToken: boolean,
  inKamuiStasis = false
): {
  spawnProjectile: boolean;
  meleeHitPlayer: boolean;
} {
  let spawnProjectile = false;
  let meleeHitPlayer = false;

  if (enemy.oniMarkTimer > 0) enemy.oniMarkTimer = Math.max(0, enemy.oniMarkTimer - dt);
  if (enemy.narutoEMarkTimer > 0) enemy.narutoEMarkTimer = Math.max(0, enemy.narutoEMarkTimer - dt);
  if (enemy.doraemonTrapTickCd > 0) {
    enemy.doraemonTrapTickCd = Math.max(0, enemy.doraemonTrapTickCd - dt);
  }
  if (enemy.doraemonEMarkTimer > 0) {
    enemy.doraemonEMarkTimer = Math.max(0, enemy.doraemonEMarkTimer - dt);
  }
  if (enemy.doraemonSpaceMarkTimer > 0) {
    enemy.doraemonSpaceMarkTimer = Math.max(0, enemy.doraemonSpaceMarkTimer - dt);
  }
  if (enemy.narutoCloneMarkTimer > 0) {
    enemy.narutoCloneMarkTimer = Math.max(0, enemy.narutoCloneMarkTimer - dt);
    if (enemy.narutoCloneMarkTimer === 0) enemy.narutoCloneStacks = 0;
  }
  if (enemy.thorMarkTimer > 0) {
    enemy.thorMarkTimer = Math.max(0, enemy.thorMarkTimer - dt);
    if (enemy.thorMarkTimer === 0) enemy.thorMarkStacks = 0;
  }
  if (enemy.thorMarkImmunityTimer > 0) {
    enemy.thorMarkImmunityTimer = Math.max(0, enemy.thorMarkImmunityTimer - dt);
  }
  if (enemy.rootTimer > 0) {
    enemy.rootTimer = Math.max(0, enemy.rootTimer - dt);
  }
  if (enemy.silenceTimer > 0) {
    enemy.silenceTimer = Math.max(0, enemy.silenceTimer - dt);
  }
  if (enemy.slowTimer > 0) {
    enemy.slowTimer = Math.max(0, enemy.slowTimer - dt);
    if (enemy.slowTimer === 0) enemy.slowPct = 0;
  }

  if (enemy.aiState === 'ko') {
    enemy.koTimer -= dt;
    enemy.vx *= Math.pow(0.03, dt);
    enemy.vy *= Math.pow(0.03, dt);
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    return { spawnProjectile, meleeHitPlayer };
  }

  if (inKamuiStasis) {
    enemy.vx = 0;
    enemy.vy = 0;
    if (enemy.aiState === 'windup' || enemy.aiState === 'attack') {
      enemy.aiState = 'chase';
      enemy.stateTimer = 0;
    }
    return { spawnProjectile, meleeHitPlayer };
  }

  if (enemy.stunTimer > 0) {
    enemy.stunTimer = Math.max(0, enemy.stunTimer - dt);
    if (enemy.aiState === 'windup' || enemy.aiState === 'attack') {
      enemy.aiState = 'chase';
      enemy.stateTimer = 0;
    }
    enemy.vx *= Math.pow(0.03, dt);
    enemy.vy *= Math.pow(0.03, dt);
    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;
    enemy.squashX = lerp(enemy.squashX, 1, clamp(dt * 11, 0, 1));
    enemy.squashY = lerp(enemy.squashY, 1, clamp(dt * 11, 0, 1));
    return { spawnProjectile, meleeHitPlayer };
  }

  const isRooted = enemy.rootTimer > 0;
  if (enemy.silenceTimer > 0 && enemy.kind === 'acolyte' && enemy.aiState === 'windup') {
    enemy.aiState = 'chase';
    enemy.stateTimer = 0;
  }

  const speedScale = enemy.slowTimer > 0 ? clamp(1 - enemy.slowPct, 0.2, 1) : 1;
  const effSpeed = isRooted ? 0 : enemy.speed * speedScale;

  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const dist = Math.hypot(dx, dy);
  const angleToPlayer = Math.atan2(dy, dx);

  const playerStealthed = player.sasukeStealthTimer > 0 || player.kakashiStealthTimer > 0;

  if (enemy.aiState === 'patrol' || (playerStealthed && enemy.aiState === 'chase')) {
    enemy.aiState = 'patrol';
    enemy.patrolTimer -= dt;
    if (enemy.patrolTimer <= 0) {
      enemy.patrolAngle += Math.PI * 0.65;
      enemy.patrolTimer = 1.6;
    }
    const homeDx = enemy.homeX - enemy.x;
    const homeDy = enemy.homeY - enemy.y;
    if (Math.hypot(homeDx, homeDy) > 130) {
      enemy.patrolAngle = Math.atan2(homeDy, homeDx);
    }
    const patrolSpeed = effSpeed * 0.45;
    enemy.vx = lerp(enemy.vx, Math.cos(enemy.patrolAngle) * patrolSpeed, clamp(dt * 6, 0, 1));
    enemy.vy = lerp(enemy.vy, Math.sin(enemy.patrolAngle) * patrolSpeed, clamp(dt * 6, 0, 1));
    enemy.aimAngle = enemy.patrolAngle;

    if (!playerStealthed && dist <= enemy.aggroRange) {
      enemy.aiState = 'chase';
      enemy.stateTimer = 0;
    }
  } else if (enemy.aiState === 'chase') {
    enemy.aimAngle = angleToPlayer;
    if (enemy.kind === 'acolyte') {
      if (dist < 145) {
        enemy.vx = lerp(enemy.vx, -Math.cos(angleToPlayer) * effSpeed * 0.95, clamp(dt * 7, 0, 1));
        enemy.vy = lerp(enemy.vy, -Math.sin(angleToPlayer) * effSpeed * 0.95, clamp(dt * 7, 0, 1));
      } else if (dist > enemy.attackRange) {
        enemy.vx = lerp(enemy.vx, Math.cos(angleToPlayer) * effSpeed, clamp(dt * 6, 0, 1));
        enemy.vy = lerp(enemy.vy, Math.sin(angleToPlayer) * effSpeed, clamp(dt * 6, 0, 1));
      } else {
        const strafe = angleToPlayer + Math.PI * 0.5;
        enemy.vx = lerp(enemy.vx, Math.cos(strafe) * effSpeed * 0.55, clamp(dt * 6, 0, 1));
        enemy.vy = lerp(enemy.vy, Math.sin(strafe) * effSpeed * 0.55, clamp(dt * 6, 0, 1));
        if (canClaimAttackToken && enemy.silenceTimer <= 0) {
          enemy.aiState = 'windup';
          enemy.stateTimer = 0.56;
          enemy.didDealAttackDamage = false;
        }
      }
    } else {
      enemy.vx = lerp(enemy.vx, Math.cos(angleToPlayer) * effSpeed, clamp(dt * 7, 0, 1));
      enemy.vy = lerp(enemy.vy, Math.sin(angleToPlayer) * effSpeed, clamp(dt * 7, 0, 1));

      if (dist <= enemy.attackRange && canClaimAttackToken) {
        enemy.aiState = 'windup';
        enemy.stateTimer = enemy.kind === 'slime' ? 0.36 : 0.44;
        enemy.didDealAttackDamage = false;
        enemy.squashX = enemy.kind === 'slime' ? 1.28 : 0.9;
        enemy.squashY = enemy.kind === 'slime' ? 0.72 : 1.1;
      }
    }

    if (dist > enemy.aggroRange * 1.65) {
      enemy.aiState = 'patrol';
    }
  } else if (enemy.aiState === 'windup') {
    enemy.vx *= Math.pow(0.02, dt);
    enemy.vy *= Math.pow(0.02, dt);
    if (enemy.kind === 'acolyte' || enemy.stateTimer > 0.14) {
      enemy.aimAngle = angleToPlayer;
    }
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'attack';
      enemy.didDealAttackDamage = false;
      if (enemy.kind === 'slime') {
        enemy.stateTimer = 0.24;
        enemy.vx = isRooted ? 0 : Math.cos(enemy.aimAngle) * 340 * speedScale;
        enemy.vy = isRooted ? 0 : Math.sin(enemy.aimAngle) * 340 * speedScale;
        enemy.squashX = 0.76;
        enemy.squashY = 1.28;
      } else if (enemy.kind === 'skeleton') {
        enemy.stateTimer = 0.18;
        enemy.vx = isRooted ? 0 : Math.cos(enemy.aimAngle) * 185 * speedScale;
        enemy.vy = isRooted ? 0 : Math.sin(enemy.aimAngle) * 185 * speedScale;
      } else {
        enemy.stateTimer = 0.14;
        spawnProjectile = true;
      }
    }
  } else if (enemy.aiState === 'attack') {
    enemy.stateTimer -= dt;
    if (enemy.kind === 'slime') {
      enemy.vx *= Math.pow(0.18, dt);
      enemy.vy *= Math.pow(0.18, dt);
      if (!enemy.didDealAttackDamage && dist <= enemy.radius + player.radius + 8) {
        meleeHitPlayer = true;
        enemy.didDealAttackDamage = true;
      }
    } else if (enemy.kind === 'skeleton') {
      enemy.vx *= Math.pow(0.1, dt);
      enemy.vy *= Math.pow(0.1, dt);
      if (
        !enemy.didDealAttackDamage &&
        isTargetInMeleeArc(
          enemy.x,
          enemy.y,
          enemy.aimAngle,
          player.x,
          player.y,
          player.radius,
          62,
          Math.PI * 0.72
        )
      ) {
        meleeHitPlayer = true;
        enemy.didDealAttackDamage = true;
      }
    }

    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'recover';
      enemy.stateTimer = enemy.kind === 'acolyte' ? 0.95 : 0.62;
    }
  } else if (enemy.aiState === 'recover') {
    enemy.vx *= Math.pow(0.04, dt);
    enemy.vy *= Math.pow(0.04, dt);
    enemy.stateTimer -= dt;
    if (enemy.stateTimer <= 0) {
      enemy.aiState = 'chase';
    }
  }

  enemy.x += enemy.vx * dt;
  enemy.y += enemy.vy * dt;
  enemy.walkDist += Math.hypot(enemy.vx, enemy.vy) * dt;
  enemy.squashX = lerp(enemy.squashX, 1, clamp(dt * 11, 0, 1));
  enemy.squashY = lerp(enemy.squashY, 1, clamp(dt * 11, 0, 1));

  return { spawnProjectile, meleeHitPlayer };
}

export interface PvpBotBrainState {
  strafeSign: number;
  strafeSwitchTimer: number;
  skillThinkTimer: number;
}

export interface PvpBotDecision {
  moveX: number;
  moveY: number;
  aimX: number;
  aimY: number;
  wantsHeal: boolean;
  wantsFlash: boolean;
  wantsBasic: boolean;
  wantsQ: boolean;
  wantsE: boolean;
  wantsR: boolean;
}

export function isMeleeDuelistHero(heroId: HeroId): boolean {
  return (
    heroId === 'zoro' ||
    heroId === 'panda' ||
    heroId === 'naruto' ||
    heroId === 'kakashi' ||
    heroId === 'sasuke'
  );
}

export function stepPvpBotDecision(
  bot: Player,
  opponent: Player,
  obstacles: Obstacle[],
  zones: ZoneEffect[],
  brain: PvpBotBrainState,
  dt: number
): PvpBotDecision {
  brain.strafeSwitchTimer -= dt;
  if (brain.strafeSwitchTimer <= 0) {
    brain.strafeSign *= -1;
    brain.strafeSwitchTimer = 1.15 + Math.random() * 1.1;
  }
  if (brain.skillThinkTimer > 0) {
    brain.skillThinkTimer = Math.max(0, brain.skillThinkTimer - dt);
  }

  const dx = opponent.x - bot.x;
  const dy = opponent.y - bot.y;
  const dist = Math.max(1, Math.hypot(dx, dy));
  const ux = dx / dist;
  const uy = dy / dist;
  const angleToOpponent = Math.atan2(dy, dx);

  // Subtle lead prediction for ranged shots
  const leadTime = isMeleeDuelistHero(bot.heroId) ? 0.06 : clamp(dist / 950, 0.06, 0.34);
  const aimX = opponent.x + opponent.vx * leadTime;
  const aimY = opponent.y + opponent.vy * leadTime;

  const narutoHasQShots = bot.heroId === 'naruto' && bot.narutoShots > 0 && bot.narutoQBuffTimer > 0;
  const isMelee = isMeleeDuelistHero(bot.heroId) && !narutoHasQShots;
  const hasLineOfSight = !segmentIntersectsObstacle(bot.x, bot.y, opponent.x, opponent.y, obstacles, 6);

  const botInKamuiStasis = zones.some(
    (z) =>
      z.kind === 'kakashiKamui' &&
      z.delay <= 0 &&
      z.life > 0 &&
      Math.hypot(bot.x - z.x, bot.y - z.y) <= z.radius
  );
  if (botInKamuiStasis) {
    return {
      moveX: 0,
      moveY: 0,
      aimX,
      aimY,
      wantsHeal: false,
      wantsFlash: false,
      wantsBasic: false,
      wantsQ: false,
      wantsE: false,
      wantsR: false,
    };
  }

  let rawMoveX = 0;
  let rawMoveY = 0;
  let wantsFlash = false;
  const wantsHeal = bot.hp > 0 && bot.hp < bot.maxHp * 0.35 && bot.healCd <= 0;

  // Priority 1: Dodge hostile un-detonated Thor R or Sasuke Indra strike zones
  let dangerZone: ZoneEffect | null = null;
  for (const z of zones) {
    if ((z.kind === 'thorStrikeCue' || z.kind === 'sasukeIndraCue') && !z.detonated && z.owner !== 'bot') {
      if (Math.hypot(bot.x - z.x, bot.y - z.y) <= z.radius + bot.radius + 20) {
        dangerZone = z;
        break;
      }
    }
  }

  if (dangerZone) {
    const awayX = bot.x - dangerZone.x;
    const awayY = bot.y - dangerZone.y;
    const awayLen = Math.hypot(awayX, awayY);
    if (awayLen > 1) {
      rawMoveX = awayX / awayLen;
      rawMoveY = awayY / awayLen;
    } else {
      rawMoveX = -uy * brain.strafeSign;
      rawMoveY = ux * brain.strafeSign;
    }
    if (bot.flashCd <= 0 && bot.stunTimer <= 0 && bot.rootTimer <= 0) {
      wantsFlash = true;
    }
  } else {
    // Combat positioning by hero class
    const perpX = -uy * brain.strafeSign;
    const perpY = ux * brain.strafeSign;

    if (isMelee) {
      const engageRange = bot.heroId === 'zoro' && bot.scatterShots > 0 ? 105 : 72;
      if (dist > engageRange) {
        rawMoveX = ux + perpX * 0.28;
        rawMoveY = uy + perpY * 0.28;
      } else {
        rawMoveX = perpX * 0.85 + ux * 0.25;
        rawMoveY = perpY * 0.85 + uy * 0.25;
      }
    } else {
      const minComfort = bot.heroId === 'luffy' ? 160 : 185;
      const maxComfort = bot.heroId === 'luffy' ? 320 : 365;
      if (dist < minComfort) {
        rawMoveX = -ux * 0.9 + perpX * 0.45;
        rawMoveY = -uy * 0.9 + perpY * 0.45;
        if (dist < 110 && bot.hp < bot.maxHp * 0.4 && bot.flashCd <= 0 && bot.stunTimer <= 0 && bot.rootTimer <= 0) {
          wantsFlash = true;
        }
      } else if (dist > maxComfort || !hasLineOfSight) {
        rawMoveX = ux * 0.85 + perpX * 0.38;
        rawMoveY = uy * 0.85 + perpY * 0.38;
      } else {
        rawMoveX = perpX;
        rawMoveY = perpY;
      }
    }
  }

  // Obstacle avoidance steering: sample probe ahead and try left/right flank if blocked
  const moveLen = Math.hypot(rawMoveX, rawMoveY);
  let moveX = moveLen > 0.001 ? rawMoveX / moveLen : 0;
  let moveY = moveLen > 0.001 ? rawMoveY / moveLen : 0;
  if (moveLen > 0.001) {
    const baseAng = Math.atan2(moveY, moveX);
    const probeDist = 42;
    const isBlocked = (ang: number) => {
      const px = bot.x + Math.cos(ang) * probeDist;
      const py = bot.y + Math.sin(ang) * probeDist;
      if (px < 64 || px > WORLD_WIDTH - 64 || py < 64 || py > WORLD_HEIGHT - 64) return true;
      return isPointInsideObstacle(px, py, obstacles, bot.radius + 4);
    };
    if (isBlocked(baseAng)) {
      const offsets = [0.6, -0.6, 1.15, -1.15, 1.7, -1.7];
      for (const off of offsets) {
        const cand = baseAng + off * brain.strafeSign;
        if (!isBlocked(cand)) {
          moveX = Math.cos(cand);
          moveY = Math.sin(cand);
          break;
        }
      }
    }
  }

  // Basic Attack decision
  const basicRange =
    bot.heroId === 'zoro'
      ? bot.scatterShots > 0
        ? 124
        : 92
      : bot.heroId === 'panda'
        ? 98
        : bot.heroId === 'naruto'
          ? narutoHasQShots
            ? 460
            : 98
          : bot.heroId === 'kakashi'
            ? bot.kakashiEmpowerTimer > 0
              ? 300
              : 98
            : bot.heroId === 'apocalypse'
              ? 540
              : bot.heroId === 'doraemon'
                ? 460
                : bot.heroId === 'luffy'
                  ? 440
                  : bot.heroId === 'sasuke'
                    ? 104
                    : 450;

  const opponentStealthed =
    (opponent.heroId === 'sasuke' && opponent.sasukeStealthTimer > 0) ||
    (opponent.heroId === 'kakashi' && opponent.kakashiStealthTimer > 0);
  const wantsBasic =
    !opponentStealthed &&
    bot.stunTimer <= 0 &&
    bot.windupTimer <= 0 &&
    bot.dashTimer <= 0 &&
    bot.luffyChannelTimer <= 0 &&
    bot.attackCooldown <= 0 &&
    dist <= basicRange + opponent.radius &&
    (isMelee || hasLineOfSight);

  // Skill decisions (paced slightly so Bot doesn't burn all 3 skills in 1 tick unless appropriate)
  let wantsQ = false;
  let wantsE = false;
  let wantsR = false;

  if (
    bot.stunTimer <= 0 &&
    bot.silenceTimer <= 0 &&
    bot.windupTimer <= 0 &&
    bot.luffyChannelTimer <= 0 &&
    !bot.forcedMotion &&
    brain.skillThinkTimer <= 0
  ) {
    const canMove = bot.rootTimer <= 0;
    const canQ =
      ((bot.heroId === 'kakashi' && bot.kakashiBorrowedHeroId !== null) || bot.qCd <= 0) &&
      bot.qCharges > 0 &&
      bot.mana >= getRpgEffectiveSkillCost(bot, 'q');
    const canE = bot.eCd <= 0 && bot.eCharges > 0 && bot.mana >= getRpgEffectiveSkillCost(bot, 'e');
    const canR =
      (bot.heroId === 'zoro' && bot.reflectCharges > 0) ||
      (bot.rCd <= 0 && bot.rCharges > 0 && bot.mana >= getRpgEffectiveSkillCost(bot, 'r'));

    if (bot.heroId === 'zoro') {
      if (canR && bot.reflectCharges > 0 && dist <= 620) {
        wantsR = true;
      } else if (
        canR &&
        bot.parryTimer <= 0 &&
        dist <= 260 &&
        (opponent.attackTimer > 0 || opponent.windupTimer > 0 || bot.hp < bot.maxHp * 0.7)
      ) {
        wantsR = true;
      } else if (canE && dist <= 440) {
        wantsE = true;
      } else if (canQ && canMove && dist <= 420 && dist >= 80) {
        wantsQ = true;
      }
    } else if (bot.heroId === 'apocalypse') {
      if (canR && (dist <= 210 || (dist <= 480 && hasLineOfSight))) {
        wantsR = true;
      } else if (canE && dist <= 740) {
        wantsE = true;
      } else if (canQ && dist <= 450) {
        wantsQ = true;
      }
    } else if (bot.heroId === 'chopper') {
      if (canQ && bot.hp < bot.maxHp * 0.76) {
        wantsQ = true;
      } else if (canE && !bot.chopperAura && (bot.hp < bot.maxHp * 0.68 || dist <= 220)) {
        wantsE = true;
      } else if (canR && dist <= 540 && hasLineOfSight) {
        wantsR = true;
      }
    } else if (bot.heroId === 'panda') {
      if (canE && !bot.pandaAura && dist <= 320 + opponent.radius) {
        wantsE = true;
      } else if (canQ && dist <= 185 + opponent.radius) {
        wantsQ = true;
      } else if (canR && canMove && dist <= 320 && dist >= 75) {
        wantsR = true;
      }
    } else if (bot.heroId === 'thor') {
      if (canR && dist <= 560) {
        wantsR = true;
      } else if (canE && dist <= 660) {
        wantsE = true;
      } else if (canQ && dist <= 580) {
        wantsQ = true;
      }
    } else if (bot.heroId === 'kakashi') {
      if (canR && canMove && dist <= 470 && dist >= 70 && hasLineOfSight) {
        wantsR = true;
      } else if (canE && dist <= 185) {
        wantsE = true;
      } else if (canQ && bot.kakashiBorrowedHeroId !== null && dist <= 460) {
        wantsQ = true;
      } else if (canQ && !bot.kakashiBorrowedHeroId && !opponentStealthed && dist <= KAKASHI_COPY_RANGE) {
        wantsQ = true;
      }
    } else if (bot.heroId === 'doraemon') {
      if (canR && (bot.hp < bot.maxHp * 0.58 || dist <= 240)) {
        wantsR = true;
      } else if (canE && dist <= 480 && (opponent.doraemonEMarkTimer > 0 || dist >= 160)) {
        wantsE = true;
      } else if (canQ && dist <= 470) {
        wantsQ = true;
      } else if (canR && dist <= 560) {
        wantsR = true;
      }
    } else if (bot.heroId === 'luffy') {
      if (canR && canMove && dist <= 360) {
        wantsR = true;
      } else if (canQ && dist <= 350 && hasLineOfSight) {
        wantsQ = true;
      } else if (canE && dist <= 350) {
        wantsE = true;
      }
    } else if (bot.heroId === 'sasuke') {
      if (canE && bot.sasukeIndraReadyTimer > 0 && dist <= 580 && !opponentStealthed) {
        wantsE = true;
      } else if (canR && bot.sasukeCounterMarkTimer > 0 && dist <= 710) {
        wantsR = true;
      } else if (
        canR &&
        bot.sasukeCounterStanceTimer <= 0 &&
        dist <= 320 &&
        (opponent.attackTimer > 0 || opponent.windupTimer > 0 || bot.hp < bot.maxHp * 0.72)
      ) {
        wantsR = true;
      } else if (canE && dist <= 195 + opponent.radius) {
        wantsE = true;
      } else if (canQ && canMove && dist <= 420 && !opponentStealthed) {
        wantsQ = true;
      }
    } else {
      // Naruto
      if (canR && canMove && dist <= 470 && dist >= 70 && hasLineOfSight) {
        wantsR = true;
      } else if (canE && dist <= 540) {
        wantsE = true;
      } else if (canQ && bot.narutoShots <= 0 && dist <= 520) {
        wantsQ = true;
      }
    }

    if (wantsQ || wantsE || wantsR) {
      brain.skillThinkTimer = 0.28;
    }
  }

  const flashAimX = dangerZone ? bot.x + moveX * 320 : aimX;
  const flashAimY = dangerZone ? bot.y + moveY * 320 : aimY;
  void angleToOpponent;
  return {
    moveX,
    moveY,
    aimX: dangerZone && wantsFlash ? flashAimX : aimX,
    aimY: dangerZone && wantsFlash ? flashAimY : aimY,
    wantsHeal,
    wantsFlash,
    wantsBasic,
    wantsQ,
    wantsE,
    wantsR,
  };
}

/**
 * Advances a SpriteEffect's elapsed time and returns whether it should remain active.
 * Timed looping effects (`maxDuration` or `si_xuanwo_k01`) preserve cumulative `elapsed`
 * rather than modulo-wrapping it, so they expire reliably when their duration elapses.
 */
export function advanceSpriteEffectLifetime(
  fx: {
    anim: string;
    elapsed: number;
    playbackRate?: number;
    loop?: boolean;
    attachTag?: string;
    maxDuration?: number;
  },
  dt: number,
  animDuration: number,
  qRingLoopDuration?: number
): boolean {
  fx.elapsed += dt * (fx.playbackRate ?? 1);
  if (fx.maxDuration !== undefined && fx.elapsed >= fx.maxDuration) {
    return false;
  }
  if (fx.loop) {
    if (fx.anim === 'si_xuanwo_k01' && fx.elapsed >= 4.0) {
      return false;
    }
    if (fx.attachTag === 'narutoQBuff' && qRingLoopDuration && qRingLoopDuration > 0) {
      fx.elapsed %= qRingLoopDuration;
    } else if (fx.maxDuration === undefined && fx.anim !== 'si_xuanwo_k01' && animDuration > 0) {
      fx.elapsed %= animDuration;
    }
    return true;
  }
  return fx.elapsed < animDuration;
}
