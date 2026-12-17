import type { HeroId, TankId } from '../catalog/tanks/catalog';
import type { ZoroSkinId } from '../catalog/zoroCatalog';

export type { HeroId, TankId, ZoroSkinId };
export type GamePhase = 'title' | 'playing' | 'paused' | 'victory' | 'gameover';
export type GameMode = 'pve' | 'pvp';

export type EnemyKind = 'slime' | 'skeleton' | 'acolyte';
export type EnemyAIState = 'patrol' | 'chase' | 'windup' | 'attack' | 'recover' | 'ko';
export type ChestReward = 'heal' | 'sword';

export interface Vec2 {
  x: number;
  y: number;
}

export interface Obstacle {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'pillar' | 'wall' | 'tree' | 'obelisk';
}

export interface WaterPool {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
}

export interface Brazier {
  x: number;
  y: number;
  radius: number;
  phase: number;
}

export interface GrassTuft {
  x: number;
  y: number;
  blades: number;
  height: number;
  phase: number;
  tint: number;
}

export interface Firefly {
  x: number;
  y: number;
  baseX: number;
  baseY: number;
  phase: number;
  speed: number;
  color: string;
}

export interface Chest {
  id: string;
  x: number;
  y: number;
  opened: boolean;
  openAnim: number;
  reward: ChestReward;
  label: string;
}

export interface AfterImage {
  x: number;
  y: number;
  facingAngle: number;
  alpha: number;
  tint: string;
}

export interface SlashEffect {
  x: number;
  y: number;
  angle: number;
  arc: number;
  radius: number;
  comboStep: number;
  life: number;
  maxLife: number;
  swordLevel: number;
  color?: string;
}

export interface SpriteEffect {
  id: number;
  anim: string;
  tankId?: TankId;
  x: number;
  y: number;
  angle: number;
  scale: number;
  elapsed: number;
  playbackRate?: number;
  loop?: boolean;
  attachToPlayer?: boolean;
  attachOwner?: 'player' | 'bot';
  attachTag?: string;
  attachProjectileId?: number;
  attachZoneId?: number;
  maxDuration?: number;
  isSpherical?: boolean;
}

export interface ZoneEffect {
  id: number;
  kind:
    | 'thorField'
    | 'thorStrikeCue'
    | 'chopperAura'
    | 'narutoVortex'
    | 'kakashiKamui'
    | 'kakashiWood'
    | 'doraemonTrap'
    | 'doraemonSpaceCue'
    | 'doraemonPortal'
    | 'sasukeSusanooRing'
    | 'sasukeIndraCue'
    | 'sasukeDecoy';
  owner?: 'player' | 'bot';
  x: number;
  y: number;
  facingAngle?: number;
  radius: number;
  delay: number;
  life: number;
  maxLife: number;
  detonated: boolean;
  damage: number;
  power: number;
  tickTimer: number;
  ticksLeft: number;
}

export interface DelayedEvent {
  id: number;
  remaining: number;
  owner?: 'player' | 'bot';
  kind: 'apocBurstShot' | 'kakashiThunder' | 'luffyGatlingWave';
  dirX: number;
  dirY: number;
  power: number;
}

export interface ForcedMotion {
  vx: number;
  vy: number;
  remaining: number;
  kind: 'pandaRoll' | 'narutoDash' | 'narutoRetreat' | 'kakashiDash' | 'luffyPush' | 'sasukeDash';
  power: number;
  hitIds: Set<number>;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  speed: number;
  radius: number;
  damage: number;
  powerSnapshot?: number;
  fromPlayer: boolean;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
  pierce?: boolean;
  hitIds?: Set<number>;
  throughWalls?: boolean;
  stopOnWalls?: boolean;
  slowDuration?: number;
  slowPct?: number;
  stunDuration?: number;
  knockbackDist?: number;
  explosionRadius?: number;
  targetX?: number;
  targetY?: number;
  passThroughUnits?: boolean;
  appliesOniMark?: boolean;
  appliesThorPassive?: boolean;
  trueDmgMissingPct?: number;
  homingTargetId?: number;
  chainCount?: number;
  chainMax?: number;
  pelletBudget?: Map<number, number>;
  pelletCap?: number;
  isApocMissile?: boolean;
  isPandaBasic?: boolean;
  isZoroBasic?: boolean;
  isNarutoBasic?: boolean;
  isNarutoEnhanced?: boolean;
  isNarutoShuriken?: boolean;
  isKakashiQShot?: boolean;
  isKakashiThirdQShot?: boolean;
  isDoraemonSpaceOrb?: boolean;
  isDoraemonPortalShot?: boolean;
  doraemonCueZoneId?: number;
  appliesAmaterasu?: boolean;
  amaterasuForm?: boolean;
  isBasicAttack?: boolean;
  isSkill?: boolean;
  zoroSkin?: ZoroSkinId;
  tankId?: TankId;
  bulletUrl?: string;
  bulletCols?: number;
  bulletFrameWidth?: number;
  bulletFrameHeight?: number;
  bulletFps?: number;
  bulletRenderWidth?: number;
  bulletRenderHeight?: number;
  impactAnim?: string;
  impactAnimScale?: number;
  isSpherical?: boolean;
  elapsed: number;
}

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  drag: number;
  glow: boolean;
}

