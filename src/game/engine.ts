import { getAllTankSoundUrls, getTankCatalog, resolveTankAnim } from '../catalog/tanks/catalog';
import {
  getAllHeroVoiceUrls,
  hasHeroVoice,
  pickHeroVoiceUrl,
  type HeroVoiceEvent,
} from '../catalog/voiceCatalog';
import { getTankSpriteAttackDuration, isTankSpriteHero } from './tankSpriteCatalog';
import { getHeroSpec } from '../catalog/tanks/registry';
import { ZORO_SKINS } from '../catalog/zoroCatalog';
import { SoundFX } from './audio';
import { GameRenderer } from './renderer';
import { SpatialCircleGrid, type WorldBounds2D } from './collision3d';
import {
  activateSasukeCounter,
  advanceSpriteEffectLifetime,
  applyAmaterasuIgnite,
  applyChestReward,
  applyDoraemonMark,
  applyLuffyPhysicalMitigation,
  applyNarutoBasicHitPassive,
  applyNarutoCloneStack,
  applyPlayerDamageWithShield,
  applyThorMarkToEnemy,
  applyThorMarkToTarget,
  breakSasukeStealthToWards,
  buildWorldData,
  clamp,
  computeApocMissileDamage,
  computeBlinkDestination,
  computeKakashiSkillPassiveTrueDamage,
  computeLuffyPushCollisionDamage,
  computeMeleeDamage,
  computeNarutoEnhancedShotDamage,
  computeObstacleSafeDestination,
  consumeSasukeWard,
  createInitialChests,
  createInitialPlayer,
  createPvpBot,
  createWaveEnemies,
  endDoraemonFlight,
  getComboStepStats,
  getDoraemonTrapLineAngle,
  getHeroBasicAttackCooldown,
  getKakashiBasicComboSpec,
  getKakashiEffectivePower,
  getKakashiSkillMultiplier,
  getNarutoBasicComboSpec,
  getPlayerPower,
  getRpgEffectiveSkillCost,
  getSasukeBasicComboSpec,
  grantKakashiMasteryStack,
  grantSasukeWards,
  isPointInCone,
  isPointInStrip,
  isTargetInMeleeArc,
  lerp,
  MAX_WAVES,
  type PvpBotBrainState,
  resolveCircleObstacles,
  findKakashiCopyTarget,
  resolveMovementFacingAngle,
  segmentIntersectsObstacle,
  stepEnemyAI,
  stepPvpBotDecision,
  triggerDoraemonDamageSpeedBoost,
  triggerDoraemonFlightPassive,
  triggerZoroOniMarkHit,
  tryTriggerLuffyLastStandPassive,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './rules';
import {
  DEFAULT_KEY_BINDINGS,
  FLASH_SPELL_RANGE,
  formatKeyCodeLabel,
  type KeyBindings,
} from './keybindings';
import { NARUTO_Q_RING_LOOP_FRAMES } from '../render3d/narutoVfx';
import type {
  AfterImage,
  Chest,
  DelayedEvent,
  Enemy,
  FloatingText,
  GameMode,
  GamePhase,
  HeroId,
  HUDState,
  Obstacle,
  Particle,
  Player,
  Projectile,
  SlashEffect,
  SpriteEffect,
  WorldData,
  ZoneEffect,
  ZoroSkinId,
} from './types';

const PARTICLE_POOL_SIZE = 420;
const ZORO_Q_VFX_Y_OFFSET = 12;
const ZORO_BASIC_COMBO_VFX = [
  { animation: 'skill_suolong01', scale: 1.48, forwardOffset: 50 },
  { animation: 'skill_suolong03', scale: 0.72, forwardOffset: 42 },
  { animation: 'skill_suolong02', scale: 0.64, forwardOffset: 56 },
] as const;

export interface EngineCallbacks {
  onHudChange: (hud: HUDState) => void;
  onMeterRefs?: {
    hpFill: () => HTMLDivElement | null;
    hpGhost: () => HTMLDivElement | null;
    manaFill: () => HTMLDivElement | null;
  };
}

export type SnapshotAnimState = 'idle' | 'running' | 'attack' | 'hit' | 'ko';

export interface ActorSnapshot {
  id: number;
  isBot: boolean;
  heroId: HeroId;
  tankId: Player['tankId'];
  zoroSkin: ZoroSkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  shield: number;
  facingAngle: number;
  aimAngle: number;
  walkDist: number;
  moveAnimTime: number;
  isMoving: boolean;
  animState: SnapshotAnimState;
  attackProgress: number;
  attackTimer: number;
  attackDuration: number;
  flashTimer: number;
  dashTimer: number;
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  iframeTimer: number;
  parryActive: boolean;
  auraActive: boolean;
  doraemonFlightActive: boolean;
  doraemonPortalActive: boolean;
  luffyChanneling: boolean;
  sasukeSusanooActive: boolean;
  sasukeStealthActive: boolean;
  sasukeCounterStanceActive: boolean;
  sasukeWards: number;
  sasukeCounterTargetId: number;
  sasukeCounterMarkTimer: number;
  sasukeEMarkTimer: number;
  amaterasuTimer: number;
  kakashiStealthActive: boolean;
  kakashiVanishActive: boolean;
  kakashiStasisActive: boolean;
  squashX: number;
  squashY: number;
  swordLevel: number;
}

const VOICE_AUDIBLE_DISTANCE = 820;
const SKILL_AUDIO_AUDIBLE_DISTANCE = 1080;

export interface EnemySnapshot {
  id: number;
  kind: Enemy['kind'];
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  aimAngle: number;
  walkDist: number;
  animState: SnapshotAnimState;
  attackProgress: number;
  flashTimer: number;
  koTimer: number;
  squashX: number;
  squashY: number;
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  amaterasuTimer: number;
  sasukeEMarkTimer: number;
  stasisActive: boolean;
}

export interface ProjectileSnapshot {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  fromPlayer: boolean;
  color: string;
  coreColor: string;
  elapsed: number;
  life: number;
  maxLife: number;
  isApocMissile: boolean;
  isPandaBasic: boolean;
  isZoroBasic: boolean;
  hasTrueDmgMissingPct: boolean;
  zoroSkin: ZoroSkinId | undefined;
  tankId: Player['tankId'];
  bulletUrl: string | undefined;
  bulletCols: number | undefined;
  bulletFrameWidth: number | undefined;
  bulletFrameHeight: number | undefined;
  bulletFps: number | undefined;
  bulletRenderWidth: number | undefined;
  bulletRenderHeight: number | undefined;
  isSpherical: boolean;
}

export interface SlashSnapshot {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  comboStep: number;
  life: number;
  maxLife: number;
  swordLevel: number;
  color: string | undefined;
}

export interface AfterImageSnapshot {
  x: number;
  y: number;
  facingAngle: number;
  alpha: number;
  tint: string;
}

export interface SpriteEffectSnapshot {
  id: number;
  anim: string;
  tankId: Player['tankId'];
  x: number;
  y: number;
  angle: number;
  scale: number;
  elapsed: number;
  loop: boolean;
  isSpherical: boolean;
}

export interface ZoneSnapshot {
  id: number;
  kind: ZoneEffect['kind'];
  x: number;
  y: number;
  facingAngle?: number;
  radius: number;
  delay: number;
  life: number;
  maxLife: number;
  detonated: boolean;
}

export interface ChestSnapshot {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  openAnim: number;
  reward: Chest['reward'];
}

export interface ParticleSnapshot {
  x: number;
  y: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  glow: boolean;
}

export interface FloatingTextSnapshot {
  x: number;
  y: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface GameWorldSnapshot {
  simTime: number;
  phase: GamePhase;
  mode: GameMode;
  wave: number;
  cameraX: number;
  cameraY: number;
  shakeTrauma: number;
  mouseWorldX: number;
  mouseWorldY: number;
  player: ActorSnapshot;
  bot: ActorSnapshot | null;
  enemies: readonly EnemySnapshot[];
  projectiles: readonly ProjectileSnapshot[];
  slashes: readonly SlashSnapshot[];
  afterImages: readonly AfterImageSnapshot[];
  spriteEffects: readonly SpriteEffectSnapshot[];
  zones: readonly ZoneSnapshot[];
  chests: readonly ChestSnapshot[];
  particles: readonly ParticleSnapshot[];
  floatingTexts: readonly FloatingTextSnapshot[];
}

export interface External3DCircle {
  x: number;
  y: number;
  radius: number;
}

export interface External3DCollisionConfig {
  enabled: boolean;
  obstacles: Obstacle[];
  circles: External3DCircle[];
  bounds: { minX: number; maxX: number; minY: number; maxY: number };
  isWaterAt2D?: (x2d: number, y2d: number) => boolean;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: GameRenderer;
  private sfx: SoundFX;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private yieldTimerId: number | null = null;
  private lastTimestamp = 0;
  private simTime = 0;
  private elapsedRunSeconds = 0;
  private resizeObserver: ResizeObserver | null = null;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;

  private phase: GamePhase = 'title';
  private mode: GameMode = 'pve';
  private selectedHero: HeroId = 'zoro';
  private selectedSkin: ZoroSkinId = '593';
  private selectedBotHero: HeroId = 'apocalypse';
  private world: WorldData;
  private player: Player;
  private bot: Player | null = null;
  private botBrain: PvpBotBrainState = {
    strafeSign: 1,
    strafeSwitchTimer: 1.4,
    skillThinkTimer: 0.4,
  };
  private enemies: Enemy[] = [];
  private chests: Chest[] = [];
  private projectiles: Projectile[] = [];
  private slashes: SlashEffect[] = [];
  private afterImages: AfterImage[] = [];
  private spriteEffects: SpriteEffect[] = [];
  private zones: ZoneEffect[] = [];
  private delayedEvents: DelayedEvent[] = [];
  private floatingTexts: FloatingText[] = [];
  private particles: Particle[] = [];
  private particleCursor = 0;

  private nextId = 100;
  private wave = 1;
  private kills = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private hitstopTimer = 0;
  private shakeTrauma = 0;
  private cameraX = 900;
  private cameraY = 720;
  private defeatDelayTimer = 0;

  private keysHeld = new Set<string>();
  private justPressed = new Set<string>();
  private keyBindings: KeyBindings = { ...DEFAULT_KEY_BINDINGS };
  private inputPaused = false;
  private mouseScreenX = 640;
  private mouseScreenY = 360;
  private mouseWorldX = 900;
  private mouseWorldY = 720;
  private hudSyncAccum = 0;
  private lastHudSignature = '';

  // 3D HD-2D bridge state (zero-GC pools + optional aim/collision overrides)
  private externalAimActive = false;
  private externalAimX = 900;
  private externalAimY = 720;
  private externalCamYaw = 0;
  private externalRenderActive = false;
  private base2DObstacles: Obstacle[] = [];
  private external3DConfig: External3DCollisionConfig | null = null;
  private externalCircleGrid = new SpatialCircleGrid(140);
  private readonly default2DBounds: WorldBounds2D = {
    minX: 0,
    maxX: WORLD_WIDTH,
    minY: 0,
    maxY: WORLD_HEIGHT,
  };
  private playerAttackPeak = 0;
  private botAttackPeak = 0;
  private idleStillTime = 0;
  private nextIdleVoiceDelay = 8.0;
  private voiceVariantCounters = new Map<string, number>();

  private readonly snapshotPlayerObj: ActorSnapshot = {
    id: 1,
    isBot: false,
    heroId: 'zoro',
    tankId: undefined,
    zoroSkin: '593',
    x: 900,
    y: 720,
    vx: 0,
    vy: 0,
    radius: 15,
    hp: 120,
    maxHp: 120,
    shield: 0,
    facingAngle: Math.PI * 0.5,
    aimAngle: Math.PI * 0.5,
    walkDist: 0,
    moveAnimTime: 0,
    isMoving: false,
    animState: 'idle',
    attackProgress: 0,
    attackTimer: 0,
    attackDuration: 0.24,
    flashTimer: 0,
    dashTimer: 0,
    stunTimer: 0,
    rootTimer: 0,
    silenceTimer: 0,
    iframeTimer: 0,
    parryActive: false,
    auraActive: false,
    doraemonFlightActive: false,
    doraemonPortalActive: false,
    luffyChanneling: false,
    sasukeSusanooActive: false,
    sasukeStealthActive: false,
    sasukeCounterStanceActive: false,
    sasukeWards: 0,
    sasukeCounterTargetId: 0,
    sasukeCounterMarkTimer: 0,
    sasukeEMarkTimer: 0,
    amaterasuTimer: 0,
    kakashiStealthActive: false,
    kakashiVanishActive: false,
    kakashiStasisActive: false,
    squashX: 1,
    squashY: 1,
    swordLevel: 1,
  };
  private readonly snapshotBotObj: ActorSnapshot = {
    id: 2,
    isBot: true,
    heroId: 'apocalypse',
    tankId: '10000072',
    zoroSkin: '593',
    x: 1220,
    y: 685,
    vx: 0,
    vy: 0,
    radius: 18,
    hp: 440,
    maxHp: 440,
    shield: 0,
    facingAngle: Math.PI,
    aimAngle: Math.PI,
    walkDist: 0,
    moveAnimTime: 0,
    isMoving: false,
    animState: 'idle',
    attackProgress: 0,
    attackTimer: 0,
    attackDuration: 0.24,
    flashTimer: 0,
    dashTimer: 0,
    stunTimer: 0,
    rootTimer: 0,
    silenceTimer: 0,
    iframeTimer: 0,
    parryActive: false,
    auraActive: false,
    doraemonFlightActive: false,
    doraemonPortalActive: false,
    luffyChanneling: false,
    sasukeSusanooActive: false,
    sasukeStealthActive: false,
    sasukeCounterStanceActive: false,
    sasukeWards: 0,
    sasukeCounterTargetId: 0,
    sasukeCounterMarkTimer: 0,
    sasukeEMarkTimer: 0,
    amaterasuTimer: 0,
    kakashiStealthActive: false,
    kakashiVanishActive: false,
    kakashiStasisActive: false,
    squashX: 1,
    squashY: 1,
    swordLevel: 1,
  };
  private readonly snapshotEnemyPool: EnemySnapshot[] = [];
  private readonly snapshotEnemiesOut: EnemySnapshot[] = [];
  private readonly snapshotProjPool: ProjectileSnapshot[] = [];
  private readonly snapshotProjsOut: ProjectileSnapshot[] = [];
  private readonly snapshotSlashPool: SlashSnapshot[] = [];
  private readonly snapshotSlashesOut: SlashSnapshot[] = [];
  private readonly snapshotAfterPool: AfterImageSnapshot[] = [];
  private readonly snapshotAftersOut: AfterImageSnapshot[] = [];
  private readonly snapshotSfxPool: SpriteEffectSnapshot[] = [];
  private readonly snapshotSfxsOut: SpriteEffectSnapshot[] = [];
  private readonly snapshotZonePool: ZoneSnapshot[] = [];
  private readonly snapshotZonesOut: ZoneSnapshot[] = [];
  private readonly snapshotChestPool: ChestSnapshot[] = [];
  private readonly snapshotChestsOut: ChestSnapshot[] = [];
  private readonly snapshotParticlePool: ParticleSnapshot[] = [];
  private readonly snapshotParticlesOut: ParticleSnapshot[] = [];
  private readonly snapshotFloatPool: FloatingTextSnapshot[] = [];
  private readonly snapshotFloatsOut: FloatingTextSnapshot[] = [];
  private readonly _snapshot: GameWorldSnapshot = {
    simTime: 0,
    phase: 'title',
    mode: 'pve',
    wave: 1,
    cameraX: 900,
    cameraY: 720,
    shakeTrauma: 0,
    mouseWorldX: 900,
    mouseWorldY: 720,
    player: this.snapshotPlayerObj,
    bot: null,
    enemies: this.snapshotEnemiesOut,
    projectiles: this.snapshotProjsOut,
    slashes: this.snapshotSlashesOut,
    afterImages: this.snapshotAftersOut,
    spriteEffects: this.snapshotSfxsOut,
    zones: this.snapshotZonesOut,
    chests: this.snapshotChestsOut,
    particles: this.snapshotParticlesOut,
    floatingTexts: this.snapshotFloatsOut,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Canvas 2D context unavailable');
    }
    this.ctx = context;
    this.renderer = new GameRenderer();
    this.sfx = new SoundFX();
    this.sfx.preloadTankSounds([...getAllTankSoundUrls(), ...getAllHeroVoiceUrls()]);
    this.callbacks = callbacks;

    this.world = buildWorldData();
    this.base2DObstacles = this.world.obstacles;
    this.player = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
    this.chests = createInitialChests();
    this.enemies = createWaveEnemies(1, 1);

    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 2,
        color: '#ffffff',
        alpha: 1,
        life: 0,
        maxLife: 1,
        drag: 0.9,
        glow: false,
      });
    }

    this.bindEvents();
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public setHeroSelection(
    heroId: HeroId,
    zoroSkin?: ZoroSkinId,
    mode?: GameMode,
    botHero?: HeroId
  ): void {
    const heroChanged = this.selectedHero !== heroId;
    this.selectedHero = heroId;
    if (zoroSkin) {
      this.selectedSkin = zoroSkin;
    }
    if (mode) {
      this.mode = mode;
    }
    if (botHero) {
      this.selectedBotHero = botHero;
    }
    if (this.phase === 'title') {
      this.player = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
      this.bot = this.mode === 'pvp' ? this.createConfiguredBot() : null;
      this.enemies = this.mode === 'pve' ? createWaveEnemies(1, 1) : [];
      if (heroChanged) {
        this.playActorVoice(this.player, 'idle', { priority: 2 });
      }
      this.emitHud(true);
    }
  }

  private createConfiguredBot(): Player {
    const botSkin: ZoroSkinId =
      this.selectedBotHero === 'zoro' &&
      this.selectedHero === 'zoro' &&
      this.selectedSkin === '593'
        ? '10642'
        : '593';
    return createPvpBot(this.selectedBotHero, botSkin);
  }

  public startLoop(): void {
    this.updateCanvasSize();
    this.lastTimestamp = performance.now();
    const loop = (now: number) => {
      const frameStart = performance.now();
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0.0001), 0.05);
      this.tick(dt);
      this.renderFrame();
      const frameCost = performance.now() - frameStart;
      if (frameCost > 12) {
        this.yieldTimerId = window.setTimeout(() => {
          this.rafId = requestAnimationFrame(loop);
        }, 4);
      } else {
        this.rafId = requestAnimationFrame(loop);
      }
    };
    this.rafId = requestAnimationFrame(loop);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.yieldTimerId !== null) {
      clearTimeout(this.yieldTimerId);
      this.yieldTimerId = null;
    }
    this.resizeObserver?.disconnect();
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  public startNewGame(
    heroId?: HeroId,
    zoroSkin?: ZoroSkinId,
    mode?: GameMode,
    botHero?: HeroId
  ): void {
    if (heroId) this.selectedHero = heroId;
    if (zoroSkin) this.selectedSkin = zoroSkin;
    if (mode) this.mode = mode;
    if (botHero) this.selectedBotHero = botHero;

    this.clearInputs();
    this.world = buildWorldData();
    this.base2DObstacles = this.world.obstacles;
    if (this.external3DConfig?.enabled) {
      this.world.obstacles = this.external3DConfig.obstacles;
    }
    this.playerAttackPeak = 0;
    this.botAttackPeak = 0;
    this.player = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
    this.resolveEntityWorld(this.player, this.player.radius);
    this.chests = createInitialChests();
    this.wave = 1;
    this.nextId = 100;
    if (this.mode === 'pvp') {
      this.bot = this.createConfiguredBot();
      this.resolveEntityWorld(this.bot, this.bot.radius);
      this.botBrain = { strafeSign: 1, strafeSwitchTimer: 1.4, skillThinkTimer: 0.45 };
      this.enemies = [];
    } else {
      this.bot = null;
      this.enemies = createWaveEnemies(1, 1);
      for (const en of this.enemies) {
        this.resolveEntityWorld(en, en.radius);
      }
    }
    this.projectiles = [];
    this.slashes = [];
    this.afterImages = [];
    this.spriteEffects = [];
    this.zones = [];
    this.delayedEvents = [];
    this.floatingTexts = [];
    for (const p of this.particles) p.active = false;
    this.kills = 0;
    this.elapsedRunSeconds = 0;
    this.hitstopTimer = 0;
    this.shakeTrauma = 0;
    this.defeatDelayTimer = 0;
    this.idleStillTime = 0;
    this.nextIdleVoiceDelay = 8.0;
    this.sfx.stopAllVoices();
    this.cameraX = this.player.x;
    this.cameraY = this.player.y;
    if (this.mode === 'pvp') {
      const pName = getHeroSpec(this.selectedHero).name;
      const bName = getHeroSpec(this.selectedBotHero).name;
      this.setBanner(`PvP 1v1 — ${pName} vs Bot ${bName}`, 3.0);
    } else {
      this.setBanner('Đợt 1 — Bảo Vệ Thánh Địa Cổ', 2.8);
    }
    this.phase = 'playing';
    this.syncBodyState('playing');
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    this.canvas.focus();
    this.playActorVoice(this.player, 'idle', { priority: 2 });
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.clearInputs();
      this.phase = 'paused';
      this.syncBodyState('paused');
      this.emitHud(true);
    } else if (this.phase === 'paused') {
      this.clearInputs();
      this.phase = 'playing';
      this.syncBodyState('playing');
      this.canvas.focus();
      this.emitHud(true);
    }
  }

  public returnToTitle(): void {
    this.clearInputs();
    this.world = buildWorldData();
    this.base2DObstacles = this.world.obstacles;
    if (this.external3DConfig?.enabled) {
      this.world.obstacles = this.external3DConfig.obstacles;
    }
    this.playerAttackPeak = 0;
    this.botAttackPeak = 0;
    this.player = createInitialPlayer(this.selectedHero, this.selectedSkin, this.mode);
    this.bot = this.mode === 'pvp' ? this.createConfiguredBot() : null;
    this.chests = createInitialChests();
    this.enemies = this.mode === 'pve' ? createWaveEnemies(1, 1) : [];
    this.projectiles = [];
    this.slashes = [];
    this.afterImages = [];
    this.spriteEffects = [];
    this.zones = [];
    this.delayedEvents = [];
    this.floatingTexts = [];
    this.idleStillTime = 0;
    this.sfx.stopAllVoices();
    this.phase = 'title';
    this.syncBodyState('title');
    this.emitHud(true);
  }

  public toggleMute(): void {
    this.sfx.toggleMute();
    this.emitHud(true);
  }

  private syncBodyState(phase: GamePhase): void {
    if (phase === 'victory' || phase === 'gameover') {
      document.body.dataset.state = 'gameover';
    } else {
      document.body.dataset.state = phase;
    }
  }

  private setBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
  }

  private bindEvents(): void {
    this.resizeObserver = new ResizeObserver(() => this.updateCanvasSize());
    this.resizeObserver.observe(this.canvas);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private updateCanvasSize(): void {
    const rect = this.canvas.getBoundingClientRect();
    this.viewW = Math.max(320, Math.round(rect.width));
    this.viewH = Math.max(240, Math.round(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const camLeft = this.cameraX - this.viewW * 0.5;
    const camTop = this.cameraY - this.viewH * 0.5;
    return {
      x: camLeft + sx,
      y: camTop + sy,
    };
  }

  private clearInputs = (): void => {
    this.keysHeld.clear();
    this.justPressed.clear();
  };

  private handleVisibility = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  public setKeyBindings(next: KeyBindings): void {
    this.keyBindings = { ...next };
    this.emitHud(true);
  }

  public setInputPaused(paused: boolean): void {
    this.inputPaused = paused;
    if (paused) {
      this.clearInputs();
    }
  }

  private isActionCode(code: string): boolean {
    return (
      code === this.keyBindings.moveUp ||
      code === this.keyBindings.moveDown ||
      code === this.keyBindings.moveLeft ||
      code === this.keyBindings.moveRight ||
      code === this.keyBindings.basicAttack ||
      code === this.keyBindings.skillQ ||
      code === this.keyBindings.skillE ||
      code === this.keyBindings.skillR ||
      code === this.keyBindings.spellHeal ||
      code === this.keyBindings.spellFlash ||
      code === this.keyBindings.openChest
    );
  }

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (this.inputPaused) return;
    const code = e.code;
    if (
      code === 'Space' ||
      this.isActionCode(code)
    ) {
      e.preventDefault();
    }

    if (this.phase === 'title') {
      if (code === 'Enter' || code === 'Space') {
        this.startNewGame();
      }
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (!this.keysHeld.has(code)) {
      this.justPressed.add(code);
    }
    this.keysHeld.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysHeld.delete(e.code);
  };

  private handleMouseMove = (e: MouseEvent): void => {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseScreenX = e.clientX - rect.left;
    this.mouseScreenY = e.clientY - rect.top;
    if (!this.externalAimActive) {
      const w = this.screenToWorld(e.clientX, e.clientY);
      this.mouseWorldX = w.x;
      this.mouseWorldY = w.y;
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (this.phase !== 'playing') return;
    if (!this.externalAimActive) {
      const w = this.screenToWorld(e.clientX, e.clientY);
      this.mouseWorldX = w.x;
      this.mouseWorldY = w.y;
    }

    if (e.button === 0) {
      this.justPressed.add('MouseLeft');
    } else if (e.button === 2) {
      this.justPressed.add('MouseRight');
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    color: string,
    maxLife: number,
    glow = true,
    drag = 0.08
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.color = color;
    p.alpha = 1;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.drag = drag;
    p.glow = glow;
  }

  private spawnBurst(
    x: number,
    y: number,
    count: number,
    color: string,
    speedMin: number,
    speedMax: number,
    size = 3.2,
    glow = true
  ): void {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speedMin + Math.random() * (speedMax - speedMin);
      this.spawnParticle(
        x,
        y,
        Math.cos(ang) * spd,
        Math.sin(ang) * spd,
        size * (0.7 + Math.random() * 0.6),
        color,
        0.24 + Math.random() * 0.28,
        glow,
        0.04
      );
    }
  }

  private spawnThorElectricBurst(
    x: number,
    y: number,
    intensity: 'light' | 'medium' | 'heavy'
  ): void {
    const cyanCount = intensity === 'heavy' ? 24 : intensity === 'medium' ? 12 : 6;
    const coreCount = intensity === 'heavy' ? 14 : intensity === 'medium' ? 7 : 3;
    const speedMax = intensity === 'heavy' ? 320 : intensity === 'medium' ? 220 : 145;
    const size = intensity === 'heavy' ? 4.4 : intensity === 'medium' ? 3.5 : 2.6;
    this.spawnBurst(x, y, cyanCount, '#38bdf8', 50, speedMax, size, true);
    this.spawnBurst(x, y, coreCount, '#fef08a', 35, speedMax * 0.78, size * 0.82, true);
  }

  private spawnThorLightningArc(
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): void {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const dist = Math.hypot(dx, dy);
    if (dist < 4) return;
    const steps = Math.max(6, Math.min(16, Math.round(dist / 22)));
    const nx = -dy / dist;
    const ny = dx / dist;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const jitter = i === 0 || i === steps ? 0 : (Math.random() - 0.5) * 26;
      const px = x1 + dx * t + nx * jitter;
      const py = y1 + dy * t + ny * jitter;
      this.spawnParticle(
        px,
        py,
        (Math.random() - 0.5) * 40,
        (Math.random() - 0.5) * 40,
        i % 2 === 0 ? 4.2 : 3.1,
        i % 3 === 0 ? '#fef08a' : '#7dd3fc',
        0.16 + Math.random() * 0.1,
        true,
        0.12
      );
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 1
  ): void {
    this.floatingTexts.push({
      x: x + (Math.random() - 0.5) * 14,
      y,
      vy: -52,
      text,
      color,
      scale,
      life: 0.72,
      maxLife: 0.72,
    });
  }

  private spawnSpriteEffect(
    anim: string,
    x: number,
    y: number,
    angle = 0,
    scale = 1,
    attachToPlayer = false,
    loop = false,
    tankId?: Player['tankId'],
    attachTag?: string,
    attachOwner: 'player' | 'bot' = 'player',
    playbackRate = 1,
    attachProjectileId?: number,
    isSpherical = false,
    attachZoneId?: number,
    maxDuration?: number
  ): void {
    this.spriteEffects.push({
      id: this.nextId++,
      anim,
      tankId,
      x,
      y,
      angle,
      scale,
      elapsed: 0,
      playbackRate,
      loop,
      attachToPlayer,
      attachOwner,
      attachTag,
      attachProjectileId,
      attachZoneId,
      maxDuration,
      isSpherical,
    });
  }

  private getActorOwnerKey(actor: Player): 'player' | 'bot' {
    return actor.isBot ? 'bot' : 'player';
  }

  private getSpatialAudioScale(sourceX: number, sourceY: number, maxDistance: number): number {
    const distance = Math.hypot(sourceX - this.player.x, sourceY - this.player.y);
    if (distance >= maxDistance) return 0;
    const t = distance / maxDistance;
    return 1 - t * t * (3 - 2 * t);
  }

  private playSpatialClip(
    url: string | null | undefined,
    volume: number,
    source: { x: number; y: number },
    maxDistance = SKILL_AUDIO_AUDIBLE_DISTANCE
  ): void {
    const distanceScale = this.getSpatialAudioScale(source.x, source.y, maxDistance);
    if (distanceScale <= 0) return;
    this.sfx.playClip(url, volume * distanceScale);
  }

  private getActorSkillAudioScale(actor: Player): number {
    return this.getSpatialAudioScale(actor.x, actor.y, SKILL_AUDIO_AUDIBLE_DISTANCE);
  }

  private playActorOrbCast(actor: Player): void {
    this.sfx.playOrbCast(this.getActorSkillAudioScale(actor));
  }

  private triggerTankSpriteAttack(actor: Player): void {
    const duration = getTankSpriteAttackDuration(actor.heroId);
    if (duration > 0) actor.spriteAttackTimer = duration;
  }

  private playActorVoice(
    actor: Player,
    event: HeroVoiceEvent,
    opts?: {
      priority?: number;
      cooldownMs?: number;
      variantIndex?: number;
      volume?: number;
    }
  ): boolean {
    if (!hasHeroVoice(actor.heroId)) return false;
    const distanceScale = this.getSpatialAudioScale(actor.x, actor.y, VOICE_AUDIBLE_DISTANCE);
    if (distanceScale <= 0) return false;
    const channelKey = actor.isBot ? 'voice:bot' : 'voice:player';
    let variantIdx = opts?.variantIndex;
    if (variantIdx === undefined) {
      const counterKey = `${channelKey}:${actor.heroId}:${event}`;
      variantIdx = this.voiceVariantCounters.get(counterKey) ?? 0;
      this.voiceVariantCounters.set(counterKey, variantIdx + 1);
    }
    const url = pickHeroVoiceUrl(actor.heroId, event, variantIdx);
    return this.sfx.playVoice(channelKey, url, {
      volume: (opts?.volume ?? (actor.isBot ? 0.45 : 0.78)) * distanceScale,
      priority: opts?.priority ?? 1,
      cooldownMs: opts?.cooldownMs,
      cooldownKey: `${channelKey}:${event}`,
    });
  }

  private getOpponentFighter(actor: Player): Player | null {
    if (this.mode !== 'pvp') return null;
    if (actor.isBot) {
      return this.player.hp > 0 ? this.player : null;
    }
    return this.bot && this.bot.hp > 0 ? this.bot : null;
  }

  private tick(dt: number): void {
    this.simTime += dt;

    for (const ff of this.world.fireflies) {
      ff.x = ff.baseX + Math.sin(this.simTime * ff.speed + ff.phase) * 24;
      ff.y = ff.baseY + Math.cos(this.simTime * ff.speed * 0.8 + ff.phase) * 18;
    }

    this.shakeTrauma = Math.max(0, this.shakeTrauma - dt * 2.4);
    if (this.player.hitFlashTimer > 0) this.player.hitFlashTimer -= dt;
    if (this.bot && this.bot.hitFlashTimer > 0) this.bot.hitFlashTimer -= dt;
    for (const en of this.enemies) {
      if (en.hitFlashTimer > 0) en.hitFlashTimer -= dt;
    }

    if (this.phase === 'title') {
      this.cameraX = 820 + Math.cos(this.simTime * 0.16) * 155;
      this.cameraY = 710 + Math.sin(this.simTime * 0.13) * 95;
      this.justPressed.clear();
      return;
    }

    if (this.phase !== 'playing') {
      this.justPressed.clear();
      return;
    }

    if (this.defeatDelayTimer > 0) {
      this.defeatDelayTimer -= dt;
      this.updateVFX(dt);
      if (this.defeatDelayTimer <= 0) {
        this.phase = 'gameover';
        this.syncBodyState('gameover');
        this.emitHud(true);
      }
      this.justPressed.clear();
      return;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = '';
        this.emitHud(true);
      }
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateVFX(dt);
      this.justPressed.clear();
      return;
    }

    this.elapsedRunSeconds += dt;
    this.updateDelayedEvents(dt);
    this.updatePlayer(dt);
    this.updateBot(dt);
    this.updateChests(dt);
    this.updateEnemies(dt);
    this.updateZones(dt);
    this.updateProjectiles(dt);
    this.updateVFX(dt);
    this.updateCamera(dt);
    this.updateDirectMeterRefs();

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.08) {
      this.hudSyncAccum = 0;
      this.emitHud(false);
    }

    this.justPressed.clear();
  }

  private tickActorSkillTimers(p: Player, dt: number): void {
    const owner = this.getActorOwnerKey(p);
    const sat = p.spriteAttackTimer ?? 0;
    if (sat > 0) p.spriteAttackTimer = Math.max(0, sat - dt);

    if (p.stunTimer > 0) p.stunTimer = Math.max(0, p.stunTimer - dt);
    if (p.rootTimer > 0) p.rootTimer = Math.max(0, p.rootTimer - dt);
    if (p.silenceTimer > 0) p.silenceTimer = Math.max(0, p.silenceTimer - dt);
    if (p.doraemonTrapTickCd > 0) p.doraemonTrapTickCd = Math.max(0, p.doraemonTrapTickCd - dt);
    if (p.slowTimer > 0) {
      p.slowTimer = Math.max(0, p.slowTimer - dt);
      if (p.slowTimer === 0) p.slowPct = 0;
    }
    if (p.oniMarkTimer > 0) p.oniMarkTimer = Math.max(0, p.oniMarkTimer - dt);
    if (p.narutoEMarkTimer > 0) p.narutoEMarkTimer = Math.max(0, p.narutoEMarkTimer - dt);
    if (p.narutoCloneMarkTimer > 0) {
      p.narutoCloneMarkTimer = Math.max(0, p.narutoCloneMarkTimer - dt);
      if (p.narutoCloneMarkTimer === 0) p.narutoCloneStacks = 0;
    }
    if (p.heroId === 'naruto') {
      if (p.narutoQBuffTimer > 0) {
        p.narutoQBuffTimer = Math.max(0, p.narutoQBuffTimer - dt);
        if (p.narutoQBuffTimer === 0) p.narutoShots = 0;
      }
      if (p.narutoNineTailsTimer > 0) {
        p.narutoNineTailsTimer = Math.max(0, p.narutoNineTailsTimer - dt);
      }
      if (p.hp > 0) {
        p.narutoEnergyTimer -= dt;
        if (p.narutoEnergyTimer <= 0) {
          p.narutoEnergyTimer += 3.0;
          p.mana = Math.min(p.maxMana, p.mana + 10);
        }
      }
    }
    if (p.heroId === 'kakashi') {
      if (p.kakashiQBuffTimer > 0) {
        p.kakashiQBuffTimer = Math.max(0, p.kakashiQBuffTimer - dt);
        if (p.kakashiQBuffTimer === 0) p.kakashiQShots = 0;
      }
      if (p.kakashiEmpowerTimer > 0) {
        p.kakashiEmpowerTimer = Math.max(0, p.kakashiEmpowerTimer - dt);
      }
      if (p.kakashiVanishTimer > 0) {
        p.kakashiVanishTimer = Math.max(0, p.kakashiVanishTimer - dt);
      }
      if (p.kakashiPassiveTimer > 0) {
        p.kakashiPassiveTimer = Math.max(0, p.kakashiPassiveTimer - dt);
        if (p.kakashiPassiveTimer === 0) p.kakashiPassiveStacks = 0;
      }
      if (p.kakashiSubCd > 0) p.kakashiSubCd = Math.max(0, p.kakashiSubCd - dt);
      if (p.kakashiStealthTimer > 0) p.kakashiStealthTimer = Math.max(0, p.kakashiStealthTimer - dt);
      if (p.hp > 0) {
        p.kakashiEnergyTimer -= dt;
        if (p.kakashiEnergyTimer <= 0) {
          p.kakashiEnergyTimer += 1.0;
          p.mana = Math.min(p.maxMana, p.mana + 5);
        }
      }
    }
    if (p.thorMarkTimer > 0) {
      p.thorMarkTimer = Math.max(0, p.thorMarkTimer - dt);
      if (p.thorMarkTimer === 0) p.thorMarkStacks = 0;
    }
    if (p.thorMarkImmunityTimer > 0) {
      p.thorMarkImmunityTimer = Math.max(0, p.thorMarkImmunityTimer - dt);
    }
    if (p.doraemonEMarkTimer > 0) {
      p.doraemonEMarkTimer = Math.max(0, p.doraemonEMarkTimer - dt);
    }
    if (p.doraemonSpaceMarkTimer > 0) {
      p.doraemonSpaceMarkTimer = Math.max(0, p.doraemonSpaceMarkTimer - dt);
    }
    if (p.heroId === 'doraemon') {
      if (p.doraemonPassiveCd > 0) p.doraemonPassiveCd = Math.max(0, p.doraemonPassiveCd - dt);
      if (p.doraemonTrapHealCd > 0) p.doraemonTrapHealCd = Math.max(0, p.doraemonTrapHealCd - dt);
      if (p.doraemonFlightTimer > 0) p.doraemonFlightTimer = Math.max(0, p.doraemonFlightTimer - dt);
      if (p.doraemonPortalTimer > 0) {
        p.doraemonPortalTimer = Math.max(0, p.doraemonPortalTimer - dt);
        if (p.doraemonPortalTimer === 0 && p.hp > 0) {
          p.iframeTimer = Math.max(p.iframeTimer, 0.5);
          const healAmt = Math.max(1, Math.round(getPlayerPower(p) * 2.13));
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          this.spawnSpriteEffect('si_lanpangzi01', p.x, p.y, 0, 0.88, false, false, '10000080', undefined, owner);
          this.spawnBurst(p.x, p.y, 16, '#38bdf8', 55, 200, 3.4, true);
          this.spawnBurst(p.x, p.y, 10, '#e879f9', 45, 165, 2.8, true);
          this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HP · BẤT TỬ 0.5s`, '#4ade80', 1.1);
          this.sfx.playDoraemonPortal(0.82 * this.getActorSkillAudioScale(p));
        }
      }
    }
    if (p.heroId === 'luffy') {
      if (p.luffyPassiveCd > 0) p.luffyPassiveCd = Math.max(0, p.luffyPassiveCd - dt);
      if (p.luffyChannelTimer > 0) {
        if (p.stunTimer > 0 || p.silenceTimer > 0 || p.hp <= 0) {
          p.luffyChannelTimer = 0;
          this.delayedEvents = this.delayedEvents.filter(
            (ev) => !(ev.kind === 'luffyGatlingWave' && (ev.owner ?? 'player') === owner)
          );
        } else {
          p.luffyChannelTimer = Math.max(0, p.luffyChannelTimer - dt);
        }
      }
    }
    if (p.sasukeEMarkTimer > 0) {
      p.sasukeEMarkTimer = Math.max(0, p.sasukeEMarkTimer - dt);
    }
    if (p.amaterasuTimer > 0 && p.hp > 0) {
      p.amaterasuTimer = Math.max(0, p.amaterasuTimer - dt);
      p.amaterasuChainEnd = Math.max(0, p.amaterasuChainEnd - dt);
      p.amaterasuTickTimer -= dt;
      if (p.amaterasuTickTimer <= 0) {
        p.amaterasuTickTimer += 1.0;
        const burnDmg = Math.max(1, Math.round(p.amaterasuPower * 0.75));
        const opp = this.getOpponentFighter(p);
        this.damageFighter(p, opp, burnDmg, p.x, p.y, {
          knockback: 0,
          isSkill: true,
          isPeriodic: true,
          suppressHitVfx: true,
        });
        this.spawnBurst(p.x, p.y, 7, '#9333ea', 30, 120, 2.6, true);
        this.spawnFloatingText(p.x, p.y - 30, 'THIÊN CHIẾU', '#c084fc', 0.88);
      }
    }
    if (p.heroId === 'sasuke') {
      if (p.hp > 0) {
        p.sasukeEnergyTimer -= dt;
        if (p.sasukeEnergyTimer <= 0) {
          p.sasukeEnergyTimer += 1.0;
          p.mana = Math.min(p.maxMana, p.mana + 2);
        }
      }
      if (p.sasukeSusanooTimer > 0) {
        p.sasukeSusanooTimer = Math.max(0, p.sasukeSusanooTimer - dt);
      }
      if (p.sasukeIndraReadyTimer > 0) {
        p.sasukeIndraReadyTimer = Math.max(0, p.sasukeIndraReadyTimer - dt);
        if (p.sasukeIndraReadyTimer === 0) {
          p.eCd = p.eMaxCd;
        }
      }
      if (p.sasukeCounterStanceTimer > 0) {
        p.sasukeCounterStanceTimer = Math.max(0, p.sasukeCounterStanceTimer - dt);
      }
      if (p.sasukeCounterMarkTimer > 0) {
        p.sasukeCounterMarkTimer = Math.max(0, p.sasukeCounterMarkTimer - dt);
        if (p.sasukeCounterMarkTimer === 0) {
          p.sasukeCounterTargetId = 0;
        }
      }
      if (p.sasukeStealthTimer > 0) {
        p.sasukeStealthTimer = Math.max(0, p.sasukeStealthTimer - dt);
        if (p.sasukeStealthTimer === 0 && p.hp > 0) {
          grantSasukeWards(p, 3, 3.0);
          this.spawnBurst(p.x, p.y, 14, '#a855f7', 50, 180, 3.0, true);
          this.spawnFloatingText(p.x, p.y - 34, '3 BÙA TẢ LUÂN NHÃN!', '#c084fc', 1.02);
        }
      }
      if (p.sasukeWardTimer > 0) {
        p.sasukeWardTimer = Math.max(0, p.sasukeWardTimer - dt);
        if (p.sasukeWardTimer === 0) {
          p.sasukeWardCount = 0;
        }
      }
    }

    if (p.qCd > 0) p.qCd = Math.max(0, p.qCd - dt);
    if (p.eCd > 0) p.eCd = Math.max(0, p.eCd - dt);
    if (p.rCd > 0) p.rCd = Math.max(0, p.rCd - dt);
    if (p.healCd > 0) p.healCd = Math.max(0, p.healCd - dt);
    if (p.flashCd > 0) p.flashCd = Math.max(0, p.flashCd - dt);

    if (p.speedBoostTimer > 0) {
      p.speedBoostTimer = Math.max(0, p.speedBoostTimer - dt);
      if (p.speedBoostTimer === 0) p.speedBoostPct = 0;
    }
    if (p.damageReductionTimer > 0) {
      p.damageReductionTimer = Math.max(0, p.damageReductionTimer - dt);
      if (p.damageReductionTimer === 0) p.damageReduction = 0;
    }
    if (p.shieldTimer > 0) {
      p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.shieldTimer === 0 && (p.shieldSource === 'pandaQ' || p.shieldSource === 'luffyR')) {
        p.shield = 0;
        p.shieldSource = undefined;
      }
    }
    if (p.heroId === 'chopper' && p.chopperShieldReturnTimer > 0) {
      p.chopperShieldReturnTimer = Math.max(0, p.chopperShieldReturnTimer - dt);
      if (p.chopperShieldReturnTimer === 0 && p.hp > 0) {
        p.shield = Math.round(p.maxHp * 0.25);
        p.shieldTimer = 0;
        p.shieldSource = 'chopperPassive';
        this.spawnSpriteEffect('buff_xiaolimao01', p.x, p.y, 0, 0.45, true, false, '10000029', undefined, owner);
        this.spawnFloatingText(p.x, p.y - 30, `+${p.shield} Khiên`, '#8bcf76', 1);
      }
    }

    if (p.parryTimer > 0) p.parryTimer = Math.max(0, p.parryTimer - dt);
    if (p.reflectWindowTimer > 0) {
      p.reflectWindowTimer = Math.max(0, p.reflectWindowTimer - dt);
      if (p.reflectWindowTimer === 0) p.reflectCharges = 0;
    }

    // Charge recharges
    if (p.qMaxCharges > 1 && p.qCharges < p.qMaxCharges && p.qRechargeTimer > 0) {
      p.qRechargeTimer = Math.max(0, p.qRechargeTimer - dt);
      if (p.qRechargeTimer === 0) {
        p.qCharges = Math.min(p.qMaxCharges, p.qCharges + 1);
        if (p.qCharges < p.qMaxCharges) p.qRechargeTimer = p.qRechargeInterval;
      }
    }
    if (p.eMaxCharges > 1 && p.eCharges < p.eMaxCharges && p.eRechargeTimer > 0) {
      p.eRechargeTimer = Math.max(0, p.eRechargeTimer - dt);
      if (p.eRechargeTimer === 0) {
        p.eCharges = Math.min(p.eMaxCharges, p.eCharges + 1);
        if (p.eCharges < p.eMaxCharges) p.eRechargeTimer = p.eRechargeInterval;
      }
    }
    if (p.rMaxCharges > 1 && p.rCharges < p.rMaxCharges && p.rRechargeTimer > 0) {
      p.rRechargeTimer = Math.max(0, p.rRechargeTimer - dt);
      if (p.rRechargeTimer === 0) {
        p.rCharges = Math.min(p.rMaxCharges, p.rCharges + 1);
        if (p.rCharges < p.rMaxCharges) p.rRechargeTimer = p.rRechargeInterval;
      }
    }

    // Apocalypse reload & passive heal ticks
    if (p.heroId === 'apocalypse') {
      if (p.apocPassiveCd > 0) p.apocPassiveCd = Math.max(0, p.apocPassiveCd - dt);
      if (p.apocAspdBoostTimer > 0) p.apocAspdBoostTimer = Math.max(0, p.apocAspdBoostTimer - dt);
      p.apocReloadTimer -= dt;
      if (p.apocReloadTimer <= 0) {
        p.apocReloadTimer += 3.0;
        p.apocBurstReady = true;
      }
      if (p.apocHealTicks > 0) {
        p.apocHealTickTimer -= dt;
        if (p.apocHealTickTimer <= 0) {
          p.apocHealTickTimer += 1.0;
          p.apocHealTicks -= 1;
          const heal = Math.max(1, Math.round(p.maxHp * 0.04));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnFloatingText(p.x, p.y - 28, `+${heal} HP`, '#4ade80', 0.95);
        }
      }
    }

    // Chopper E Aura (6s: ticks every 0.5s healing self, 50% DR, +50% move, Space dash sealed, 25s CD when done)
    if (p.chopperAura) {
      p.chopperAura.remaining -= dt;
      p.chopperAura.tickTimer -= dt;
      if (p.chopperAura.tickTimer <= 0) {
        p.chopperAura.tickTimer += 0.5;
        const heal = Math.max(2, Math.round(p.chopperAura.power * 0.42));
        if (p.hp < p.maxHp) {
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnFloatingText(p.x, p.y - 28, `+${heal}`, '#4ade80', 0.9);
        }
        const cat = getTankCatalog('chopper');
        this.playSpatialClip(cat?.sounds.eBuff, 0.3, p);
      }
      if (p.chopperAura.remaining <= 0) {
        p.chopperAura = null;
        if (p.heroId === 'chopper') p.eCd = 25.0;
      }
    }

    // Panda E Aura (5s: ticks every 0.25s on nearby enemies/opponent for 0.25x power + 100% lifesteal + 50% slow 2s)
    if (p.pandaAura) {
      p.pandaAura.remaining -= dt;
      p.pandaAura.tickTimer -= dt;
      if (p.pandaAura.tickTimer <= 0) {
        p.pandaAura.tickTimer += 0.25;
        const tickDmg = Math.max(2, Math.round(p.pandaAura.power * 0.25));
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && Math.hypot(opp.x - p.x, opp.y - p.y) <= 192 + opp.radius) {
            opp.slowTimer = Math.max(opp.slowTimer, 2.0);
            opp.slowPct = Math.max(opp.slowPct, 0.5);
            this.damageFighter(opp, p, tickDmg, p.x, p.y, {
              knockback: 30,
              isSkill: true,
              lifesteal: 1.0,
            });
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= 192 + en.radius) {
              en.slowTimer = Math.max(en.slowTimer, 2.0);
              en.slowPct = Math.max(en.slowPct, 0.5);
              const ang = Math.atan2(en.y - p.y, en.x - p.x);
              this.damageEnemy(en, tickDmg, ang, 30, false, true, { lifesteal: 1.0 });
            }
          }
        }
      }
      if (p.pandaAura.remaining <= 0) {
        p.pandaAura = null;
        if (p.heroId === 'panda') p.eCd = 20.0;
      }
    }
  }

  private updateDelayedEvents(dt: number): void {
    const keep: DelayedEvent[] = [];
    for (const ev of this.delayedEvents) {
      ev.remaining -= dt;
      if (ev.remaining <= 0) {
        const actor = ev.owner === 'bot' ? this.bot : this.player;
        if (actor && actor.hp > 0 && actor.windupTimer <= 0 && actor.stunTimer <= 0) {
          if (ev.kind === 'apocBurstShot') {
            const ang = Math.atan2(ev.dirY, ev.dirX);
            this.fireApocBasicBullet(actor, ang, ev.power);
          } else if (ev.kind === 'kakashiThunder') {
            this.triggerKakashiThunderStrike(actor, ev.dirX, ev.dirY, ev.power);
          } else if (ev.kind === 'luffyGatlingWave' && actor.silenceTimer <= 0) {
            this.fireLuffyGatlingWave(actor, ev.dirX, ev.dirY, ev.power);
          }
        }
      } else {
        keep.push(ev);
      }
    }
    this.delayedEvents = keep;
  }

  private fireLuffyGatlingWave(actor: Player, dirX: number, dirY: number, power: number): void {
    const owner = this.getActorOwnerKey(actor);
    const ang = Math.atan2(dirY, dirX);
    const aimX = actor.x + dirX * 360;
    const aimY = actor.y + dirY * 360;
    const dmg = Math.max(1, Math.round(power * 0.91));
    actor.facingAngle = ang;
    actor.attackTimer = 0.2;
    this.spawnSpriteEffect(
      'fxstart_xiangpijiguanqiang',
      actor.x + dirX * 92,
      actor.y + dirY * 92,
      ang,
      0.86,
      false,
      false,
      '10000046',
      undefined,
      owner,
      1.35
    );
    this.spawnBurst(actor.x + dirX * 56, actor.y + dirY * 56, 10, '#ef4444', 70, 240, 3.2, true);
    this.spawnBurst(actor.x + dirX * 88, actor.y + dirY * 88, 6, '#facc15', 55, 200, 2.6, true);
    this.sfx.playLuffyGatling((actor.isBot ? 0.5 : 0.82) * this.getActorSkillAudioScale(actor));

    let anyHit = false;
    if (this.mode === 'pvp') {
      const opp = this.getOpponentFighter(actor);
      if (opp && opp.hp > 0 && isPointInCone(opp.x, opp.y, actor.x, actor.y, aimX, aimY, 360 + opp.radius, 80)) {
        anyHit = true;
        this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.72, false, false, '10000046');
        this.damageFighter(opp, actor, dmg, actor.x, actor.y, {
          knockback: 45,
          isSkill: true,
          slowDuration: 1.0,
          slowPct: 0.25,
        });
      }
    } else if (!actor.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (isPointInCone(en.x, en.y, actor.x, actor.y, aimX, aimY, 360 + en.radius, 80)) {
          anyHit = true;
          en.slowTimer = Math.max(en.slowTimer, 1.0);
          en.slowPct = Math.max(en.slowPct, 0.25);
          this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.72, false, false, '10000046');
          this.damageEnemy(en, dmg, Math.atan2(en.y - actor.y, en.x - actor.x), 45, false, true);
        }
      }
    }
    if (anyHit) {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.16);
    }
  }

  private stepActorForcedMotion(p: Player, dt: number): boolean {
    const fm = p.forcedMotion;
    if (!fm) return false;
    if (p.stunTimer > 0 || p.rootTimer > 0 || this.isUnitInKamuiStasis(p.x, p.y)) {
      p.forcedMotion = null;
      return false;
    }
    const stepDt = Math.min(dt, fm.remaining);
    p.x += fm.vx * stepDt;
    p.y += fm.vy * stepDt;
    this.resolveEntityWorld(p, p.radius);
    p.isMoving = true;
    p.moveAnimTime += stepDt;
    p.walkDist += Math.hypot(fm.vx, fm.vy) * stepDt;

    if (fm.kind === 'pandaRoll') {
      const dmg = Math.round(fm.power * 1.71);
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && !fm.hitIds.has(opp.id)) {
          if (Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 10) {
            fm.hitIds.add(opp.id);
            opp.stunTimer = Math.max(opp.stunTimer, 1.0);
            opp.slowTimer = Math.max(opp.slowTimer, 2.0);
            opp.slowPct = Math.max(opp.slowPct, 0.5);
            this.spawnSpriteEffect('slow', opp.x, opp.y, 0, 0.42, false, false, '10000003');
            this.damageFighter(opp, p, dmg, p.x, p.y, {
              knockback: 210,
              isCrit: true,
              isSkill: true,
            });
          }
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko' || fm.hitIds.has(en.id)) continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 10) {
            fm.hitIds.add(en.id);
            en.stunTimer = Math.max(en.stunTimer, 1.0);
            en.slowTimer = Math.max(en.slowTimer, 2.0);
            en.slowPct = Math.max(en.slowPct, 0.5);
            this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.42, false, false, '10000003');
            this.damageEnemy(en, dmg, Math.atan2(fm.vy, fm.vx), 210, true, true);
          }
        }
      }
    } else if (fm.kind === 'narutoDash') {
      const spd = Math.max(1, Math.hypot(fm.vx, fm.vy));
      const ux = fm.vx / spd;
      const uy = fm.vy / spd;
      if (Math.random() < 0.7) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.55,
          tint: '#fb923c',
        });
      }

      let contactTarget: { x: number; y: number; radius: number } | null = null;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && opp.hp > 0 && Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 14) {
          contactTarget = opp;
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 14) {
            contactTarget = en;
            break;
          }
        }
      }

      if (contactTarget) {
        const cat = getTankCatalog('naruto');
        const blastDmg = Math.round(fm.power * 1.96);
        const blastRadius = 144;
        const owner = this.getActorOwnerKey(p);
        p.iframeTimer = Math.max(p.iframeTimer, 0.3);
        p.mana = Math.min(p.maxMana, p.mana + 25);
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 2.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.35);

        this.spawnSpriteEffect('skill_xuanwo_r01', p.x, p.y, 0, 0.92, false, false, '10000044', undefined, owner, 1, undefined, true);
        if (!this.spriteEffects.some((fx) => fx.attachTag === 'speedBoost' && fx.attachOwner === owner)) {
          this.spawnSpriteEffect('buff_speed', p.x, p.y, 0, 0.92, true, true, '10000044', 'speedBoost', owner);
        }
        this.spawnBurst(p.x, p.y, 24, '#f97316', 75, 290, 4.2, true);
        this.spawnBurst(p.x, p.y, 16, '#fef08a', 55, 220, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 36, 'RASENGAN! +25 MP', '#fb923c', 1.15);
        this.playSpatialClip(cat?.sounds.r, p.isBot ? 0.5 : 0.72, p);

        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0) {
            const d = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (d <= blastRadius + opp.radius) {
              if (d > 72) {
                const pullX = (opp.x - p.x) / d;
                const pullY = (opp.y - p.y) / d;
                const pullDest = this.computeWorldSafeMoveDest(opp.x, opp.y, -pullX, -pullY, d - 72, opp.radius);
                opp.x = pullDest.x;
                opp.y = pullDest.y;
              }
              this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.85, false, false, '10000044');
              this.damageFighter(opp, p, blastDmg, p.x, p.y, {
                knockback: 45,
                isCrit: true,
                isSkill: true,
                stunDuration: 0.6,
                slowDuration: 1.5,
                slowPct: 0.5,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - p.x, en.y - p.y);
            if (d <= blastRadius + en.radius) {
              if (d > 72) {
                const pullX = (en.x - p.x) / d;
                const pullY = (en.y - p.y) / d;
                const pullDest = this.computeWorldSafeMoveDest(en.x, en.y, -pullX, -pullY, d - 72, en.radius);
                en.x = pullDest.x;
                en.y = pullDest.y;
              }
              en.stunTimer = Math.max(en.stunTimer, 0.6);
              en.slowTimer = Math.max(en.slowTimer, 1.5);
              en.slowPct = Math.max(en.slowPct, 0.5);
              this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000044');
              this.damageEnemy(en, blastDmg, Math.atan2(en.y - p.y, en.x - p.x), 45, true, true);
            }
          }
        }

        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.38);

        const retreatDest = this.computeWorldSafeMoveDest(p.x, p.y, -ux, -uy, 240, p.radius);
        const retreatDist = Math.hypot(retreatDest.x - p.x, retreatDest.y - p.y);
        if (retreatDist >= 12) {
          p.forcedMotion = {
            vx: ((retreatDest.x - p.x) / retreatDist) * 960,
            vy: ((retreatDest.y - p.y) / retreatDist) * 960,
            remaining: retreatDist / 960,
            kind: 'narutoRetreat',
            power: fm.power,
            hitIds: new Set(),
          };
        } else {
          p.forcedMotion = null;
        }
        return true;
      }
    } else if (fm.kind === 'narutoRetreat') {
      if (Math.random() < 0.6) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.45,
          tint: '#fdba74',
        });
      }
    } else if (fm.kind === 'kakashiDash') {
      if (Math.random() < 0.72) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.58,
          tint: '#38bdf8',
        });
      }

      let contactTarget: { x: number; y: number; radius: number } | null = null;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && opp.hp > 0 && Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 14) {
          contactTarget = opp;
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 14) {
            contactTarget = en;
            break;
          }
        }
      }

      if (contactTarget) {
        const cat = getTankCatalog('kakashi');
        const owner = this.getActorOwnerKey(p);
        const blastRadius = 144;
        const blastDmg = Math.max(1, Math.round(fm.power * 1.75));
        p.forcedMotion = null;
        p.iframeTimer = Math.max(p.iframeTimer, 0.25);

        this.spawnSpriteEffect('leiqie', p.x, p.y, 0, 0.96, false, false, '10000055', undefined, owner, 1, undefined, true);
        this.spawnBurst(p.x, p.y, 24, '#38bdf8', 80, 290, 4.2, true);
        this.spawnBurst(p.x, p.y, 14, '#e0f2fe', 55, 220, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 36, 'LÔI THIẾT ĐAO!', '#38bdf8', 1.15);
        this.playSpatialClip(cat?.sounds.rProjectile, p.isBot ? 0.52 : 0.78, p);

        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0) {
            const d = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (d <= blastRadius + opp.radius) {
              const pushAng = d > 1 ? Math.atan2(opp.y - p.y, opp.x - p.x) : p.facingAngle;
              if (!this.isUnitInKamuiStasis(opp.x, opp.y)) {
                const pushDest = this.computeWorldSafeMoveDest(opp.x, opp.y, Math.cos(pushAng), Math.sin(pushAng), 72, opp.radius);
                opp.x = pushDest.x;
                opp.y = pushDest.y;
              }
              this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.85, false, false, '10000055', undefined, owner, 1, undefined, true);
              this.damageFighter(opp, p, blastDmg, p.x, p.y, {
                knockback: 95,
                isCrit: true,
                isSkill: true,
                slowDuration: 2.0,
                slowPct: 0.5,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - p.x, en.y - p.y);
            if (d <= blastRadius + en.radius) {
              const pushAng = d > 1 ? Math.atan2(en.y - p.y, en.x - p.x) : p.facingAngle;
              if (!this.isUnitInKamuiStasis(en.x, en.y)) {
                const pushDest = this.computeWorldSafeMoveDest(en.x, en.y, Math.cos(pushAng), Math.sin(pushAng), 72, en.radius);
                en.x = pushDest.x;
                en.y = pushDest.y;
                en.slowTimer = Math.max(en.slowTimer, 2.0);
                en.slowPct = Math.max(en.slowPct, 0.5);
              }
              this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000055', undefined, owner, 1, undefined, true);
              this.damageEnemy(en, blastDmg, pushAng, 95, true, true);
            }
          }
        }
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
        return true;
      }
    } else if (fm.kind === 'luffyPush') {
      if (Math.random() < 0.72) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.6,
          tint: '#ef4444',
        });
      }
      let slamTriggered = fm.remaining - dt <= 0;
      if (!slamTriggered) {
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0 && Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 16) {
            slamTriggered = true;
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 16) {
              slamTriggered = true;
              break;
            }
          }
        }
      }

      if (slamTriggered) {
        const owner = this.getActorOwnerKey(p);
        const slamDmg = Math.max(1, Math.round(fm.power * 2.35));
        const slamRadius = 160;
        const shieldAmt = Math.max(8, Math.round(p.maxHp * 0.15));
        p.forcedMotion = null;
        p.shield = Math.max(p.shield, shieldAmt);
        p.shieldTimer = 3.0;
        p.shieldSource = 'luffyR';
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'luffyShield' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('protect_time', p.x, p.y, 0, 0.72, true, true, '10000046', 'luffyShield', owner, 1, undefined, false, undefined, 3.0);
        this.spawnSpriteEffect('fxstart_xiangpijuquan', p.x, p.y, p.facingAngle, 1.05, false, false, '10000046', undefined, owner, 1, undefined, true);
        this.spawnBurst(p.x, p.y, 26, '#facc15', 85, 310, 4.4, true);
        this.spawnBurst(p.x, p.y, 18, '#ef4444', 65, 240, 3.6, true);
        this.spawnFloatingText(p.x, p.y - 38, `CỰ NHÂN! +${shieldAmt} KHIÊN`, '#facc15', 1.15);
        this.sfx.playLuffyGiant((p.isBot ? 0.56 : 0.88) * this.getActorSkillAudioScale(p));

        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0 && Math.hypot(opp.x - p.x, opp.y - p.y) <= slamRadius + opp.radius) {
            this.damageFighter(opp, p, slamDmg, p.x, p.y, {
              knockback: 220,
              isCrit: true,
              isSkill: true,
              stunDuration: 1.0,
            });
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= slamRadius + en.radius) {
              en.stunTimer = Math.max(en.stunTimer, 1.0);
              this.damageEnemy(en, slamDmg, Math.atan2(en.y - p.y, en.x - p.x), 220, true, true);
            }
          }
        }
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.44);
        return true;
      }
    } else if (fm.kind === 'sasukeDash') {
      if (Math.random() < 0.72) {
        this.afterImages.push({
          x: p.x,
          y: p.y,
          facingAngle: p.facingAngle,
          alpha: 0.62,
          tint: '#6366f1',
        });
      }
      const owner = this.getActorOwnerKey(p);
      const dmg = Math.max(1, Math.round(fm.power * 2.06));
      const susanooForm = p.sasukeSusanooTimer > 0;
      const healAmt = Math.max(4, Math.round(fm.power * 1.0));

      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && opp.hp > 0 && !fm.hitIds.has(opp.id) && Math.hypot(opp.x - p.x, opp.y - p.y) <= p.radius + opp.radius + 28) {
          fm.hitIds.add(opp.id);
          const hadEMark = opp.sasukeEMarkTimer > 0;
          p.hp = Math.min(p.maxHp, p.hp + healAmt);
          p.mana = Math.min(p.maxMana, p.mana + 20);
          this.spawnSpriteEffect('skill_zuozhu05', opp.x, opp.y, p.facingAngle, 0.88, false, false, '10000093', undefined, owner, 1, undefined, true);
          this.spawnSpriteEffect('buff_zuozhu03', opp.x, opp.y, 0, 0.72, false, false, '10000093', undefined, owner);
          if (!hadEMark) {
            this.spawnSpriteEffect('slow01', opp.x, opp.y, 0, 0.78, false, false, '10000093');
          }
          this.spawnFloatingText(
            p.x,
            p.y - 34,
            hadEMark ? `TÊ LIỆT 1s! +${healAmt} HP · +20 MP` : `+${healAmt} HP · +20 MP`,
            '#38bdf8',
            1.05
          );
          this.damageFighter(opp, p, dmg, p.x, p.y, {
            knockback: hadEMark ? 80 : 120,
            isCrit: true,
            isSkill: true,
            stunDuration: hadEMark ? 1.0 : undefined,
            slowDuration: hadEMark ? undefined : 1.5,
            slowPct: hadEMark ? undefined : 0.4,
            appliesAmaterasu: true,
            amaterasuForm: susanooForm,
          });
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko' || fm.hitIds.has(en.id)) continue;
          if (Math.hypot(en.x - p.x, en.y - p.y) <= p.radius + en.radius + 28) {
            fm.hitIds.add(en.id);
            const hadEMark = en.sasukeEMarkTimer > 0;
            if (hadEMark) {
              en.stunTimer = Math.max(en.stunTimer, 1.0);
            } else {
              en.slowTimer = Math.max(en.slowTimer, 1.5);
              en.slowPct = Math.max(en.slowPct, 0.4);
            }
            if (fm.hitIds.size === 1) {
              p.hp = Math.min(p.maxHp, p.hp + healAmt);
              p.mana = Math.min(p.maxMana, p.mana + 20);
              this.spawnFloatingText(
                p.x,
                p.y - 34,
                hadEMark ? `TÊ LIỆT 1s! +${healAmt} HP · +20 MP` : `+${healAmt} HP · +20 MP`,
                '#38bdf8',
                1.05
              );
            }
            this.spawnSpriteEffect('skill_zuozhu05', en.x, en.y, p.facingAngle, 0.88, false, false, '10000093', undefined, owner, 1, undefined, true);
            this.spawnSpriteEffect('buff_zuozhu03', en.x, en.y, 0, 0.72, false, false, '10000093', undefined, owner);
            if (!hadEMark) {
              this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.78, false, false, '10000093');
            }
            this.damageEnemy(en, dmg, Math.atan2(fm.vy, fm.vx), hadEMark ? 80 : 120, true, true, {
              appliesAmaterasu: true,
              amaterasuForm: susanooForm,
              amaterasuPower: fm.power,
            });
            this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);
            this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
          }
        }
      }
    }

    fm.remaining -= dt;
    if (fm.remaining <= 0) {
      p.forcedMotion = null;
    }
    return true;
  }

  private resolveActorWindup(p: Player, dt: number): void {
    if (p.windupTimer <= 0 || !p.windupSlot) return;
    if (
      p.stunTimer > 0 ||
      p.silenceTimer > 0 ||
      (p.heroId === 'zoro' && p.windupSlot === 'q' && p.rootTimer > 0)
    ) {
      if (p.heroId === 'naruto' && p.windupSlot === 'e') {
        p.eCd = 5.0;
      }
      p.windupTimer = 0;
      p.windupSlot = null;
      p.windupTargetId = undefined;
      return;
    }
    p.windupTimer -= dt;
    if (p.windupTimer > 0) return;

    const slot = p.windupSlot;
    const aimX = p.windupAimX;
    const aimY = p.windupAimY;
    const targetId = p.windupTargetId;
    p.windupTimer = 0;
    p.windupSlot = null;
    p.windupTargetId = undefined;

    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const power = getPlayerPower(p);
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    if (p.heroId === 'zoro' && slot === 'q') {
      const cat = getTankCatalog('zoro')!;
      const startX = p.x;
      const startY = p.y;
      const dest = this.computeWorldBlinkDest(startX, startY, aimX, aimY, 456, p.radius);
      const dashAngle = Math.atan2(dest.y - startY, dest.x - startX);
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        this.afterImages.push({
          x: lerp(startX, dest.x, t),
          y: lerp(startY, dest.y, t),
          facingAngle: dashAngle,
          alpha: 0.65,
          tint: ZORO_SKINS[p.zoroSkin].accentColor,
        });
      }
      p.x = dest.x;
      p.y = dest.y;
      const qVfxY = dest.y - ZORO_Q_VFX_Y_OFFSET;
      p.facingAngle = dashAngle;
      p.attackTimer = 0.24;
      p.iframeTimer = Math.max(p.iframeTimer, 0.16);
      p.scatterShots = 3;
      p.speedBoostTimer = 2.0;
      p.speedBoostPct = 0.25;

      const qDmg = Math.round(power * 2.07);
      let anyHit = false;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && isPointInStrip(opp.x, opp.y, startX, startY, dest.x, dest.y, 432, 78 + opp.radius)) {
          anyHit = this.damageFighter(opp, p, qDmg, startX, startY, {
            knockback: 140,
            isCrit: true,
            isSkill: true,
            slowDuration: 1.8,
            slowPct: 0.5,
            appliesOniMark: true,
          });
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (isPointInStrip(en.x, en.y, startX, startY, dest.x, dest.y, 432, 78 + en.radius)) {
            anyHit = true;
            en.slowTimer = Math.max(en.slowTimer, 1.8);
            en.slowPct = Math.max(en.slowPct, 0.5);
            en.oniMarkTimer = 3.0;
            this.damageEnemy(en, qDmg, dashAngle, 140, true, true);
          }
        }
      }
      if (anyHit) this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);

      this.spawnSpriteEffect(
        'skill_suolong02',
        dest.x,
        qVfxY,
        dashAngle,
        1.2,
        false,
        false,
        '10000077',
        undefined,
        owner,
        1,
        undefined,
        false
      );
      this.spawnSpriteEffect(
        'buff_suolong01',
        dest.x,
        qVfxY,
        0,
        0.94,
        true,
        true,
        '10000077',
        'zoroScatter',
        owner,
        1,
        undefined,
        false
      );
      this.spawnBurst(dest.x, qVfxY, 16, ZORO_SKINS[p.zoroSkin].accentColor, 60, 220, 3.5, true);
      this.playSpatialClip(cat.sounds.q, 0.65, p);
      this.playActorVoice(p, 'skillQ', { priority: 2, cooldownMs: 300 });
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
      return;
    }

    if (p.heroId === 'apocalypse') {
      const cat = getTankCatalog('apocalypse')!;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      p.apocCastBurstCount = 2;
      this.triggerTankSpriteAttack(p);
      p.apocAspdBoostTimer = 2.0;

      if (slot === 'q') {
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        const endX = p.x + dirX * 480;
        const endY = p.y + dirY * 480;
        const qDmg = Math.round(power * 1.5);
        p.speedBoostTimer = 2.0;
        p.speedBoostPct = 0.5;
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp) {
            const relX = opp.x - p.x;
            const relY = opp.y - p.y;
            const along = relX * dirX + relY * dirY;
            if (
              along >= -opp.radius &&
              isPointInStrip(opp.x, opp.y, p.x, p.y, endX, endY, 480, 42 + opp.radius)
            ) {
              this.spawnSpriteEffect(
                'tianqi02_blow',
                opp.x,
                opp.y,
                aimAngle,
                0.58,
                false,
                false,
                '10000072',
                undefined,
                owner,
                1,
                undefined,
                true
              );
              this.spawnBurst(opp.x, opp.y, 12, '#38bdf8', 55, 220, 3.2, true);
              this.damageFighter(opp, p, qDmg, p.x, p.y, { knockback: 150, isSkill: true });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const relX = en.x - p.x;
            const relY = en.y - p.y;
            const along = relX * dirX + relY * dirY;
            if (
              along >= -en.radius &&
              isPointInStrip(en.x, en.y, p.x, p.y, endX, endY, 480, 42 + en.radius)
            ) {
              this.spawnSpriteEffect(
                'tianqi02_blow',
                en.x,
                en.y,
                aimAngle,
                0.58,
                false,
                false,
                '10000072',
                undefined,
                owner,
                1,
                undefined,
                true
              );
              this.spawnBurst(en.x, en.y, 10, '#38bdf8', 50, 200, 3.0, true);
              this.damageEnemy(en, qDmg, aimAngle, 150, false, true);
            }
          }
        }
        this.spawnSpriteEffect(
          'skill_tianqi03',
          p.x + dirX * 22,
          p.y + dirY * 22,
          aimAngle,
          0.48,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.15,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'skill_tianqi01',
          p.x + dirX * 16,
          p.y + dirY * 16,
          aimAngle,
          0.95,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.05,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'tianqi02_blow',
          p.x + dirX * 240,
          p.y + dirY * 240,
          aimAngle,
          0.46,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.15,
          undefined,
          true
        );
        this.spawnSpriteEffect(
          'tianqi02_blow',
          p.x + dirX * 460,
          p.y + dirY * 460,
          aimAngle,
          0.56,
          false,
          false,
          '10000072',
          undefined,
          owner,
          1.1,
          undefined,
          true
        );
        for (let step = 55; step <= 475; step += 55) {
          const bx = p.x + dirX * step;
          const by = p.y + dirY * step;
          this.spawnBurst(bx, by, 4, '#38bdf8', 35, 150, 2.8, true);
          this.spawnBurst(bx, by, 2, '#e0f2fe', 25, 110, 2.2, true);
        }
        this.spawnSpriteEffect('buff_tianqi03', p.x, p.y, 0, 0.52, true, false, '10000072', undefined, owner);
        this.playSpatialClip(cat.sounds.q, 0.6, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.26);
      } else if (slot === 'e') {
        const sb = cat.skillBullets.e!;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        this.projectiles.push({
          id: this.nextId++,
          x: p.x + dirX * 20,
          y: p.y + dirY * 20,
          startX: p.x,
          startY: p.y,
          vx: dirX * 1050,
          vy: dirY * 1050,
          speed: 1050,
          radius: 15,
          damage: Math.round(power * 2.03),
          powerSnapshot: power,
          fromPlayer,
          life: 840 / 1050,
          maxLife: 840 / 1050,
          color: '#ef4444',
          coreColor: '#ffe4e6',
          isApocMissile: true,
          stunDuration: 0.5,
          explosionRadius: 120,
          throughWalls: true,
          tankId: '10000072',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 0.82,
          bulletRenderHeight: sb.renderHeight * 0.82,
          impactAnim: 'si_tianqi01_blow',
          impactAnimScale: 0.42,
          elapsed: 0,
        });
        this.spawnSpriteEffect('skill_tianqi02', p.x, p.y, aimAngle, 0.65, false, false, '10000072', undefined, owner, 1.05);
        this.spawnSpriteEffect('tianqi02_blow', p.x + dirX * 24, p.y + dirY * 24, aimAngle, 0.48, false, false, '10000072', undefined, owner, 1.2);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 10, '#38bdf8', 50, 190, 3.0, true);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 8, '#f97316', 40, 170, 2.8, true);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
      } else if (slot === 'r') {
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && isPointInCone(opp.x, opp.y, p.x, p.y, aimX, aimY, 168 + opp.radius, 30)) {
            const px = opp.x - p.x;
            const py = opp.y - p.y;
            const dist = Math.max(1, Math.hypot(px, py));
            const dest = this.computeWorldSafeMoveDest(
              opp.x,
              opp.y,
              px / dist,
              py / dist,
              240,
              opp.radius
            );
            opp.x = dest.x;
            opp.y = dest.y;
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (isPointInCone(en.x, en.y, p.x, p.y, aimX, aimY, 168 + en.radius, 30)) {
              const px = en.x - p.x;
              const py = en.y - p.y;
              const dist = Math.max(1, Math.hypot(px, py));
              const dest = this.computeWorldSafeMoveDest(
                en.x,
                en.y,
                px / dist,
                py / dist,
                240,
                en.radius
              );
              en.x = dest.x;
              en.y = dest.y;
            }
          }
        }
        const sb = cat.skillBullets.r!;
        const pelletBudget = new Map<number, number>();
        const pelletCap = Math.round(power * 2.5);
        const pelletDmg = Math.round(power * 1.6);
        for (const deg of [-15, -7.5, 0, 7.5, 15]) {
          const dir = aimAngle + (deg * Math.PI) / 180;
          this.projectiles.push({
            id: this.nextId++,
            x: p.x + Math.cos(dir) * 18,
            y: p.y + Math.sin(dir) * 18,
            startX: p.x,
            startY: p.y,
            vx: Math.cos(dir) * 857,
            vy: Math.sin(dir) * 857,
            speed: 857,
            radius: 11,
            damage: pelletDmg,
            fromPlayer,
            life: 600 / 857,
            maxLife: 600 / 857,
            color: '#fbbf24',
            coreColor: '#ffffff',
            slowDuration: 2.0,
            slowPct: 0.5,
            throughWalls: true,
            pelletBudget,
            pelletCap,
            tankId: '10000072',
            bulletUrl: sb.url,
            bulletCols: sb.frameCount,
            bulletFrameWidth: sb.frameWidth,
            bulletFrameHeight: sb.frameHeight,
            bulletFps: sb.fps,
            bulletRenderWidth: sb.renderWidth * 0.8,
            bulletRenderHeight: sb.renderHeight * 0.8,
            impactAnim: 'tianqi02_blow',
            impactAnimScale: 0.56,
            elapsed: 0,
          });
        }
        this.spawnSpriteEffect('skill_tianqi02', p.x, p.y, aimAngle, 0.72, false, false, '10000072', undefined, owner, 1.05);
        this.spawnSpriteEffect('skill_tianqi03', p.x + dirX * 26, p.y + dirY * 26, aimAngle, 0.64, false, false, '10000072', undefined, owner, 1.1);
        for (const deg of [-15, 0, 15]) {
          const coneAng = aimAngle + (deg * Math.PI) / 180;
          this.spawnSpriteEffect(
            'tianqi02_blow',
            p.x + Math.cos(coneAng) * 115,
            p.y + Math.sin(coneAng) * 115,
            coneAng,
            0.54,
            false,
            false,
            '10000072',
            undefined,
            owner,
            1.15
          );
        }
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 16, '#fbbf24', 80, 260, 3.6, true);
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 12, '#38bdf8', 70, 230, 3.2, true);
        this.playSpatialClip(cat.sounds.r, 0.65, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.38);
      }
      return;
    }

    if (p.heroId === 'panda') {
      const cat = getTankCatalog('panda')!;
      if (slot === 'q') {
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.shield = Math.max(p.shield, Math.round(p.maxHp * 0.15));
        p.shieldTimer = 4.0;
        p.shieldSource = 'pandaQ';

        const qDmg = Math.round(power * 1.57);
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp) {
            const dist = Math.hypot(opp.x - p.x, opp.y - p.y);
            if (dist <= 192 + opp.radius) {
              if (dist > 72) {
                const ux = (opp.x - p.x) / dist;
                const uy = (opp.y - p.y) / dist;
                const pullDest = this.computeWorldSafeMoveDest(
                  opp.x,
                  opp.y,
                  -ux,
                  -uy,
                  dist - 72,
                  opp.radius
                );
                opp.x = pullDest.x;
                opp.y = pullDest.y;
              }
              const landed = this.damageFighter(opp, p, qDmg, p.x, p.y, {
                knockback: 40,
                isSkill: true,
                stunDuration: 0.5,
              });
              if (landed) {
                this.spawnSpriteEffect('slow', opp.x, opp.y, 0, 0.4, false, false, '10000003');
              }
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const dist = Math.hypot(en.x - p.x, en.y - p.y);
            if (dist <= 192 + en.radius) {
              if (dist > 72) {
                const ux = (en.x - p.x) / dist;
                const uy = (en.y - p.y) / dist;
                const pullDest = this.computeWorldSafeMoveDest(
                  en.x,
                  en.y,
                  -ux,
                  -uy,
                  dist - 72,
                  en.radius
                );
                en.x = pullDest.x;
                en.y = pullDest.y;
              }
              en.stunTimer = Math.max(en.stunTimer, 0.5);
              this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.4, false, false, '10000003');
              this.damageEnemy(en, qDmg, Math.atan2(en.y - p.y, en.x - p.x), 40, false, true);
            }
          }
        }
        this.spawnSpriteEffect('skill_xiongmao01', p.x, p.y, 0, 0.52, false, false, '10000003');
        this.spawnSpriteEffect('buff_xiongmao01', p.x, p.y, 0, 0.48, true, true, '10000003', 'pandaShield', owner);
        this.playSpatialClip(cat.sounds.q, 0.65, p);
        return;
      }

      if (slot === 'e') {
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (!opp || Math.hypot(opp.x - p.x, opp.y - p.y) > 336 + opp.radius) {
            p.eCd = 20;
            return;
          }
          const dest = { x: opp.x, y: opp.y };
          this.resolveEntityWorld(dest, p.radius);
          p.x = dest.x;
          p.y = dest.y;
          p.facingAngle = aimAngle;
          p.attackTimer = 0.24;
          this.triggerTankSpriteAttack(p);
          p.pandaAura = { remaining: 5.0, tickTimer: 0.25, power };
          p.eCd = 25.0;

          const dmg = Math.round(power * 2.33);
          this.damageFighter(opp, p, dmg, p.x, p.y, {
            knockback: 90,
            isCrit: true,
            isSkill: true,
            lifesteal: 1.0,
            slowDuration: 2.0,
            slowPct: 0.5,
          });
          this.spawnSpriteEffect('blow_xiongmao_k', opp.x, opp.y, 0, 0.52, false, false, '10000003');
          this.spawnSpriteEffect('buff_xiongmao02', p.x, p.y, 0, 0.55, true, true, '10000003', 'pandaAura', owner);
          this.playSpatialClip(cat.sounds.e, 0.65, p);
          return;
        }

        const target = this.enemies.find(
          (e) => e.id === targetId && e.aiState !== 'ko' && Math.hypot(e.x - p.x, e.y - p.y) <= 336 + e.radius
        );
        if (!target) {
          p.eCd = 20;
          return;
        }
        const dest = { x: target.x, y: target.y };
        this.resolveEntityWorld(dest, p.radius);
        p.x = dest.x;
        p.y = dest.y;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.pandaAura = { remaining: 5.0, tickTimer: 0.25, power };
        p.eCd = 25.0;

        const dmg = Math.round(power * 2.33);
        target.slowTimer = Math.max(target.slowTimer, 2.0);
        target.slowPct = Math.max(target.slowPct, 0.5);
        this.damageEnemy(target, dmg, aimAngle, 90, true, true, { lifesteal: 1.0 });
        this.spawnSpriteEffect('blow_xiongmao_k', target.x, target.y, 0, 0.52, false, false, '10000003');
        this.spawnSpriteEffect('buff_xiongmao02', p.x, p.y, 0, 0.55, true, true, '10000003', 'pandaAura', owner);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        return;
      }
    }

    if (p.heroId === 'thor' && slot === 'e') {
      const cat = getTankCatalog('thor')!;
      const sb = cat.skillBullets.e!;
      const bounds = this.getActiveWorldBounds();
      const rawDist = Math.hypot(aimX - p.x, aimY - p.y);
      const targetDist = clamp(rawDist, 28, 720);
      const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
      const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
      const finalAimAngle = Math.atan2(ty - p.y, tx - p.x);
      p.facingAngle = finalAimAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      const muzzleOffset = Math.min(20, Math.hypot(tx - p.x, ty - p.y) * 0.45);
      const muzzleX = p.x + Math.cos(finalAimAngle) * muzzleOffset;
      const muzzleY = p.y + Math.sin(finalAimAngle) * muzzleOffset;
      const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
      const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
      const flightTime = flightDist / 900;
      this.spawnThorElectricBurst(muzzleX, muzzleY, 'medium');
      this.projectiles.push({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(flightAngle) * 900,
        vy: Math.sin(flightAngle) * 900,
        speed: 900,
        radius: 17,
        damage: Math.round(power * 1.7),
        powerSnapshot: power,
        fromPlayer,
        life: flightTime,
        maxLife: flightTime,
        targetX: tx,
        targetY: ty,
        passThroughUnits: true,
        color: '#60a5fa',
        coreColor: '#ffffff',
        explosionRadius: 192,
        appliesThorPassive: true,
        throughWalls: true,
        tankId: '10000039',
        bulletUrl: sb.url,
        bulletCols: sb.frameCount,
        bulletFrameWidth: sb.frameWidth,
        bulletFrameHeight: sb.frameHeight,
        bulletFps: sb.fps,
        bulletRenderWidth: sb.renderWidth * 1.65,
        bulletRenderHeight: sb.renderHeight * 1.65,
        impactAnim: 'normal_bullet_blow02',
        impactAnimScale: 0.95,
        elapsed: 0,
      });
      this.playSpatialClip(cat.sounds.e, p.isBot ? 0.55 : 0.85, p);
      this.sfx.playThorHammerThrow((p.isBot ? 0.55 : 0.9) * this.getActorSkillAudioScale(p));
      return;
    }

    if (p.heroId === 'naruto' && slot === 'e') {
      const cat = getTankCatalog('naruto')!;
      const sb = cat.skillBullets.e!;
      const bounds = this.getActiveWorldBounds();
      const rawDist = Math.hypot(aimX - p.x, aimY - p.y);
      const targetDist = clamp(rawDist, 48, 540);
      const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
      const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
      const finalAimAngle = Math.atan2(ty - p.y, tx - p.x);
      p.facingAngle = finalAimAngle;
      p.attackTimer = 0.24;
      this.triggerTankSpriteAttack(p);
      const muzzleX = p.x + Math.cos(finalAimAngle) * 20;
      const muzzleY = p.y + Math.sin(finalAimAngle) * 20;
      const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
      const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
      const speed = 760;
      const flightTime = flightDist / speed;
      this.projectiles.push({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(flightAngle) * speed,
        vy: Math.sin(flightAngle) * speed,
        speed,
        radius: 22,
        damage: Math.round(power * 3.5),
        powerSnapshot: power,
        fromPlayer,
        life: flightTime,
        maxLife: flightTime,
        targetX: tx,
        targetY: ty,
        color: '#f97316',
        coreColor: '#fef08a',
        explosionRadius: 144,
        throughWalls: true,
        isNarutoShuriken: true,
        tankId: '10000044',
        bulletUrl: sb.url,
        bulletCols: sb.frameCount,
        bulletFrameWidth: sb.frameWidth,
        bulletFrameHeight: sb.frameHeight,
        bulletFps: sb.fps,
        bulletRenderWidth: sb.renderWidth * 0.75,
        bulletRenderHeight: sb.renderHeight * 0.75,
        impactAnim: 'skill_xuanwo_k01',
        impactAnimScale: 0.95,
        elapsed: 0,
      });
      this.playSpatialClip(cat.sounds.e, p.isBot ? 0.5 : 0.75, p);
      this.spawnBurst(muzzleX, muzzleY, 12, '#fb923c', 55, 190, 3.2, true);
      return;
    }

    if (p.heroId === 'sasuke' && slot === 'q') {
      const dest = this.computeWorldSafeMoveDest(
        p.x,
        p.y,
        Math.cos(aimAngle),
        Math.sin(aimAngle),
        432,
        p.radius
      );
      const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
      if (dist < 10) return;
      p.qCd = p.qMaxCd;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      p.iframeTimer = Math.max(p.iframeTimer, 0.14);
      p.forcedMotion = {
        vx: ((dest.x - p.x) / dist) * 1020,
        vy: ((dest.y - p.y) / dist) * 1020,
        remaining: dist / 1020,
        kind: 'sasukeDash',
        power,
        hitIds: new Set(),
      };
      this.spawnSpriteEffect('skill_zuozhu05', p.x, p.y, aimAngle, 0.88, false, false, '10000093', undefined, owner, 1, undefined, true);
      this.spawnSpriteEffect('buff_speed', p.x, p.y, 0, 0.72, true, false, '10000093', undefined, owner);
      this.spawnBurst(p.x, p.y, 16, '#38bdf8', 65, 220, 3.2, true);
      this.spawnFloatingText(p.x, p.y - 34, 'LÔI ĐỘN · CHIDORI!', '#38bdf8', 1.08);
      this.playSpatialClip(getTankCatalog('sasuke')?.sounds.q, p.isBot ? 0.55 : 0.85, p);
      this.sfx.playSasukeChidori((p.isBot ? 0.55 : 0.88) * this.getActorSkillAudioScale(p));
    }
  }

  private fireApocBasicBullet(p: Player, angle: number, power: number): void {
    const cat = getTankCatalog('apocalypse')!;
    const bb = cat.basicBullet;
    const dmg = Math.round(power * 1.5);
    this.projectiles.push({
      id: this.nextId++,
      x: p.x + Math.cos(angle) * 20,
      y: p.y + Math.sin(angle) * 20,
      startX: p.x,
      startY: p.y,
      vx: Math.cos(angle) * 900,
      vy: Math.sin(angle) * 900,
      speed: 900,
      radius: 9,
      damage: dmg,
      fromPlayer: !p.isBot,
      life: 580 / 900,
      maxLife: 580 / 900,
      color: '#e58253',
      coreColor: '#fff7ed',
      tankId: '10000072',
      bulletUrl: bb.url,
      bulletCols: bb.frameCount,
      bulletFrameWidth: bb.frameWidth,
      bulletFrameHeight: bb.frameHeight,
      bulletFps: bb.fps,
      bulletRenderWidth: bb.renderWidth * 0.82,
      bulletRenderHeight: bb.renderHeight * 0.82,
      impactAnim: 'tianqi03_blow',
      impactAnimScale: 0.44,
      isSpherical: true,
      elapsed: 0,
    });
    this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.28 : 0.42, p);
  }

  private performActorBasicAttack(
    p: Player,
    angle: number,
    aimTargetX?: number,
    aimTargetY?: number
  ): void {
    const power = getPlayerPower(p);
    const fromPlayer = !p.isBot;
    const owner = this.getActorOwnerKey(p);

    if (p.heroId === 'naruto') {
      const cat = getTankCatalog('naruto')!;
      const nineTails = p.narutoNineTailsTimer > 0;
      const isEnhanced = p.narutoShots > 0 && p.narutoQBuffTimer > 0;
      if (isEnhanced) {
        p.narutoShots = Math.max(0, p.narutoShots - 1);
        if (p.narutoShots === 0) p.narutoQBuffTimer = 0;
      }
      p.attackTimer = 0.22;
      p.attackCooldown = getHeroBasicAttackCooldown('naruto', nineTails);
      p.facingAngle = angle;
      this.triggerTankSpriteAttack(p);

      if (isEnhanced) {
        const sb = cat.skillBullets.q!;
        const speed = 820;
        const launchX = p.x + Math.cos(angle) * 20;
        const launchY = p.y + Math.sin(angle) * 20;
        this.projectiles.push({
          id: this.nextId++,
          x: launchX,
          y: launchY,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          speed,
          radius: 20,
          damage: computeNarutoEnhancedShotDamage(power, 0, nineTails, false),
          powerSnapshot: power,
          fromPlayer,
          life: 480 / speed,
          maxLife: 480 / speed,
          color: '#fb923c',
          coreColor: '#fef08a',
          pierce: true,
          hitIds: new Set(),
          throughWalls: true,
          isNarutoEnhanced: true,
          isSpherical: true,
          tankId: '10000044',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: Math.round(sb.renderWidth * 1.15),
          bulletRenderHeight: Math.round(sb.renderHeight * 1.25),
          impactAnim: 'yingfenshenjiansu',
          impactAnimScale: 0.92,
          elapsed: 0,
        });
        this.spawnBurst(launchX, launchY, 10, '#fb923c', 45, 165, 3.2, true);
        this.spawnBurst(launchX, launchY, 6, '#fef08a', 35, 130, 2.4, true);
        this.playSpatialClip(cat.sounds.q, p.isBot ? 0.32 : 0.48, p);
      } else {
        // Naruto basic attack: 3-hit melee combo using native Naruto skill VFX (no projectile)
        p.comboStep = (p.comboStep % 3) + 1;
        p.comboResetTimer = 1.15;
        const spec = getNarutoBasicComboSpec(p.comboStep);
        const isFinisher = spec.step === 3;
        p.attackTimer = 0.24;
        p.vx += Math.cos(angle) * spec.lunge;
        p.vy += Math.sin(angle) * spec.lunge;
        p.squashX = isFinisher ? 1.22 : 1.15;
        p.squashY = isFinisher ? 0.82 : 0.87;

        const vfxX = p.x + Math.cos(angle) * spec.forwardOffset;
        const vfxY = p.y + Math.sin(angle) * spec.forwardOffset;
        this.spawnSpriteEffect(
          spec.animation,
          vfxX,
          vfxY,
          angle,
          spec.scale,
          false,
          false,
          '10000044',
          undefined,
          owner,
          spec.playbackRate,
          undefined,
          spec.isSpherical
        );
        this.spawnBurst(
          p.x + Math.cos(angle) * 28,
          p.y + Math.sin(angle) * 28,
          isFinisher ? 14 : 8,
          '#fb923c',
          45,
          isFinisher ? 210 : 150,
          isFinisher ? 3.4 : 2.6,
          true
        );

        const nineTailsMult = nineTails ? 1.5 : 1;
        const narutoLifesteal = nineTails ? 0.5 : 0;
        let anyHit = false;

        const computeHitDamageAndMark = (
          target: {
            x: number;
            y: number;
            maxHp: number;
            narutoEMarkTimer: number;
            narutoCloneStacks: number;
            narutoCloneMarkTimer: number;
            slowTimer: number;
            slowPct: number;
          },
          manaTarget?: { mana: number }
        ): number => {
          const vortexMult = target.narutoEMarkTimer > 0 ? 1.5 : 1;
          let actualDmg = Math.max(
            1,
            Math.round(power * spec.damageMultiplier * nineTailsMult * vortexMult)
          );
          applyNarutoBasicHitPassive(p, manaTarget);
          const cloneRes = applyNarutoCloneStack(target);
          if (cloneRes.triggered) {
            actualDmg += cloneRes.trueDamage;
            this.spawnSpriteEffect('yingfenshenjiansu', target.x, target.y, 0, 1.05, false, false, '10000044');
            this.spawnSpriteEffect('slow01', target.x, target.y, 0, 0.88, false, false, '10000044');
            this.spawnBurst(target.x, target.y, 14, '#fb923c', 55, 210, 3.4, true);
            this.spawnFloatingText(target.x, target.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
          }
          return actualDmg;
        };

        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && isTargetInMeleeArc(p.x, p.y, angle, opp.x, opp.y, opp.radius, spec.reach, spec.arc)) {
            anyHit = true;
            const dmg = computeHitDamageAndMark(opp, opp);
            this.damageFighter(opp, p, dmg, p.x, p.y, {
              knockback: spec.knockback,
              isCrit: isFinisher,
              lifesteal: narutoLifesteal > 0 ? narutoLifesteal : undefined,
              suppressHitVfx: true,
            });
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (isTargetInMeleeArc(p.x, p.y, angle, en.x, en.y, en.radius, spec.reach, spec.arc)) {
              anyHit = true;
              const dmg = computeHitDamageAndMark(en);
              this.damageEnemy(en, dmg, angle, spec.knockback, isFinisher, false, {
                lifesteal: narutoLifesteal > 0 ? narutoLifesteal : undefined,
                suppressHitVfx: true,
              });
            }
          }
        }

        if (anyHit) {
          this.hitstopTimer = Math.max(this.hitstopTimer, isFinisher ? 0.048 : 0.026);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + (isFinisher ? 0.34 : 0.16));
          this.sfx.playHit(
            isFinisher,
            this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
          );
        }
        this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.32 : 0.5, p);
      }
      return;
    }

    if (p.heroId === 'kakashi') {
      this.breakKakashiStealth(p);
      const cat = getTankCatalog('kakashi')!;
      p.facingAngle = angle;
      const effectivePower = getKakashiEffectivePower(p);
      const attackSpeedMultiplier = p.speedBoostTimer > 0 ? 1.55 : 1;

      if (p.kakashiEmpowerTimer > 0) {
        p.kakashiEmpowerTimer = 0;
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'kakashiEmpower' && fx.attachOwner === owner)
        );
        const startX = p.x;
        const startY = p.y;
        const rawAimX = aimTargetX ?? startX + Math.cos(angle) * 300;
        const rawAimY = aimTargetY ?? startY + Math.sin(angle) * 300;
        const aimD = Math.hypot(rawAimX - startX, rawAimY - startY);
        const clampedX = aimD > 4 ? rawAimX : startX + Math.cos(angle) * 300;
        const clampedY = aimD > 4 ? rawAimY : startY + Math.sin(angle) * 300;
        const dest = this.computeWorldBlinkDest(startX, startY, clampedX, clampedY, 300, p.radius);
        for (let i = 0; i < 4; i++) {
          const t = i / 4;
          this.afterImages.push({
            x: lerp(startX, dest.x, t),
            y: lerp(startY, dest.y, t),
            facingAngle: angle,
            alpha: 0.65,
            tint: '#38bdf8',
          });
        }
        this.spawnBurst(startX, startY, 12, '#38bdf8', 50, 180, 3.0, true);
        p.x = dest.x;
        p.y = dest.y;
        p.kakashiVanishTimer = 0.28;
        p.iframeTimer = Math.max(p.iframeTimer, 0.28);
        p.attackTimer = 0.28;
        p.attackCooldown = getHeroBasicAttackCooldown('kakashi') / attackSpeedMultiplier;
        this.triggerTankSpriteAttack(p);
        this.spawnSpriteEffect('fxstart_xielunyan', dest.x, dest.y, 0, 0.82, false, false, '10000055', undefined, owner, 1.15, undefined, true);
        this.spawnSpriteEffect('si_fuzhirenzhe_r01', dest.x, dest.y, angle, 0.78, false, false, '10000055', undefined, owner, 1, undefined, true);
        this.spawnBurst(dest.x, dest.y, 16, '#38bdf8', 65, 220, 3.4, true);

        this.delayedEvents.push({
          id: this.nextId++,
          remaining: 0.16,
          kind: 'kakashiThunder',
          owner,
          dirX: dest.x,
          dirY: dest.y,
          power: effectivePower,
        });
        this.spawnFloatingText(dest.x, dest.y - 34, 'LÔI ĐỘN THUẬT!', '#38bdf8', 1.08);
        this.playSpatialClip(cat.sounds.basicImpact, p.isBot ? 0.42 : 0.68, p);
        return;
      }

      const spec = getKakashiBasicComboSpec(p.comboStep);
      p.comboStep = (p.comboStep % 3) + 1;
      p.comboResetTimer = 1.15;
      const isFinisher = spec.step === 3;
      p.attackTimer = isFinisher ? 0.26 : 0.2;
      p.attackCooldown = (getHeroBasicAttackCooldown('kakashi') * (isFinisher ? 1.08 : 0.94)) / attackSpeedMultiplier;
      this.triggerTankSpriteAttack(p);
      p.vx += Math.cos(angle) * spec.lunge;
      p.vy += Math.sin(angle) * spec.lunge;
      p.squashX = isFinisher ? 1.22 : 1.15;
      p.squashY = isFinisher ? 0.82 : 0.87;

      const vfxX = p.x + Math.cos(angle) * spec.forwardOffset;
      const vfxY = p.y + Math.sin(angle) * spec.forwardOffset;
      this.spawnSpriteEffect(
        spec.animation,
        vfxX,
        vfxY,
        angle,
        spec.scale,
        false,
        false,
        '10000055',
        undefined,
        owner,
        spec.playbackRate,
        undefined,
        true
      );
      this.spawnBurst(
        p.x + Math.cos(angle) * 28,
        p.y + Math.sin(angle) * 28,
        isFinisher ? 14 : 8,
        isFinisher ? '#38bdf8' : '#7dd3fc',
        45,
        isFinisher ? 210 : 150,
        isFinisher ? 3.4 : 2.6,
        true
      );

      const dmg = Math.max(1, Math.round(effectivePower * spec.damageMultiplier));
      let anyHit = false;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && isTargetInMeleeArc(p.x, p.y, angle, opp.x, opp.y, opp.radius, spec.reach, spec.arc)) {
          anyHit = true;
          this.damageFighter(opp, p, dmg, p.x, p.y, {
            knockback: spec.knockback,
            isCrit: isFinisher,
            suppressHitVfx: true,
          });
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (isTargetInMeleeArc(p.x, p.y, angle, en.x, en.y, en.radius, spec.reach, spec.arc)) {
            anyHit = true;
            this.damageEnemy(en, dmg, angle, spec.knockback, isFinisher, false, {
              suppressHitVfx: true,
            });
          }
        }
      }

      if (anyHit) {
        this.hitstopTimer = Math.max(this.hitstopTimer, isFinisher ? 0.048 : 0.025);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + (isFinisher ? 0.34 : 0.16));
        this.sfx.playHit(
          isFinisher,
          this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
        );
      }
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.34 : 0.54, p);
      return;
    }

    this.triggerTankSpriteAttack(p);
    p.attackTimer = 0.12;

    p.facingAngle = angle;

    if (p.heroId === 'zoro') {
      p.comboStep = (p.comboStep % 3) + 1;
      p.comboResetTimer = 1.15;
      const isScatter = p.scatterShots > 0;
      if (isScatter) p.scatterShots = Math.max(0, p.scatterShots - 1);

      const isFinisher = p.comboStep === 3;
      p.attackTimer = 0.24;
      const attackSpeedMultiplier = p.speedBoostTimer > 0 ? 1.6 : 1;
      p.attackCooldown = getHeroBasicAttackCooldown('zoro') / attackSpeedMultiplier;
      const lunge = isFinisher || isScatter ? 175 : 150;
      p.vx += Math.cos(angle) * lunge;
      p.vy += Math.sin(angle) * lunge;
      p.squashX = isFinisher ? 1.22 : 1.16;
      p.squashY = isFinisher ? 0.82 : 0.86;

      const cat = getTankCatalog('zoro')!;

      const reach = isScatter ? 124 : 92;
      const arc = isScatter ? Math.PI * 1.28 : Math.PI * 0.92;
      const dmg = Math.round(power * (isScatter ? 1.45 : isFinisher ? 1.35 : 1.12));
      const knockback = isScatter ? 200 : isFinisher ? 180 : 120;
      const comboVfx = ZORO_BASIC_COMBO_VFX[p.comboStep - 1] ?? ZORO_BASIC_COMBO_VFX[0];
      const vfxDist = comboVfx.forwardOffset * (isScatter ? 1.15 : 1);
      const vfxScale = comboVfx.scale * (isScatter ? 1.18 : 1);

      this.spawnSpriteEffect(
        comboVfx.animation,
        p.x + Math.cos(angle) * vfxDist,
        p.y + Math.sin(angle) * vfxDist,
        angle,
        vfxScale,
        false,
        false,
        '10000077',
        undefined,
        this.getActorOwnerKey(p),
        1,
        undefined,
        false
      );

      let anyHit = false;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && isTargetInMeleeArc(p.x, p.y, angle, opp.x, opp.y, opp.radius, reach, arc)) {
          anyHit = true;
          if (opp.oniMarkTimer > 0) {
            const heal = triggerZoroOniMarkHit(p);
            opp.oniMarkTimer = 3.0;
            this.spawnSpriteEffect(
              'skill_suolong01',
              opp.x,
              opp.y,
              angle,
              0.78,
              false,
              false,
              '10000077',
              undefined,
              this.getActorOwnerKey(p),
              1,
              undefined,
              false
            );
            this.playSpatialClip(cat.sounds.basicImpact, 0.55, opp);
            this.spawnFloatingText(p.x, p.y - 30, `+${heal} HP`, '#4ade80', 0.95);
          }
          this.damageFighter(opp, p, dmg, p.x, p.y, {
            knockback,
            isCrit: isScatter || isFinisher,
            suppressHitVfx: true,
          });
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (isTargetInMeleeArc(p.x, p.y, angle, en.x, en.y, en.radius, reach, arc)) {
            anyHit = true;
            if (en.oniMarkTimer > 0) {
              const heal = triggerZoroOniMarkHit(p);
              en.oniMarkTimer = 3.0;
              this.spawnSpriteEffect(
                'skill_suolong01',
                en.x,
                en.y,
                angle,
                0.78,
                false,
                false,
                '10000077',
                undefined,
                this.getActorOwnerKey(p),
                1,
                undefined,
                false
              );
              this.playSpatialClip(cat.sounds.basicImpact, 0.55, en);
              this.spawnFloatingText(p.x, p.y - 30, `+${heal} HP`, '#4ade80', 0.95);
            }
            this.damageEnemy(en, dmg, angle, knockback, isScatter || isFinisher, false, { suppressHitVfx: true });
          }
        }
      }

      if (anyHit) {
        this.hitstopTimer = Math.max(this.hitstopTimer, isScatter || isFinisher ? 0.05 : 0.028);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + (isScatter || isFinisher ? 0.38 : 0.2));
        this.sfx.playHit(
          isScatter || isFinisher,
          this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
        );
      }
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.32 : 0.5, p);
      this.playActorVoice(p, 'attack', {
        priority: 1,
        cooldownMs: p.comboStep === 3 ? 1400 : 2600,
      });
      return;
    }

    if (p.heroId === 'apocalypse') {
      p.attackCooldown = getHeroBasicAttackCooldown('apocalypse', p.apocAspdBoostTimer > 0);
      let burst = false;
      if (p.apocCastBurstCount > 0) {
        p.apocCastBurstCount -= 1;
        burst = true;
      } else if (p.apocBurstReady) {
        p.apocBurstReady = false;
        burst = true;
      }
      this.fireApocBasicBullet(p, angle, power);
      if (burst) {
        const dirX = Math.cos(angle);
        const dirY = Math.sin(angle);
        this.delayedEvents.push(
          { id: this.nextId++, remaining: 0.1, owner, kind: 'apocBurstShot', dirX, dirY, power },
          { id: this.nextId++, remaining: 0.2, owner, kind: 'apocBurstShot', dirX, dirY, power }
        );
      }
      return;
    }

    if (p.heroId === 'chopper') {
      p.attackCooldown = getHeroBasicAttackCooldown('chopper');
      const cat = getTankCatalog('chopper')!;
      const bb = cat.basicBullet;
      this.projectiles.push({
        id: this.nextId++,
        x: p.x + Math.cos(angle) * 18,
        y: p.y + Math.sin(angle) * 18,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(angle) * 700,
        vy: Math.sin(angle) * 700,
        speed: 700,
        radius: 10,
        damage: Math.round(power * 1.15),
        fromPlayer,
        life: 480 / 700,
        maxLife: 480 / 700,
        color: '#8bcf76',
        coreColor: '#ffffff',
        tankId: '10000029',
        bulletUrl: bb.url,
        bulletCols: bb.frameCount,
        bulletFrameWidth: bb.frameWidth,
        bulletFrameHeight: bb.frameHeight,
        bulletFps: bb.fps,
        bulletRenderWidth: bb.renderWidth * 0.85,
        bulletRenderHeight: bb.renderHeight * 0.85,
        impactAnim: 'normal_bullet_blow02',
        impactAnimScale: 0.44,
        elapsed: 0,
      });
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.3 : 0.45, p);
      this.playActorVoice(p, 'attack', { priority: 1, cooldownMs: 2600 });
      return;
    }

    if (p.heroId === 'panda') {
      p.comboStep = (p.comboStep % 3) + 1;
      p.comboResetTimer = 1.15;
      p.attackTimer = 0.24;
      p.attackCooldown = getHeroBasicAttackCooldown('panda');
      p.vx += Math.cos(angle) * 150;
      p.vy += Math.sin(angle) * 150;
      p.squashX = 1.18;
      p.squashY = 0.85;

      const cat = getTankCatalog('panda')!;
      const isFinisher = p.comboStep === 3;
      const reach = isFinisher ? 100 : 88;
      const arc = isFinisher ? Math.PI * 1.05 : Math.PI * 0.9;
      const dmg = Math.round(power * (isFinisher ? 1.45 : 1.18));
      const knockback = isFinisher ? 220 : 140;

      this.spawnSpriteEffect(
        'skill_xiongmao01',
        p.x + Math.cos(angle) * 44,
        p.y + Math.sin(angle) * 44,
        angle,
        isFinisher ? 0.34 : 0.26,
        false,
        false,
        '10000003'
      );
      this.slashes.push({
        x: p.x,
        y: p.y,
        angle,
        arc,
        radius: reach,
        comboStep: p.comboStep,
        life: 0.15,
        maxLife: 0.15,
        swordLevel: p.swordLevel,
        color: '#f59e0b',
      });

      let anyHit = false;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && isTargetInMeleeArc(p.x, p.y, angle, opp.x, opp.y, opp.radius, reach, arc)) {
          anyHit = true;
          const heal = Math.max(2, Math.round(p.maxHp * 0.015));
          p.hp = Math.min(p.maxHp, p.hp + heal);
          this.spawnSpriteEffect('normal_bullet_blow', opp.x, opp.y, angle, 0.42, false, false, '10000003');
          this.damageFighter(opp, p, dmg, p.x, p.y, { knockback, isCrit: isFinisher });
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (isTargetInMeleeArc(p.x, p.y, angle, en.x, en.y, en.radius, reach, arc)) {
            anyHit = true;
            const heal = Math.max(2, Math.round(p.maxHp * 0.015));
            p.hp = Math.min(p.maxHp, p.hp + heal);
            this.spawnSpriteEffect('normal_bullet_blow', en.x, en.y, angle, 0.42, false, false, '10000003');
            this.damageEnemy(en, dmg, angle, knockback, isFinisher, false);
          }
        }
      }

      if (anyHit) {
        this.hitstopTimer = Math.max(this.hitstopTimer, isFinisher ? 0.045 : 0.025);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + (isFinisher ? 0.36 : 0.2));
        this.sfx.playHit(isFinisher, this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
      }
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.32 : 0.5, p);
      return;
    }

    if (p.heroId === 'doraemon') {
      p.attackCooldown = getHeroBasicAttackCooldown('doraemon');
      p.attackTimer = 0.24;
      const cat = getTankCatalog('doraemon')!;
      const bb = cat.basicBullet;
      const muzzleX = p.x + Math.cos(angle) * 22;
      const muzzleY = p.y + Math.sin(angle) * 22;
      this.projectiles.push({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(angle) * 740,
        vy: Math.sin(angle) * 740,
        speed: 740,
        radius: 10,
        damage: Math.round(power * 1.15),
        fromPlayer,
        life: 480 / 740,
        maxLife: 480 / 740,
        color: '#38bdf8',
        coreColor: '#ffffff',
        tankId: '10000080',
        bulletUrl: bb.url,
        bulletCols: bb.frameCount,
        bulletFrameWidth: bb.frameWidth,
        bulletFrameHeight: bb.frameHeight,
        bulletFps: bb.fps,
        bulletRenderWidth: bb.renderWidth * 1.15,
        bulletRenderHeight: bb.renderHeight * 1.15,
        impactAnim: 'normal_bullet_blow02',
        impactAnimScale: 0.72,
        elapsed: 0,
      });
      this.spawnBurst(muzzleX, muzzleY, 6, '#38bdf8', 35, 130, 2.4, true);
      this.sfx.playDoraemonBasic((p.isBot ? 0.55 : 0.85) * this.getActorSkillAudioScale(p));
      return;
    }

    if (p.heroId === 'luffy') {
      p.attackCooldown = getHeroBasicAttackCooldown('luffy');
      p.attackTimer = 0.24;
      const cat = getTankCatalog('luffy')!;
      const bb = cat.basicBullet;
      const muzzleX = p.x + Math.cos(angle) * 20;
      const muzzleY = p.y + Math.sin(angle) * 20;
      this.projectiles.push({
        id: this.nextId++,
        x: muzzleX,
        y: muzzleY,
        startX: p.x,
        startY: p.y,
        vx: Math.cos(angle) * 780,
        vy: Math.sin(angle) * 780,
        speed: 780,
        radius: 12,
        damage: Math.round(power * 1.15),
        fromPlayer,
        life: 440 / 780,
        maxLife: 440 / 780,
        color: '#ef4444',
        coreColor: '#fef08a',
        tankId: '10000046',
        bulletUrl: bb.url,
        bulletCols: bb.frameCount,
        bulletFrameWidth: bb.frameWidth,
        bulletFrameHeight: bb.frameHeight,
        bulletFps: bb.fps,
        bulletRenderWidth: 44,
        bulletRenderHeight: 44,
        impactAnim: 'normal_bullet_blow',
        impactAnimScale: 0.56,
        elapsed: 0,
      });
      this.spawnBurst(muzzleX, muzzleY, 7, '#f97316', 40, 145, 2.5, true);
      this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.34 : 0.52, p);
      this.sfx.playLuffyPunch((p.isBot ? 0.5 : 0.82) * this.getActorSkillAudioScale(p));
      return;
    }

    if (p.heroId === 'sasuke') {
      // Sasuke basic attack: 3-hit Kusanagi & Chidori melee combo using native Sasuke atlases
      this.handleSasukeOffensiveAction(p);
      p.facingAngle = angle;
      p.comboStep = (p.comboStep % 3) + 1;
      p.comboResetTimer = 1.15;
      const spec = getSasukeBasicComboSpec(p.comboStep);
      const isFinisher = spec.step === 3;
      const susanoo = p.sasukeSusanooTimer > 0;
      const attackSpeedMultiplier = p.speedBoostTimer > 0 ? 1.5 : 1;
      p.attackTimer = isFinisher ? 0.26 : 0.21;
      p.attackCooldown =
        (getHeroBasicAttackCooldown('sasuke') * (isFinisher ? 1.06 : 0.92)) / attackSpeedMultiplier;
      this.triggerTankSpriteAttack(p);
      p.vx += Math.cos(angle) * spec.lunge;
      p.vy += Math.sin(angle) * spec.lunge;
      p.squashX = isFinisher ? 1.22 : 1.15;
      p.squashY = isFinisher ? 0.82 : 0.87;

      const vfxX = p.x + Math.cos(angle) * spec.forwardOffset;
      const vfxY = p.y + Math.sin(angle) * spec.forwardOffset;
      this.spawnSpriteEffect(
        spec.animation,
        vfxX,
        vfxY,
        angle,
        spec.scale * (susanoo ? 1.12 : 1),
        false,
        false,
        '10000093',
        undefined,
        owner,
        spec.playbackRate,
        undefined,
        spec.isSpherical
      );
      if (susanoo && isFinisher) {
        this.spawnSpriteEffect(
          'skill_zuozhu05',
          vfxX,
          vfxY,
          angle,
          0.9,
          false,
          false,
          '10000093',
          undefined,
          owner,
          1.35
        );
      }
      this.spawnBurst(
        p.x + Math.cos(angle) * 28,
        p.y + Math.sin(angle) * 28,
        isFinisher ? 14 : 8,
        susanoo ? '#a855f7' : '#38bdf8',
        45,
        isFinisher ? 210 : 155,
        isFinisher ? 3.4 : 2.6,
        true
      );

      const effReach = spec.reach + (susanoo ? 20 : 0);
      const dmg = Math.max(1, Math.round(power * spec.damageMultiplier * (susanoo ? 1.2 : 1)));
      let anyHit = false;

      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && isTargetInMeleeArc(p.x, p.y, angle, opp.x, opp.y, opp.radius, effReach, spec.arc)) {
          anyHit = true;
          this.damageFighter(opp, p, dmg, p.x, p.y, {
            knockback: spec.knockback,
            isCrit: isFinisher,
            appliesAmaterasu: susanoo,
            amaterasuForm: susanoo,
            suppressHitVfx: true,
          });
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (isTargetInMeleeArc(p.x, p.y, angle, en.x, en.y, en.radius, effReach, spec.arc)) {
            anyHit = true;
            this.damageEnemy(en, dmg, angle, spec.knockback, isFinisher, false, {
              appliesAmaterasu: susanoo,
              amaterasuForm: susanoo,
              amaterasuPower: power,
              suppressHitVfx: true,
            });
          }
        }
      }

      if (anyHit) {
        this.hitstopTimer = Math.max(this.hitstopTimer, isFinisher ? 0.048 : 0.025);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + (isFinisher ? 0.34 : 0.16));
        this.sfx.playHit(
          isFinisher,
          this.getSpatialAudioScale(p.x, p.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
        );
      }
      this.sfx.playSasukeChidori((p.isBot ? 0.34 : 0.56) * this.getActorSkillAudioScale(p));
      return;
    }

    // Thor basic
    p.attackCooldown = getHeroBasicAttackCooldown('thor');
    const cat = getTankCatalog('thor')!;
    const bb = cat.basicBullet;
    const muzzleX = p.x + Math.cos(angle) * 20;
    const muzzleY = p.y + Math.sin(angle) * 20;
    this.spawnThorElectricBurst(muzzleX, muzzleY, 'light');
    this.projectiles.push({
      id: this.nextId++,
      x: muzzleX,
      y: muzzleY,
      startX: p.x,
      startY: p.y,
      vx: Math.cos(angle) * 720,
      vy: Math.sin(angle) * 720,
      speed: 720,
      radius: 10,
      damage: Math.round(power * 1.05),
      fromPlayer,
      life: 480 / 720,
      maxLife: 480 / 720,
      color: '#60a5fa',
      coreColor: '#ffffff',
      tankId: '10000039',
      bulletUrl: bb.url,
      bulletCols: bb.frameCount,
      bulletFrameWidth: bb.frameWidth,
      bulletFrameHeight: bb.frameHeight,
      bulletFps: bb.fps,
      bulletRenderWidth: bb.renderWidth * 1.25,
      bulletRenderHeight: bb.renderHeight * 1.25,
      impactAnim: 'normal_bullet_blow02',
      impactAnimScale: 0.72,
      elapsed: 0,
    });
    this.playSpatialClip(cat.sounds.basic, p.isBot ? 0.3 : 0.45, p);
  }

  private tryActorCastQ(p: Player, aimX: number, aimY: number): boolean {
    if (p.stunTimer > 0 || p.silenceTimer > 0 || p.windupTimer > 0 || p.forcedMotion) {
      return false;
    }
    const isKakashiBorrowedCast = p.heroId === 'kakashi' && p.kakashiBorrowedHeroId !== null;
    if (p.qCd > 0 && !isKakashiBorrowedCast) {
      return false;
    }
    if (p.heroId === 'zoro' && p.rootTimer > 0) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
      return false;
    }
    if (p.heroId === 'sasuke' && p.rootTimer > 0) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
      return false;
    }
    const cost = getRpgEffectiveSkillCost(p, 'q');
    if (p.mana < cost) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const power = p.heroId === 'kakashi' ? getKakashiEffectivePower(p) : getPlayerPower(p);

    switch (p.heroId) {
      case 'zoro': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.facingAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.attackTimer = 0.24;
        p.windupTimer = 0.05;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'apocalypse': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.facingAngle = Math.atan2(aimY - p.y, aimX - p.x);
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'chopper': {
        const cat = getTankCatalog('chopper')!;
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const healAmt = Math.round(power * 2.4);
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        p.speedBoostTimer = 3.0;
        p.speedBoostPct = 0.5;
        this.spawnSpriteEffect('fxstart_huifu', p.x, p.y, 0, 0.48, true, false, '10000029', undefined, owner);
        this.spawnSpriteEffect('buff_speed', p.x, p.y, 0, 0.45, true, true, '10000029', 'speedBoost', owner);
        this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HP`, '#4ade80', 1.1);
        this.playSpatialClip(cat.sounds.q, 0.6, p);
        this.playActorVoice(p, 'skillQ', { priority: 2, cooldownMs: 300 });
        return true;
      }
      case 'panda': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'thor': {
        if (p.qCharges <= 0) return false;
        let bestTarget: { id: number; x: number; y: number } | null = null;
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && Math.hypot(opp.x - p.x, opp.y - p.y) <= 600 + opp.radius) {
            bestTarget = opp;
          }
        } else if (!p.isBot) {
          let bestDist = Infinity;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) > 600 + en.radius) continue;
            const dAim = Math.hypot(en.x - aimX, en.y - aimY);
            if (dAim < bestDist) {
              bestDist = dAim;
              bestTarget = en;
            }
          }
        }
        if (!bestTarget) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu!', '#60a5fa', 0.9);
          return false;
        }
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.qCharges = Math.max(0, p.qCharges - 1);
        if (p.qRechargeTimer <= 0) p.qRechargeTimer = p.qRechargeInterval;

        const cat = getTankCatalog('thor')!;
        const sb = cat.skillBullets.q!;
        const ang = Math.atan2(bestTarget.y - p.y, bestTarget.x - p.x);
        p.facingAngle = ang;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const qMuzzleX = p.x + Math.cos(ang) * 20;
        const qMuzzleY = p.y + Math.sin(ang) * 20;
        this.spawnThorElectricBurst(qMuzzleX, qMuzzleY, 'medium');
        this.projectiles.push({
          id: this.nextId++,
          x: qMuzzleX,
          y: qMuzzleY,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(ang) * 900,
          vy: Math.sin(ang) * 900,
          speed: 900,
          radius: 13,
          damage: Math.round(power * 1.93),
          powerSnapshot: power,
          fromPlayer,
          life: 1.5,
          maxLife: 1.5,
          color: '#38bdf8',
          coreColor: '#ffffff',
          homingTargetId: bestTarget.id,
          appliesThorPassive: true,
          chainCount: 1,
          chainMax: 5,
          throughWalls: true,
          tankId: '10000039',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.48,
          bulletRenderHeight: sb.renderHeight * 1.48,
          impactAnim: 'normal_bullet_blow02',
          impactAnimScale: 0.85,
          isSpherical: true,
          elapsed: 0,
        });
        this.playSpatialClip(cat.sounds.q, 0.62, p);
        return true;
      }
      case 'kakashi': {
        const cat = getTankCatalog('kakashi')!;
        if (p.kakashiBorrowedHeroId !== null) {
          const borrowedId = p.kakashiBorrowedHeroId;
          const executed = this.executeHeroESkill(p, borrowedId, aimX, aimY, power, true);
          if (!executed) return false;
          this.breakKakashiStealth(p);
          p.kakashiBorrowedHeroId = null;
          this.grantKakashiEmpower(p);
          this.emitHud(true);
          return true;
        }

        const copyTarget = findKakashiCopyTarget(
          p,
          this.mode,
          aimX,
          aimY,
          this.mode === 'pvp' ? this.getOpponentFighter(p) : null,
          !p.isBot ? this.enemies : []
        );

        if (!copyTarget) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu ở gần (tầm 420)!', '#fbbf24', 0.95);
          return false;
        }

        const copiedHero = copyTarget.heroId;
        const copyX = copyTarget.x;
        const copyY = copyTarget.y;
        this.breakKakashiStealth(p);

        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.kakashiBorrowedHeroId = copiedHero;
        p.facingAngle = Math.atan2(copyY - p.y, copyX - p.x);
        p.attackTimer = 0.2;
        this.triggerTankSpriteAttack(p);
        this.grantKakashiEmpower(p);
        this.spawnSpriteEffect('fxstart_xielunyan', p.x, p.y, 0, 0.86, true, false, '10000055', undefined, owner, 1.2, undefined, true);
        this.spawnSpriteEffect('fxstart_xielunyan', copyX, copyY, 0, 0.72, false, false, '10000055', undefined, owner, 1.25, undefined, true);
        this.spawnBurst(copyX, copyY, 14, '#ef4444', 45, 175, 3.2, true);
        this.spawnBurst(p.x, p.y, 12, '#38bdf8', 45, 165, 2.8, true);
        const copiedSpec = getHeroSpec(copiedHero);
        this.spawnFloatingText(p.x, p.y - 34, `SAO CHÉP: ${copiedSpec.skills.e.shortName}!`, '#ef4444', 1.08);
        this.playSpatialClip(cat.sounds.q, p.isBot ? 0.45 : 0.68, p);
        this.emitHud(true);
        return true;
      }
      case 'doraemon': {
        endDoraemonFlight(p);
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        const barrierAngle = getDoraemonTrapLineAngle(aimAngle);
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        const bounds = this.getActiveWorldBounds();
        const dist = Math.min(480, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
        const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
        this.zones.push({
          id: this.nextId++,
          kind: 'doraemonTrap',
          owner,
          x: tx,
          y: ty,
          facingAngle: barrierAngle,
          radius: 84,
          delay: 0.5,
          life: 3.0,
          maxLife: 3.0,
          detonated: false,
          damage: Math.max(2, Math.round(power * 0.5)),
          power,
          tickTimer: 0.25,
          ticksLeft: 12,
        });
        const cosA = Math.cos(barrierAngle);
        const sinA = Math.sin(barrierAngle);
        for (let k = -4; k <= 4; k++) {
          const offset = k * 18;
          this.spawnBurst(tx + cosA * offset, ty + sinA * offset, 2, '#38bdf8', 25, 95, 2.4, true);
        }
        this.playSpatialClip(getTankCatalog('doraemon')?.sounds.q, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playDoraemonTrap((p.isBot ? 0.55 : 0.82) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'luffy': {
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        const endX = p.x + dirX * 360;
        const endY = p.y + dirY * 360;
        const dmg = Math.max(1, Math.round(power * 1.24));
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.spawnSpriteEffect('fxstart_xiangpijuquan', p.x + dirX * 145, p.y + dirY * 145, aimAngle, 0.78, false, false, '10000046', undefined, owner);
        for (let step = 60; step <= 340; step += 70) {
          this.spawnBurst(p.x + dirX * step, p.y + dirY * step, 5, '#f97316', 45, 160, 2.8, true);
        }
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0) {
            const along = (opp.x - p.x) * dirX + (opp.y - p.y) * dirY;
            if (along >= -opp.radius && isPointInStrip(opp.x, opp.y, p.x, p.y, endX, endY, 360, 44 + opp.radius)) {
              const oldX = opp.x;
              const oldY = opp.y;
              const dest = this.computeWorldSafeMoveDest(opp.x, opp.y, dirX, dirY, 240, opp.radius);
              const moved = Math.hypot(dest.x - oldX, dest.y - oldY);
              opp.x = dest.x;
              opp.y = dest.y;
              const wallSlam = moved < 205;
              const bonus = wallSlam ? computeLuffyPushCollisionDamage(opp.maxHp) : 0;
              if (wallSlam) {
                this.spawnBurst(opp.x, opp.y, 16, '#facc15', 60, 220, 3.4, true);
                this.spawnFloatingText(opp.x, opp.y - 36, 'VA TƯỜNG! CHOÁNG!', '#facc15', 1.1);
              }
              this.damageFighter(opp, p, dmg + bonus, p.x, p.y, {
                knockback: 90,
                isCrit: wallSlam,
                isSkill: true,
                stunDuration: wallSlam ? 1.0 : 0,
              });
            }
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const along = (en.x - p.x) * dirX + (en.y - p.y) * dirY;
            if (along >= -en.radius && isPointInStrip(en.x, en.y, p.x, p.y, endX, endY, 360, 44 + en.radius)) {
              en.luffyPushVx = dirX * 960;
              en.luffyPushVy = dirY * 960;
              en.luffyPushRemaining = 240 / 960;
              this.damageEnemy(en, dmg, aimAngle, 90, false, true);
            }
          }
        }
        this.playSpatialClip(getTankCatalog('luffy')?.sounds.q, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playLuffyPunch((p.isBot ? 0.6 : 0.95) * this.getActorSkillAudioScale(p));
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
        return true;
      }
      case 'sasuke': {
        this.handleSasukeOffensiveAction(p);
        const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          432,
          p.radius
        );
        if (Math.hypot(dest.x - p.x, dest.y - p.y) < 10) return false;
        p.mana -= cost;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'q';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        this.spawnSpriteEffect('buff_zuozhu04', p.x, p.y, 0, 0.58, false, false, '10000093', undefined, owner, 1.5);
        this.spawnBurst(p.x, p.y, 10, '#38bdf8', 40, 150, 2.8, true);
        return true;
      }
      case 'naruto':
      default: {
        const cat = getTankCatalog('naruto')!;
        p.mana -= cost;
        p.qCd = p.qMaxCd;
        p.narutoShots = 4;
        p.narutoQBuffTimer = 6.0;
        p.attackTimer = 0.2;
        this.triggerTankSpriteAttack(p);
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'narutoQBuff' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('xuanwo_buff', p.x, p.y, 0, 0.82, true, true, '10000044', 'narutoQBuff', owner);
        this.spawnSpriteEffect('yingfenshenjiansu', p.x, p.y, 0, 0.96, true, false, '10000044', undefined, owner, 1.35);
        this.spawnBurst(p.x, p.y, 18, '#fb923c', 65, 225, 3.6, true);
        this.spawnBurst(p.x, p.y, 10, '#fef08a', 45, 170, 2.8, true);
        this.spawnFloatingText(p.x, p.y - 32, 'PHÂN THÂN ×4!', '#fb923c', 1.05);
        this.playSpatialClip(cat.sounds.q, p.isBot ? 0.45 : 0.68, p);
        return true;
      }
    }
  }

  private tryActorCastE(p: Player, aimX: number, aimY: number): boolean {
    if (p.stunTimer > 0 || p.silenceTimer > 0 || p.windupTimer > 0 || p.forcedMotion) {
      return false;
    }
    const owner = this.getActorOwnerKey(p);
    const activeKamui =
      p.heroId === 'kakashi'
        ? this.zones.find((z) => z.kind === 'kakashiKamui' && z.owner === owner && !z.detonated && z.life > 0)
        : undefined;

    if (activeKamui) {
      // Allow manual recast to cancel Kamui without dealing expiry blast damage (must be open >= 0.2s)
      if (activeKamui.delay > 0 || activeKamui.maxLife - activeKamui.life < 0.2) {
        return false;
      }
      activeKamui.detonated = true;
      activeKamui.life = 0;
      this.zones = this.zones.filter((z) => z.id !== activeKamui.id);
      this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachZoneId !== activeKamui.id);
      this.spawnBurst(activeKamui.x, activeKamui.y, 18, '#818cf8', 50, 190, 3.2, true);
      this.spawnFloatingText(p.x, p.y - 34, 'ĐÓNG KAMUI!', '#818cf8', 1.05);
      this.emitHud(true);
      return true;
    }

    if (p.eCd > 0) {
      return false;
    }
    const cost = getRpgEffectiveSkillCost(p, 'e');
    if (p.mana < cost) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    const power = p.heroId === 'kakashi' ? getKakashiEffectivePower(p) : getPlayerPower(p);
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    switch (p.heroId) {
      case 'apocalypse': {
        p.mana -= cost;
        p.eCd = p.eMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'e';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'panda': {
        if (p.pandaAura) return false;
        let target: { id: number; x: number; y: number } | null = null;
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && Math.hypot(opp.x - p.x, opp.y - p.y) <= 336 + opp.radius) {
            target = opp;
          }
        } else if (!p.isBot) {
          let bestDist = Infinity;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) > 336 + en.radius) continue;
            const dAim = Math.hypot(en.x - aimX, en.y - aimY);
            if (dAim < bestDist) {
              bestDist = dAim;
              target = en;
            }
          }
        }
        if (!target) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu gần!', '#f59e0b', 0.9);
          return false;
        }
        p.mana -= cost;
        p.eCd = 5.1;
        p.facingAngle = Math.atan2(target.y - p.y, target.x - p.x);
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'e';
        p.windupAimX = target.x;
        p.windupAimY = target.y;
        p.windupTargetId = target.id;
        return true;
      }
      case 'thor': {
        p.mana -= cost;
        p.eCd = p.eMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.15;
        p.windupSlot = 'e';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'naruto': {
        p.mana -= cost;
        p.eCd = p.eMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.5;
        p.windupSlot = 'e';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        this.spawnSpriteEffect('yingfenshenjiansu', p.x, p.y, 0, 0.68, true, false, '10000044', undefined, owner, 2.2);
        this.spawnBurst(p.x, p.y, 12, '#fdba74', 45, 160, 3.0, true);
        return true;
      }
      default: {
        return this.executeHeroESkill(p, p.heroId, aimX, aimY, power, false, cost);
      }
    }
  }

  private executeHeroESkill(
    p: Player,
    sourceHeroId: HeroId,
    aimX: number,
    aimY: number,
    power: number,
    isKakashiBorrowed: boolean,
    manaCost = 0
  ): boolean {
    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    switch (sourceHeroId) {
      case 'zoro': {
        if (!isKakashiBorrowed && p.eCharges <= 0) return false;
        const cat = getTankCatalog('zoro')!;
        const skin = ZORO_SKINS[p.zoroSkin];
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
          p.eCharges = Math.max(0, p.eCharges - 1);
          if (p.eRechargeTimer <= 0) p.eRechargeTimer = p.eRechargeInterval;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;

        this.projectiles.push({
          id: this.nextId++,
          x: p.x + Math.cos(aimAngle) * 24,
          y: p.y + Math.sin(aimAngle) * 24,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(aimAngle) * 800,
          vy: Math.sin(aimAngle) * 800,
          speed: 800,
          radius: 68,
          damage: Math.round(power * 3.22),
          fromPlayer,
          pierce: true,
          hitIds: new Set(),
          life: 480 / 800,
          maxLife: 480 / 800,
          color: skin.accentColor,
          coreColor: '#ffffff',
          slowDuration: 2.0,
          slowPct: 0.5,
          isSkill: true,
          appliesOniMark: !isKakashiBorrowed,
          trueDmgMissingPct: isKakashiBorrowed ? 0 : 0.05,
          throughWalls: true,
          zoroSkin: p.zoroSkin,
          tankId: '10000077',
          elapsed: 0,
        });

        this.spawnSpriteEffect(
          'skill_suolong03',
          p.x + Math.cos(aimAngle) * 16,
          p.y + Math.sin(aimAngle) * 16,
          aimAngle,
          1.14,
          false,
          false,
          '10000077',
          undefined,
          owner,
          1,
          undefined,
          false
        );
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        if (!isKakashiBorrowed) {
          this.playActorVoice(p, 'skillE', { priority: 2, cooldownMs: 250 });
        }
        return true;
      }
      case 'apocalypse': {
        const cat = getTankCatalog('apocalypse')!;
        const sb = cat.skillBullets.e!;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.projectiles.push({
          id: this.nextId++,
          x: p.x + dirX * 20,
          y: p.y + dirY * 20,
          startX: p.x,
          startY: p.y,
          vx: dirX * 1050,
          vy: dirY * 1050,
          speed: 1050,
          radius: 15,
          damage: Math.round(power * 2.03),
          powerSnapshot: power,
          fromPlayer,
          life: 840 / 1050,
          maxLife: 840 / 1050,
          color: '#ef4444',
          coreColor: '#ffe4e6',
          isSkill: true,
          isApocMissile: true,
          stunDuration: 0.5,
          explosionRadius: 120,
          throughWalls: true,
          tankId: '10000072',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 0.82,
          bulletRenderHeight: sb.renderHeight * 0.82,
          impactAnim: 'si_tianqi01_blow',
          impactAnimScale: 0.42,
          elapsed: 0,
        });
        this.spawnSpriteEffect('skill_tianqi02', p.x, p.y, aimAngle, 0.65, false, false, '10000072', undefined, owner, 1.05);
        this.spawnSpriteEffect('tianqi02_blow', p.x + dirX * 24, p.y + dirY * 24, aimAngle, 0.48, false, false, '10000072', undefined, owner, 1.2);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 10, '#38bdf8', 50, 190, 3.0, true);
        this.spawnBurst(p.x + dirX * 24, p.y + dirY * 24, 8, '#f97316', 40, 170, 2.8, true);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        return true;
      }
      case 'chopper': {
        if (p.chopperAura) return false;
        const cat = getTankCatalog('chopper')!;
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = 6.0;
        }
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.chopperAura = { remaining: 6.0, tickTimer: 0.5, power };
        p.damageReduction = Math.max(p.damageReduction, 0.5);
        p.damageReductionTimer = Math.max(p.damageReductionTimer, 6.0);
        p.speedBoostTimer = Math.max(p.speedBoostTimer, 6.0);
        p.speedBoostPct = Math.max(p.speedBoostPct, 0.5);
        this.zones.push({
          id: this.nextId++,
          kind: 'chopperAura',
          owner,
          x: p.x,
          y: p.y,
          radius: 300,
          delay: 0,
          life: 6.0,
          maxLife: 6.0,
          detonated: true,
          damage: 0,
          power,
          tickTimer: 0.5,
          ticksLeft: 0,
        });
        this.spawnSpriteEffect('skill_xiaolimao02', p.x, p.y, 0, 0.48, true, false, '10000029', undefined, owner);
        this.spawnSpriteEffect('buff_xiaolimao02', p.x, p.y, 0, 0.55, true, true, '10000029', 'chopperAura', owner);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        if (!isKakashiBorrowed) {
          this.playActorVoice(p, 'skillE', { priority: 2, cooldownMs: 300 });
        }
        return true;
      }
      case 'panda': {
        if (p.pandaAura) return false;
        const cat = getTankCatalog('panda')!;
        let target: { id: number; x: number; y: number; radius: number } | null = null;
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0 && Math.hypot(opp.x - p.x, opp.y - p.y) <= 336 + opp.radius) {
            target = opp;
          }
        } else if (!p.isBot) {
          let bestDist = Infinity;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) > 336 + en.radius) continue;
            const dAim = Math.hypot(en.x - aimX, en.y - aimY);
            if (dAim < bestDist) {
              bestDist = dAim;
              target = en;
            }
          }
        }
        if (!target) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Cần mục tiêu gần!', '#f59e0b', 0.9);
          return false;
        }
        const jumpAngle = Math.atan2(target.y - p.y, target.x - p.x);
        const dest = { x: target.x, y: target.y };
        this.resolveEntityWorld(dest, p.radius);
        p.x = dest.x;
        p.y = dest.y;
        p.facingAngle = jumpAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.pandaAura = { remaining: 5.0, tickTimer: 0.25, power };
        const dmg = Math.round(power * 2.33);
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0) {
            this.damageFighter(opp, p, dmg, p.x, p.y, {
              knockback: 90,
              isCrit: true,
              isSkill: true,
              lifesteal: 1.0,
              slowDuration: 2.0,
              slowPct: 0.5,
            });
          }
        } else {
          const enTarget = this.enemies.find((e) => e.id === target?.id && e.aiState !== 'ko');
          if (enTarget) {
            enTarget.slowTimer = Math.max(enTarget.slowTimer, 2.0);
            enTarget.slowPct = Math.max(enTarget.slowPct, 0.5);
            this.damageEnemy(enTarget, dmg, jumpAngle, 90, true, true, { lifesteal: 1.0 });
          }
        }
        this.spawnSpriteEffect('blow_xiongmao_k', target.x, target.y, 0, 0.52, false, false, '10000003');
        this.spawnSpriteEffect('buff_xiongmao02', p.x, p.y, 0, 0.55, true, true, '10000003', 'pandaAura', owner);
        this.playSpatialClip(cat.sounds.e, 0.65, p);
        return true;
      }
      case 'thor': {
        const cat = getTankCatalog('thor')!;
        const sb = cat.skillBullets.e!;
        const bounds = this.getActiveWorldBounds();
        const rawDist = Math.hypot(aimX - p.x, aimY - p.y);
        const targetDist = clamp(rawDist, 28, 720);
        const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
        const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
        const finalAimAngle = Math.atan2(ty - p.y, tx - p.x);
        p.facingAngle = finalAimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const muzzleOffset = Math.min(20, Math.hypot(tx - p.x, ty - p.y) * 0.45);
        const muzzleX = p.x + Math.cos(finalAimAngle) * muzzleOffset;
        const muzzleY = p.y + Math.sin(finalAimAngle) * muzzleOffset;
        const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
        const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
        const flightTime = flightDist / 900;
        this.spawnThorElectricBurst(muzzleX, muzzleY, 'medium');
        this.projectiles.push({
          id: this.nextId++,
          x: muzzleX,
          y: muzzleY,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(flightAngle) * 900,
          vy: Math.sin(flightAngle) * 900,
          speed: 900,
          radius: 17,
          damage: Math.round(power * 1.7),
          powerSnapshot: power,
          fromPlayer,
          life: flightTime,
          maxLife: flightTime,
          targetX: tx,
          targetY: ty,
          passThroughUnits: true,
          color: '#60a5fa',
          coreColor: '#ffffff',
          explosionRadius: 192,
          isSkill: true,
          appliesThorPassive: !isKakashiBorrowed,
          throughWalls: true,
          tankId: '10000039',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.65,
          bulletRenderHeight: sb.renderHeight * 1.65,
          impactAnim: 'normal_bullet_blow02',
          impactAnimScale: 0.95,
          elapsed: 0,
        });
        this.sfx.playThorHammerThrow((p.isBot ? 0.55 : 0.9) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'kakashi': {
        this.breakKakashiStealth(p);
        const cat = getTankCatalog('kakashi')!;
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        const kamuiZoneId = this.nextId++;
        this.spawnSpriteEffect('si_fuzhirenzhe_k01', p.x, p.y, 0, 1.05, false, false, '10000055', undefined, owner, 1, undefined, true);
        this.zones.push({
          id: kamuiZoneId,
          kind: 'kakashiKamui',
          owner,
          x: p.x,
          y: p.y,
          radius: 192,
          delay: 0.25,
          life: 3.0,
          maxLife: 3.0,
          detonated: false,
          damage: 0,
          power,
          tickTimer: 1.0,
          ticksLeft: 3,
        });
        this.grantKakashiEmpower(p);
        this.spawnBurst(p.x, p.y, 20, '#818cf8', 55, 220, 3.6, true);
        this.spawnFloatingText(p.x, p.y - 36, 'KHÔNG GIAN THẦN UY!', '#818cf8', 1.12);
        this.playSpatialClip(cat.sounds.e, p.isBot ? 0.5 : 0.82, p);
        return true;
      }
      case 'doraemon': {
        if (!isKakashiBorrowed) {
          endDoraemonFlight(p);
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        const bounds = this.getActiveWorldBounds();
        const dist = Math.min(480, Math.max(40, Math.hypot(aimX - p.x, aimY - p.y)));
        const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
        const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
        const flyDist = Math.hypot(tx - p.x, ty - p.y);
        const speed = 760;
        const flyLife = Math.max(0.08, flyDist / speed);
        const cueId = this.nextId++;
        this.zones.push({
          id: cueId,
          kind: 'doraemonSpaceCue',
          owner,
          x: tx,
          y: ty,
          radius: 168,
          delay: 0,
          life: flyLife + 0.3,
          maxLife: flyLife + 0.3,
          detonated: false,
          damage: 0,
          power,
          tickTimer: 0,
          ticksLeft: 0,
        });
        const cat = getTankCatalog('doraemon')!;
        const sb = cat.skillBullets.e!;
        this.projectiles.push({
          id: this.nextId++,
          x: p.x + Math.cos(aimAngle) * 20,
          y: p.y + Math.sin(aimAngle) * 20,
          startX: p.x,
          startY: p.y,
          vx: ((tx - p.x) / Math.max(1, flyDist)) * speed,
          vy: ((ty - p.y) / Math.max(1, flyDist)) * speed,
          speed,
          radius: 22,
          damage: Math.round(power * 3.35),
          powerSnapshot: power,
          fromPlayer,
          life: flyLife,
          maxLife: flyLife,
          color: '#818cf8',
          coreColor: '#e0f2fe',
          isSkill: true,
          throughWalls: true,
          passThroughUnits: true,
          targetX: tx,
          targetY: ty,
          isDoraemonSpaceOrb: true,
          doraemonCueZoneId: cueId,
          tankId: '10000080',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.15,
          bulletRenderHeight: sb.renderHeight * 1.15,
          isSpherical: true,
          elapsed: 0,
        });
        this.spawnBurst(p.x + Math.cos(aimAngle) * 20, p.y + Math.sin(aimAngle) * 20, 12, '#818cf8', 45, 160, 3.0, true);
        this.playSpatialClip(cat.sounds.e, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playDoraemonSpace((p.isBot ? 0.5 : 0.78) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'luffy': {
        if (!isKakashiBorrowed) {
          p.mana -= manaCost;
          p.eCd = p.eMaxCd;
        }
        p.facingAngle = aimAngle;
        p.luffyChannelTimer = 1.0;
        p.luffyChannelAngle = aimAngle;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        this.delayedEvents = this.delayedEvents.filter(
          (ev) => !(ev.kind === 'luffyGatlingWave' && (ev.owner ?? 'player') === owner)
        );
        for (let i = 0; i < 5; i++) {
          this.delayedEvents.push({
            id: this.nextId++,
            remaining: i * 0.2,
            owner,
            kind: 'luffyGatlingWave',
            dirX,
            dirY,
            power,
          });
        }
        this.playSpatialClip(getTankCatalog('luffy')?.sounds.e, p.isBot ? 0.5 : 0.78, p);
        this.spawnFloatingText(p.x, p.y - 34, 'CAO SU SÚNG MÁY!', '#ef4444', 1.1);
        return true;
      }
      case 'sasuke': {
        if (!isKakashiBorrowed) {
          this.handleSasukeOffensiveAction(p);
          if (p.sasukeIndraReadyTimer > 0) {
            p.sasukeIndraReadyTimer = 0;
            p.eCd = p.eMaxCd;
            p.facingAngle = aimAngle;
            p.attackTimer = 0.24;
            const bounds = this.getActiveWorldBounds();
            const dist = Math.min(600, Math.hypot(aimX - p.x, aimY - p.y));
            const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
            const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
            this.zones.push({
              id: this.nextId++,
              kind: 'sasukeIndraCue',
              owner,
              x: tx,
              y: ty,
              radius: 192,
              delay: 0.45,
              life: 0.55,
              maxLife: 0.55,
              detonated: false,
              damage: Math.max(1, Math.round(power * 3.87)),
              power,
              tickTimer: 0,
              ticksLeft: 0,
            });
            this.spawnSpriteEffect('slow01', tx, ty, 0, 1.35, false, false, '10000093', undefined, owner);
            this.spawnBurst(tx, ty, 16, '#a855f7', 55, 195, 3.2, true);
            this.spawnFloatingText(tx, ty - 34, 'MŨI TÊN INDRA!', '#c084fc', 1.12);
            this.sfx.playSasukeIndra((p.isBot ? 0.52 : 0.85) * this.getActorSkillAudioScale(p));
            return true;
          }
          p.mana -= manaCost;
          p.eCd = 0.25;
          p.sasukeIndraReadyTimer = 8.0;
        }
        p.sasukeSusanooTimer = 8.0;
        p.damageReduction = Math.max(p.damageReduction, 0.25);
        p.damageReductionTimer = Math.max(p.damageReductionTimer, 8.0);
        p.attackTimer = 0.24;
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'sasukeSusanoo' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('buff_zuozhu', p.x, p.y, 0, 0.96, true, true, '10000093', 'sasukeSusanoo', owner, 1, undefined, false, undefined, 8.0);
        this.spawnSpriteEffect('buff_zuozhu5', p.x, p.y, 0, 0.82, true, true, '10000093', 'sasukeSusanoo', owner, 1, undefined, false, undefined, 8.0);
        this.spawnSpriteEffect('buff_zuozhu02', p.x, p.y, 0, 0.72, false, false, '10000093', undefined, owner);
        this.zones.push({
          id: this.nextId++,
          kind: 'sasukeSusanooRing',
          owner,
          x: p.x,
          y: p.y,
          radius: 192,
          delay: 0,
          life: 0.9,
          maxLife: 0.9,
          detonated: false,
          damage: 0,
          power,
          tickTimer: 0,
          ticksLeft: 0,
        });
        this.spawnBurst(p.x, p.y, 26, '#a855f7', 75, 270, 4.2, true);
        this.spawnFloatingText(p.x, p.y - 38, 'SUSANOO!', '#c084fc', 1.18);
        this.playSpatialClip(getTankCatalog('sasuke')?.sounds.e, p.isBot ? 0.55 : 0.85, p);
        this.sfx.playSasukeSusanoo((p.isBot ? 0.56 : 0.9) * this.getActorSkillAudioScale(p));

        const burstDmg = Math.max(1, Math.round(power * 2.46));
        if (this.mode === 'pvp') {
          const opp = this.getOpponentFighter(p);
          if (opp && opp.hp > 0 && Math.hypot(opp.x - p.x, opp.y - p.y) <= 192 + opp.radius) {
            if (!isKakashiBorrowed) opp.sasukeEMarkTimer = 3.0;
            this.damageFighter(opp, p, burstDmg, p.x, p.y, {
              knockback: 140,
              isCrit: true,
              isSkill: true,
              slowDuration: 2.0,
              slowPct: 0.5,
              appliesAmaterasu: !isKakashiBorrowed,
              amaterasuForm: !isKakashiBorrowed,
            });
          }
        } else if (!p.isBot) {
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            if (Math.hypot(en.x - p.x, en.y - p.y) <= 192 + en.radius) {
              if (!isKakashiBorrowed) en.sasukeEMarkTimer = 3.0;
              en.slowTimer = Math.max(en.slowTimer, 2.0);
              en.slowPct = Math.max(en.slowPct, 0.5);
              this.damageEnemy(en, burstDmg, Math.atan2(en.y - p.y, en.x - p.x), 140, true, true, {
                appliesAmaterasu: !isKakashiBorrowed,
                amaterasuForm: !isKakashiBorrowed,
                amaterasuPower: power,
              });
            }
          }
        }
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
        return true;
      }
      case 'naruto':
      default: {
        const cat = getTankCatalog('naruto')!;
        const sb = cat.skillBullets.e!;
        const bounds = this.getActiveWorldBounds();
        const rawDist = Math.hypot(aimX - p.x, aimY - p.y);
        const targetDist = clamp(rawDist, 48, 540);
        const tx = clamp(p.x + Math.cos(aimAngle) * targetDist, bounds.minX + 40, bounds.maxX - 40);
        const ty = clamp(p.y + Math.sin(aimAngle) * targetDist, bounds.minY + 40, bounds.maxY - 40);
        const finalAimAngle = Math.atan2(ty - p.y, tx - p.x);
        p.facingAngle = finalAimAngle;
        p.attackTimer = 0.24;
        const muzzleX = p.x + Math.cos(finalAimAngle) * 20;
        const muzzleY = p.y + Math.sin(finalAimAngle) * 20;
        const flightDist = Math.max(12, Math.hypot(tx - muzzleX, ty - muzzleY));
        const flightAngle = Math.atan2(ty - muzzleY, tx - muzzleX);
        const speed = 760;
        const flightTime = flightDist / speed;
        this.projectiles.push({
          id: this.nextId++,
          x: muzzleX,
          y: muzzleY,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(flightAngle) * speed,
          vy: Math.sin(flightAngle) * speed,
          speed,
          radius: 22,
          damage: Math.round(power * 3.5),
          powerSnapshot: power,
          fromPlayer,
          life: flightTime,
          maxLife: flightTime,
          targetX: tx,
          targetY: ty,
          color: '#f97316',
          coreColor: '#fef08a',
          explosionRadius: 144,
          isSkill: true,
          throughWalls: true,
          isNarutoShuriken: true,
          tankId: '10000044',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 0.75,
          bulletRenderHeight: sb.renderHeight * 0.75,
          impactAnim: 'skill_xuanwo_k01',
          impactAnimScale: 0.95,
          elapsed: 0,
        });
        this.playSpatialClip(cat.sounds.r, p.isBot ? 0.5 : 0.72, p);
        this.spawnBurst(muzzleX, muzzleY, 12, '#fb923c', 55, 190, 3.2, true);
        return true;
      }
    }
  }

  private tryActorCastR(p: Player, aimX: number, aimY: number): boolean {
    if (p.stunTimer > 0 || p.silenceTimer > 0 || p.windupTimer > 0 || p.forcedMotion) return false;
    if ((p.heroId === 'panda' || p.heroId === 'kakashi' || p.heroId === 'naruto' || p.heroId === 'luffy' || p.heroId === 'sasuke') && p.rootTimer > 0) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Định thân!', '#38bdf8', 0.9);
      return false;
    }
    const owner = this.getActorOwnerKey(p);
    const fromPlayer = !p.isBot;
    const cost = getRpgEffectiveSkillCost(p, 'r');
    const power = getPlayerPower(p);
    const aimAngle = Math.atan2(aimY - p.y, aimX - p.x);

    if (p.heroId === 'zoro') {
      const cat = getTankCatalog('zoro')!;
      if (p.reflectCharges > 0) {
        p.reflectCharges = Math.max(0, p.reflectCharges - 1);
        if (p.reflectCharges === 0) p.reflectWindowTimer = 0;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.projectiles.push({
          id: this.nextId++,
          x: p.x + Math.cos(aimAngle) * 26,
          y: p.y + Math.sin(aimAngle) * 26,
          startX: p.x,
          startY: p.y,
          vx: Math.cos(aimAngle) * 860,
          vy: Math.sin(aimAngle) * 860,
          speed: 860,
          radius: 72,
          damage: Math.round(power * 1.5),
          fromPlayer,
          pierce: true,
          hitIds: new Set(),
          life: 0.9,
          maxLife: 0.9,
          color: '#ffd166',
          coreColor: '#ffffff',
          appliesOniMark: true,
          throughWalls: true,
          zoroSkin: p.zoroSkin,
          tankId: '10000077',
          elapsed: 0,
        });

        this.spawnSpriteEffect(
          'skill_suolong05',
          p.x,
          p.y,
          0,
          0.95,
          false,
          false,
          '10000077',
          undefined,
          owner,
          1,
          undefined,
          false
        );
        this.playSpatialClip(cat.sounds.rProjectile, 0.68, p);
        this.playActorVoice(p, 'skillR', { priority: 2, variantIndex: 1 });
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
        return true;
      }
      if (p.rCd > 0) return false;
      if (p.mana < cost) {
        if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
        return false;
      }
      p.mana -= cost;
      p.rCd = p.rMaxCd;
      p.facingAngle = aimAngle;
      p.attackTimer = 0.24;
      p.parryTimer = 2.0;
      this.spawnSpriteEffect(
        'skill_suolong04',
        p.x,
        p.y,
        0,
        0.85,
        true,
        true,
        '10000077',
        'zoroParry',
        owner,
        1,
        undefined,
        false
      );
      this.playSpatialClip(cat.sounds.r, 0.68, p);
      this.playActorVoice(p, 'skillR', { priority: 2, variantIndex: 0 });
      this.spawnFloatingText(p.x, p.y - 34, 'ĐỠ ĐÒN TAM ĐAO!', '#fbbf24', 1.1);
      return true;
    }

    if (p.heroId === 'sasuke' && p.sasukeCounterMarkTimer > 0) {
      const markedId = p.sasukeCounterTargetId;
      p.sasukeStealthTimer = 0;
      p.sasukeCounterMarkTimer = 0;
      p.sasukeCounterTargetId = 0;
      p.rCd = p.rMaxCd;
      const startX = p.x;
      const startY = p.y;

      let markedPos: { x: number; y: number } | null = null;
      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && opp.hp > 0 && (markedId === 0 || opp.id === markedId) && Math.hypot(opp.x - startX, opp.y - startY) <= 720) {
          markedPos = { x: opp.x, y: opp.y };
        }
      } else if (!p.isBot) {
        const directTarget = this.enemies.find(
          (en) => en.aiState !== 'ko' && en.id === markedId && Math.hypot(en.x - startX, en.y - startY) <= 720
        );
        let fallbackTarget = directTarget;
        if (!fallbackTarget) {
          let bestDist = 720;
          for (const en of this.enemies) {
            if (en.aiState === 'ko') continue;
            const d = Math.hypot(en.x - startX, en.y - startY);
            if (d <= bestDist) {
              bestDist = d;
              fallbackTarget = en;
            }
          }
        }
        if (fallbackTarget) {
          markedPos = { x: fallbackTarget.x, y: fallbackTarget.y };
        }
      }

      let desiredX = aimX;
      let desiredY = aimY;
      let maxBlink = 480;
      if (markedPos) {
        const toTargetX = markedPos.x - startX;
        const toTargetY = markedPos.y - startY;
        const toTargetLen = Math.hypot(toTargetX, toTargetY);
        const dirX = toTargetLen > 1 ? toTargetX / toTargetLen : Math.cos(aimAngle);
        const dirY = toTargetLen > 1 ? toTargetY / toTargetLen : Math.sin(aimAngle);
        desiredX = markedPos.x + dirX * 72;
        desiredY = markedPos.y + dirY * 72;
        maxBlink = 720;
      }

      const dest = this.computeWorldBlinkDest(startX, startY, desiredX, desiredY, maxBlink, p.radius);
      const blinkAng = markedPos
        ? Math.atan2(markedPos.y - dest.y, markedPos.x - dest.x)
        : Math.hypot(dest.x - startX, dest.y - startY) > 1
          ? Math.atan2(dest.y - startY, dest.x - startX)
          : aimAngle;
      for (let i = 0; i < 4; i++) {
        const t = i / 4;
        this.afterImages.push({
          x: lerp(startX, dest.x, t),
          y: lerp(startY, dest.y, t),
          facingAngle: blinkAng,
          alpha: 0.68,
          tint: '#c084fc',
        });
      }
      p.x = dest.x;
      p.y = dest.y;
      p.facingAngle = blinkAng;
      p.attackTimer = 0.24;
      p.iframeTimer = Math.max(p.iframeTimer, 0.2);
      grantSasukeWards(p, 3, 3.0);
      p.speedBoostPct = Math.max(p.speedBoostPct, 0.5);
      p.speedBoostTimer = Math.max(p.speedBoostTimer, 3.0);
      p.mana = Math.min(p.maxMana, p.mana + 30);

      const slashDmg = Math.max(1, Math.round(power * 2.0));
      const susanooForm = p.sasukeSusanooTimer > 0;
      this.spawnSpriteEffect('skill_zuozhu01', dest.x, dest.y, blinkAng, 0.98, false, false, '10000093', undefined, owner, 1, undefined, true);
      this.spawnSpriteEffect('skill_zuozhu05', dest.x, dest.y, blinkAng, 1.0, false, false, '10000093', undefined, owner, 1, undefined, true);
      this.spawnSpriteEffect('buff_speed', dest.x, dest.y, 0, 0.85, false, false, '10000093', undefined, owner);
      this.spawnBurst(dest.x, dest.y, 22, '#c084fc', 65, 240, 3.8, true);
      this.spawnFloatingText(dest.x, dest.y - 36, 'THUẤN THÂN TRẢM! +30 MP', '#c084fc', 1.12);
      this.playSpatialClip(getTankCatalog('sasuke')?.sounds.rProjectile, p.isBot ? 0.55 : 0.85, p);
      this.sfx.playSasukeChidori((p.isBot ? 0.56 : 0.9) * this.getActorSkillAudioScale(p));

      if (this.mode === 'pvp') {
        const opp = this.getOpponentFighter(p);
        if (opp && opp.hp > 0 && Math.hypot(opp.x - dest.x, opp.y - dest.y) <= 144 + opp.radius) {
          this.spawnSpriteEffect('buff_zuozhu03', opp.x, opp.y, 0, 0.72, false, false, '10000093', undefined, owner);
          this.damageFighter(opp, p, slashDmg, dest.x, dest.y, {
            knockback: 110,
            isCrit: true,
            isSkill: true,
            stunDuration: 1.0,
            appliesAmaterasu: true,
            amaterasuForm: susanooForm,
          });
        }
      } else if (!p.isBot) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (Math.hypot(en.x - dest.x, en.y - dest.y) <= 144 + en.radius) {
            en.stunTimer = Math.max(en.stunTimer, 1.0);
            this.spawnSpriteEffect('buff_zuozhu03', en.x, en.y, 0, 0.72, false, false, '10000093', undefined, owner);
            this.damageEnemy(en, slashDmg, Math.atan2(en.y - dest.y, en.x - dest.x), 110, true, true, {
              appliesAmaterasu: true,
              amaterasuForm: susanooForm,
              amaterasuPower: power,
            });
          }
        }
      }
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
      return true;
    }

    if (p.rCd > 0) return false;
    if (p.mana < cost) {
      if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
      return false;
    }

    switch (p.heroId) {
      case 'apocalypse': {
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.windupTimer = 0.1;
        p.windupSlot = 'r';
        p.windupAimX = aimX;
        p.windupAimY = aimY;
        return true;
      }
      case 'chopper': {
        if (p.rCharges <= 0) return false;
        this.triggerTankSpriteAttack(p);
        const cat = getTankCatalog('chopper')!;
        const sb = cat.skillBullets.r!;
        const dirX = Math.cos(aimAngle);
        const dirY = Math.sin(aimAngle);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.rCharges = Math.max(0, p.rCharges - 1);
        if (p.rRechargeTimer <= 0) p.rRechargeTimer = p.rRechargeInterval;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;

        const projId = this.nextId++;
        this.projectiles.push({
          id: projId,
          x: p.x + dirX * 22,
          y: p.y + dirY * 22,
          startX: p.x,
          startY: p.y,
          vx: dirX * 480,
          vy: dirY * 480,
          speed: 480,
          radius: 76,
          damage: Math.round(power * 2.26),
          fromPlayer,
          pierce: true,
          hitIds: new Set(),
          life: 600 / 480,
          maxLife: 600 / 480,
          color: '#34d399',
          coreColor: '#ffffff',
          slowDuration: 2.0,
          slowPct: 0.4,
          knockbackDist: 240,
          stopOnWalls: true,
          tankId: '10000029',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: 152,
          bulletRenderHeight: 152,
          impactAnim: 'skill_xiaolimao01',
          impactAnimScale: 0.68,
          elapsed: 0,
        });
        // Traveling 3D-style energy sphere riding the Chopper R wave + cast sphere burst
        this.spawnSpriteEffect(
          'buff_xiaolimao01',
          p.x + dirX * 22,
          p.y + dirY * 22,
          0,
          1.05,
          false,
          true,
          '10000029',
          undefined,
          owner,
          1.25,
          projId
        );
        this.spawnSpriteEffect(
          'skill_xiaolimao01',
          p.x + dirX * 28,
          p.y + dirY * 28,
          aimAngle,
          0.74,
          false,
          false,
          '10000029',
          undefined,
          owner,
          0.75
        );
        this.spawnSpriteEffect(
          'slow01',
          p.x + dirX * 22,
          p.y + dirY * 22,
          0,
          0.95,
          false,
          false,
          '10000029',
          undefined,
          owner,
          1.15
        );
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 14, '#f472b6', 60, 210, 3.6, true);
        this.spawnBurst(p.x + dirX * 26, p.y + dirY * 26, 10, '#34d399', 50, 180, 3.2, true);
        this.playSpatialClip(cat.sounds.r, 0.65, p);
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
        this.playActorVoice(p, 'skillR', { priority: 2, cooldownMs: 250 });
        return true;
      }
      case 'panda': {
        const cat = getTankCatalog('panda')!;
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          336,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (dist < 10) return false;
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.iframeTimer = Math.max(p.iframeTimer, dist / 720);
        p.forcedMotion = {
          vx: ((dest.x - p.x) / dist) * 720,
          vy: ((dest.y - p.y) / dist) * 720,
          remaining: dist / 720,
          kind: 'pandaRoll',
          power,
          hitIds: new Set(),
        };
        this.spawnSpriteEffect('buff_xiongmao03', p.x, p.y, 0, 0.55, true, true, '10000003', 'pandaRoll', owner);
        this.playSpatialClip(cat.sounds.r, 0.65, p);
        return true;
      }
      case 'thor': {
        const bounds = this.getActiveWorldBounds();
        const dist = Math.min(600, Math.hypot(aimX - p.x, aimY - p.y));
        const tx = clamp(p.x + Math.cos(aimAngle) * dist, bounds.minX + 60, bounds.maxX - 60);
        const ty = clamp(p.y + Math.sin(aimAngle) * dist, bounds.minY + 60, bounds.maxY - 60);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        this.spawnSpriteEffect('normal_bullet_blow02', p.x, p.y - 8, aimAngle, 0.85, false, false, '10000039', undefined, 'player', 1.15);
        this.spawnSpriteEffect('slow01', tx, ty, 0, 1.15, false, false, '10000039', undefined, 'player', 1.15);
        this.spawnThorElectricBurst(p.x, p.y - 8, 'medium');
        this.spawnThorElectricBurst(tx, ty, 'medium');
        this.zones.push({
          id: this.nextId++,
          kind: 'thorStrikeCue',
          owner,
          x: tx,
          y: ty,
          radius: 120,
          delay: 0.6,
          life: 0.55,
          maxLife: 0.55,
          detonated: false,
          damage: Math.round(power * 2.29),
          power,
          tickTimer: 0,
          ticksLeft: 0,
        });
        this.playSpatialClip(getTankCatalog('thor')?.sounds.r, p.isBot ? 0.55 : 0.85, p);
        this.sfx.playThorRCast((p.isBot ? 0.55 : 0.85) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'kakashi': {
        if (p.rCd > 0) return false;
        if (p.mana < cost) {
          if (!p.isBot) this.spawnFloatingText(p.x, p.y - 30, 'Thiếu Mana!', '#94a3b8', 0.9);
          return false;
        }
        const cat = getTankCatalog('kakashi')!;
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          480,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (dist < 10) return false;
        this.breakKakashiStealth(p);
        const effPower = getKakashiEffectivePower(p);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.iframeTimer = Math.max(p.iframeTimer, dist / 760);
        p.forcedMotion = {
          vx: ((dest.x - p.x) / dist) * 760,
          vy: ((dest.y - p.y) / dist) * 760,
          remaining: dist / 760,
          kind: 'kakashiDash',
          power: effPower,
          hitIds: new Set(),
        };
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'kakashiDash' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('buff_leiqie', p.x, p.y, aimAngle, 0.9, true, true, '10000055', 'kakashiDash', owner, 1.2, undefined, true);
        this.spawnSpriteEffect('buff_tishenshu', p.x, p.y, 0, 0.78, true, false, '10000055', undefined, owner, 1, undefined, true);
        this.grantKakashiEmpower(p);
        this.spawnBurst(p.x, p.y, 16, '#38bdf8', 65, 220, 3.4, true);
        this.spawnFloatingText(p.x, p.y - 34, 'LÔI THIẾT ĐAO!', '#38bdf8', 1.15);
        this.playSpatialClip(cat.sounds.r, p.isBot ? 0.45 : 0.72, p);
        return true;
      }
      case 'doraemon': {
        endDoraemonFlight(p);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        const dest = this.computeWorldBlinkDest(p.x, p.y, aimX, aimY, 600, p.radius);
        const flyDist = Math.hypot(dest.x - p.x, dest.y - p.y);
        const speed = 820;
        const flyLife = Math.max(0.08, flyDist / speed);
        const cat = getTankCatalog('doraemon')!;
        const sb = cat.skillBullets.r!;
        const dirX = flyDist > 1 ? (dest.x - p.x) / flyDist : Math.cos(aimAngle);
        const dirY = flyDist > 1 ? (dest.y - p.y) / flyDist : Math.sin(aimAngle);
        this.projectiles.push({
          id: this.nextId++,
          x: p.x + dirX * 18,
          y: p.y + dirY * 18,
          startX: p.x,
          startY: p.y,
          vx: dirX * speed,
          vy: dirY * speed,
          speed,
          radius: 18,
          damage: 0,
          powerSnapshot: power,
          fromPlayer,
          life: flyLife,
          maxLife: flyLife,
          color: '#e879f9',
          coreColor: '#ffffff',
          throughWalls: true,
          passThroughUnits: true,
          targetX: dest.x,
          targetY: dest.y,
          isDoraemonPortalShot: true,
          tankId: '10000080',
          bulletUrl: sb.url,
          bulletCols: sb.frameCount,
          bulletFrameWidth: sb.frameWidth,
          bulletFrameHeight: sb.frameHeight,
          bulletFps: sb.fps,
          bulletRenderWidth: sb.renderWidth * 1.1,
          bulletRenderHeight: sb.renderHeight * 1.1,
          isSpherical: true,
          elapsed: 0,
        });
        this.spawnBurst(p.x + dirX * 18, p.y + dirY * 18, 12, '#e879f9', 45, 160, 3.0, true);
        this.playSpatialClip(cat.sounds.r, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playDoraemonPortal((p.isBot ? 0.5 : 0.78) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'luffy': {
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          300,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        if (dist >= 12) {
          p.iframeTimer = Math.max(p.iframeTimer, dist / 860);
          p.forcedMotion = {
            vx: ((dest.x - p.x) / dist) * 860,
            vy: ((dest.y - p.y) / dist) * 860,
            remaining: dist / 860,
            kind: 'luffyPush',
            power,
            hitIds: new Set(),
          };
        } else {
          p.forcedMotion = {
            vx: 0,
            vy: 0,
            remaining: 0.04,
            kind: 'luffyPush',
            power,
            hitIds: new Set(),
          };
        }
        this.spawnBurst(p.x, p.y, 12, '#facc15', 55, 185, 3.2, true);
        this.playSpatialClip(getTankCatalog('luffy')?.sounds.r, p.isBot ? 0.5 : 0.78, p);
        this.sfx.playLuffyGiant((p.isBot ? 0.45 : 0.7) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'sasuke': {
        this.handleSasukeOffensiveAction(p);
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        p.sasukeCounterStanceTimer = 4.0;
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'sasukeCounter' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect('buff_zuozhu01', p.x, p.y, 0, 0.94, true, true, '10000093', 'sasukeCounter', owner, 1, undefined, false, undefined, 4.0);
        this.spawnBurst(p.x, p.y, 16, '#c084fc', 50, 185, 3.2, true);
        this.spawnFloatingText(p.x, p.y - 34, 'THUẤN THÂN THUẬT!', '#c084fc', 1.1);
        this.playSpatialClip(getTankCatalog('sasuke')?.sounds.r, p.isBot ? 0.55 : 0.85, p);
        this.sfx.playSasukeCounter((p.isBot ? 0.5 : 0.82) * this.getActorSkillAudioScale(p));
        return true;
      }
      case 'naruto':
      default: {
        const cat = getTankCatalog('naruto')!;
        const dest = this.computeWorldSafeMoveDest(
          p.x,
          p.y,
          Math.cos(aimAngle),
          Math.sin(aimAngle),
          480,
          p.radius
        );
        const dist = Math.hypot(dest.x - p.x, dest.y - p.y);
        if (dist < 10) return false;
        p.mana -= cost;
        p.rCd = p.rMaxCd;
        p.facingAngle = aimAngle;
        p.attackTimer = 0.24;
        this.triggerTankSpriteAttack(p);
        p.iframeTimer = Math.max(p.iframeTimer, dist / 960);
        p.forcedMotion = {
          vx: ((dest.x - p.x) / dist) * 960,
          vy: ((dest.y - p.y) / dist) * 960,
          remaining: dist / 960,
          kind: 'narutoDash',
          power,
          hitIds: new Set(),
        };
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'narutoDash' && fx.attachOwner === owner)
        );
        this.spawnSpriteEffect(
          'buff_xuanwo_r01',
          p.x,
          p.y,
          aimAngle,
          0.85,
          true,
          true,
          '10000044',
          'narutoDash',
          owner,
          1,
          undefined,
          true
        );
        this.playSpatialClip(cat.sounds.r, p.isBot ? 0.4 : 0.6, p);
        this.spawnBurst(p.x, p.y, 12, '#f97316', 55, 200, 3.2, true);
        return true;
      }
    }
  }

  private updatePlayer(dt: number): void {
    if (this.externalAimActive) {
      this.mouseWorldX = this.externalAimX;
      this.mouseWorldY = this.externalAimY;
    } else {
      const camLeft = this.cameraX - this.viewW * 0.5;
      const camTop = this.cameraY - this.viewH * 0.5;
      this.mouseWorldX = camLeft + this.mouseScreenX;
      this.mouseWorldY = camTop + this.mouseScreenY;
    }

    let ix = 0;
    let iy = 0;
    if (!this.inputPaused) {
      if (this.keysHeld.has(this.keyBindings.moveUp)) iy -= 1;
      if (this.keysHeld.has(this.keyBindings.moveDown)) iy += 1;
      if (this.keysHeld.has(this.keyBindings.moveLeft)) ix -= 1;
      if (this.keysHeld.has(this.keyBindings.moveRight)) ix += 1;
    }

    if (this.externalCamYaw !== 0 && (ix !== 0 || iy !== 0)) {
      const cos = Math.cos(this.externalCamYaw);
      const sin = Math.sin(this.externalCamYaw);
      const rx = ix * cos - iy * sin;
      const ry = ix * sin + iy * cos;
      ix = rx;
      iy = ry;
    }

    const p = this.player;
    if (!this.inputPaused && (this.justPressed.has('MouseLeft') || this.justPressed.has(this.keyBindings.basicAttack))) {
      p.attackBuffered = true;
      p.attackBufferTimer = 0.14;
    } else if (p.attackBufferTimer > 0) {
      p.attackBufferTimer -= dt;
      if (p.attackBufferTimer <= 0) p.attackBuffered = false;
    }

    const rightWantsR = p.heroId === 'zoro' && p.reflectCharges > 0;
    const wantsQ = !this.inputPaused && this.justPressed.has(this.keyBindings.skillQ);
    const wantsE =
      !this.inputPaused &&
      (this.justPressed.has(this.keyBindings.skillE) || (this.justPressed.has('MouseRight') && !rightWantsR));
    const wantsR =
      !this.inputPaused &&
      (this.justPressed.has(this.keyBindings.skillR) || (this.justPressed.has('MouseRight') && rightWantsR));
    const wantsHeal = !this.inputPaused && this.justPressed.has(this.keyBindings.spellHeal);
    const wantsFlash = !this.inputPaused && this.justPressed.has(this.keyBindings.spellFlash);

    this.stepActorControlAndMove(p, dt, {
      moveX: ix,
      moveY: iy,
      aimX: this.mouseWorldX,
      aimY: this.mouseWorldY,
      wantsHeal,
      wantsFlash,
      wantsBasic: false,
      wantsQ,
      wantsE,
      wantsR,
    });
  }

  private updateBot(dt: number): void {
    if (this.mode !== 'pvp' || !this.bot || this.bot.hp <= 0) return;
    const decision = stepPvpBotDecision(
      this.bot,
      this.player,
      this.world.obstacles,
      this.zones,
      this.botBrain,
      dt
    );
    this.stepActorControlAndMove(this.bot, dt, decision);
  }

  private tryActorCastHeal(p: Player): boolean {
    if (p.hp <= 0 || p.healCd > 0) return false;
    p.healCd = p.healMaxCd;
    const healAmt = Math.max(15, Math.round(p.maxHp * 0.3));
    p.hp = Math.min(p.maxHp, p.hp + healAmt);
    p.speedBoostTimer = Math.max(p.speedBoostTimer, 1.5);
    p.speedBoostPct = Math.max(p.speedBoostPct, 0.3);
    const owner = this.getActorOwnerKey(p);
    this.spawnSpriteEffect('fxstart_huifu', p.x, p.y, 0, 0.85, true, false, '10000029', undefined, owner);
    this.spawnBurst(p.x, p.y, 18, '#4ade80', 45, 180, 3.6, true);
    this.spawnBurst(p.x, p.y, 10, '#bbf7d0', 30, 130, 2.8, true);
    this.spawnFloatingText(p.x, p.y - 34, `+${healAmt} HỒI PHỤC`, '#4ade80', 1.1);
    this.sfx.playSummonerHeal(p.isBot ? 0.5 : 0.85);
    this.emitHud(true);
    return true;
  }

  private tryActorCastFlash(p: Player, aimX: number, aimY: number): boolean {
    if (p.hp <= 0 || p.stunTimer > 0 || p.rootTimer > 0 || p.windupTimer > 0 || p.forcedMotion || p.flashCd > 0) {
      return false;
    }
    this.breakKakashiStealth(p);
    p.flashCd = p.flashMaxCd;
    const startX = p.x;
    const startY = p.y;
    const dx = aimX - startX;
    const dy = aimY - startY;
    const targetX = Math.hypot(dx, dy) > 4 ? aimX : startX + Math.cos(p.facingAngle) * FLASH_SPELL_RANGE;
    const targetY = Math.hypot(dx, dy) > 4 ? aimY : startY + Math.sin(p.facingAngle) * FLASH_SPELL_RANGE;
    const dest = this.computeWorldBlinkDest(startX, startY, targetX, targetY, FLASH_SPELL_RANGE, p.radius);
    const blinkAng = Math.atan2(dest.y - startY, dest.x - startX);

    for (let i = 0; i < 4; i++) {
      const t = i / 4;
      this.afterImages.push({
        x: lerp(startX, dest.x, t),
        y: lerp(startY, dest.y, t),
        facingAngle: blinkAng,
        alpha: 0.72,
        tint: '#fde047',
      });
    }
    this.spawnBurst(startX, startY, 16, '#fde047', 40, 175, 3.4, true);
    p.x = dest.x;
    p.y = dest.y;
    p.facingAngle = blinkAng;
    p.iframeTimer = Math.max(p.iframeTimer, 0.14);
    this.spawnBurst(dest.x, dest.y, 20, '#fde047', 55, 220, 3.8, true);
    this.spawnBurst(dest.x, dest.y, 12, '#fef9c3', 35, 160, 2.8, true);
    this.spawnFloatingText(dest.x, dest.y - 32, 'TỐC BIẾN!', '#fde047', 1.05);
    this.sfx.playSummonerFlash(p.isBot ? 0.5 : 0.9);
    this.emitHud(true);
    return true;
  }

  private stepActorControlAndMove(
    p: Player,
    dt: number,
    input: {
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
  ): void {
    this.tickActorSkillTimers(p, dt);

    if (p.heroId !== 'kakashi') {
      const manaRegen = this.mode === 'pvp' ? 13 : 11;
      p.mana = Math.min(p.maxMana, p.mana + manaRegen * dt);
    }
    p.ghostHp = lerp(p.ghostHp, p.hp, clamp(dt * 4.5, 0, 1));

    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.iframeTimer > 0) p.iframeTimer -= dt;
    if (p.attackTimer > 0) p.attackTimer -= dt;
    if (p.attackCooldown > 0) p.attackCooldown -= dt;
    if (p.skillCooldown > 0) p.skillCooldown -= dt;
    if (p.comboResetTimer > 0) {
      p.comboResetTimer -= dt;
      if (p.comboResetTimer <= 0) p.comboStep = 0;
    }

    const inKamuiStasis = p.hp > 0 && this.isUnitInKamuiStasis(p.x, p.y);
    if (inKamuiStasis) {
      if (p.heroId === 'kakashi' && input.wantsE) {
        this.tryActorCastE(p, input.aimX, input.aimY);
      }
      p.forcedMotion = null;
      p.vx *= Math.pow(0.03, dt);
      p.vy *= Math.pow(0.03, dt);
      p.isMoving = false;
      p.attackBuffered = false;
      this.resolveEntityWorld(p, p.radius);
      p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
      p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));
      return;
    }

    if (p.kakashiVanishTimer > 0 && p.hp > 0) {
      p.vx = 0;
      p.vy = 0;
      p.isMoving = false;
      p.attackBuffered = false;
      p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
      p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));
      return;
    }

    this.resolveActorWindup(p, dt);
    if (this.stepActorForcedMotion(p, dt)) {
      return;
    }

    if (p.stunTimer > 0 || p.hp <= 0) {
      p.vx *= Math.pow(0.03, dt);
      p.vy *= Math.pow(0.03, dt);
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.isMoving = false;
      this.resolveEntityWorld(p, p.radius);
      p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
      p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));
      return;
    }

    if (input.wantsHeal) {
      this.tryActorCastHeal(p);
    }
    if (input.wantsFlash) {
      this.tryActorCastFlash(p, input.aimX, input.aimY);
    }

    const isRooted = p.rootTimer > 0;
    let ix = isRooted ? 0 : input.moveX;
    let iy = isRooted ? 0 : input.moveY;
    const inputLen = Math.hypot(ix, iy);
    if (inputLen > 0) {
      ix /= inputLen;
      iy /= inputLen;
    }

    const slowScale = p.slowTimer > 0 ? clamp(1 - p.slowPct, 0.25, 1) : 1;
    const channelScale = p.luffyChannelTimer > 0 ? 0.55 : 1;
    const speedMult = (1 + (p.speedBoostTimer > 0 ? p.speedBoostPct : 0)) * slowScale * channelScale;
    const moveSpeed = isRooted ? 0 : 117.5 * speedMult;
    p.vx = isRooted ? 0 : lerp(p.vx, ix * moveSpeed, clamp(dt * 15, 0, 1));
    p.vy = isRooted ? 0 : lerp(p.vy, iy * moveSpeed, clamp(dt * 15, 0, 1));
    p.facingAngle =
      p.luffyChannelTimer > 0
        ? p.luffyChannelAngle
        : resolveMovementFacingAngle(
            p.facingAngle,
            ix,
            iy,
            p.attackTimer,
            p.windupTimer
          );
    p.isMoving = !isRooted && (inputLen > 0 || Math.hypot(p.vx, p.vy) > 12);
    if (p.isMoving) p.moveAnimTime += dt;

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.walkDist += Math.hypot(p.vx, p.vy) * dt;
    this.resolveEntityWorld(p, p.radius);

    p.squashX = lerp(p.squashX, 1, clamp(dt * 12, 0, 1));
    p.squashY = lerp(p.squashY, 1, clamp(dt * 12, 0, 1));

    if (!p.isBot) {
      const isQuiet =
        !p.isMoving &&
        p.attackTimer <= 0 &&
        (p.spriteAttackTimer ?? 0) <= 0 &&
        p.windupTimer <= 0;
      if (isQuiet) {
        this.idleStillTime += dt;
        if (this.idleStillTime >= this.nextIdleVoiceDelay) {
          this.idleStillTime = 0;
          this.nextIdleVoiceDelay = 13 + Math.random() * 6;
          this.playActorVoice(p, 'idle', { priority: 0, cooldownMs: 10000 });
        }
      } else {
        this.idleStillTime = 0;
      }
    }

    if (p.luffyChannelTimer <= 0) {
      const attackRequested = p.attackBuffered || input.wantsBasic;
      if (attackRequested && p.attackCooldown <= 0 && p.windupTimer <= 0) {
        p.attackBuffered = false;
        const aimAngle = Math.atan2(input.aimY - p.y, input.aimX - p.x);
        this.performActorBasicAttack(p, aimAngle, input.aimX, input.aimY);
      }

      if (input.wantsQ) {
        this.tryActorCastQ(p, input.aimX, input.aimY);
      }
      if (input.wantsE) {
        this.tryActorCastE(p, input.aimX, input.aimY);
      }
      if (input.wantsR) {
        this.tryActorCastR(p, input.aimX, input.aimY);
      }
    } else {
      p.attackBuffered = false;
    }
  }

  private executeActorMeleeHit(p: Player, stats: ReturnType<typeof getComboStepStats>): void {
    const { damage, isCrit } = computeMeleeDamage(p.baseDamage, p.swordLevel, stats.step);
    let anyHit = false;
    let hitX = p.x;
    let hitY = p.y;

    if (this.mode === 'pvp') {
      const opp = this.getOpponentFighter(p);
      if (
        opp &&
        isTargetInMeleeArc(
          p.x,
          p.y,
          p.facingAngle,
          opp.x,
          opp.y,
          opp.radius,
          stats.radius,
          stats.arc
        )
      ) {
        anyHit = true;
        hitX = opp.x;
        hitY = opp.y;
        this.damageFighter(opp, p, damage, p.x, p.y, {
          knockback: stats.knockback,
          isCrit,
        });
      }
    } else if (!p.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (
          isTargetInMeleeArc(
            p.x,
            p.y,
            p.facingAngle,
            en.x,
            en.y,
            en.radius,
            stats.radius,
            stats.arc
          )
        ) {
          anyHit = true;
          hitX = en.x;
          hitY = en.y;
          this.damageEnemy(en, damage, p.facingAngle, stats.knockback, isCrit);
        }
      }
    }

    if (anyHit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, stats.hitstop);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + (isCrit ? 0.5 : 0.28));
      this.sfx.playHit(isCrit, this.getSpatialAudioScale(hitX, hitY, SKILL_AUDIO_AUDIBLE_DISTANCE));
    }
  }

  private handleSasukeOffensiveAction(actor: Player): void {
    if (breakSasukeStealthToWards(actor)) {
      this.spawnBurst(actor.x, actor.y, 14, '#a855f7', 50, 180, 3.0, true);
      this.spawnFloatingText(actor.x, actor.y - 34, '3 BÙA TẢ LUÂN NHÃN!', '#c084fc', 1.02);
    }
  }

  private damageEnemy(
    en: Enemy,
    damage: number,
    hitAngle: number,
    knockback: number,
    isCrit: boolean,
    isSkill = false,
    opts?: {
      appliesThorPassive?: boolean;
      appliesAmaterasu?: boolean;
      amaterasuForm?: boolean;
      amaterasuPower?: number;
      lifesteal?: number;
      trueDmgMissingPct?: number;
      suppressHitVfx?: boolean;
      isTrueDamage?: boolean;
      isPassiveTrueDmg?: boolean;
    }
  ): void {
    const prevHp = en.hp;
    const inKamuiStasis = this.isUnitInKamuiStasis(en.x, en.y);
    let totalDmg = damage;
    if (opts?.trueDmgMissingPct && opts.trueDmgMissingPct > 0) {
      const missingHp = Math.max(0, en.maxHp - en.hp);
      totalDmg += Math.max(1, Math.round(missingHp * opts.trueDmgMissingPct));
    }
    if (inKamuiStasis) {
      totalDmg = Math.max(0, Math.round(totalDmg * 0.01));
    }

    en.hp -= totalDmg;
    en.hitFlashTimer = 0.07;
    if (!inKamuiStasis) {
      en.vx += Math.cos(hitAngle) * knockback;
      en.vy += Math.sin(hitAngle) * knockback;
      en.squashX = 1.25;
      en.squashY = 0.78;
    }
    if (en.aiState === 'patrol') {
      en.aiState = 'chase';
    }

    const hpLoss = Math.max(0, Math.min(prevHp, totalDmg));
    if (opts?.lifesteal && hpLoss > 0) {
      const heal = Math.max(1, Math.round(hpLoss * opts.lifesteal));
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
    }

    if (opts?.appliesAmaterasu && en.hp > 0) {
      const pwr = opts.amaterasuPower ?? getPlayerPower(this.player);
      applyAmaterasuIgnite(en, pwr, Boolean(opts.amaterasuForm));
    }

    if (opts?.appliesThorPassive && hpLoss > 0 && en.hp > 0) {
      const trueDmg = Math.max(2, Math.round(en.maxHp * 0.03));
      en.hp -= trueDmg;
      const markRes = applyThorMarkToEnemy(en);
      if (markRes === 'mark1') {
        this.spawnSpriteEffect('buff_leishenb1', en.x, en.y, 0, 0.72, false, false, '10000039');
        this.spawnThorElectricBurst(en.x, en.y, 'light');
      } else if (markRes === 'mark2') {
        this.spawnSpriteEffect('buff_leishenb2', en.x, en.y, 0, 0.78, false, false, '10000039');
        this.spawnThorElectricBurst(en.x, en.y, 'light');
      } else if (markRes === 'stun') {
        this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.82, false, false, '10000039');
        this.spawnSpriteEffect('normal_bullet_blow02', en.x, en.y, 0, 0.75, false, false, '10000039');
        this.spawnThorElectricBurst(en.x, en.y, 'medium');
        this.sfx.playThorMarkStun(0.75 * this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
        this.spawnFloatingText(en.x, en.y - 36, 'LÔI ẤN CHOÁNG!', '#60a5fa', 1.05);
      }
    }

    const color = opts?.isTrueDamage ? '#fde047' : isSkill ? '#3bf0e4' : isCrit ? '#ffd166' : '#f8fafc';
    this.spawnFloatingText(
      en.x,
      en.y - 24,
      `${totalDmg}${isCrit ? '!' : ''}`,
      color,
      isCrit ? 1.25 : 1
    );
    if (!opts?.suppressHitVfx) {
      this.spawnBurst(
        en.x,
        en.y,
        isCrit ? 16 : 9,
        en.kind === 'slime' ? '#7cf25b' : '#ff6b81',
        70,
        230,
        3.5,
        true
      );
    }

    if (
      this.player.heroId === 'kakashi' &&
      isSkill &&
      !opts?.isPassiveTrueDmg &&
      en.hp > 0 &&
      en.aiState !== 'ko'
    ) {
      this.applyKakashiSkillPassiveOnEnemy(this.player, en);
    }

    if (en.hp <= 0 && en.aiState !== 'ko') {
      en.hp = 0;
      en.aiState = 'ko';
      en.koTimer = 0.35;
      this.kills += 1;

      if (en.oniMarkTimer > 0 && this.player.heroId === 'zoro') {
        en.oniMarkTimer = 0;
        this.player.qCd = 0;
        this.spawnFloatingText(this.player.x, this.player.y - 38, 'HỒI CHIÊU Q!', '#4ade80', 1.05);
      }

      if (this.player.heroId === 'naruto') {
        this.triggerNarutoNineTailsTakedown(this.player);
      }

      if (!opts?.suppressHitVfx) {
        this.spawnBurst(en.x, en.y, 20, '#ffd166', 60, 260, 4, true);
      }
      this.emitHud(true);
    }
  }

  private triggerNarutoNineTailsTakedown(actor: Player): void {
    actor.mana = Math.min(actor.maxMana, actor.mana + 50);
    actor.narutoNineTailsTimer = 6.0;
    const owner = this.getActorOwnerKey(actor);
    const hasLoop = this.spriteEffects.some(
      (fx) => fx.attachTag === 'narutoNineTails' && fx.attachOwner === owner
    );
    if (!hasLoop) {
      this.spawnSpriteEffect(
        'buff_xuanwo_b01',
        actor.x,
        actor.y,
        actor.facingAngle,
        0.78,
        true,
        true,
        '10000044',
        'narutoNineTails',
        owner
      );
    }
    this.spawnSpriteEffect('skill_xuanwo_r01', actor.x, actor.y, 0, 0.96, false, false, '10000044', undefined, owner, 1.15, undefined, true);
    this.spawnBurst(actor.x, actor.y, 26, '#f97316', 75, 260, 4.2, true);
    this.spawnBurst(actor.x, actor.y, 16, '#fef08a', 55, 210, 3.2, true);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
    this.spawnFloatingText(actor.x, actor.y - 38, 'CỬU VĨ CUỒNG NỘ! +50 MP', '#fb923c', 1.12);
  }

  private damageFighter(
    victim: Player,
    attacker: Player | null,
    amount: number,
    fromX: number,
    fromY: number,
    opts?: {
      knockback?: number;
      isCrit?: boolean;
      isSkill?: boolean;
      isPeriodic?: boolean;
      appliesThorPassive?: boolean;
      appliesAmaterasu?: boolean;
      amaterasuForm?: boolean;
      lifesteal?: number;
      trueDmgMissingPct?: number;
      stunDuration?: number;
      rootDuration?: number;
      silenceDuration?: number;
      slowDuration?: number;
      slowPct?: number;
      appliesOniMark?: boolean;
      suppressHitVfx?: boolean;
      isTrueDamage?: boolean;
      isPassiveTrueDmg?: boolean;
    }
  ): boolean {
    if (victim.iframeTimer > 0 || victim.hp <= 0 || this.defeatDelayTimer > 0) return false;

    const victimInKamuiStasis = this.isUnitInKamuiStasis(victim.x, victim.y);
    if (victimInKamuiStasis) {
      const reduced = Math.max(0, Math.round(amount * 0.01));
      if (reduced > 0) {
        victim.hp = Math.max(1, victim.hp - reduced);
        this.spawnFloatingText(victim.x, victim.y - 26, `-${reduced} (KAMUI)`, '#818cf8', 0.9);
      }
      this.emitHud(true);
      return true;
    }

    if (victim.heroId === 'zoro' && victim.parryTimer > 0 && !opts?.isTrueDamage) {
      victim.reflectCharges += 1;
      victim.reflectWindowTimer = 4.0;
      victim.iframeTimer = 0.22;
      this.spawnBurst(victim.x, victim.y, 12, '#fbbf24', 55, 190, 3.2, true);
      this.spawnFloatingText(victim.x, victim.y - 32, 'ĐỠ ĐÒN! (+1 Phản Kiếm)', '#fbbf24', 1.05);
      return false;
    }

    if (
      victim.heroId === 'sasuke' &&
      victim.sasukeCounterStanceTimer > 0 &&
      !opts?.isPeriodic &&
      !opts?.isSkill &&
      !opts?.isTrueDamage &&
      activateSasukeCounter(victim, attacker?.id ?? 0)
    ) {
      const vOwner = this.getActorOwnerKey(victim);
      const power = getPlayerPower(victim);
      victim.iframeTimer = Math.max(victim.iframeTimer, 0.25);
      this.spriteEffects = this.spriteEffects.filter(
        (fx) => !(fx.attachTag === 'sasukeCounter' && fx.attachOwner === vOwner)
      );
      this.zones.push({
        id: this.nextId++,
        kind: 'sasukeDecoy',
        owner: vOwner,
        x: victim.x,
        y: victim.y,
        facingAngle: victim.facingAngle,
        radius: 132,
        delay: 3.0,
        life: 3.0,
        maxLife: 3.0,
        detonated: false,
        damage: Math.max(1, Math.round(power * 1.2)),
        power,
        tickTimer: 0,
        ticksLeft: 0,
      });
      this.spawnSpriteEffect('buff_zuozhu06', victim.x, victim.y, 0, 0.9, false, false, '10000093', undefined, vOwner);
      this.spawnSpriteEffect('skill_zuozhu02', victim.x, victim.y, 0, 0.88, false, false, '10000093', undefined, vOwner);
      this.spawnBurst(victim.x, victim.y, 20, '#c084fc', 60, 220, 3.6, true);
      this.spawnFloatingText(victim.x, victim.y - 36, 'THẾ THÂN! ẨN THÂN 3s!', '#c084fc', 1.15);
      this.sfx.playSasukeCounter(0.92 * this.getActorSkillAudioScale(victim));
      this.emitHud(true);
      return false;
    }

    if (!opts?.isTrueDamage && consumeSasukeWard(victim, Boolean(opts?.isPeriodic))) {
      const vOwner = this.getActorOwnerKey(victim);
      this.spawnSpriteEffect('buff_zuozhu06', victim.x, victim.y, 0, 0.72, false, false, '10000093', undefined, vOwner);
      this.spawnBurst(victim.x, victim.y, 12, '#c084fc', 45, 165, 3.0, true);
      this.spawnFloatingText(victim.x, victim.y - 32, `KHIÊN CHẶN! (${victim.sasukeWardCount})`, '#c084fc', 1.0);
      this.sfx.playSasukeCounter(0.62 * this.getActorSkillAudioScale(victim));
      this.emitHud(true);
      return false;
    }

    let hpLoss = 0;
    let shieldLoss = 0;
    let brokeChopperShield = false;

    if (opts?.isTrueDamage) {
      const trueAmt = Math.max(1, Math.round(amount));
      const prevHp = victim.hp;
      victim.hp = Math.max(0, victim.hp - trueAmt);
      hpLoss = Math.max(0, prevHp - victim.hp);
    } else {
      let rawDmg = amount;
      if (opts?.trueDmgMissingPct && opts.trueDmgMissingPct > 0) {
        const missingHp = Math.max(0, victim.maxHp - victim.hp);
        rawDmg += Math.max(1, Math.round(missingHp * opts.trueDmgMissingPct));
      }
      if (victim.heroId === 'luffy') {
        rawDmg = applyLuffyPhysicalMitigation(rawDmg, Boolean(opts?.isSkill));
      }

      const postDrRaw =
        victim.damageReductionTimer > 0
          ? Math.max(1, Math.round(rawDmg * (1 - clamp(victim.damageReduction, 0, 0.85))))
          : Math.max(1, Math.round(rawDmg));
      const effectiveHpDmg = Math.max(0, postDrRaw - victim.shield);

      if (victim.heroId === 'luffy' && tryTriggerLuffyLastStandPassive(victim, effectiveHpDmg)) {
        const vOwner = this.getActorOwnerKey(victim);
        if (victim.shield > 0) {
          victim.shield = 0;
          victim.shieldSource = undefined;
        }
        victim.forcedMotion = null;
        this.spawnSpriteEffect('protect_time', victim.x, victim.y, 0, 0.88, true, false, '10000046', undefined, vOwner);
        this.spawnBurst(victim.x, victim.y, 24, '#facc15', 75, 260, 4.0, true);
        this.spawnBurst(victim.x, victim.y, 16, '#ef4444', 55, 200, 3.2, true);
        this.spawnFloatingText(victim.x, victim.y - 38, 'BẤT KHUẤT! BẤT TỬ 1.5s', '#facc15', 1.15);
        this.sfx.playLuffyGiant(0.85 * this.getActorSkillAudioScale(victim));
        this.emitHud(true);
        return true;
      }

      const dmgRes = applyPlayerDamageWithShield(victim, rawDmg);
      hpLoss = dmgRes.hpLoss;
      shieldLoss = dmgRes.shieldLoss;
      brokeChopperShield = dmgRes.brokeChopperShield;
    }

    if (hpLoss > 0 && victim.hp > 0) {
      this.breakKakashiStealth(victim);
    }

    if (this.mode === 'pve' && !victim.isBot && !opts?.isPassiveTrueDmg) {
      victim.iframeTimer = 0.65;
    }
    victim.hitFlashTimer = 0.1;
    victim.squashX = 1.22;
    victim.squashY = 0.8;

    const ang = Math.atan2(victim.y - fromY, victim.x - fromX);
    const kb = opts?.knockback ?? 240;
    victim.vx += Math.cos(ang) * kb;
    victim.vy += Math.sin(ang) * kb;

    if (brokeChopperShield) {
      this.spawnFloatingText(victim.x, victim.y - 34, 'VỠ KHIÊN!', '#fbbf24', 1);
    }

    if (opts?.appliesAmaterasu && attacker && victim.hp > 0) {
      applyAmaterasuIgnite(victim, getPlayerPower(attacker), Boolean(opts.amaterasuForm));
    }

    if (opts?.lifesteal && attacker && attacker.hp > 0 && hpLoss > 0) {
      const heal = Math.max(1, Math.round(hpLoss * opts.lifesteal));
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    }

    if (opts?.appliesOniMark && victim.hp > 0) {
      victim.oniMarkTimer = 3.0;
    }
    if (opts?.slowDuration && opts.slowDuration > 0 && victim.hp > 0) {
      victim.slowTimer = Math.max(victim.slowTimer, opts.slowDuration);
      victim.slowPct = Math.max(victim.slowPct, opts.slowPct ?? 0.4);
    }
    if (opts?.stunDuration && opts.stunDuration > 0 && victim.hp > 0) {
      victim.stunTimer = Math.max(victim.stunTimer, opts.stunDuration);
    }
    if (opts?.rootDuration && opts.rootDuration > 0 && victim.hp > 0) {
      victim.rootTimer = Math.max(victim.rootTimer, opts.rootDuration);
      victim.forcedMotion = null;
    }
    if (opts?.silenceDuration && opts.silenceDuration > 0 && victim.hp > 0) {
      victim.silenceTimer = Math.max(victim.silenceTimer, opts.silenceDuration);
    }

    if (opts?.appliesThorPassive && hpLoss > 0 && victim.hp > 0) {
      const trueDmg = Math.max(2, Math.round(victim.maxHp * 0.03));
      victim.hp = Math.max(0, victim.hp - trueDmg);
      const markRes = applyThorMarkToTarget(victim);
      if (markRes === 'mark1') {
        this.spawnSpriteEffect('buff_leishenb1', victim.x, victim.y, 0, 0.72, false, false, '10000039');
        this.spawnThorElectricBurst(victim.x, victim.y, 'light');
      } else if (markRes === 'mark2') {
        this.spawnSpriteEffect('buff_leishenb2', victim.x, victim.y, 0, 0.78, false, false, '10000039');
        this.spawnThorElectricBurst(victim.x, victim.y, 'light');
      } else if (markRes === 'stun') {
        this.spawnSpriteEffect('slow', victim.x, victim.y, 0, 0.82, false, false, '10000039');
        this.spawnSpriteEffect('normal_bullet_blow02', victim.x, victim.y, 0, 0.75, false, false, '10000039');
        this.spawnThorElectricBurst(victim.x, victim.y, 'medium');
        this.sfx.playThorMarkStun(0.75 * this.getSpatialAudioScale(victim.x, victim.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
        this.spawnFloatingText(victim.x, victim.y - 36, 'LÔI ẤN CHOÁNG!', '#60a5fa', 1.05);
      }
    }

    // Apocalypse <50% HP non-lethal recovery passive (30s CD)
    if (
      victim.heroId === 'apocalypse' &&
      hpLoss > 0 &&
      victim.hp > 0 &&
      victim.hp < victim.maxHp * 0.5 &&
      victim.apocPassiveCd <= 0
    ) {
      victim.apocPassiveCd = 30.0;
      const healNow = Math.max(1, Math.round(victim.maxHp * 0.1));
      victim.hp = Math.min(victim.maxHp, victim.hp + healNow);
      victim.apocHealTicks = 5;
      victim.apocHealTickTimer = 1.0;
      this.spawnSpriteEffect(
        'buff_tianqi01',
        victim.x,
        victim.y,
        0,
        0.48,
        true,
        false,
        '10000072',
        undefined,
        this.getActorOwnerKey(victim)
      );
      this.spawnFloatingText(victim.x, victim.y - 36, `KIÊN NGHỊ +${healNow}!`, '#4ade80', 1.1);
    }

    // Doraemon damage speed boost (+25% 2s) & <30% HP Take-copter flight passive (30s CD, 4s untargetable + +50% speed)
    if (victim.heroId === 'doraemon' && hpLoss > 0 && victim.hp > 0) {
      triggerDoraemonDamageSpeedBoost(victim);
      if (triggerDoraemonFlightPassive(victim)) {
        const vOwner = this.getActorOwnerKey(victim);
        this.spriteEffects = this.spriteEffects.filter(
          (fx) => !(fx.attachTag === 'doraemonFlight' && fx.attachOwner === vOwner)
        );
        this.spawnSpriteEffect(
          'buff_lanpangzi_b',
          victim.x,
          victim.y,
          0,
          0.65,
          true,
          true,
          '10000080',
          'doraemonFlight',
          vOwner,
          1,
          undefined,
          false,
          undefined,
          4.0
        );
        this.spawnBurst(victim.x, victim.y, 16, '#38bdf8', 55, 210, 3.4, true);
        this.spawnFloatingText(victim.x, victim.y - 38, 'CHONG CHÓNG TRE!', '#38bdf8', 1.15);
        this.sfx.playDoraemonFlight(0.9 * this.getActorSkillAudioScale(victim));
      }
    }

    const totalShown = hpLoss + shieldLoss;
    const isBotVictim = Boolean(victim.isBot);
    const dmgColor = opts?.isTrueDamage
      ? '#fde047'
      : shieldLoss > 0 && hpLoss === 0
        ? '#e2e8f0'
        : isBotVictim
          ? opts?.isSkill
            ? '#3bf0e4'
            : opts?.isCrit
              ? '#ffd166'
              : '#f8fafc'
          : '#ff4769';

    this.spawnFloatingText(
      victim.x,
      victim.y - 26,
      shieldLoss > 0 && hpLoss === 0
        ? `Khiên -${shieldLoss}`
        : `${isBotVictim ? '' : '-'}${totalShown}${opts?.isCrit ? '!' : ''}`,
      dmgColor,
      opts?.isCrit ? 1.2 : 1.05
    );
    if (!opts?.suppressHitVfx) {
      this.spawnBurst(victim.x, victim.y, opts?.isCrit ? 15 : 10, '#ff4769', 60, 210, 3.4, true);
    }

    if (isBotVictim) {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + (opts?.isCrit ? 0.36 : 0.22));
      this.hitstopTimer = Math.max(this.hitstopTimer, opts?.isCrit ? 0.04 : 0.025);
      this.sfx.playHit(
        Boolean(opts?.isCrit),
        this.getSpatialAudioScale(victim.x, victim.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
      );
    } else {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
      this.sfx.playPlayerHurt();
    }

    if (hpLoss > 0 && victim.hp > 0) {
      this.playActorVoice(victim, 'hit', { priority: 1, cooldownMs: 2600 });
    }

    if (
      attacker &&
      attacker.heroId === 'kakashi' &&
      opts?.isSkill &&
      !opts?.isPassiveTrueDmg &&
      victim.hp > 0
    ) {
      this.applyKakashiSkillPassiveOnFighter(attacker, victim);
    }

    if (victim.hp <= 0) {
      if (victim.heroId === 'kakashi' && victim.kakashiSubCd <= 0) {
        victim.hp = 1;
        victim.kakashiSubCd = 30.0;
        victim.kakashiStealthTimer = 2.5;
        victim.iframeTimer = Math.max(victim.iframeTimer, 0.5);
        victim.stunTimer = 0;
        victim.rootTimer = 0;
        victim.silenceTimer = 0;
        victim.slowTimer = 0;
        victim.slowPct = 0;
        victim.forcedMotion = null;
        victim.windupTimer = 0;
        victim.windupSlot = null;
        victim.speedBoostTimer = Math.max(victim.speedBoostTimer, 2.5);
        victim.speedBoostPct = Math.max(victim.speedBoostPct, 0.5);
        const vOwner = this.getActorOwnerKey(victim);
        const kCat = getTankCatalog('kakashi');
        this.zones.push({
          id: this.nextId++,
          kind: 'kakashiWood',
          owner: vOwner,
          x: victim.x,
          y: victim.y,
          facingAngle: victim.facingAngle,
          radius: 34,
          delay: 0,
          life: 2.5,
          maxLife: 2.5,
          detonated: false,
          damage: 0,
          power: 0,
          tickTimer: 0,
          ticksLeft: 0,
        });
        this.spawnSpriteEffect('fxstart_tishenshu', victim.x, victim.y, 0, 0.92, false, false, '10000055', undefined, vOwner);
        this.spawnSpriteEffect('buff_tishenshu', victim.x, victim.y, 0, 0.85, false, false, '10000055', undefined, vOwner, 1, undefined, true);
        this.spawnBurst(victim.x, victim.y, 20, '#cbd5e1', 65, 220, 3.6, true);
        this.spawnFloatingText(victim.x, victim.y - 38, 'THUẬT THẾ THÂN!', '#38bdf8', 1.15);
        this.playSpatialClip(kCat?.sounds.basicImpact, 0.72, victim);
        this.emitHud(true);
        return true;
      }
      victim.hp = 0;
      if (hasHeroVoice(victim.heroId)) {
        this.playActorVoice(victim, 'dead', { priority: 3 });
      } else if (victim.tankId) {
        const cat = getTankCatalog(victim.heroId);
        if (cat?.sounds.death) this.playSpatialClip(cat.sounds.death, 0.55, victim);
      }
      if (attacker && attacker.heroId === 'naruto') {
        this.triggerNarutoNineTailsTakedown(attacker);
      }
      if (isBotVictim) {
        this.kills += 1;
        this.spawnBurst(victim.x, victim.y, 28, '#ffd166', 70, 280, 4.4, true);
        if (this.phase === 'playing') {
          this.phase = 'victory';
          this.sfx.playVictory();
          this.playActorVoice(this.player, 'win', { priority: 3 });
          this.syncBodyState('victory');
          this.clearInputs();
        }
      } else {
        this.defeatDelayTimer = 0.55;
        this.clearInputs();
      }
    }

    this.emitHud(true);
    return true;
  }

  private updateChests(dt: number): void {
    const p = this.player;
    for (const chest of this.chests) {
      if (chest.opened) {
        chest.openAnim = Math.min(1, chest.openAnim + dt * 4);
        continue;
      }
      const dist = Math.hypot(p.x - chest.x, p.y - chest.y);
      if (dist <= 34 || (!this.inputPaused && dist <= 66 && this.justPressed.has(this.keyBindings.openChest))) {
        const res = applyChestReward(p, chest);
        if (res.applied) {
          this.sfx.playChestOpen();
          this.spawnBurst(
            chest.x,
            chest.y - 6,
            22,
            chest.reward === 'sword' ? '#3bf0e4' : '#ffd166',
            70,
            240,
            4,
            true
          );
          this.spawnFloatingText(
            chest.x,
            chest.y - 28,
            chest.reward === 'sword' ? `CỔ KHÍ LV.${p.swordLevel}` : '+50 HP · +45 MP',
            chest.reward === 'sword' ? '#3bf0e4' : '#ffd166',
            1.15
          );
          this.setBanner(res.message, 2.6);
          this.emitHud(true);
        }
      }
    }
  }

  private updateEnemies(dt: number): void {
    if (this.mode === 'pvp') return;

    let activeAttackers = 0;
    for (const en of this.enemies) {
      if (en.aiState === 'windup' || en.aiState === 'attack') {
        activeAttackers += 1;
      }
    }

    for (const en of this.enemies) {
      const canClaim = activeAttackers < 3;
      const wasReady = en.aiState === 'chase';
      const outcome = stepEnemyAI(en, this.player, dt, canClaim, this.isUnitInKamuiStasis(en.x, en.y));
      if (wasReady && (en.aiState as string) === 'windup') {
        activeAttackers += 1;
      }

      if (en.aiState !== 'ko') {
        if (en.sasukeEMarkTimer > 0) {
          en.sasukeEMarkTimer = Math.max(0, en.sasukeEMarkTimer - dt);
        }
        if (en.amaterasuTimer > 0) {
          en.amaterasuTimer = Math.max(0, en.amaterasuTimer - dt);
          en.amaterasuChainEnd = Math.max(0, en.amaterasuChainEnd - dt);
          en.amaterasuTickTimer -= dt;
          if (en.amaterasuTickTimer <= 0) {
            en.amaterasuTickTimer += 1.0;
            const burnDmg = Math.max(1, Math.round(en.amaterasuPower * 0.75));
            this.spawnBurst(en.x, en.y, 6, '#9333ea', 28, 110, 2.5, true);
            this.damageEnemy(en, burnDmg, 0, 0, false, true, { suppressHitVfx: true });
          }
          en.amaterasuSpreadTimer -= dt;
          if (en.amaterasuSpreadTimer <= 0 && en.hp > 0 && en.amaterasuChainEnd > 0.5) {
            en.amaterasuSpreadTimer += 0.9;
            for (const other of this.enemies) {
              if (other === en || other.aiState === 'ko' || other.amaterasuTimer > 0.4) continue;
              if (Math.hypot(other.x - en.x, other.y - en.y) <= 144 + other.radius) {
                applyAmaterasuIgnite(other, en.amaterasuPower, en.amaterasuForm, en.amaterasuChainEnd);
                this.spawnBurst(other.x, other.y, 8, '#a855f7', 35, 130, 2.6, true);
              }
            }
          }
        }
        if (en.luffyPushRemaining > 0) {
          const pushDt = Math.min(dt, en.luffyPushRemaining);
          const nextX = en.x + en.luffyPushVx * pushDt;
          const nextY = en.y + en.luffyPushVy * pushDt;
          en.x = nextX;
          en.y = nextY;
          this.resolveEntityWorld(en, en.radius);
          const hitWall = Math.hypot(en.x - nextX, en.y - nextY) > 1.5;
          let collidedEnemy: Enemy | null = null;
          if (!hitWall) {
            for (const other of this.enemies) {
              if (other === en || other.aiState === 'ko') continue;
              if (Math.hypot(other.x - en.x, other.y - en.y) <= en.radius + other.radius + 6) {
                collidedEnemy = other;
                break;
              }
            }
          }
          if (hitWall || collidedEnemy) {
            en.luffyPushRemaining = 0;
            en.luffyPushVx = 0;
            en.luffyPushVy = 0;
            en.stunTimer = Math.max(en.stunTimer, 1.0);
            this.spawnBurst(en.x, en.y, 14, '#facc15', 55, 200, 3.2, true);
            this.spawnFloatingText(en.x, en.y - 34, 'VA ĐẬP! CHOÁNG!', '#facc15', 1.08);
            this.damageEnemy(en, computeLuffyPushCollisionDamage(en.maxHp), 0, 40, true, true);
            if (collidedEnemy) {
              collidedEnemy.stunTimer = Math.max(collidedEnemy.stunTimer, 1.0);
              this.damageEnemy(collidedEnemy, computeLuffyPushCollisionDamage(collidedEnemy.maxHp), 0, 80, true, true);
            }
          } else {
            en.luffyPushRemaining = Math.max(0, en.luffyPushRemaining - pushDt);
          }
        }
        this.resolveEntityWorld(en, en.radius);
      }

      if (outcome.meleeHitPlayer) {
        this.damageFighter(this.player, null, en.damage, en.x, en.y);
      }
      if (outcome.spawnProjectile) {
        const speed = 290;
        this.projectiles.push({
          id: this.nextId++,
          x: en.x + Math.cos(en.aimAngle) * 16,
          y: en.y + Math.sin(en.aimAngle) * 16,
          startX: en.x,
          startY: en.y,
          vx: Math.cos(en.aimAngle) * speed,
          vy: Math.sin(en.aimAngle) * speed,
          speed,
          radius: 7,
          damage: en.damage,
          fromPlayer: false,
          life: 2.0,
          maxLife: 2.0,
          color: '#ff4769',
          coreColor: '#ffd6e0',
          elapsed: 0,
        });
      }
    }

    this.enemies = this.enemies.filter((e) => !(e.aiState === 'ko' && e.koTimer <= 0));

    if (this.enemies.length === 0 && this.phase === 'playing') {
      if (this.wave < MAX_WAVES) {
        this.wave += 1;
        this.enemies = createWaveEnemies(this.wave, this.nextId);
        for (const en of this.enemies) {
          this.resolveEntityWorld(en, en.radius);
        }
        this.nextId += 20;
        this.setBanner(
          this.wave === 2
            ? 'Đợt 2 — Pháp Sư Đền Cổ Thức Tỉnh'
            : 'Đợt Cuối — Trấn Giữ Thánh Địa',
          2.8
        );
        this.emitHud(true);
      } else {
        this.phase = 'victory';
        this.sfx.playVictory();
        this.playActorVoice(this.player, 'win', { priority: 3 });
        this.syncBodyState('victory');
        this.emitHud(true);
      }
    }
  }

  private updateZones(dt: number): void {
    const keep: ZoneEffect[] = [];
    for (const z of this.zones) {
      const fromBot = z.owner === 'bot';
      if (z.kind === 'thorStrikeCue' && !z.detonated) {
        z.delay -= dt;
        if (z.delay > 0 && Math.random() < 0.85) {
          const ang = Math.random() * Math.PI * 2;
          const r = z.radius * (0.25 + 0.75 * clamp(z.delay / 0.6, 0, 1));
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            -Math.cos(ang) * 95,
            -Math.sin(ang) * 95,
            3.5,
            Math.random() < 0.45 ? '#fef08a' : '#38bdf8',
            0.24,
            true,
            0.08
          );
        }
        if (z.delay <= 0) {
          z.detonated = true;
          this.spawnSpriteEffect('si_leishenr', z.x, z.y, 0, 1.28, false, false, '10000039', undefined, 'player', 0.65);
          this.spawnSpriteEffect('slow01', z.x, z.y, 0, 1.55, false, false, '10000039', undefined, 'player', 1.25);
          this.spawnSpriteEffect('normal_bullet_blow02', z.x, z.y, 0, 1.65, false, false, '10000039', undefined, 'player', 0.85);
          const ringOffset = Math.random() * Math.PI * 0.5;
          for (let k = 0; k < 4; k++) {
            const ang = ringOffset + (k * Math.PI) / 2;
            const px = z.x + Math.cos(ang) * (z.radius * 0.64);
            const py = z.y + Math.sin(ang) * (z.radius * 0.64);
            this.spawnSpriteEffect('normal_bullet_blow02', px, py, ang, 0.72, false, false, '10000039', undefined, 'player', 1.1);
            this.spawnThorLightningArc(z.x, z.y, px, py);
          }
          this.spawnThorElectricBurst(z.x, z.y, 'heavy');
          this.sfx.playThorRStrike(
            (fromBot ? 0.6 : 0.95) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
          );
          if (this.mode === 'pvp') {
            const target = fromBot ? this.player : this.bot;
            const attacker = fromBot ? this.bot : this.player;
            if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius + target.radius) {
              const landed = this.damageFighter(target, attacker, z.damage, z.x, z.y, {
                knockback: 80,
                isCrit: true,
                isSkill: true,
                stunDuration: 1.0,
                appliesThorPassive: true,
              });
              if (landed) {
                this.spawnSpriteEffect('slow', target.x, target.y, 0, 0.82, false, false, '10000039');
                this.spawnSpriteEffect('normal_bullet_blow02', target.x, target.y, 0, 0.82, false, false, '10000039');
                this.spawnThorLightningArc(z.x, z.y, target.x, target.y);
                this.spawnThorElectricBurst(target.x, target.y, 'medium');
              }
            }
          } else if (this.player.hp > 0 && !fromBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                en.stunTimer = Math.max(en.stunTimer, 1.0);
                this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.82, false, false, '10000039');
                this.spawnSpriteEffect('normal_bullet_blow02', en.x, en.y, 0, 0.82, false, false, '10000039');
                this.spawnThorLightningArc(z.x, z.y, en.x, en.y);
                this.spawnThorElectricBurst(en.x, en.y, 'medium');
                this.damageEnemy(
                  en,
                  z.damage,
                  Math.atan2(en.y - z.y, en.x - z.x),
                  80,
                  true,
                  true,
                  { appliesThorPassive: true }
                );
              }
            }
          }
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
        }
        if (!z.detonated || z.life > 0) keep.push(z);
      } else if (z.kind === 'thorStrikeCue' && z.detonated) {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'thorField') {
        z.life -= dt;
        if (z.life > 0 && Math.random() < 0.65) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * z.radius * 0.92;
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            (Math.random() - 0.5) * 65,
            (Math.random() - 0.5) * 65,
            3.3,
            Math.random() < 0.35 ? '#fef08a' : '#7dd3fc',
            0.25,
            true,
            0.08
          );
        }
        if (z.ticksLeft > 0) {
          z.tickTimer -= dt;
          if (z.tickTimer <= 0) {
            z.tickTimer += 0.9;
            z.ticksLeft -= 1;
            this.spawnThorElectricBurst(z.x, z.y, 'light');
            this.sfx.playThorFieldTick(
              (fromBot ? 0.45 : 0.75) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
            );
            const ownerIsThor = (fromBot ? this.bot : this.player)?.heroId === 'thor';
            if (this.mode === 'pvp') {
              const target = fromBot ? this.player : this.bot;
              const attacker = fromBot ? this.bot : this.player;
              if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius + target.radius) {
                this.damageFighter(target, attacker, z.damage, z.x, z.y, {
                  knockback: 30,
                  isSkill: true,
                  slowDuration: 2.0,
                  slowPct: 0.5,
                  appliesThorPassive: ownerIsThor,
                });
              }
            } else if (!fromBot) {
              for (const en of this.enemies) {
                if (en.aiState === 'ko') continue;
                if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                  en.slowTimer = Math.max(en.slowTimer, 2.0);
                  en.slowPct = Math.max(en.slowPct, 0.5);
                  this.damageEnemy(
                    en,
                    z.damage,
                    Math.atan2(en.y - z.y, en.x - z.x),
                    30,
                    false,
                    true,
                    { appliesThorPassive: ownerIsThor }
                  );
                }
              }
            }
          }
        }
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'chopperAura') {
        const ownerActor = z.owner === 'bot' ? this.bot : this.player;
        if (ownerActor && ownerActor.hp > 0 && ownerActor.chopperAura) {
          z.x = ownerActor.x;
          z.y = ownerActor.y;
          z.life = ownerActor.chopperAura.remaining;
          keep.push(z);
        }
      } else if (z.kind === 'narutoVortex') {
        z.life -= dt;
        if (z.life > 0 && Math.random() < 0.7) {
          const ang = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random()) * z.radius * 0.92;
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            -Math.sin(ang) * 90,
            Math.cos(ang) * 90,
            3.2,
            Math.random() < 0.45 ? '#fef08a' : '#f97316',
            0.24,
            true,
            0.08
          );
        }
        if (z.ticksLeft > 0) {
          z.tickTimer -= dt;
          if (z.tickTimer <= 0) {
            z.tickTimer += 0.5;
            z.ticksLeft -= 1;
            if (this.mode === 'pvp') {
              const target = fromBot ? this.player : this.bot;
              const attacker = fromBot ? this.bot : this.player;
              if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius + target.radius) {
                target.narutoEMarkTimer = Math.max(target.narutoEMarkTimer, 1.0);
                this.damageFighter(target, attacker, z.damage, z.x, z.y, {
                  knockback: 20,
                  isSkill: true,
                  slowDuration: 1.0,
                  slowPct: 0.5,
                });
              }
            } else if (!fromBot) {
              for (const en of this.enemies) {
                if (en.aiState === 'ko') continue;
                if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                  en.narutoEMarkTimer = Math.max(en.narutoEMarkTimer, 1.0);
                  en.slowTimer = Math.max(en.slowTimer, 1.0);
                  en.slowPct = Math.max(en.slowPct, 0.5);
                  this.damageEnemy(
                    en,
                    z.damage,
                    Math.atan2(en.y - z.y, en.x - z.x),
                    20,
                    false,
                    true
                  );
                }
              }
            }
          }
        }
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'kakashiWood') {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'kakashiKamui') {
        const ownerActor = z.owner === 'bot' ? this.bot : this.player;
        if (z.delay > 0) {
          z.delay = Math.max(0, z.delay - dt);
          if (ownerActor && ownerActor.hp > 0) {
            z.x = ownerActor.x;
            z.y = ownerActor.y;
          }
          if (z.delay === 0) {
            this.spawnSpriteEffect(
              'si_fuzhirenzhe_k02',
              z.x,
              z.y,
              0,
              1.08,
              false,
              true,
              '10000055',
              undefined,
              z.owner,
              1,
              undefined,
              true,
              z.id,
              z.life
            );
            this.spawnBurst(z.x, z.y, 24, '#818cf8', 65, 250, 3.8, true);
          }
          keep.push(z);
        } else {
          z.life -= dt;
          if (z.life > 0 && Math.random() < 0.72) {
            const ang = Math.random() * Math.PI * 2;
            const r = (0.35 + Math.random() * 0.65) * z.radius;
            const sx = z.x + Math.cos(ang) * r;
            const sy = z.y + Math.sin(ang) * r;
            this.spawnParticle(
              sx,
              sy,
              (z.x - sx) * 2.2 - Math.sin(ang) * 70,
              (z.y - sy) * 2.2 + Math.cos(ang) * 70,
              3.3,
              Math.random() < 0.45 ? '#38bdf8' : '#818cf8',
              0.24,
              true,
              0.08
            );
          }
          if (z.ticksLeft > 0) {
            z.tickTimer -= dt;
            if (z.tickTimer <= 0) {
              z.tickTimer += 1.0;
              z.ticksLeft -= 1;
              if (ownerActor && ownerActor.hp > 0 && Math.hypot(ownerActor.x - z.x, ownerActor.y - z.y) <= z.radius + ownerActor.radius) {
                const effAtk = ownerActor.heroId === 'kakashi' ? getKakashiEffectivePower(ownerActor) : getPlayerPower(ownerActor);
                const healAmt = Math.max(1, Math.round(effAtk * 0.75));
                ownerActor.hp = Math.min(ownerActor.maxHp, ownerActor.hp + healAmt);
                this.spawnFloatingText(ownerActor.x, ownerActor.y - 34, `+${healAmt} HP`, '#4ade80', 1.0);
              }
            }
          }
          if (z.life > 0) {
            keep.push(z);
          } else if (!z.detonated) {
            z.detonated = true;
            this.detonateKakashiKamui(z);
          }
        }
      } else if (z.kind === 'doraemonTrap') {
        const ownerActor = z.owner === 'bot' ? this.bot : this.player;
        if (!z.detonated) {
          z.delay -= dt;
          if (z.delay <= 0) {
            z.detonated = true;
            this.sfx.playDoraemonTrap(0.75 * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
          }
          keep.push(z);
        } else {
          z.life -= dt;
          if (z.life > 0 && Math.random() < 0.6) {
            const ang = z.facingAngle ?? 0;
            const along = (Math.random() * 2 - 1) * z.radius * 0.88;
            const jitter = (Math.random() - 0.5) * 14;
            const px = z.x + Math.cos(ang) * along - Math.sin(ang) * jitter;
            const py = z.y + Math.sin(ang) * along + Math.cos(ang) * jitter;
            this.spawnParticle(
              px,
              py,
              (Math.random() - 0.5) * 32,
              (Math.random() - 0.5) * 32,
              2.6,
              Math.random() < 0.35 ? '#bae6fd' : '#38bdf8',
              0.22,
              true,
              0.08
            );
          }
          if (z.ticksLeft > 0) {
            z.tickTimer -= dt;
            while (z.tickTimer <= 0 && z.ticksLeft > 0) {
              z.tickTimer += 0.25;
              z.ticksLeft -= 1;
              if (
                ownerActor &&
                ownerActor.hp > 0 &&
                ownerActor.doraemonTrapHealCd <= 0 &&
                Math.hypot(ownerActor.x - z.x, ownerActor.y - z.y) <= z.radius + ownerActor.radius
              ) {
                ownerActor.stunTimer = 0;
                ownerActor.rootTimer = 0;
                ownerActor.silenceTimer = 0;
                ownerActor.slowTimer = 0;
                ownerActor.slowPct = 0;
                ownerActor.oniMarkTimer = 0;
                ownerActor.thorMarkStacks = 0;
                ownerActor.thorMarkTimer = 0;
                ownerActor.narutoEMarkTimer = 0;
                ownerActor.narutoCloneStacks = 0;
                ownerActor.narutoCloneMarkTimer = 0;
                ownerActor.doraemonEMarkTimer = 0;
                ownerActor.doraemonSpaceMarkTimer = 0;
                const healAmt = Math.max(1, Math.round(z.power * 2.09));
                ownerActor.hp = Math.min(ownerActor.maxHp, ownerActor.hp + healAmt);
                ownerActor.mana = Math.min(ownerActor.maxMana, ownerActor.mana + 30);
                ownerActor.speedBoostTimer = Math.max(ownerActor.speedBoostTimer, 3.5);
                ownerActor.speedBoostPct = Math.max(ownerActor.speedBoostPct, 0.3);
                ownerActor.doraemonTrapHealCd = 3.5;
                this.spawnBurst(ownerActor.x, ownerActor.y, 12, '#4ade80', 45, 160, 2.8, true);
                this.spawnFloatingText(ownerActor.x, ownerActor.y - 32, `+${healAmt} HP · +30 MP`, '#4ade80', 1.0);
              }
              const dealDmgTick = z.ticksLeft % 2 === 0;
              if (this.mode === 'pvp') {
                const target = fromBot ? this.player : this.bot;
                if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius + target.radius) {
                  target.silenceTimer = Math.max(target.silenceTimer, 1.5);
                  target.slowTimer = Math.max(target.slowTimer, 1.5);
                  target.slowPct = Math.max(target.slowPct, 0.3);
                  if (dealDmgTick && target.doraemonTrapTickCd <= 0) {
                    target.doraemonTrapTickCd = 0.48;
                    const landed = this.damageFighter(target, ownerActor ?? null, z.damage, z.x, z.y, {
                      knockback: 12,
                      isSkill: true,
                      silenceDuration: 1.5,
                      slowDuration: 1.5,
                      slowPct: 0.3,
                      suppressHitVfx: true,
                    });
                    if (landed) {
                      this.applyDoraemonMarkToFighter(target, ownerActor ?? null, 'e', z.x, z.y);
                    }
                  }
                }
              } else if (!fromBot) {
                for (const en of this.enemies) {
                  if (en.aiState === 'ko') continue;
                  if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                    en.silenceTimer = Math.max(en.silenceTimer, 1.5);
                    en.slowTimer = Math.max(en.slowTimer, 1.5);
                    en.slowPct = Math.max(en.slowPct, 0.3);
                    if (dealDmgTick && en.doraemonTrapTickCd <= 0) {
                      en.doraemonTrapTickCd = 0.48;
                      this.damageEnemy(
                        en,
                        z.damage,
                        Math.atan2(en.y - z.y, en.x - z.x),
                        12,
                        false,
                        true,
                        { suppressHitVfx: true }
                      );
                      if (en.hp > 0) {
                        this.applyDoraemonMarkToEnemy(en, 'e');
                      }
                    }
                  }
                }
              }
            }
          }
          if (z.life > 0) keep.push(z);
        }
      } else if (z.kind === 'doraemonSpaceCue') {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'doraemonPortal') {
        z.life -= dt;
        const ownerActor = z.owner === 'bot' ? this.bot : this.player;
        if (
          ownerActor &&
          ownerActor.hp > 0 &&
          ownerActor.doraemonFlightTimer <= 0 &&
          ownerActor.doraemonPortalTimer <= 0 &&
          Math.hypot(ownerActor.x - z.x, ownerActor.y - z.y) <= z.radius + ownerActor.radius
        ) {
          ownerActor.doraemonPortalTimer = 1.0;
          ownerActor.iframeTimer = Math.max(ownerActor.iframeTimer, 1.0);
          ownerActor.stunTimer = 0;
          ownerActor.rootTimer = 0;
          ownerActor.silenceTimer = 0;
          ownerActor.slowTimer = 0;
          ownerActor.slowPct = 0;
          ownerActor.speedBoostTimer = Math.max(ownerActor.speedBoostTimer, 1.0);
          ownerActor.speedBoostPct = Math.max(ownerActor.speedBoostPct, 0.55);
          this.spawnSpriteEffect('si_lanpangzi01', ownerActor.x, ownerActor.y, 0, 0.85, false, false, '10000080', undefined, z.owner);
          this.spawnBurst(ownerActor.x, ownerActor.y, 18, '#e879f9', 60, 220, 3.6, true);
          this.spawnFloatingText(ownerActor.x, ownerActor.y - 36, 'CÁNH CỬA THẦN KỲ!', '#e879f9', 1.12);
          this.sfx.playDoraemonPortal(0.85 * this.getActorSkillAudioScale(ownerActor));
          continue;
        }
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeSusanooRing') {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeIndraCue' && !z.detonated) {
        z.delay -= dt;
        if (z.delay > 0 && Math.random() < 0.8) {
          const ang = Math.random() * Math.PI * 2;
          const r = z.radius * (0.25 + 0.75 * clamp(z.delay / 0.45, 0, 1));
          this.spawnParticle(
            z.x + Math.cos(ang) * r,
            z.y + Math.sin(ang) * r,
            -Math.cos(ang) * 90,
            -Math.sin(ang) * 90,
            3.5,
            Math.random() < 0.45 ? '#38bdf8' : '#a855f7',
            0.22,
            true,
            0.08
          );
        }
        if (z.delay <= 0) {
          z.detonated = true;
          this.spawnSpriteEffect('si_zuozhu01', z.x, z.y, 0, 1.25, false, false, '10000093', undefined, z.owner);
          this.spawnSpriteEffect('skill_zuozhu06', z.x, z.y, 0, 1.15, false, false, '10000093', undefined, z.owner);
          this.spawnBurst(z.x, z.y, 28, '#a855f7', 90, 320, 4.5, true);
          this.spawnBurst(z.x, z.y, 18, '#38bdf8', 70, 260, 3.6, true);
          this.sfx.playSasukeIndra((fromBot ? 0.6 : 0.96) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
          const ownerActor = fromBot ? this.bot : this.player;
          if (this.mode === 'pvp') {
            const target = fromBot ? this.player : this.bot;
            if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius + target.radius) {
              this.damageFighter(target, ownerActor ?? null, z.damage, z.x, z.y, {
                knockback: 180,
                isCrit: true,
                isSkill: true,
                appliesAmaterasu: true,
                amaterasuForm: true,
              });
            }
          } else if (!fromBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                this.damageEnemy(en, z.damage, Math.atan2(en.y - z.y, en.x - z.x), 180, true, true, {
                  appliesAmaterasu: true,
                  amaterasuForm: true,
                  amaterasuPower: z.power,
                });
              }
            }
          }
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.05);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
        }
        if (!z.detonated || z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeIndraCue' && z.detonated) {
        z.life -= dt;
        if (z.life > 0) keep.push(z);
      } else if (z.kind === 'sasukeDecoy' && !z.detonated) {
        z.delay -= dt;
        z.life = Math.max(0, z.delay);
        if (z.delay <= 0) {
          z.detonated = true;
          const ownerActor = fromBot ? this.bot : this.player;
          this.spawnSpriteEffect('skill_zuozhu02', z.x, z.y, 0, 1.05, false, false, '10000093', undefined, z.owner);
          this.spawnBurst(z.x, z.y, 24, '#a855f7', 75, 270, 4.0, true);
          this.sfx.playSasukeCounter((fromBot ? 0.55 : 0.88) * this.getSpatialAudioScale(z.x, z.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
          if (this.mode === 'pvp') {
            const target = fromBot ? this.player : this.bot;
            if (target && target.hp > 0 && Math.hypot(target.x - z.x, target.y - z.y) <= z.radius + target.radius) {
              this.damageFighter(target, ownerActor ?? null, z.damage, z.x, z.y, {
                knockback: 140,
                isCrit: true,
                isSkill: true,
                appliesAmaterasu: true,
                amaterasuForm: Boolean(ownerActor && ownerActor.sasukeSusanooTimer > 0),
              });
            }
          } else if (!fromBot) {
            for (const en of this.enemies) {
              if (en.aiState === 'ko') continue;
              if (Math.hypot(en.x - z.x, en.y - z.y) <= z.radius + en.radius) {
                this.damageEnemy(en, z.damage, Math.atan2(en.y - z.y, en.x - z.x), 140, true, true, {
                  appliesAmaterasu: true,
                  amaterasuForm: Boolean(ownerActor && ownerActor.sasukeSusanooTimer > 0),
                  amaterasuPower: z.power,
                });
              }
            }
          }
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.038);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.3);
        }
        if (!z.detonated) keep.push(z);
      }
    }
    this.zones = keep;
  }

  private applyDoraemonMarkToFighter(
    target: Player,
    attacker: Player | null,
    kind: 'e' | 'space',
    fromX: number,
    fromY: number
  ): void {
    if (target.hp <= 0) return;
    const res = applyDoraemonMark(target, kind);
    if (!res.pairedTriggered) return;
    const fxOwner = attacker ? this.getActorOwnerKey(attacker) : 'player';
    this.spawnSpriteEffect('lanpangzi_bullet_blow', target.x, target.y, 0, 0.92, false, false, '10000080', undefined, fxOwner, 1, undefined, true);
    this.spawnSpriteEffect('si_lanpangzi022', target.x, target.y, 0, 0.95, false, false, '10000080', undefined, fxOwner, 1, undefined, true);
    this.spawnBurst(target.x, target.y, 20, '#38bdf8', 65, 240, 3.8, true);
    this.spawnBurst(target.x, target.y, 14, '#e879f9', 55, 200, 3.2, true);
    this.spawnFloatingText(target.x, target.y - 40, 'PHẢN ỨNG CẶP ĐÔI · ĐỊNH THÂN!', '#f472b6', 1.15);
    this.sfx.playDoraemonReaction(0.9 * this.getSpatialAudioScale(target.x, target.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
    this.damageFighter(target, attacker, res.trueDamage, fromX, fromY, {
      knockback: 45,
      isCrit: true,
      isSkill: true,
      rootDuration: res.rootDuration,
    });
  }

  private applyDoraemonMarkToEnemy(target: Enemy, kind: 'e' | 'space'): void {
    if (target.aiState === 'ko' || target.hp <= 0) return;
    const res = applyDoraemonMark(target, kind);
    if (!res.pairedTriggered) return;
    target.rootTimer = Math.max(target.rootTimer, res.rootDuration);
    target.vx = 0;
    target.vy = 0;
    this.spawnSpriteEffect('lanpangzi_bullet_blow', target.x, target.y, 0, 0.92, false, false, '10000080', undefined, 'player', 1, undefined, true);
    this.spawnSpriteEffect('si_lanpangzi022', target.x, target.y, 0, 0.95, false, false, '10000080', undefined, 'player', 1, undefined, true);
    this.spawnBurst(target.x, target.y, 20, '#38bdf8', 65, 240, 3.8, true);
    this.spawnBurst(target.x, target.y, 14, '#e879f9', 55, 200, 3.2, true);
    this.spawnFloatingText(target.x, target.y - 40, 'PHẢN ỨNG CẶP ĐÔI · ĐỊNH THÂN!', '#f472b6', 1.15);
    this.sfx.playDoraemonReaction(0.9 * this.getSpatialAudioScale(target.x, target.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
    this.damageEnemy(target, res.trueDamage, 0, 45, true, true);
  }

  private detonateDoraemonSpaceOrb(proj: Projectile): void {
    if (proj.doraemonCueZoneId !== undefined) {
      this.zones = this.zones.filter((z) => z.id !== proj.doraemonCueZoneId);
    }
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';
    const ownerActor = owner === 'bot' ? this.bot : this.player;
    const radius = 168;
    this.spawnSpriteEffect('si_lanpangzi02', proj.x, proj.y, 0, 0.88, false, false, '10000080', undefined, owner, 1, undefined, true);
    this.spawnSpriteEffect('si_lanpangzi021', proj.x, proj.y, 0, 0.92, false, false, '10000080', undefined, owner, 1, undefined, false);
    this.spawnBurst(proj.x, proj.y, 28, '#818cf8', 85, 310, 4.4, true);
    this.spawnBurst(proj.x, proj.y, 18, '#38bdf8', 60, 240, 3.6, true);
    this.sfx.playDoraemonSpace(0.95 * this.getSpatialAudioScale(proj.x, proj.y, SKILL_AUDIO_AUDIBLE_DISTANCE));

    if (this.mode === 'pvp') {
      const target = proj.fromPlayer ? this.bot : this.player;
      if (target && target.hp > 0 && Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
        const d = Math.hypot(proj.x - target.x, proj.y - target.y);
        const beamAng = Math.atan2(target.y - proj.y, target.x - proj.x);
        this.spawnSpriteEffect(
          'si_lanpangzi022_beam',
          (proj.x + target.x) * 0.5,
          (proj.y + target.y) * 0.5,
          beamAng,
          clamp(Math.max(90, d) / 250, 0.52, 0.96),
          false,
          false,
          '10000080',
          undefined,
          owner,
          1.25,
          undefined,
          false,
          undefined,
          0.65
        );
        if (d > 16) {
          const pullAng = Math.atan2(proj.y - target.y, proj.x - target.x);
          const pullDest = this.computeWorldSafeMoveDest(
            target.x,
            target.y,
            Math.cos(pullAng),
            Math.sin(pullAng),
            Math.min(125, d * 0.72),
            target.radius
          );
          target.x = pullDest.x;
          target.y = pullDest.y;
        }
        const landed = this.damageFighter(target, ownerActor ?? null, proj.damage, proj.x, proj.y, {
          knockback: 0,
          isCrit: true,
          isSkill: true,
        });
        if (landed && ownerActor?.heroId === 'doraemon') {
          this.applyDoraemonMarkToFighter(target, ownerActor, 'space', proj.x, proj.y);
        }
      }
    } else if (proj.fromPlayer) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const d = Math.hypot(en.x - proj.x, en.y - proj.y);
        if (d <= radius + en.radius) {
          const pullAng = Math.atan2(proj.y - en.y, proj.x - en.x);
          const beamAng = Math.atan2(en.y - proj.y, en.x - proj.x);
          this.spawnSpriteEffect(
            'si_lanpangzi022_beam',
            (proj.x + en.x) * 0.5,
            (proj.y + en.y) * 0.5,
            beamAng,
            clamp(Math.max(90, d) / 250, 0.52, 0.96),
            false,
            false,
            '10000080',
            undefined,
            owner,
            1.25,
            undefined,
            false,
            undefined,
            0.65
          );
          if (d > 16) {
            const pullDest = this.computeWorldSafeMoveDest(
              en.x,
              en.y,
              Math.cos(pullAng),
              Math.sin(pullAng),
              Math.min(125, d * 0.72),
              en.radius
            );
            en.x = pullDest.x;
            en.y = pullDest.y;
          }
          this.damageEnemy(en, proj.damage, pullAng, 0, true, true);
          if (en.hp > 0 && this.player.heroId === 'doraemon') {
            this.applyDoraemonMarkToEnemy(en, 'space');
          }
        }
      }
    }

    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.38);
  }

  private spawnDoraemonPortal(proj: Projectile): void {
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';
    const power = proj.powerSnapshot ?? 44;
    const portalId = this.nextId++;
    this.zones.push({
      id: portalId,
      kind: 'doraemonPortal',
      owner,
      x: proj.x,
      y: proj.y,
      radius: 72,
      delay: 0,
      life: 4.0,
      maxLife: 4.0,
      detonated: true,
      damage: 0,
      power,
      tickTimer: 0,
      ticksLeft: 0,
    });
    this.spawnSpriteEffect(
      'si_lanpangzi01',
      proj.x,
      proj.y,
      0,
      0.92,
      false,
      true,
      '10000080',
      undefined,
      owner,
      1,
      undefined,
      false,
      portalId,
      4.0
    );
    this.spawnBurst(proj.x, proj.y, 16, '#e879f9', 50, 190, 3.2, true);
    this.sfx.playDoraemonPortal(0.85 * this.getSpatialAudioScale(proj.x, proj.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
  }

  private detonateApocMissile(proj: Projectile): void {
    const dist = Math.hypot(proj.x - proj.startX, proj.y - proj.startY);
    const distRatio = Math.min(1, Math.max(0, dist / 840));
    const basePow = proj.powerSnapshot ?? proj.damage / 2.03;
    const dmg = computeApocMissileDamage(basePow, dist);
    const radius = proj.explosionRadius ?? 120;
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';

    this.spawnSpriteEffect(
      'si_tianqi01_blow',
      proj.x,
      proj.y,
      0,
      0.92 + distRatio * 0.36,
      false,
      false,
      '10000072',
      undefined,
      owner,
      1.15
    );
    this.spawnSpriteEffect(
      'skill_tianqi03',
      proj.x,
      proj.y,
      0,
      0.85 + distRatio * 0.32,
      false,
      false,
      '10000072',
      undefined,
      owner,
      0.85
    );
    this.spawnSpriteEffect(
      'slow01',
      proj.x,
      proj.y,
      0,
      1.25 + distRatio * 0.35,
      false,
      false,
      '10000072',
      undefined,
      owner,
      1.35
    );
    for (let i = 0; i < 4; i++) {
      const ang = (i * Math.PI) / 2 + 0.35;
      this.spawnSpriteEffect(
        'tianqi02_blow',
        proj.x + Math.cos(ang) * radius * 0.62,
        proj.y + Math.sin(ang) * radius * 0.62,
        ang,
        0.48,
        false,
        false,
        '10000072',
        undefined,
        owner,
        1.1
      );
    }
    this.spawnBurst(proj.x, proj.y, 24, '#f97316', 75, 290, 4.2, true);
    this.spawnBurst(proj.x, proj.y, 18, '#38bdf8', 65, 260, 3.8, true);
    this.spawnBurst(proj.x, proj.y, 12, '#fef08a', 45, 210, 3.0, true);

    if (this.mode === 'pvp') {
      const target = proj.fromPlayer ? this.bot : this.player;
      const attacker = proj.fromPlayer ? this.player : this.bot;
      if (target && target.hp > 0 && Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
        const landed = this.damageFighter(target, attacker, dmg, proj.x, proj.y, {
          knockback: 200,
          isCrit: true,
          isSkill: true,
          stunDuration: 0.5,
        });
        if (landed) {
          this.spawnSpriteEffect('slow', target.x, target.y, 0, 0.55, false, false, '10000072');
          this.spawnSpriteEffect('tianqi02_blow', target.x, target.y, 0, 0.5, false, false, '10000072');
        }
      }
    } else if (proj.fromPlayer) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - proj.x, en.y - proj.y) <= radius + en.radius) {
          en.stunTimer = Math.max(en.stunTimer, 0.5);
          this.spawnSpriteEffect('slow', en.x, en.y, 0, 0.55, false, false, '10000072');
          this.spawnSpriteEffect('tianqi02_blow', en.x, en.y, 0, 0.5, false, false, '10000072');
          this.damageEnemy(en, dmg, Math.atan2(en.y - proj.y, en.x - proj.x), 200, true, true);
        }
      }
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.42);
  }

  private spawnThorField(x: number, y: number, power: number, owner: 'player' | 'bot'): void {
    this.zones.push({
      id: this.nextId++,
      kind: 'thorField',
      owner,
      x,
      y,
      radius: 192,
      delay: 0,
      life: 4.0,
      maxLife: 4.0,
      detonated: true,
      damage: Math.round(power * 0.85),
      power,
      tickTimer: 0.9,
      ticksLeft: 4,
    });
    this.spawnSpriteEffect('si_leishenk', x, y, 0, 1.05, false, false, '10000039');
  }

  private detonateThorHammer(proj: Projectile): void {
    const power = proj.powerSnapshot ?? proj.damage / 1.7;
    const radius = proj.explosionRadius ?? 192;
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';

    this.spawnSpriteEffect('normal_bullet_blow02', proj.x, proj.y, 0, 1.25, false, false, '10000039');
    this.spawnSpriteEffect('slow01', proj.x, proj.y, 0, 1.65, false, false, '10000039');
    this.spawnThorElectricBurst(proj.x, proj.y, 'heavy');
    this.sfx.playThorHammerDetonate(
      (proj.fromPlayer ? 0.9 : 0.55) *
        this.getSpatialAudioScale(proj.x, proj.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
    );

    if (this.mode === 'pvp') {
      const target = proj.fromPlayer ? this.bot : this.player;
      const attacker = proj.fromPlayer ? this.player : this.bot;
      if (target && target.hp > 0 && Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
        this.damageFighter(target, attacker, proj.damage, proj.x, proj.y, {
          knockback: 140,
          isCrit: true,
          isSkill: true,
          appliesThorPassive: attacker?.heroId === 'thor',
        });
      }
    } else if (proj.fromPlayer) {
      const isThorActor = this.player.heroId === 'thor';
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - proj.x, en.y - proj.y) <= radius + en.radius) {
          this.damageEnemy(
            en,
            proj.damage,
            Math.atan2(en.y - proj.y, en.x - proj.x),
            140,
            true,
            true,
            { appliesThorPassive: isThorActor }
          );
        }
      }
    }
    this.spawnThorField(proj.x, proj.y, power, owner);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.035);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
  }

  private detonateNarutoShuriken(proj: Projectile): void {
    const power = proj.powerSnapshot ?? Math.round(proj.damage / 3.5);
    const radius = proj.explosionRadius ?? 144;
    const owner: 'player' | 'bot' = proj.fromPlayer ? 'player' : 'bot';
    const cat = getTankCatalog('naruto');

    const vortexZoneId = this.nextId++;
    this.spawnSpriteEffect('skill_xuanwo_k01', proj.x, proj.y, 0, 0.98, false, false, '10000044', undefined, owner);
    this.spawnSpriteEffect('si_xuanwo_k01', proj.x, proj.y, 0, 1.05, false, true, '10000044', undefined, owner, 1, undefined, false, vortexZoneId, 4.0);
    this.spawnBurst(proj.x, proj.y, 24, '#f97316', 75, 290, 4.2, true);
    this.spawnBurst(proj.x, proj.y, 16, '#fef08a', 55, 220, 3.2, true);
    this.playSpatialClip(cat?.sounds.e, proj.fromPlayer ? 0.85 : 0.55, proj);

    if (this.mode === 'pvp') {
      const target = proj.fromPlayer ? this.bot : this.player;
      const attacker = proj.fromPlayer ? this.player : this.bot;
      if (target && target.hp > 0 && Math.hypot(target.x - proj.x, target.y - proj.y) <= radius + target.radius) {
        target.narutoEMarkTimer = Math.max(target.narutoEMarkTimer, 1.0);
        this.spawnSpriteEffect('slow01', target.x, target.y, 0, 0.85, false, false, '10000044');
        this.damageFighter(target, attacker, proj.damage, proj.x, proj.y, {
          knockback: 95,
          isCrit: true,
          isSkill: true,
          slowDuration: 2.0,
          slowPct: 0.5,
        });
      }
    } else if (proj.fromPlayer) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        if (Math.hypot(en.x - proj.x, en.y - proj.y) <= radius + en.radius) {
          en.narutoEMarkTimer = Math.max(en.narutoEMarkTimer, 1.0);
          en.slowTimer = Math.max(en.slowTimer, 2.0);
          en.slowPct = Math.max(en.slowPct, 0.5);
          this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.85, false, false, '10000044');
          this.damageEnemy(
            en,
            proj.damage,
            Math.atan2(en.y - proj.y, en.x - proj.x),
            95,
            true,
            true
          );
        }
      }
    }

    this.zones.push({
      id: vortexZoneId,
      kind: 'narutoVortex',
      owner,
      x: proj.x,
      y: proj.y,
      radius,
      delay: 0,
      life: 4.0,
      maxLife: 4.0,
      detonated: true,
      damage: Math.max(2, Math.round(power * 0.5)),
      power,
      tickTimer: 0.5,
      ticksLeft: 8,
    });
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.36);
  }

  private isUnitInKamuiStasis(x: number, y: number): boolean {
    for (const z of this.zones) {
      if (z.kind !== 'kakashiKamui' || z.detonated || z.delay > 0 || z.life <= 0) continue;
      if (Math.hypot(x - z.x, y - z.y) <= z.radius) {
        return true;
      }
    }
    return false;
  }

  private breakKakashiStealth(actor: Player): void {
    if (actor.heroId === 'kakashi' && actor.kakashiStealthTimer > 0) {
      actor.kakashiStealthTimer = 0;
    }
  }

  private grantKakashiEmpower(actor: Player): void {
    actor.kakashiEmpowerTimer = 5.0;
    const owner = this.getActorOwnerKey(actor);
    this.spriteEffects = this.spriteEffects.filter(
      (fx) => !(fx.attachTag === 'kakashiEmpower' && fx.attachOwner === owner)
    );
    this.spawnSpriteEffect('buff_xielunyan', actor.x, actor.y, 0, 0.68, true, true, '10000055', 'kakashiEmpower', owner, 1, undefined, true);
  }

  private applyKakashiSkillPassiveOnEnemy(attacker: Player, en: Enemy): void {
    const effAtk = getKakashiEffectivePower(attacker);
    const bonusTrue = computeKakashiSkillPassiveTrueDamage(effAtk);
    grantKakashiMasteryStack(attacker);
    this.damageEnemy(en, bonusTrue, Math.atan2(en.y - attacker.y, en.x - attacker.x), 0, false, false, {
      isTrueDamage: true,
      isPassiveTrueDmg: true,
      suppressHitVfx: true,
    });
    this.spawnFloatingText(
      attacker.x,
      attacker.y - 38,
      `ẤN KÝ ×${attacker.kakashiPassiveStacks} (+10 MP)`,
      '#fde047',
      0.95
    );
    this.emitHud(true);
  }

  private applyKakashiSkillPassiveOnFighter(attacker: Player, victim: Player): void {
    const effAtk = getKakashiEffectivePower(attacker);
    const bonusTrue = computeKakashiSkillPassiveTrueDamage(effAtk);
    grantKakashiMasteryStack(attacker);
    this.damageFighter(victim, attacker, bonusTrue, attacker.x, attacker.y, {
      knockback: 0,
      isSkill: false,
      isTrueDamage: true,
      isPassiveTrueDmg: true,
      suppressHitVfx: true,
    });
    this.spawnFloatingText(
      attacker.x,
      attacker.y - 38,
      `ẤN KÝ ×${attacker.kakashiPassiveStacks} (+10 MP)`,
      '#fde047',
      0.95
    );
    this.emitHud(true);
  }

  private triggerKakashiThunderStrike(actor: Player, tx: number, ty: number, power: number): void {
    if (actor.hp <= 0) return;
    const owner = this.getActorOwnerKey(actor);
    const cat = getTankCatalog('kakashi');
    const trueDmg = Math.max(1, Math.round(power));
    this.spawnSpriteEffect('leiqie', tx, ty, 0, 1.05, false, false, '10000055', undefined, owner, 1, undefined, true);
    this.spawnSpriteEffect('si_fuzhirenzhe_r02', tx, ty, actor.facingAngle, 1.02, false, false, '10000055', undefined, owner, 1, undefined, true);
    this.spawnBurst(tx, ty, 24, '#38bdf8', 75, 270, 4.0, true);
    this.spawnBurst(tx, ty, 12, '#e0f2fe', 55, 210, 3.0, true);
    this.playSpatialClip(cat?.sounds.rProjectile, actor.isBot ? 0.45 : 0.72, { x: tx, y: ty });

    let anyHit = false;
    const radius = 126;
    if (this.mode === 'pvp') {
      const opp = this.getOpponentFighter(actor);
      if (opp && opp.hp > 0 && Math.hypot(opp.x - tx, opp.y - ty) <= radius + opp.radius) {
        anyHit = true;
        this.damageFighter(opp, actor, trueDmg, tx, ty, {
          knockback: 90,
          isCrit: true,
          isSkill: false,
          isTrueDamage: true,
          stunDuration: 0.25,
        });
      }
    } else if (!actor.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const d = Math.hypot(en.x - tx, en.y - ty);
        if (d <= radius + en.radius) {
          anyHit = true;
          if (!this.isUnitInKamuiStasis(en.x, en.y)) {
            en.stunTimer = Math.max(en.stunTimer, 0.25);
          }
          const ang = d > 1 ? Math.atan2(en.y - ty, en.x - tx) : actor.facingAngle;
          this.damageEnemy(en, trueDmg, ang, 90, true, false, {
            isTrueDamage: true,
          });
        }
      }
    }
    if (anyHit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
    }
  }

  private detonateKakashiKamui(z: ZoneEffect): void {
    const ownerActor = z.owner === 'bot' ? this.bot : this.player;
    const cat = getTankCatalog('kakashi');
    this.spriteEffects = this.spriteEffects.filter((fx) => fx.attachZoneId !== z.id);
    this.spawnSpriteEffect('si_fuzhirenzhe_k03', z.x, z.y, 0, 1.18, false, false, '10000055', undefined, z.owner, 1, undefined, true);
    this.spawnBurst(z.x, z.y, 28, '#818cf8', 85, 310, 4.4, true);
    this.spawnBurst(z.x, z.y, 16, '#38bdf8', 60, 240, 3.4, true);
    this.playSpatialClip(cat?.sounds.e, z.owner === 'bot' ? 0.55 : 0.85, z);
    if (!ownerActor || ownerActor.hp <= 0) return;
    const effPower = ownerActor.heroId === 'kakashi' ? getKakashiEffectivePower(ownerActor) : getPlayerPower(ownerActor);
    const blastDmg = Math.max(1, Math.round(effPower * 3.39));

    let anyHit = false;
    if (this.mode === 'pvp') {
      const opp = this.getOpponentFighter(ownerActor);
      if (opp && opp.hp > 0 && Math.hypot(opp.x - z.x, opp.y - z.y) <= z.radius + opp.radius) {
        anyHit = true;
        this.damageFighter(opp, ownerActor, blastDmg, z.x, z.y, {
          knockback: 180,
          isCrit: true,
          isSkill: true,
          slowDuration: 2.0,
          slowPct: 0.5,
        });
      }
    } else if (!ownerActor.isBot) {
      for (const en of this.enemies) {
        if (en.aiState === 'ko') continue;
        const d = Math.hypot(en.x - z.x, en.y - z.y);
        if (d <= z.radius + en.radius) {
          anyHit = true;
          en.slowTimer = Math.max(en.slowTimer, 2.0);
          en.slowPct = Math.max(en.slowPct, 0.5);
          const ang = d > 1 ? Math.atan2(en.y - z.y, en.x - z.x) : ownerActor.facingAngle;
          this.damageEnemy(en, blastDmg, ang, 180, true, true);
        }
      }
    }
    if (anyHit) {
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.4);
    }
  }

  private resolveProjectileVsFighter(
    proj: Projectile,
    victim: Player,
    attacker: Player | null
  ): boolean {
    if (proj.passThroughUnits) return false;
    if (victim.hp <= 0 || proj.hitIds?.has(victim.id)) return false;
    const parryPad = victim.heroId === 'zoro' && victim.parryTimer > 0 ? 48 : 0;
    const dist = Math.hypot(victim.x - proj.x, victim.y - proj.y);
    if (dist > victim.radius + proj.radius + parryPad) return false;

    if (proj.isApocMissile) {
      this.detonateApocMissile(proj);
      return true;
    }
    if (proj.tankId === '10000039' && proj.explosionRadius === 192) {
      this.detonateThorHammer(proj);
      return true;
    }
    if (proj.isNarutoShuriken) {
      this.detonateNarutoShuriken(proj);
      return true;
    }

    proj.hitIds?.add(victim.id);
    const ang = Math.atan2(proj.vy, proj.vx);

    let actualDmg = proj.damage;
    let narutoLifesteal = 0;
    if ((proj.isNarutoBasic || proj.isNarutoEnhanced) && attacker && attacker.heroId === 'naruto') {
      const flightDist = Math.hypot(proj.x - proj.startX, proj.y - proj.startY);
      const nineTails = attacker.narutoNineTailsTimer > 0;
      const vortexMarked = victim.narutoEMarkTimer > 0;
      const basePow = proj.powerSnapshot ?? getPlayerPower(attacker);
      if (proj.isNarutoEnhanced) {
        actualDmg = computeNarutoEnhancedShotDamage(basePow, flightDist, nineTails, vortexMarked);
      } else {
        actualDmg = Math.max(1, Math.round(basePow * (nineTails ? 1.5 : 1) * (vortexMarked ? 1.5 : 1)));
      }
      if (nineTails) narutoLifesteal = 0.5;
      applyNarutoBasicHitPassive(attacker, victim);
      const cloneRes = applyNarutoCloneStack(victim);
      if (cloneRes.triggered) {
        actualDmg += cloneRes.trueDamage;
        this.spawnSpriteEffect('yingfenshenjiansu', victim.x, victim.y, 0, 1.05, false, false, '10000044');
        this.spawnSpriteEffect('slow01', victim.x, victim.y, 0, 0.88, false, false, '10000044');
        this.spawnBurst(victim.x, victim.y, 14, '#fb923c', 55, 210, 3.4, true);
        this.spawnFloatingText(victim.x, victim.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
      }
    }

    if (proj.pelletBudget && proj.pelletCap !== undefined) {
      const used = proj.pelletBudget.get(victim.id) ?? 0;
      const rem = Math.max(0, proj.pelletCap - used);
      actualDmg = Math.min(actualDmg, rem);
      proj.pelletBudget.set(victim.id, used + actualDmg);
    }

    if (proj.knockbackDist && proj.knockbackDist > 0 && victim.iframeTimer <= 0 && !(victim.heroId === 'zoro' && victim.parryTimer > 0)) {
      const dest = this.computeWorldSafeMoveDest(
        victim.x,
        victim.y,
        Math.cos(ang),
        Math.sin(ang),
        proj.knockbackDist,
        victim.radius
      );
      victim.x = dest.x;
      victim.y = dest.y;
    }

    let landed = true;
    if (actualDmg > 0 || (victim.heroId === 'zoro' && victim.parryTimer > 0) || (victim.heroId === 'sasuke' && (victim.sasukeCounterStanceTimer > 0 || victim.sasukeWardCount > 0))) {
      landed = this.damageFighter(victim, attacker, actualDmg, proj.x, proj.y, {
        knockback: proj.knockbackDist ? 120 : 140,
        isSkill: Boolean(proj.isSkill || proj.appliesThorPassive || proj.appliesOniMark || (!proj.isBasicAttack && proj.appliesAmaterasu) || proj.pierce || proj.explosionRadius),
        lifesteal: narutoLifesteal > 0 ? narutoLifesteal : undefined,
        appliesThorPassive: proj.appliesThorPassive,
        appliesAmaterasu: proj.appliesAmaterasu,
        amaterasuForm: proj.amaterasuForm,
        trueDmgMissingPct: proj.trueDmgMissingPct,
        stunDuration: proj.stunDuration,
        slowDuration: proj.slowDuration,
        slowPct: proj.slowPct,
        appliesOniMark: proj.appliesOniMark,
      });
    }

    if (landed && proj.impactAnim) {
      this.spawnSpriteEffect(
        proj.impactAnim,
        victim.x,
        victim.y,
        ang,
        proj.impactAnimScale ?? 0.44,
        false,
        false,
        proj.tankId,
        undefined,
        'player',
        1,
        undefined,
        Boolean(proj.isSpherical)
      );
      if (proj.tankId === '10000039') {
        this.spawnThorElectricBurst(victim.x, victim.y, proj.chainCount !== undefined ? 'medium' : 'light');
      }
    }

    // Panda E aura reflects energy back at nearby ranged attackers in PvP
    if (
      victim.heroId === 'panda' &&
      victim.pandaAura &&
      attacker &&
      attacker.hp > 0 &&
      Math.hypot(attacker.x - victim.x, attacker.y - victim.y) <= 440
    ) {
      const reflectDmg = Math.max(2, Math.round(getPlayerPower(victim) * 0.5));
      this.damageFighter(attacker, victim, reflectDmg, victim.x, victim.y, {
        knockback: 40,
        isSkill: true,
      });
    }

    return !proj.pierce;
  }

  private updateProjectiles(dt: number): void {
    const survivors: Projectile[] = [];
    for (const proj of this.projectiles) {
      if (proj.homingTargetId !== undefined) {
        let target: { x: number; y: number } | undefined;
        if (this.mode === 'pvp') {
          const cand = proj.fromPlayer ? this.bot : this.player;
          if (cand && cand.id === proj.homingTargetId && cand.hp > 0) {
            target = cand;
          }
        } else {
          target = this.enemies.find((e) => e.id === proj.homingTargetId && e.aiState !== 'ko');
        }
        if (target) {
          const ang = Math.atan2(target.y - proj.y, target.x - proj.x);
          proj.vx = Math.cos(ang) * proj.speed;
          proj.vy = Math.sin(ang) * proj.speed;
        }
      }

      const prevX = proj.x;
      const prevY = proj.y;
      proj.x += proj.vx * dt;
      proj.y += proj.vy * dt;
      proj.life -= dt;
      proj.elapsed += dt;

      const isChopperSphereWave = proj.tankId === '10000029' && Boolean(proj.pierce && proj.knockbackDist);
      if (proj.isApocMissile) {
        this.spawnParticle(
          proj.x,
          proj.y,
          (Math.random() - 0.5) * 90,
          (Math.random() - 0.5) * 90,
          4.2,
          Math.random() < 0.5 ? '#38bdf8' : '#f97316',
          0.24,
          true,
          0.1
        );
        this.spawnParticle(
          proj.x,
          proj.y,
          (Math.random() - 0.5) * 60,
          (Math.random() - 0.5) * 60,
          3.0,
          '#fef08a',
          0.16,
          true,
          0.12
        );
      } else if (isChopperSphereWave) {
        this.spawnParticle(
          proj.x + (Math.random() - 0.5) * 38,
          proj.y + (Math.random() - 0.5) * 38,
          (Math.random() - 0.5) * 75,
          (Math.random() - 0.5) * 75,
          3.8,
          Math.random() < 0.5 ? '#f472b6' : '#34d399',
          0.24,
          true,
          0.1
        );
        if (Math.random() < 0.5) {
          this.spawnParticle(
            proj.x + (Math.random() - 0.5) * 26,
            proj.y + (Math.random() - 0.5) * 26,
            (Math.random() - 0.5) * 50,
            (Math.random() - 0.5) * 50,
            2.8,
            '#fde047',
            0.18,
            true,
            0.12
          );
        }
      } else if (proj.isNarutoEnhanced) {
        const spd = Math.max(1, Math.hypot(proj.vx, proj.vy));
        const backX = -proj.vx / spd;
        const backY = -proj.vy / spd;
        const perpX = -backY;
        const perpY = backX;
        const lateral = (Math.random() - 0.5) * 28;
        this.spawnParticle(
          proj.x + perpX * lateral,
          proj.y + perpY * lateral,
          backX * (110 + Math.random() * 80) + (Math.random() - 0.5) * 35,
          backY * (110 + Math.random() * 80) + (Math.random() - 0.5) * 35,
          3.8,
          Math.random() < 0.45 ? '#fef08a' : '#f97316',
          0.22,
          true,
          0.1
        );
        if (Math.random() < 0.7) {
          this.spawnParticle(
            proj.x + perpX * (Math.random() - 0.5) * 20,
            proj.y + perpY * (Math.random() - 0.5) * 20,
            backX * 70,
            backY * 70,
            2.6,
            '#fb923c',
            0.16,
            true,
            0.12
          );
        }
      } else if (proj.isKakashiQShot) {
        this.spawnParticle(
          proj.x + (Math.random() - 0.5) * 18,
          proj.y + (Math.random() - 0.5) * 18,
          (Math.random() - 0.5) * 60,
          (Math.random() - 0.5) * 60,
          3.2,
          proj.isKakashiThirdQShot ? '#ef4444' : '#38bdf8',
          0.18,
          true,
          0.1
        );
      } else if (Math.random() < 0.65) {
        this.spawnParticle(
          proj.x,
          proj.y,
          (Math.random() - 0.5) * 35,
          (Math.random() - 0.5) * 35,
          proj.fromPlayer ? 3.0 : 2.4,
          proj.color,
          0.18,
          true,
          0.1
        );
      }

      let hitWall = false;
      if (!proj.throughWalls) {
        if (this.segmentBlockedByWorld(prevX, prevY, proj.x, proj.y, proj.radius * 0.5)) {
          hitWall = true;
        }
      }

      let consumed = hitWall;

      if (!hitWall && this.mode === 'pvp') {
        const victim = proj.fromPlayer ? this.bot : this.player;
        const attacker = proj.fromPlayer ? this.player : this.bot;
        if (victim && this.resolveProjectileVsFighter(proj, victim, attacker)) {
          consumed = true;
        }
      } else if (!hitWall && proj.fromPlayer && !proj.passThroughUnits) {
        for (const en of this.enemies) {
          if (en.aiState === 'ko') continue;
          if (proj.hitIds?.has(en.id)) continue;
          if (Math.hypot(en.x - proj.x, en.y - proj.y) <= en.radius + proj.radius + 4) {
            const ang = Math.atan2(proj.vy, proj.vx);

            if (proj.isApocMissile) {
              consumed = true;
              this.detonateApocMissile(proj);
              break;
            }
            if (proj.tankId === '10000039' && proj.explosionRadius === 192) {
              consumed = true;
              this.detonateThorHammer(proj);
              break;
            }
            if (proj.isNarutoShuriken) {
              consumed = true;
              this.detonateNarutoShuriken(proj);
              break;
            }

            proj.hitIds?.add(en.id);

            let actualDmg = proj.damage;
            let narutoLifesteal = 0;
            if ((proj.isNarutoBasic || proj.isNarutoEnhanced) && this.player.heroId === 'naruto') {
              const flightDist = Math.hypot(proj.x - proj.startX, proj.y - proj.startY);
              const nineTails = this.player.narutoNineTailsTimer > 0;
              const vortexMarked = en.narutoEMarkTimer > 0;
              const basePow = proj.powerSnapshot ?? getPlayerPower(this.player);
              if (proj.isNarutoEnhanced) {
                actualDmg = computeNarutoEnhancedShotDamage(basePow, flightDist, nineTails, vortexMarked);
              } else {
                actualDmg = Math.max(1, Math.round(basePow * (nineTails ? 1.5 : 1) * (vortexMarked ? 1.5 : 1)));
              }
              if (nineTails) narutoLifesteal = 0.5;
              applyNarutoBasicHitPassive(this.player);
              const cloneRes = applyNarutoCloneStack(en);
              if (cloneRes.triggered) {
                actualDmg += cloneRes.trueDamage;
                this.spawnSpriteEffect('yingfenshenjiansu', en.x, en.y, 0, 1.05, false, false, '10000044');
                this.spawnSpriteEffect('slow01', en.x, en.y, 0, 0.88, false, false, '10000044');
                this.spawnBurst(en.x, en.y, 14, '#fb923c', 55, 210, 3.4, true);
                this.spawnFloatingText(en.x, en.y - 36, `ẢNH PHÂN THÂN +${cloneRes.trueDamage}`, '#fb923c', 1.1);
              }
            }
            if (proj.pelletBudget && proj.pelletCap !== undefined) {
              const used = proj.pelletBudget.get(en.id) ?? 0;
              const rem = Math.max(0, proj.pelletCap - used);
              actualDmg = Math.min(actualDmg, rem);
              proj.pelletBudget.set(en.id, used + actualDmg);
            }

            if (proj.explosionRadius && !proj.isApocMissile) {
              for (const other of this.enemies) {
                if (other.aiState === 'ko') continue;
                const d = Math.hypot(other.x - proj.x, other.y - proj.y);
                if (d <= proj.explosionRadius) {
                  const dmg = other === en ? actualDmg : Math.round(actualDmg * 0.65);
                  this.damageEnemy(other, dmg, ang, 240, false, true);
                }
              }
              this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
              this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
              this.sfx.playHit(true, this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE));
            } else {
              if (proj.slowDuration && proj.slowDuration > 0) {
                en.slowTimer = Math.max(en.slowTimer, proj.slowDuration);
                en.slowPct = Math.max(en.slowPct, proj.slowPct ?? 0.4);
              }
              if (proj.stunDuration && proj.stunDuration > 0) {
                en.stunTimer = Math.max(en.stunTimer, proj.stunDuration);
              }
              if (proj.knockbackDist && proj.knockbackDist > 0) {
                const dest = this.computeWorldSafeMoveDest(
                  en.x,
                  en.y,
                  Math.cos(ang),
                  Math.sin(ang),
                  proj.knockbackDist,
                  en.radius
                );
                en.x = dest.x;
                en.y = dest.y;
              }
              if (proj.appliesOniMark) {
                en.oniMarkTimer = 3.0;
              }
              if (proj.isZoroBasic && en.oniMarkTimer > 0 && this.player.heroId === 'zoro') {
                const heal = triggerZoroOniMarkHit(this.player);
                en.oniMarkTimer = 3.0;
                this.spawnSpriteEffect(
                  'skill_suolong01',
                  en.x,
                  en.y,
                  0,
                  0.72,
                  false,
                  false,
                  '10000077',
                  undefined,
                  proj.fromPlayer ? 'player' : 'bot',
                  1,
                  undefined,
                  false
                );
                const zCat = getTankCatalog('zoro');
                this.playSpatialClip(zCat?.sounds.basicImpact, 0.55, en);
                this.spawnFloatingText(this.player.x, this.player.y - 30, `+${heal} HP`, '#4ade80', 0.95);
              }
              if (proj.isPandaBasic && this.player.heroId === 'panda') {
                const heal = Math.max(2, Math.round(this.player.maxHp * 0.015));
                this.player.hp = Math.min(this.player.maxHp, this.player.hp + heal);
              }

              if (actualDmg > 0) {
                this.damageEnemy(
                  en,
                  actualDmg,
                  ang,
                  proj.knockbackDist ? 120 : 140,
                  false,
                  Boolean(proj.isSkill || proj.appliesThorPassive || proj.appliesOniMark || proj.appliesAmaterasu || proj.pierce),
                  {
                    appliesThorPassive: proj.appliesThorPassive,
                    appliesAmaterasu: proj.appliesAmaterasu,
                    amaterasuForm: proj.amaterasuForm,
                    amaterasuPower: proj.powerSnapshot,
                    lifesteal: narutoLifesteal > 0 ? narutoLifesteal : undefined,
                    trueDmgMissingPct: proj.trueDmgMissingPct,
                  }
                );
              }

              if (proj.impactAnim) {
                this.spawnSpriteEffect(
                  proj.impactAnim,
                  en.x,
                  en.y,
                  ang,
                  proj.impactAnimScale ?? 0.44,
                  false,
                  false,
                  proj.tankId,
                  undefined,
                  'player',
                  1,
                  undefined,
                  Boolean(proj.isSpherical)
                );
              }
              if (proj.tankId === '10000039') {
                this.spawnThorElectricBurst(en.x, en.y, proj.chainCount !== undefined ? 'medium' : 'light');
              }

              // Thor Q Chain Lightning bounce (up to 5 targets, -25% per bounce)
              if (proj.chainCount !== undefined && proj.chainMax !== undefined && proj.chainCount < proj.chainMax) {
                let nextTarget: Enemy | null = null;
                let bestD = Infinity;
                for (const cand of this.enemies) {
                  if (cand.aiState === 'ko' || proj.hitIds?.has(cand.id)) continue;
                  const d = Math.hypot(cand.x - en.x, cand.y - en.y);
                  if (d <= 336 && d < bestD) {
                    bestD = d;
                    nextTarget = cand;
                  }
                }
                if (nextTarget) {
                  this.spawnThorLightningArc(en.x, en.y, nextTarget.x, nextTarget.y);
                  this.sfx.playThorChainBounce(
                    (proj.fromPlayer ? 0.75 : 0.45) *
                      this.getSpatialAudioScale(en.x, en.y, SKILL_AUDIO_AUDIBLE_DISTANCE)
                  );
                  const nextAng = Math.atan2(nextTarget.y - en.y, nextTarget.x - en.x);
                  this.projectiles.push({
                    ...proj,
                    id: this.nextId++,
                    x: en.x,
                    y: en.y,
                    vx: Math.cos(nextAng) * proj.speed,
                    vy: Math.sin(nextAng) * proj.speed,
                    damage: Math.max(1, Math.round(proj.damage * 0.75)),
                    life: 1.0,
                    maxLife: 1.0,
                    homingTargetId: nextTarget.id,
                    chainCount: proj.chainCount + 1,
                    hitIds: new Set(proj.hitIds),
                    elapsed: 0,
                  });
                }
              }
            }

            if (!proj.pierce) {
              consumed = true;
              break;
            }
          }
        }
      } else if (!hitWall && !proj.fromPlayer) {
        const p = this.player;
        const parryPad = p.heroId === 'zoro' && p.parryTimer > 0 ? 48 : 0;
        const d = Math.hypot(p.x - proj.x, p.y - proj.y);
        if (d <= p.radius + proj.radius + parryPad) {
          consumed = true;
          this.damageFighter(p, null, proj.damage, proj.x, proj.y);
          // Panda E aura reflects energy back at nearby ranged attackers
          if (p.heroId === 'panda' && p.pandaAura) {
            const reflectDmg = Math.max(2, Math.round(getPlayerPower(p) * 0.5));
            const attacker = this.enemies.find(
              (e) => e.aiState !== 'ko' && e.kind === 'acolyte' && Math.hypot(e.x - p.x, e.y - p.y) <= 360
            );
            if (attacker) {
              this.damageEnemy(
                attacker,
                reflectDmg,
                Math.atan2(attacker.y - p.y, attacker.x - p.x),
                40,
                false,
                true
              );
            }
          }
        }
      }

      if (consumed) {
        this.spawnBurst(proj.x, proj.y, 12, proj.color, 60, 210, 3.2, true);
        if (isChopperSphereWave) {
          this.spawnSpriteEffect('skill_xiaolimao01', proj.x, proj.y, 0, 0.72, false, false, '10000029', undefined, 'player', 0.85);
          this.spawnSpriteEffect('normal_bullet_blow02', proj.x, proj.y, 0, 0.78, false, false, '10000029');
          this.spawnBurst(proj.x, proj.y, 16, '#f472b6', 60, 230, 3.8, true);
        }
      } else if (proj.life <= 0) {
        if (proj.targetX !== undefined && proj.targetY !== undefined) {
          proj.x = proj.targetX;
          proj.y = proj.targetY;
        }
        if (proj.isApocMissile) {
          this.detonateApocMissile(proj);
        } else if (proj.tankId === '10000039' && proj.explosionRadius === 192) {
          this.detonateThorHammer(proj);
        } else if (proj.isNarutoShuriken) {
          this.detonateNarutoShuriken(proj);
        } else if (proj.isDoraemonSpaceOrb) {
          this.detonateDoraemonSpaceOrb(proj);
        } else if (proj.isDoraemonPortalShot) {
          this.spawnDoraemonPortal(proj);
        } else if (isChopperSphereWave) {
          this.spawnSpriteEffect('skill_xiaolimao01', proj.x, proj.y, 0, 0.72, false, false, '10000029', undefined, 'player', 0.85);
          this.spawnSpriteEffect('normal_bullet_blow02', proj.x, proj.y, 0, 0.78, false, false, '10000029');
          this.spawnSpriteEffect('slow01', proj.x, proj.y, 0, 0.88, false, false, '10000029');
          this.spawnBurst(proj.x, proj.y, 16, '#f472b6', 60, 230, 3.8, true);
          this.spawnBurst(proj.x, proj.y, 10, '#34d399', 50, 190, 3.2, true);
        }
      } else {
        const bounds = this.getActiveWorldBounds();
        if (
          proj.x > bounds.minX &&
          proj.x < bounds.maxX &&
          proj.y > bounds.minY &&
          proj.y < bounds.maxY
        ) {
          survivors.push(proj);
        }
      }
    }
    this.projectiles = survivors;
  }

  private updateVFX(dt: number): void {
    for (const s of this.slashes) s.life -= dt;
    this.slashes = this.slashes.filter((s) => s.life > 0);

    for (const g of this.afterImages) g.alpha -= dt * 2.5;
    this.afterImages = this.afterImages.filter((g) => g.alpha > 0);

    const keepFx: SpriteEffect[] = [];
    for (const fx of this.spriteEffects) {
      if (fx.attachProjectileId !== undefined) {
        const linked = this.projectiles.find((pr) => pr.id === fx.attachProjectileId);
        if (!linked) continue;
        fx.x = linked.x;
        fx.y = linked.y;
      } else if (fx.attachToPlayer) {
        const ownerActor = fx.attachOwner === 'bot' ? this.bot : this.player;
        if (!ownerActor || ownerActor.hp <= 0) continue;
        if (fx.attachTag === 'zoroScatter' && ownerActor.scatterShots <= 0) continue;
        if (fx.attachTag === 'zoroParry' && ownerActor.parryTimer <= 0) continue;
        if (fx.attachTag === 'speedBoost' && ownerActor.speedBoostTimer <= 0) continue;
        if (fx.attachTag === 'chopperAura' && !ownerActor.chopperAura) continue;
        if (fx.attachTag === 'pandaShield' && (ownerActor.shield <= 0 || ownerActor.shieldSource !== 'pandaQ')) continue;
        if (fx.attachTag === 'pandaAura' && !ownerActor.pandaAura) continue;
        if (fx.attachTag === 'pandaRoll' && ownerActor.forcedMotion?.kind !== 'pandaRoll') continue;
        if (fx.attachTag === 'narutoNineTails') {
          if (ownerActor.narutoNineTailsTimer <= 0) continue;
          fx.angle = ownerActor.facingAngle;
          // Stream fiery 3D Kurama chakra embers backward into the 9 tails
          if (Math.random() < 0.72) {
            const spread = (Math.random() - 0.5) * 0.95;
            const tailAng = ownerActor.facingAngle + Math.PI + spread;
            const speed = 70 + Math.random() * 110;
            this.spawnParticle(
              ownerActor.x + Math.cos(tailAng) * (10 + Math.random() * 24),
              ownerActor.y + Math.sin(tailAng) * (10 + Math.random() * 24),
              Math.cos(tailAng) * speed,
              Math.sin(tailAng) * speed,
              Math.random() < 0.4 ? 4.0 : 3.0,
              Math.random() < 0.4 ? '#fef08a' : '#f97316',
              0.28,
              true,
              0.12
            );
          }
        }
        if (fx.attachTag === 'narutoQBuff' && (ownerActor.narutoShots <= 0 || ownerActor.narutoQBuffTimer <= 0)) continue;
        if (fx.attachTag === 'narutoDash' && ownerActor.forcedMotion?.kind !== 'narutoDash') continue;
        if (fx.attachTag === 'kakashiQBuff' && (ownerActor.kakashiQShots <= 0 || ownerActor.kakashiQBuffTimer <= 0)) continue;
        if (fx.attachTag === 'kakashiEmpower' && ownerActor.kakashiEmpowerTimer <= 0) continue;
        if (fx.attachTag === 'kakashiDash' && ownerActor.forcedMotion?.kind !== 'kakashiDash') continue;
        if (fx.attachTag === 'doraemonFlight' && ownerActor.doraemonFlightTimer <= 0) continue;
        if (fx.attachTag === 'luffyShield' && (ownerActor.shield <= 0 || ownerActor.shieldSource !== 'luffyR')) continue;
        if (fx.attachTag === 'sasukeSusanoo' && ownerActor.sasukeSusanooTimer <= 0) continue;
        if (fx.attachTag === 'sasukeCounter' && ownerActor.sasukeCounterStanceTimer <= 0) continue;
        fx.x = ownerActor.x;
        fx.y = ownerActor.y - (fx.attachTag === 'zoroScatter' ? ZORO_Q_VFX_Y_OFFSET : 0);
      }
      if (fx.attachZoneId !== undefined) {
        const linkedZone = this.zones.find((z) => z.id === fx.attachZoneId && z.life > 0);
        if (!linkedZone) continue;
      }
      const def = resolveTankAnim(fx.anim, fx.tankId);
      if (!def || def.frames.length === 0) continue;
      const duration = def.frames.length / def.fps;
      const qRingDuration =
        fx.attachTag === 'narutoQBuff'
          ? Math.min(def.frames.length, NARUTO_Q_RING_LOOP_FRAMES) / def.fps
          : undefined;
      if (advanceSpriteEffectLifetime(fx, dt, duration, qRingDuration)) {
        keepFx.push(fx);
      }
    }
    this.spriteEffects = keepFx;

    for (const ft of this.floatingTexts) {
      ft.y += ft.vy * dt;
      ft.vy *= Math.pow(0.15, dt);
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    for (const pt of this.particles) {
      if (!pt.active) continue;
      pt.life -= dt;
      if (pt.life <= 0) {
        pt.active = false;
        continue;
      }
      const dragFactor = Math.pow(pt.drag, dt);
      pt.vx *= dragFactor;
      pt.vy *= dragFactor;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
  }

  private updateCamera(dt: number): void {
    const lookAheadX = clamp((this.mouseWorldX - this.player.x) * 0.14, -95, 95);
    const lookAheadY = clamp((this.mouseWorldY - this.player.y) * 0.14, -65, 65);
    const bounds = this.getActiveWorldBounds();
    const padX = Math.min(this.viewW * 0.35, (bounds.maxX - bounds.minX) * 0.45);
    const padY = Math.min(this.viewH * 0.35, (bounds.maxY - bounds.minY) * 0.45);
    const targetX = clamp(this.player.x + lookAheadX, bounds.minX + padX, bounds.maxX - padX);
    const targetY = clamp(this.player.y + lookAheadY, bounds.minY + padY, bounds.maxY - padY);
    this.cameraX = lerp(this.cameraX, targetX, clamp(dt * 8.5, 0, 1));
    this.cameraY = lerp(this.cameraY, targetY, clamp(dt * 8.5, 0, 1));
  }

  private lastMeterHp = -1;
  private lastMeterGhost = -1;
  private lastMeterMana = -1;

  private updateDirectMeterRefs(): void {
    const refs = this.callbacks.onMeterRefs;
    if (!refs) return;
    const p = this.player;
    const hpR = clamp(p.hp / p.maxHp, 0, 1);
    const ghostR = clamp(p.ghostHp / p.maxHp, 0, 1);
    const manaR = clamp(p.mana / p.maxMana, 0, 1);

    if (Math.abs(hpR - this.lastMeterHp) > 0.002) {
      this.lastMeterHp = hpR;
      const hpEl = refs.hpFill();
      if (hpEl) hpEl.style.transform = `scaleX(${hpR})`;
    }
    if (Math.abs(ghostR - this.lastMeterGhost) > 0.002) {
      this.lastMeterGhost = ghostR;
      const ghostEl = refs.hpGhost();
      if (ghostEl) ghostEl.style.transform = `scaleX(${ghostR})`;
    }
    if (Math.abs(manaR - this.lastMeterMana) > 0.002) {
      this.lastMeterMana = manaR;
      const manaEl = refs.manaFill();
      if (manaEl) manaEl.style.transform = `scaleX(${manaR})`;
    }
  }

  private emitHud(force: boolean): void {
    const p = this.player;
    let nearbyChestLabel = '';
    for (const ch of this.chests) {
      if (!ch.opened && Math.hypot(p.x - ch.x, p.y - ch.y) <= 72) {
        nearbyChestLabel = `[${formatKeyCodeLabel(this.keyBindings.openChest)}] Mở Rương · ${ch.label}`;
        break;
      }
    }

    const botSnapshot =
      this.mode === 'pvp' && this.bot
        ? {
            heroId: this.bot.heroId,
            zoroSkin: this.bot.zoroSkin,
            hp: Math.round(this.bot.hp),
            maxHp: this.bot.maxHp,
            shield: Math.round(this.bot.shield),
            mana: Math.round(this.bot.mana),
            maxMana: this.bot.maxMana,
            stunned: this.bot.stunTimer > 0,
            rooted: this.bot.rootTimer > 0,
            silenced: this.bot.silenceTimer > 0,
            auraActive: Boolean(
              this.bot.chopperAura ||
                this.bot.pandaAura ||
                this.bot.narutoNineTailsTimer > 0 ||
                this.bot.kakashiEmpowerTimer > 0 ||
                this.bot.kakashiQShots > 0 ||
                this.bot.doraemonFlightTimer > 0 ||
                this.bot.doraemonPortalTimer > 0 ||
                this.bot.luffyChannelTimer > 0 ||
                this.bot.sasukeSusanooTimer > 0 ||
                this.bot.sasukeCounterStanceTimer > 0 ||
                this.bot.sasukeStealthTimer > 0 ||
                this.bot.sasukeWardCount > 0
            ),
            parryActive: this.bot.parryTimer > 0,
          }
        : null;

    const hud: HUDState = {
      phase: this.phase,
      mode: this.mode,
      heroId: p.heroId,
      zoroSkin: p.zoroSkin,
      botHeroId: this.selectedBotHero,
      bot: botSnapshot,
      hp: Math.round(p.hp),
      maxHp: p.maxHp,
      shield: Math.round(p.shield),
      stamina: Math.round(p.stamina),
      maxStamina: p.maxStamina,
      mana: Math.round(p.mana),
      maxMana: p.maxMana,
      swordLevel: p.swordLevel,
      wave: this.wave,
      maxWaves: MAX_WAVES,
      enemiesRemaining: this.mode === 'pvp' ? (this.bot && this.bot.hp > 0 ? 1 : 0) : this.enemies.filter((e) => e.aiState !== 'ko').length,
      kills: this.kills,
      chestsOpened: this.chests.filter((c) => c.opened).length,
      totalChests: this.chests.length,
      elapsedSeconds: Math.round(this.elapsedRunSeconds),
      muted: this.sfx.isMuted(),
      bannerText: this.bannerText,
      nearbyChestLabel,
      qCd: Number(p.qCd.toFixed(1)),
      qMaxCd: p.qMaxCd,
      qCharges: p.qCharges,
      qMaxCharges: p.qMaxCharges,
      qRechargeTimer: Number(p.qRechargeTimer.toFixed(1)),
      eCd: Number(p.eCd.toFixed(1)),
      eMaxCd: p.eMaxCd,
      eCharges: p.eCharges,
      eMaxCharges: p.eMaxCharges,
      eRechargeTimer: Number(p.eRechargeTimer.toFixed(1)),
      rCd: Number(p.rCd.toFixed(1)),
      rMaxCd: p.rMaxCd,
      rCharges: p.rCharges,
      rMaxCharges: p.rMaxCharges,
      rRechargeTimer: Number(p.rRechargeTimer.toFixed(1)),
      healCd: Number(p.healCd.toFixed(1)),
      healMaxCd: p.healMaxCd,
      flashCd: Number(p.flashCd.toFixed(1)),
      flashMaxCd: p.flashMaxCd,
      scatterShots: p.scatterShots,
      parryActive: p.parryTimer > 0,
      reflectCharges: p.reflectCharges,
      apocBurstReady: p.apocBurstReady,
      apocCastBurstCount: p.apocCastBurstCount,
      auraActive: Boolean(
        p.chopperAura ||
          p.pandaAura ||
          p.narutoNineTailsTimer > 0 ||
          p.kakashiEmpowerTimer > 0 ||
          p.kakashiQShots > 0 ||
          p.doraemonFlightTimer > 0 ||
          p.doraemonPortalTimer > 0 ||
          p.luffyChannelTimer > 0 ||
          p.sasukeSusanooTimer > 0 ||
          p.sasukeCounterStanceTimer > 0 ||
          p.sasukeStealthTimer > 0 ||
          p.sasukeWardCount > 0
      ),
      narutoShots: p.narutoShots,
      narutoNineTailsActive: p.narutoNineTailsTimer > 0,
      kakashiQShots: p.kakashiQShots,
      kakashiBorrowedHeroId: p.kakashiBorrowedHeroId,
      kakashiCopyReady:
        p.heroId === 'kakashi' &&
        (p.kakashiBorrowedHeroId !== null ||
          findKakashiCopyTarget(
            p,
            this.mode,
            this.mouseWorldX,
            this.mouseWorldY,
            this.mode === 'pvp' ? this.getOpponentFighter(p) : null,
            this.enemies
          ) !== null),
      kakashiEmpowerActive: p.kakashiEmpowerTimer > 0,
      kakashiStacks: p.kakashiPassiveStacks,
      kakashiKamuiActive: this.zones.some((z) => z.kind === 'kakashiKamui' && z.owner === 'player' && z.delay <= 0 && z.life > 0),
      doraemonFlightActive: p.doraemonFlightTimer > 0,
      doraemonPortalActive: p.doraemonPortalTimer > 0,
      luffyChanneling: p.luffyChannelTimer > 0,
      sasukeSusanooActive: p.sasukeSusanooTimer > 0,
      sasukeIndraReady: p.sasukeIndraReadyTimer > 0,
      sasukeCounterStanceActive: p.sasukeCounterStanceTimer > 0,
      sasukeCounterReady: p.sasukeCounterMarkTimer > 0,
      sasukeStealthActive: p.sasukeStealthTimer > 0,
      sasukeWards: p.sasukeWardCount,
      silenceActive: p.silenceTimer > 0,
      rootActive: p.rootTimer > 0,
    };

    const botSig = botSnapshot
      ? `${botSnapshot.heroId}|${botSnapshot.hp}|${botSnapshot.shield}|${botSnapshot.mana}|${botSnapshot.stunned}|${botSnapshot.rooted}|${botSnapshot.silenced}|${botSnapshot.auraActive}|${botSnapshot.parryActive}`
      : 'nobot';

    const sig = `${hud.phase}|${hud.mode}|${hud.heroId}|${hud.zoroSkin}|${hud.botHeroId}|${botSig}|${hud.hp}|${hud.shield}|${hud.mana}|${hud.swordLevel}|${hud.wave}|${hud.enemiesRemaining}|${hud.kills}|${hud.chestsOpened}|${hud.elapsedSeconds}|${hud.muted}|${hud.bannerText}|${hud.nearbyChestLabel}|${hud.qCd}|${hud.qCharges}|${hud.eCd}|${hud.eCharges}|${hud.rCd}|${hud.rCharges}|${hud.healCd}|${hud.flashCd}|${hud.scatterShots}|${hud.parryActive}|${hud.reflectCharges}|${hud.apocBurstReady}|${hud.apocCastBurstCount}|${hud.auraActive}|${hud.narutoShots}|${hud.narutoNineTailsActive}|${hud.kakashiQShots}|${hud.kakashiBorrowedHeroId}|${hud.kakashiCopyReady}|${hud.kakashiEmpowerActive}|${hud.kakashiStacks}|${hud.kakashiKamuiActive}|${hud.doraemonFlightActive}|${hud.doraemonPortalActive}|${hud.luffyChanneling}|${hud.sasukeSusanooActive}|${hud.sasukeIndraReady}|${hud.sasukeCounterStanceActive}|${hud.sasukeCounterReady}|${hud.sasukeStealthActive}|${hud.sasukeWards}|${hud.silenceActive}|${hud.rootActive}`;
    if (force || sig !== this.lastHudSignature) {
      this.lastHudSignature = sig;
      this.callbacks.onHudChange(hud);
    }
  }

  private renderFrame(): void {
    if (this.externalRenderActive) return;
    const shakeMag = this.shakeTrauma * this.shakeTrauma * 13;
    const shakeX = (Math.random() * 2 - 1) * shakeMag;
    const shakeY = (Math.random() * 2 - 1) * shakeMag;

    this.renderer.render(this.ctx, {
      time: this.simTime,
      cameraX: this.cameraX,
      cameraY: this.cameraY,
      shakeX,
      shakeY,
      viewW: this.viewW,
      viewH: this.viewH,
      world: this.world,
      player: this.player,
      bot: this.bot,
      enemies: this.enemies,
      chests: this.chests,
      projectiles: this.projectiles,
      slashes: this.slashes,
      afterImages: this.afterImages,
      spriteEffects: this.spriteEffects,
      zones: this.zones,
      particles: this.particles,
      floatingTexts: this.floatingTexts,
      mouseWorldX: this.mouseWorldX,
      mouseWorldY: this.mouseWorldY,
      isPlaying: this.phase === 'playing',
    });
  }

  // ============================================================================
  // 3D HD-2D Bridge API (Read-only Zero-GC Snapshot + External Aim & Colliders)
  // ============================================================================

  public setAimPoint(x2d: number, y2d: number): void {
    this.externalAimActive = true;
    this.externalAimX = x2d;
    this.externalAimY = y2d;
    this.mouseWorldX = x2d;
    this.mouseWorldY = y2d;
  }

  public clearAimPoint(): void {
    this.externalAimActive = false;
  }

  public setCameraYawOffset(yawRad: number): void {
    this.externalCamYaw = yawRad;
  }

  public setExternalRenderMode(active: boolean): void {
    this.externalRenderActive = active;
    if (!active) {
      this.externalAimActive = false;
      this.externalCamYaw = 0;
    }
  }

  public triggerExternalMouseButton(button: 0 | 2): void {
    if (this.phase !== 'playing') return;
    if (button === 0) {
      this.justPressed.add('MouseLeft');
    } else if (button === 2) {
      this.justPressed.add('MouseRight');
    }
  }

  private getActiveWorldBounds(): WorldBounds2D {
    return this.external3DConfig?.enabled ? this.external3DConfig.bounds : this.default2DBounds;
  }

  private computeWorldSafeMoveDest(
    startX: number,
    startY: number,
    dirX: number,
    dirY: number,
    maxDist: number,
    radius: number
  ): { x: number; y: number } {
    const cfg = this.external3DConfig;
    if (!cfg || !cfg.enabled) {
      return computeObstacleSafeDestination(
        startX,
        startY,
        dirX,
        dirY,
        maxDist,
        radius,
        this.world.obstacles
      );
    }
    return this.externalCircleGrid.computeSafeMoveDest(
      startX,
      startY,
      dirX,
      dirY,
      maxDist,
      radius,
      cfg.bounds
    );
  }

  private computeWorldBlinkDest(
    startX: number,
    startY: number,
    aimX: number,
    aimY: number,
    maxDist: number,
    radius: number
  ): { x: number; y: number } {
    const cfg = this.external3DConfig;
    if (!cfg || !cfg.enabled) {
      return computeBlinkDestination(
        startX,
        startY,
        aimX,
        aimY,
        maxDist,
        radius,
        this.world.obstacles,
        WORLD_WIDTH,
        WORLD_HEIGHT
      );
    }
    return this.externalCircleGrid.computeBlinkDest(
      startX,
      startY,
      aimX,
      aimY,
      maxDist,
      radius,
      cfg.bounds
    );
  }

  private segmentBlockedByWorld(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    pad: number
  ): boolean {
    const cfg = this.external3DConfig;
    if (!cfg || !cfg.enabled) {
      return segmentIntersectsObstacle(x1, y1, x2, y2, this.world.obstacles, pad);
    }
    return this.externalCircleGrid.segmentIntersectsCircles(x1, y1, x2, y2, pad);
  }

  public setExternal3DCollision(config: External3DCollisionConfig | null): void {
    this.external3DConfig = config && config.enabled ? config : null;
    if (this.external3DConfig) {
      this.world.obstacles = this.external3DConfig.obstacles;
      this.externalCircleGrid.rebuild(this.external3DConfig.circles);
      this.resolveEntityWorld(this.player, this.player.radius);
      if (this.bot) {
        this.resolveEntityWorld(this.bot, this.bot.radius);
      }
      for (const en of this.enemies) {
        if (en.aiState !== 'ko') {
          this.resolveEntityWorld(en, en.radius);
        }
      }
    } else if (this.base2DObstacles.length > 0) {
      this.world.obstacles = this.base2DObstacles;
      this.externalCircleGrid.rebuild([]);
    }
  }

  private resolveEntityWorld(pos: { x: number; y: number }, radius: number): void {
    const cfg = this.external3DConfig;
    if (!cfg || !cfg.enabled) {
      resolveCircleObstacles(pos, radius, this.world.obstacles, WORLD_WIDTH, WORLD_HEIGHT);
      return;
    }

    // O(1) spatial-hash multi-pass resolution against 3D colliders; water is walkable!
    this.externalCircleGrid.resolveCircle(pos, radius, cfg.bounds, 2);
  }

  private fillActorSnapshot(src: Player, dst: ActorSnapshot, isBot: boolean): void {
    const useTankTimer = isTankSpriteHero(src.heroId);
    const attackRem = useTankTimer
      ? Math.max(src.spriteAttackTimer ?? 0, src.attackTimer)
      : src.attackTimer;

    let peak = isBot ? this.botAttackPeak : this.playerAttackPeak;
    if (attackRem <= 0) {
      peak = 0;
    } else if (attackRem > peak) {
      peak = attackRem;
    }
    if (isBot) {
      this.botAttackPeak = peak;
    } else {
      this.playerAttackPeak = peak;
    }

    const attackDuration = peak > 0 ? peak : useTankTimer ? getTankSpriteAttackDuration(src.heroId) || 0.24 : 0.24;
    const attackProgress =
      attackRem > 0 && attackDuration > 0
        ? clamp(1 - attackRem / attackDuration, 0, 1)
        : 0;

    let animState: SnapshotAnimState = 'idle';
    if (src.hp <= 0) {
      animState = 'ko';
    } else if (attackRem > 0) {
      animState = 'attack';
    } else if (src.stunTimer > 0 && src.hitFlashTimer > 0) {
      animState = 'hit';
    } else if (src.isMoving) {
      animState = 'running';
    }

    dst.id = src.id;
    dst.isBot = isBot;
    dst.heroId = src.heroId;
    dst.tankId = src.tankId;
    dst.zoroSkin = src.zoroSkin;
    dst.x = src.x;
    dst.y = src.y;
    dst.vx = src.vx;
    dst.vy = src.vy;
    dst.radius = src.radius;
    dst.hp = src.hp;
    dst.maxHp = src.maxHp;
    dst.shield = src.shield;
    dst.facingAngle = src.facingAngle;
    dst.aimAngle = src.facingAngle;
    dst.walkDist = src.walkDist;
    dst.moveAnimTime = src.moveAnimTime;
    dst.isMoving = src.isMoving;
    dst.animState = animState;
    dst.attackProgress = attackProgress;
    dst.attackTimer = attackRem;
    dst.attackDuration = attackDuration;
    dst.flashTimer = src.hitFlashTimer;
    dst.dashTimer = src.dashTimer;
    dst.stunTimer = src.stunTimer;
    dst.rootTimer = src.rootTimer;
    dst.silenceTimer = src.silenceTimer;
    dst.iframeTimer = Math.max(0, src.iframeTimer);
    dst.parryActive = src.parryTimer > 0;
    dst.auraActive = Boolean(
      src.chopperAura ||
        src.pandaAura ||
        src.narutoNineTailsTimer > 0 ||
        src.kakashiEmpowerTimer > 0 ||
        src.kakashiQShots > 0 ||
        src.doraemonFlightTimer > 0 ||
        src.doraemonPortalTimer > 0 ||
        src.luffyChannelTimer > 0 ||
        src.sasukeSusanooTimer > 0 ||
        src.sasukeCounterStanceTimer > 0 ||
        src.sasukeStealthTimer > 0 ||
        src.sasukeWardCount > 0
    );
    dst.doraemonFlightActive = src.doraemonFlightTimer > 0;
    dst.doraemonPortalActive = src.doraemonPortalTimer > 0;
    dst.luffyChanneling = src.luffyChannelTimer > 0;
    dst.sasukeSusanooActive = src.sasukeSusanooTimer > 0;
    dst.sasukeStealthActive = src.sasukeStealthTimer > 0;
    dst.sasukeCounterStanceActive = src.sasukeCounterStanceTimer > 0;
    dst.sasukeWards = src.sasukeWardCount;
    dst.sasukeCounterTargetId = src.sasukeCounterTargetId;
    dst.sasukeCounterMarkTimer = src.sasukeCounterMarkTimer;
    dst.sasukeEMarkTimer = src.sasukeEMarkTimer;
    dst.amaterasuTimer = src.amaterasuTimer;
    dst.kakashiStealthActive = src.heroId === 'kakashi' && src.kakashiStealthTimer > 0;
    dst.kakashiVanishActive = src.heroId === 'kakashi' && src.kakashiVanishTimer > 0;
    dst.kakashiStasisActive = src.hp > 0 && this.isUnitInKamuiStasis(src.x, src.y);
    dst.squashX = src.squashX;
    dst.squashY = src.squashY;
    dst.swordLevel = src.swordLevel;
  }

  public getSnapshot(): Readonly<GameWorldSnapshot> {
    const snap = this._snapshot;
    snap.simTime = this.simTime;
    snap.phase = this.phase;
    snap.mode = this.mode;
    snap.wave = this.wave;
    snap.cameraX = this.cameraX;
    snap.cameraY = this.cameraY;
    snap.shakeTrauma = this.shakeTrauma;
    snap.mouseWorldX = this.mouseWorldX;
    snap.mouseWorldY = this.mouseWorldY;

    this.fillActorSnapshot(this.player, this.snapshotPlayerObj, false);
    if (this.bot) {
      this.fillActorSnapshot(this.bot, this.snapshotBotObj, true);
      snap.bot = this.snapshotBotObj;
    } else {
      snap.bot = null;
    }

    // Enemies (reused pool)
    this.snapshotEnemiesOut.length = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const en = this.enemies[i];
      let dst = this.snapshotEnemyPool[i];
      if (!dst) {
        dst = {
          id: 0,
          kind: 'slime',
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          radius: 16,
          hp: 0,
          maxHp: 1,
          aimAngle: 0,
          walkDist: 0,
          animState: 'idle',
          attackProgress: 0,
          flashTimer: 0,
          koTimer: 0,
          squashX: 1,
          squashY: 1,
          stunTimer: 0,
          rootTimer: 0,
          silenceTimer: 0,
          amaterasuTimer: 0,
          sasukeEMarkTimer: 0,
          stasisActive: false,
        };
        this.snapshotEnemyPool[i] = dst;
      }
      let eAnim: SnapshotAnimState = 'idle';
      let eProg = 0;
      if (en.aiState === 'ko') {
        eAnim = 'ko';
      } else if (en.aiState === 'attack' || en.aiState === 'windup') {
        eAnim = 'attack';
        eProg = clamp(1 - en.stateTimer / 0.45, 0, 1);
      } else if (en.hitFlashTimer > 0 && en.stunTimer > 0) {
        eAnim = 'hit';
      } else if (Math.hypot(en.vx, en.vy) > 4) {
        eAnim = 'running';
      }
      dst.id = en.id;
      dst.kind = en.kind;
      dst.x = en.x;
      dst.y = en.y;
      dst.vx = en.vx;
      dst.vy = en.vy;
      dst.radius = en.radius;
      dst.hp = en.hp;
      dst.maxHp = en.maxHp;
      dst.aimAngle = en.aimAngle;
      dst.walkDist = en.walkDist;
      dst.animState = eAnim;
      dst.attackProgress = eProg;
      dst.flashTimer = en.hitFlashTimer;
      dst.koTimer = en.koTimer;
      dst.squashX = en.squashX;
      dst.squashY = en.squashY;
      dst.stunTimer = en.stunTimer;
      dst.rootTimer = en.rootTimer;
      dst.silenceTimer = en.silenceTimer;
      dst.amaterasuTimer = en.amaterasuTimer;
      dst.sasukeEMarkTimer = en.sasukeEMarkTimer;
      dst.stasisActive = en.aiState !== 'ko' && this.isUnitInKamuiStasis(en.x, en.y);
      this.snapshotEnemiesOut.push(dst);
    }

    // Projectiles (reused pool)
    this.snapshotProjsOut.length = 0;
    for (let i = 0; i < this.projectiles.length; i++) {
      const pr = this.projectiles[i];
      let dst = this.snapshotProjPool[i];
      if (!dst) {
        dst = {
          id: 0,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          radius: 6,
          fromPlayer: true,
          color: '#ffffff',
          coreColor: '#ffffff',
          elapsed: 0,
          life: 0,
          maxLife: 1,
          isApocMissile: false,
          isPandaBasic: false,
          isZoroBasic: false,
          hasTrueDmgMissingPct: false,
          zoroSkin: undefined,
          tankId: undefined,
          bulletUrl: undefined,
          bulletCols: undefined,
          bulletFrameWidth: undefined,
          bulletFrameHeight: undefined,
          bulletFps: undefined,
          bulletRenderWidth: undefined,
          bulletRenderHeight: undefined,
          isSpherical: false,
        };
        this.snapshotProjPool[i] = dst;
      }
      dst.id = pr.id;
      dst.x = pr.x;
      dst.y = pr.y;
      dst.vx = pr.vx;
      dst.vy = pr.vy;
      dst.radius = pr.radius;
      dst.fromPlayer = pr.fromPlayer;
      dst.color = pr.color;
      dst.coreColor = pr.coreColor;
      dst.elapsed = pr.elapsed;
      dst.life = pr.life;
      dst.maxLife = pr.maxLife;
      dst.isApocMissile = Boolean(pr.isApocMissile);
      dst.isPandaBasic = Boolean(pr.isPandaBasic);
      dst.isZoroBasic = Boolean(pr.isZoroBasic);
      dst.hasTrueDmgMissingPct = Boolean(pr.trueDmgMissingPct && pr.trueDmgMissingPct > 0);
      dst.zoroSkin = pr.zoroSkin;
      dst.tankId = pr.tankId;
      dst.bulletUrl = pr.bulletUrl;
      dst.bulletCols = pr.bulletCols;
      dst.bulletFrameWidth = pr.bulletFrameWidth;
      dst.bulletFrameHeight = pr.bulletFrameHeight;
      dst.bulletFps = pr.bulletFps;
      dst.bulletRenderWidth = pr.bulletRenderWidth;
      dst.bulletRenderHeight = pr.bulletRenderHeight;
      dst.isSpherical = Boolean(pr.isSpherical);
      this.snapshotProjsOut.push(dst);
    }

    // Slashes (reused pool)
    this.snapshotSlashesOut.length = 0;
    for (let i = 0; i < this.slashes.length; i++) {
      const sl = this.slashes[i];
      let dst = this.snapshotSlashPool[i];
      if (!dst) {
        dst = {
          x: 0,
          y: 0,
          angle: 0,
          arc: 0,
          radius: 0,
          comboStep: 0,
          life: 0,
          maxLife: 1,
          swordLevel: 1,
          color: undefined,
        };
        this.snapshotSlashPool[i] = dst;
      }
      dst.x = sl.x;
      dst.y = sl.y;
      dst.angle = sl.angle;
      dst.arc = sl.arc;
      dst.radius = sl.radius;
      dst.comboStep = sl.comboStep;
      dst.life = sl.life;
      dst.maxLife = sl.maxLife;
      dst.swordLevel = sl.swordLevel;
      dst.color = sl.color;
      this.snapshotSlashesOut.push(dst);
    }

    // AfterImages (reused pool)
    this.snapshotAftersOut.length = 0;
    for (let i = 0; i < this.afterImages.length; i++) {
      const af = this.afterImages[i];
      let dst = this.snapshotAfterPool[i];
      if (!dst) {
        dst = { x: 0, y: 0, facingAngle: 0, alpha: 0, tint: '#3bf0e4' };
        this.snapshotAfterPool[i] = dst;
      }
      dst.x = af.x;
      dst.y = af.y;
      dst.facingAngle = af.facingAngle;
      dst.alpha = af.alpha;
      dst.tint = af.tint;
      this.snapshotAftersOut.push(dst);
    }

    // SpriteEffects (reused pool)
    this.snapshotSfxsOut.length = 0;
    for (let i = 0; i < this.spriteEffects.length; i++) {
      const fx = this.spriteEffects[i];
      let dst = this.snapshotSfxPool[i];
      if (!dst) {
        dst = {
          id: 0,
          anim: '',
          tankId: undefined,
          x: 0,
          y: 0,
          angle: 0,
          scale: 1,
          elapsed: 0,
          loop: false,
          isSpherical: false,
        };
        this.snapshotSfxPool[i] = dst;
      }
      dst.id = fx.id;
      dst.anim = fx.anim;
      dst.tankId = fx.tankId;
      dst.x = fx.x;
      dst.y = fx.y;
      dst.angle = fx.angle;
      dst.scale = fx.scale;
      dst.elapsed = fx.elapsed;
      dst.loop = Boolean(fx.loop);
      dst.isSpherical = Boolean(fx.isSpherical);
      this.snapshotSfxsOut.push(dst);
    }

    // Zones (reused pool)
    this.snapshotZonesOut.length = 0;
    for (let i = 0; i < this.zones.length; i++) {
      const zn = this.zones[i];
      let dst = this.snapshotZonePool[i];
      if (!dst) {
        dst = {
          id: 0,
          kind: 'thorField',
          x: 0,
          y: 0,
          radius: 0,
          delay: 0,
          life: 0,
          maxLife: 1,
          detonated: false,
        };
        this.snapshotZonePool[i] = dst;
      }
      dst.id = zn.id;
      dst.kind = zn.kind;
      dst.x = zn.x;
      dst.y = zn.y;
      dst.facingAngle = zn.facingAngle;
      dst.radius = zn.radius;
      dst.delay = zn.delay;
      dst.life = zn.life;
      dst.maxLife = zn.maxLife;
      dst.detonated = zn.detonated;
      this.snapshotZonesOut.push(dst);
    }

    // Chests (reused pool)
    this.snapshotChestsOut.length = 0;
    for (let i = 0; i < this.chests.length; i++) {
      const ch = this.chests[i];
      let dst = this.snapshotChestPool[i];
      if (!dst) {
        dst = { id: '', x: 0, y: 0, opened: false, openAnim: 0, reward: 'heal' };
        this.snapshotChestPool[i] = dst;
      }
      dst.id = ch.id;
      dst.x = ch.x;
      dst.y = ch.y;
      dst.opened = ch.opened;
      dst.openAnim = ch.openAnim;
      dst.reward = ch.reward;
      this.snapshotChestsOut.push(dst);
    }

    // Active Particles (reused pool)
    this.snapshotParticlesOut.length = 0;
    let pOutIdx = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      let dst = this.snapshotParticlePool[pOutIdx];
      if (!dst) {
        dst = {
          x: 0,
          y: 0,
          size: 2,
          color: '#ffffff',
          alpha: 1,
          life: 0,
          maxLife: 1,
          glow: true,
        };
        this.snapshotParticlePool[pOutIdx] = dst;
      }
      dst.x = pt.x;
      dst.y = pt.y;
      dst.size = pt.size;
      dst.color = pt.color;
      dst.alpha = pt.alpha;
      dst.life = pt.life;
      dst.maxLife = pt.maxLife;
      dst.glow = pt.glow;
      this.snapshotParticlesOut.push(dst);
      pOutIdx++;
    }

    // FloatingTexts (reused pool)
    this.snapshotFloatsOut.length = 0;
    for (let i = 0; i < this.floatingTexts.length; i++) {
      const ft = this.floatingTexts[i];
      let dst = this.snapshotFloatPool[i];
      if (!dst) {
        dst = { x: 0, y: 0, text: '', color: '#ffffff', scale: 1, life: 0, maxLife: 1 };
        this.snapshotFloatPool[i] = dst;
      }
      dst.x = ft.x;
      dst.y = ft.y;
      dst.text = ft.text;
      dst.color = ft.color;
      dst.scale = ft.scale;
      dst.life = ft.life;
      dst.maxLife = ft.maxLife;
      this.snapshotFloatsOut.push(dst);
    }

    return snap;
  }
}