export interface Player {
  id: number;
  isBot?: boolean;
  team?: 'player' | 'bot';
  heroId: HeroId;
  tankId?: TankId;
  zoroSkin: ZoroSkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  ghostHp: number;
  shield: number;
  shieldTimer: number;
  shieldSource?: 'chopperPassive' | 'pandaQ' | 'luffyR';
  chopperShieldReturnTimer: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  swordLevel: number;
  baseDamage: number;
  facingAngle: number;
  walkDist: number;
  moveAnimTime: number;
  isMoving: boolean;
  squashX: number;
  squashY: number;
  dashTimer: number;
  dashCooldown: number;
  dashDirX: number;
  dashDirY: number;
  dashSealedTimer: number;
  iframeTimer: number;
  hitFlashTimer: number;
  attackTimer: number;
  spriteAttackTimer?: number;
  attackCooldown: number;
  comboStep: number;
  comboResetTimer: number;
  skillCooldown: number;
  attackBuffered: boolean;
  attackBufferTimer: number;
  dashBuffered: boolean;
  dashBufferTimer: number;
  afterImageTick: number;

  // Q / E / R cooldowns & multi-charges
  qCd: number;
  qMaxCd: number;
  qCharges: number;
  qMaxCharges: number;
  qRechargeTimer: number;
  qRechargeInterval: number;
  eCd: number;
  eMaxCd: number;
  eCharges: number;
  eMaxCharges: number;
  eRechargeTimer: number;
  eRechargeInterval: number;
  rCd: number;
  rMaxCd: number;
  rCharges: number;
  rMaxCharges: number;
  rRechargeTimer: number;
  rRechargeInterval: number;

  // Summoner spells (Heal & Flash)
  healCd: number;
  healMaxCd: number;
  flashCd: number;
  flashMaxCd: number;

  windupTimer: number;
  windupSlot: 'q' | 'e' | 'r' | null;
  windupAimX: number;
  windupAimY: number;
  windupTargetId?: number;
  speedBoostTimer: number;
  speedBoostPct: number;
  damageReduction: number;
  damageReductionTimer: number;
  forcedMotion: ForcedMotion | null;

  // Zoro
  scatterShots: number;
  parryTimer: number;
  reflectCharges: number;
  reflectWindowTimer: number;

  // Apocalypse
  apocReloadTimer: number;
  apocBurstReady: boolean;
  apocCastBurstCount: number;
  apocAspdBoostTimer: number;
  apocPassiveCd: number;
  apocHealTicks: number;
  apocHealTickTimer: number;

  // Chopper & Panda auras
  chopperAura: { remaining: number; tickTimer: number; power: number } | null;
  pandaAura: { remaining: number; tickTimer: number; power: number } | null;

  // Naruto
  narutoShots: number;
  narutoQBuffTimer: number;
  narutoNineTailsTimer: number;
  narutoEnergyTimer: number;
  narutoEMarkTimer: number;
  narutoCloneStacks: number;
  narutoCloneMarkTimer: number;

  // Kakashi
  kakashiQShots: number;
  kakashiQBuffTimer: number;
  kakashiBorrowedHeroId: HeroId | null;
  kakashiEmpowerTimer: number;
  kakashiVanishTimer: number;
  kakashiPassiveStacks: number;
  kakashiPassiveTimer: number;
  kakashiSubCd: number;
  kakashiStealthTimer: number;
  kakashiEnergyTimer: number;

  // Doraemon
  doraemonFlightTimer: number;
  doraemonPassiveCd: number;
  doraemonPortalTimer: number;
  doraemonTrapHealCd: number;
  doraemonTrapTickCd: number;
  doraemonEMarkTimer: number;
  doraemonSpaceMarkTimer: number;

  // Luffy
  luffyPassiveCd: number;
  luffyChannelTimer: number;
  luffyChannelAngle: number;

  // Sasuke
  sasukeSusanooTimer: number;
  sasukeIndraReadyTimer: number;
  sasukeCounterStanceTimer: number;
  sasukeCounterMarkTimer: number;
  sasukeCounterTargetId: number;
  sasukeStealthTimer: number;
  sasukeWardCount: number;
  sasukeWardTimer: number;
  sasukeEnergyTimer: number;
  sasukeEMarkTimer: number;
  amaterasuTimer: number;
  amaterasuTickTimer: number;
  amaterasuSpreadTimer: number;
  amaterasuChainEnd: number;
  amaterasuPower: number;
  amaterasuOwner?: 'player' | 'bot';
  amaterasuForm: boolean;

  // PvP debuffs & marks
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  slowTimer: number;
  slowPct: number;
  oniMarkTimer: number;
  thorMarkStacks: number;
  thorMarkTimer: number;
  thorMarkImmunityTimer: number;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number;
  aggroRange: number;
  attackRange: number;
  homeX: number;
  homeY: number;
  patrolAngle: number;
  patrolTimer: number;
  aiState: EnemyAIState;
  stateTimer: number;
  aimAngle: number;
  hitFlashTimer: number;
  koTimer: number;
  squashX: number;
  squashY: number;
  walkDist: number;
  didDealAttackDamage: boolean;
  stunTimer: number;
  rootTimer: number;
  silenceTimer: number;
  slowTimer: number;
  slowPct: number;
  oniMarkTimer: number;
  thorMarkStacks: number;
  thorMarkTimer: number;
  thorMarkImmunityTimer: number;
  narutoEMarkTimer: number;
  narutoCloneStacks: number;
  narutoCloneMarkTimer: number;
  doraemonTrapTickCd: number;
  doraemonEMarkTimer: number;
  doraemonSpaceMarkTimer: number;
  amaterasuTimer: number;
  amaterasuTickTimer: number;
  amaterasuSpreadTimer: number;
  amaterasuChainEnd: number;
  amaterasuPower: number;
  amaterasuForm: boolean;
  sasukeEMarkTimer: number;
  luffyPushVx: number;
  luffyPushVy: number;
  luffyPushRemaining: number;
}

export interface BotHudSnapshot {
  heroId: HeroId;
  zoroSkin: ZoroSkinId;
  hp: number;
  maxHp: number;
  shield: number;
  mana: number;
  maxMana: number;
  stunned: boolean;
  rooted: boolean;
  silenced: boolean;
  auraActive: boolean;
  parryActive: boolean;
  sasukeSusanoo?: boolean;
  sasukeWards?: number;
}

export interface HUDState {
  phase: GamePhase;
  mode: GameMode;
  heroId: HeroId;
  zoroSkin: ZoroSkinId;
  botHeroId: HeroId;
  bot: BotHudSnapshot | null;
  hp: number;
  maxHp: number;
  shield: number;
  stamina: number;
  maxStamina: number;
  mana: number;
  maxMana: number;
  swordLevel: number;
  wave: number;
  maxWaves: number;
  enemiesRemaining: number;
  kills: number;
  chestsOpened: number;
  totalChests: number;
  elapsedSeconds: number;
  muted: boolean;
  bannerText: string;
  nearbyChestLabel: string;
  qCd: number;
  qMaxCd: number;
  qCharges: number;
  qMaxCharges: number;
  qRechargeTimer: number;
  eCd: number;
  eMaxCd: number;
  eCharges: number;
  eMaxCharges: number;
  eRechargeTimer: number;
  rCd: number;
  rMaxCd: number;
  rCharges: number;
  rMaxCharges: number;
  rRechargeTimer: number;
  healCd: number;
  healMaxCd: number;
  flashCd: number;
  flashMaxCd: number;
  scatterShots: number;
  parryActive: boolean;
  reflectCharges: number;
  apocBurstReady: boolean;
  apocCastBurstCount: number;
  auraActive: boolean;
  narutoShots: number;
  narutoNineTailsActive: boolean;
  kakashiQShots: number;
  kakashiBorrowedHeroId: HeroId | null;
  kakashiCopyReady: boolean;
  kakashiEmpowerActive: boolean;
  kakashiStacks: number;
  kakashiKamuiActive: boolean;
  doraemonFlightActive: boolean;
  doraemonPortalActive: boolean;
  luffyChanneling: boolean;
  sasukeSusanooActive: boolean;
  sasukeIndraReady: boolean;
  sasukeCounterStanceActive: boolean;
  sasukeCounterReady: boolean;
  sasukeStealthActive: boolean;
  sasukeWards: number;
  silenceActive: boolean;
  rootActive: boolean;
}

export interface WorldData {
  width: number;
  height: number;
  obstacles: Obstacle[];
  waterPools: WaterPool[];
  braziers: Brazier[];
  grass: GrassTuft[];
  fireflies: Firefly[];
  flagstones: { x: number; y: number; w: number; h: number; shade: number }[];
}
