import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {
  ActorSnapshot,
  EnemySnapshot,
  External3DCircle,
  External3DCollisionConfig,
  GameEngine,
  GameWorldSnapshot,
} from '../game/engine';
import type { Obstacle } from '../game/types';
import { resolveTankAnim } from '../catalog/tanks/catalog';
import { ZORO_SKINS } from '../catalog/zoroCatalog';
import {
  ARENA_BOUNDS,
  CHUNK_SIZE,
  CHUNKS_PER_ROW,
  TOTAL_CHUNKS,
  VIEW_RADIUS,
  chunkCoordToBounds,
  evaluateChunkGrid,
  isChunkOverlappingBounds,
  resolveViewRadiusForDistance,
  worldToChunkCoord,
  worldToChunkKey,
  type ChunkBounds,
  type ChunkCoord,
  type ChunkLodLevel,
} from './chunkGrid';
import {
  applyFoliageWindToMaterial,
  resolveFoliageWindKind,
  type FoliageWindUniforms,
} from './foliageWind';
import {
  NARUTO_Q_RING_LOOP_FRAMES,
  resolveNineTailsPlacement,
  type NineTailsPlacementOut,
} from './narutoVfx';
import {
  angleToDir8,
  DIRS_8,
  setPlaneSubRectUV,
  SpriteAssetBank,
  type Dir8,
  type SpriteAnimKey,
} from './spriteLoader';

/**
 * ============================================================================
 * ÁNH XẠ TOẠ ĐỘ 2D (engine.ts) <-> 3D (Three.js HD-2D World)
 * ============================================================================
 * - 2D Engine World: 1800 x 1300 px, tâm sân thánh địa (dais) tại (900, 700),
 *   bán kính dais 2D = 92 px.
 * - 3D World (`terrain.glb` + `sanctum_structures.glb`): 360 x 360 m, tâm tại (0, 0),
 *   daisRadius = 6.6 m.
 * - Tỉ lệ k = 14 (92 / 6.6 ≈ 13.94, chốt k = 14):
 *     x3D = (x2D - 900) / 14
 *     z3D = (y2D - 700) / 14
 *     y3D = groundHeightAt(x3D, z3D)
 *   Nghịch đảo (aim raycast 3D -> 2D):
 *     x2D = x3D * 14 + 900
 *     y2D = z3D * 14 + 700
 * - Quy ước trục hướng (KHÔNG đảo Z, KHÔNG lật scale.x):
 *     +X = Đông (east, angle = 0)
 *     +Z = Nam  (south, angle = +PI / 2)
 *     -Z = Bắc  (north, angle = -PI / 2)
 *     -X = Tây  (west,  angle = +-PI)
 * ============================================================================
 */
export const WORLD_BASE = '/';
export const WORLD_SCALE_K = 14;
export const WORLD_CENTER_2D_X = 900;
export const WORLD_CENTER_2D_Y = 700;

export { angleToDir8, DIRS_8, type Dir8 };

export const MIN_RENDER_DISTANCE_M = 15;
export const MAX_RENDER_DISTANCE_M = 120;
export const MIN_CAMERA_Y_ANGLE_DEG = -18;
export const MAX_CAMERA_Y_ANGLE_DEG = 30;
export const MIN_CAMERA_Y_YAW_DEG = -180;
export const MAX_CAMERA_Y_YAW_DEG = 180;

export type GraphicsQualityPreset = 'low' | 'medium' | 'high';
export type ShadowQuality = 'off' | 'low' | 'high';

export interface GraphicsSettings {
  preset: GraphicsQualityPreset;
  renderDistanceMeters: number;
  shadows: ShadowQuality;
  resolutionScale: number;
  brazierLights: boolean;
  unlockYAxis: boolean;
  cameraYOffsetDeg: number;
  cameraYYawDeg: number;
}

export const GRAPHICS_PRESETS: Record<GraphicsQualityPreset, GraphicsSettings> = {
  low: {
    preset: 'low',
    renderDistanceMeters: 15,
    shadows: 'off',
    resolutionScale: 0.75,
    brazierLights: false,
    unlockYAxis: false,
    cameraYOffsetDeg: 0,
    cameraYYawDeg: 0,
  },
  medium: {
    preset: 'medium',
    renderDistanceMeters: 35,
    shadows: 'low',
    resolutionScale: 0.85,
    brazierLights: true,
    unlockYAxis: false,
    cameraYOffsetDeg: 0,
    cameraYYawDeg: 0,
  },
  high: {
    preset: 'high',
    renderDistanceMeters: 70,
    shadows: 'high',
    resolutionScale: 1.0,
    brazierLights: true,
    unlockYAxis: false,
    cameraYOffsetDeg: 0,
    cameraYYawDeg: 0,
  },
};

export interface WorldLoadProgress {
  percent: number;
  stageLabel: string;
}

export type CameraPresetId = 'hd2d' | 'close' | 'iso';

interface CameraPreset {
  id: CameraPresetId;
  label: string;
  fov: number;
  offsetX: number;
  offsetY: number;
  offsetZ: number;
  yawOffset: number;
}

export const CAMERA_PRESETS: Record<CameraPresetId, CameraPreset> = {
  hd2d: {
    id: 'hd2d',
    label: 'HD-2D Chuẩn',
    fov: 44,
    offsetX: 0,
    offsetY: 19.5,
    offsetZ: 17.5,
    yawOffset: 0,
  },
  close: {
    id: 'close',
    label: 'Cận Chiến',
    fov: 45,
    offsetX: 0,
    offsetY: 13.2,
    offsetZ: 13.5,
    yawOffset: 0,
  },
  iso: {
    id: 'iso',
    label: 'Chéo 45°',
    fov: 42,
    offsetX: 12.5,
    offsetY: 20.6,
    offsetZ: 13.5,
    yawOffset: -Math.atan2(12.5, 13.5),
  },
};

export function world2DTo3D(
  x2d: number,
  y2d: number,
  out: { x: number; z: number } = { x: 0, z: 0 }
): { x: number; z: number } {
  out.x = (x2d - WORLD_CENTER_2D_X) / WORLD_SCALE_K;
  out.z = (y2d - WORLD_CENTER_2D_Y) / WORLD_SCALE_K;
  return out;
}

export function world3DTo2D(
  x3d: number,
  z3d: number,
  out: { x: number; y: number } = { x: 0, y: 0 }
): { x: number; y: number } {
  out.x = x3d * WORLD_SCALE_K + WORLD_CENTER_2D_X;
  out.y = z3d * WORLD_SCALE_K + WORLD_CENTER_2D_Y;
  return out;
}

export interface ManifestAtmosphere {
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
}

export interface ManifestBiome {
  id: string;
  index: number;
  label: string;
  seedX: number;
  seedZ: number;
  landmarkX: number;
  landmarkZ: number;
  camOffsetX: number;
  camOffsetY: number;
  camOffsetZ: number;
  terrainTint: [number, number, number];
  baseSplat: [number, number, number, number];
  atmosphere: ManifestAtmosphere;
}

export interface ManifestPoolLobe {
  x: number;
  z: number;
  rx: number;
  rz: number;
}

export interface ManifestPool {
  id: string;
  centerX: number;
  centerZ: number;
  planeWidth: number;
  planeDepth: number;
  lobeA: ManifestPoolLobe;
  lobeB: ManifestPoolLobe;
}

export interface ManifestStructureItem {
  x: number;
  y: number;
  z: number;
  rotY: number;
  variant?: number;
  castShadow?: boolean;
}

export interface ManifestRecipe {
  key: string;
  gltf: string;
  layer: 'path' | 'ground' | 'mid' | 'canopy';
  baseScale: number;
  castShadow: boolean;
  tintHex?: number;
  barkTintHex?: number;
  rockTexture?: string;
  leafTexture?: string;
}

export interface ManifestPlacement {
  recipeKey: string;
  layer: 'path' | 'ground' | 'mid' | 'canopy';
  biome: string;
  x: number;
  y: number;
  z: number;
  scale: number;
  rotY: number;
  tiltX: number;
  tiltZ: number;
  tint: number;
  gltf: string;
}

export interface MapManifest {
  version: string;
  name: string;
  seed: number;
  worldSize: number;
  worldHalf: number;
  waterLevel: number;
  daisRadius: number;
  blendWidth: number;
  chunkSize: number;
  chunksPerAxis: number;
  heightRange: { minY: number; maxY: number };
  files: {
    terrainGlb: string;
    sanctumGlb: string;
    heightmapPng: string;
    splatMapPng: string;
    terrainTextures: string[];
    customTextures: string[];
    gltfDir: string;
  };
  biomes: ManifestBiome[];
  pools: ManifestPool[];
  structures: {
    pillars: ManifestStructureItem[];
    braziers: ManifestStructureItem[];
    stelae: ManifestStructureItem[];
  };
  recipes: Record<string, ManifestRecipe>;
  placements: ManifestPlacement[];
}

export interface StaticColliderCircle {
  x: number;
  z: number;
  radius: number;
  kind: 'pillar' | 'brazier' | 'stela' | 'tree_trunk' | 'rock' | 'water_lobe';
}

interface ActorVisualRig {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  ringMaterial: THREE.MeshBasicMaterial;
  hpBg?: THREE.Mesh;
  hpFill?: THREE.Mesh;
  hpFillMat?: THREE.MeshBasicMaterial;
}

interface EnemyVisualRig {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  hpBg: THREE.Mesh;
  hpFill: THREE.Mesh;
  hpFillMat: THREE.MeshBasicMaterial;
}

interface ChestVisualRig {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

interface ProjectileVisualRig {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
}

interface SlashVisualRig {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
}

interface AfterImageVisualRig {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
}

interface ZoneVisualRig {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  innerMesh: THREE.Mesh;
  innerMat: THREE.MeshBasicMaterial;
  pulseMesh: THREE.Mesh;
  pulseMat: THREE.MeshBasicMaterial;
  kamuiDome?: THREE.Mesh;
  kamuiDomeMat?: THREE.MeshBasicMaterial;
  kamuiRingA?: THREE.Mesh;
  kamuiRingAMat?: THREE.MeshBasicMaterial;
  kamuiRingB?: THREE.Mesh;
  kamuiRingBMat?: THREE.MeshBasicMaterial;
}

interface DoraemonPylon3D {
  group: THREE.Group;
  shadow: THREE.Mesh;
  base: THREE.Mesh;
  collar: THREE.Mesh;
  collarMat: THREE.MeshStandardMaterial;
  post: THREE.Mesh;
  orb: THREE.Mesh;
  orbMat: THREE.MeshStandardMaterial;
  gyroRing: THREE.Mesh;
  gyroMat: THREE.MeshStandardMaterial;
}

interface DoraemonBarrier3DRig {
  root: THREE.Group;
  pylonA: DoraemonPylon3D;
  pylonB: DoraemonPylon3D;
  beamGroup: THREE.Group;
  floorGlow: THREE.Mesh;
  floorGlowMat: THREE.MeshBasicMaterial;
  curtainMesh: THREE.Mesh;
  curtainMat: THREE.MeshBasicMaterial;
  coreCylinder: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  arcMeshA: THREE.Mesh;
  arcGeoA: THREE.BufferGeometry;
  arcMeshB: THREE.Mesh;
  arcGeoB: THREE.BufferGeometry;
  arcMat: THREE.MeshBasicMaterial;
  beamPlane0: THREE.Mesh;
  beamPlane1: THREE.Mesh;
  beamPlane2: THREE.Mesh;
  beamGeo: THREE.PlaneGeometry;
  beamMat: THREE.MeshBasicMaterial;
}

interface SkillEffectVisualRig {
  mesh: THREE.Mesh;
  crossMeshA: THREE.Mesh;
  crossMeshB: THREE.Mesh;
  geometry: THREE.PlaneGeometry;
  material: THREE.MeshBasicMaterial;
}

interface BulletSheetVisualRig {
  mesh: THREE.Mesh;
  crossMeshA: THREE.Mesh;
  crossMeshB: THREE.Mesh;
  geometry: THREE.PlaneGeometry;
  material: THREE.MeshBasicMaterial;
}

interface FloatingTextVisualRig {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
}

interface SpatialChunk {
  key: number;
  cx: number;
  cz: number;
  group: THREE.Group;
  box: THREE.Box3;
  sphere: THREE.Sphere;
  bounds: ChunkBounds;
  isArena: boolean;
  lodLevel: ChunkLodLevel;
  terrainMeshes: THREE.Object3D[];
  groundMeshes: THREE.InstancedMesh[];
  detailMeshes: THREE.Object3D[];
  farSilhouetteMeshes: THREE.InstancedMesh[];
}

export interface ChunkDebugStats {
  debugEnabled: boolean;
  chunkCullingEnabled: boolean;
  visibleChunks: number;
  totalChunks: number;
  lod0Chunks: number;
  lod1Chunks: number;
  lod2Chunks: number;
  arenaChunks: number;
  currentChunkKey: number;
  currentCx: number;
  currentCz: number;
  drawCalls: number;
  triangles: number;
  fps: number;
  renderMs: number;
  frameCount: number;
  activeVfxCount: number;
}

interface WaterRippleRig {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  duration: number;
  maxRadius: number;
  baseOpacity: number;
}

interface GltfFootprint {
  cx: number;
  cz: number;
  radius: number;
}

interface SavedMaterialState {
  transparent: boolean;
  opacity: number;
  depthWrite: boolean;
}

const TERRAIN_LAYER = 1;
const GROUND_CACHE_STEP = 0.25;
const UP_VECTOR = new THREE.Vector3(0, 1, 0);
const X_VECTOR = new THREE.Vector3(1, 0, 0);
const MAX_PARTICLES = 420;
const MAX_WATER_RIPPLES = 24;
const MAX_SHADER_RIPPLES = 8;
// Tỉ lệ px -> mét cho VFX/đạn khớp sát tỉ lệ sprite nhân vật 3D & hitbox thực tế
const VFX_PX_TO_3D = 0.45 / WORLD_SCALE_K;
const BULLET_PX_TO_3D = 0.56 / WORLD_SCALE_K;

const DIRECTIONAL_ANIMS = new Set([
  'skill_suolong01',
  'skill_suolong02',
  'skill_suolong03',
  'skill_tianqi01',
  'buff_xuanwo_r01',
  'buff_leiqie',
  'leiqie',
  'si_lanpangzi021_beam',
  'si_lanpangzi022_beam',
  'fxstart_xiangpijiguanqiang',
  'fxstart_xiangpijuquan',
  'skill_zuozhu05',
]);

const HORIZONTAL_BEAM_ANIMS = new Set(['si_lanpangzi021_beam', 'si_lanpangzi022_beam']);

// Tự động: các chiêu quét/đất nằm song song mặt đất; buff/hào quang/nổ/sét giáng hướng camera (Billboard)
const GROUND_SKILL_ANIMS = new Set([
  'skill_suolong01',
  'skill_suolong02',
  'skill_suolong03',
  'skill_tianqi01',
  'slow01',
  'si_xuanwo_k01',
  'xuanwo_buff',
  'buff_xuanwo_r01',
  'buff_speed',
  'si_fuzhirenzhe_k01',
  'si_fuzhirenzhe_k02',
  'buff_tishenshu',
  'buff_lanpangzi01',
  'buff_lanpangzi_b',
  'si_lanpangzi021',
  'si_lanpangzi021_beam',
  'si_lanpangzi022_beam',
  'fxstart_xiangpijiguanqiang',
  'fxstart_xiangpijuquan',
  'skill_zuozhu02',
  'skill_zuozhu05',
  'skill_zuozhu06',
  'buff_zuozhu',
  'buff_zuozhu01',
  'buff_zuozhu02',
  'buff_zuozhu06',
]);

function probeSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const unmasked = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
    const basic = String(gl.getParameter(gl.RENDERER) || '');
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render|ANGLE \(.*SwiftShader/i.test(
      `${unmasked} ${basic}`
    );
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return isSoft;
  } catch {
    return false;
  }
}

export class WorldRenderer {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private pmremGenerator: THREE.PMREMGenerator;
  private envTarget: THREE.WebGLRenderTarget;
  private gltfLoader: GLTFLoader;
  private textureLoader: THREE.TextureLoader;
  private spriteBank: SpriteAssetBank;

  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private fog: THREE.FogExp2;

  private chunksGroup = new THREE.Group();
  private waterGroup = new THREE.Group();
  private brazierLightsGroup = new THREE.Group();
  private entitiesGroup = new THREE.Group();
  private vfxGroup = new THREE.Group();
  private debugGroup = new THREE.Group();

  private terrainMeshes: THREE.Object3D[] = [];
  private terrainMeshesByChunk: THREE.Object3D[][] = Array.from({ length: TOTAL_CHUNKS }, () => []);
  private occludableMeshes: THREE.Mesh[] = [];
  private fadedMaterials = new Map<THREE.Material, SavedMaterialState>();
  private currentlyOccluding = new Set<THREE.Material>();

  private groundCache = new Map<number, number>();
  private manifest: MapManifest | null = null;
  private staticColliders: StaticColliderCircle[] = [];

  private sharedWaterMaterial: THREE.MeshLambertMaterial | null = null;
  private waterShaderUniform = {
    uTime: { value: 0 },
    uRipples: { value: null as unknown as THREE.Vector4[] },
  };
  private foliageWindUniforms: FoliageWindUniforms = {
    uWindTime: { value: 0 },
    uPlayerPos: { value: new THREE.Vector3(9999, 0, 9999) },
  };
  private shaderRippleVecs: THREE.Vector4[] = Array.from(
    { length: MAX_SHADER_RIPPLES },
    () => new THREE.Vector4(0, 0, -999, 0)
  );
  private shaderRippleCursor = 0;
  private waterRipplePool: WaterRippleRig[] = [];
  private waterRippleGeo: THREE.RingGeometry;
  private rippleEmitCooldowns = new Map<number, number>();
  private brazierPointLights: Array<{ light: THREE.PointLight; baseIntensity: number; phase: number }> = [];
  private brazierHalos: Array<{ sprite: THREE.Sprite; baseScale: number; phase: number }> = [];
  private loadedTextures = new Map<string, THREE.Texture>();
  private gltfImagePromiseCache = new Map<string, Promise<ImageBitmap | HTMLImageElement>>();
  private loadedGltfCache = new Map<string, Promise<GLTF>>();
  private instancedMeshes: THREE.InstancedMesh[] = [];

  // Pre-allocated 9x9 (81) chunk structures & zero-GC state arrays
  private chunks: SpatialChunk[] = [];
  private chunkVisibleState = new Uint8Array(TOTAL_CHUNKS);
  private chunkLodState = new Uint8Array(TOTAL_CHUNKS);
  private chunkArenaPinned = new Uint8Array(TOTAL_CHUNKS);
  private chunkCullingEnabled = true;
  private chunkStateDirty = true;
  private lastCamChunkKey = -1;
  private lastPlayerChunkKey = -1;
  private lastViewMinCx = -1;
  private lastViewMaxCx = -1;
  private lastViewMinCz = -1;
  private lastViewMaxCz = -1;
  private lastViewRadius = -1;
  private lastCullingEnabled = true;
  private currentCamChunk: ChunkCoord = { cx: 4, cz: 4, key: 40 };
  private currentPlayerChunk: ChunkCoord = { cx: 4, cz: 4, key: 40 };
  private tmpChunkCoordA: ChunkCoord = { cx: 4, cz: 4, key: 40 };
  private tmpChunkCoordB: ChunkCoord = { cx: 4, cz: 4, key: 40 };
  private chunkDebugEnabled = false;
  private debugOverlayInst: THREE.InstancedMesh | null = null;
  private debugLines: THREE.LineSegments | null = null;
  private debugColorArena = new THREE.Color(0x22d3ee);
  private debugColorLod0 = new THREE.Color(0x22c55e);
  private debugColorLod1 = new THREE.Color(0xf59e0b);
  private debugColorLod2 = new THREE.Color(0x60a5fa);
  private lastDrawCalls = 0;
  private lastTriangles = 0;
  private lastWallMs = 0;
  private fpsAccumTime = 0;
  private fpsAccumFrames = 0;
  private currentFps = 0;
  private lastRenderMs = 0;
  private activeVfxCount = 0;
  private debugStressVfxCount = 0;
  private farTreeGeo: THREE.BufferGeometry | null = null;
  private farTreeMat: THREE.MeshLambertMaterial | null = null;
  private farRockGeo: THREE.BufferGeometry | null = null;
  private farRockMat: THREE.MeshLambertMaterial | null = null;

  // Shared lightweight geometries for contact shadows, ground rings, slashes, HP bars
  private shadowGeo: THREE.PlaneGeometry;
  private ringGeo: THREE.RingGeometry;
  private thinRingGeo: THREE.RingGeometry;
  private crispRingGeo: THREE.RingGeometry;
  private discGeo: THREE.CircleGeometry;
  private slashGeo: THREE.PlaneGeometry;
  private hpGeo: THREE.PlaneGeometry;

  // Entity & VFX visual rigs (zero steady-state GC)
  private playerRig: ActorVisualRig;
  private botRig: ActorVisualRig;
  private enemyPool: EnemyVisualRig[] = [];
  private chestPool: ChestVisualRig[] = [];
  private projPool: ProjectileVisualRig[] = [];
  private bulletSheetPool: BulletSheetVisualRig[] = [];
  private slashPool: SlashVisualRig[] = [];
  private afterImagePool: AfterImageVisualRig[] = [];
  private zonePool: ZoneVisualRig[] = [];
  private doraemonBarrierPool: DoraemonBarrier3DRig[] = [];
  private sasukeDecoyPool: ActorVisualRig[] = [];
  private kakashiWoodPool: THREE.Group[] = [];
  private skillPool: SkillEffectVisualRig[] = [];
  private floatTextPool: FloatingTextVisualRig[] = [];
  private particleInstMesh: THREE.InstancedMesh;
  private aimCursorMesh: THREE.Mesh;
  private aimCursorMat: THREE.MeshBasicMaterial;
  private thorStrikeLight: THREE.PointLight;
  private pendingFlashIntensity = 0;
  private pendingFlashX = 0;
  private pendingFlashY = 0;
  private pendingFlashZ = 0;
  private pendingFlashColor = 0xbae6fd;

  // Reusable raycasters, frustum culler & scratch math objects (zero allocations per frame)
  private frustum = new THREE.Frustum();
  private projScreenMatrix = new THREE.Matrix4();
  private cullSphere = new THREE.Sphere();
  private tmpVec3A = new THREE.Vector3();
  private tmpVec3B = new THREE.Vector3();
  private tmpMat4 = new THREE.Matrix4();
  private tmpScale = new THREE.Vector3();
  private tmpColor = new THREE.Color();
  private tmpQuatA = new THREE.Quaternion();
  private tmpQuatB = new THREE.Quaternion();
  private tmpEuler = new THREE.Euler();

  private groundRaycaster = new THREE.Raycaster();
  private groundRayOrigin = new THREE.Vector3();
  private groundRayDir = new THREE.Vector3(0, -1, 0);

  private aimRaycaster = new THREE.Raycaster();
  private aimPlane = new THREE.Plane(UP_VECTOR, 0);
  private aimHitVec = new THREE.Vector3();
  private mouseNDC = new THREE.Vector2(0, 0);
  private hasPointer = false;

  private occRaycaster = new THREE.Raycaster();
  private occOrigin = new THREE.Vector3();
  private occTarget = new THREE.Vector3();
  private occDir = new THREE.Vector3();

  private tmp3D = { x: 0, z: 0 };
  private tmp2D = { x: 0, y: 0 };
  private nineTailsOut: NineTailsPlacementOut = {
    centerX: 0,
    centerY: 0,
    centerZ: 0,
    rotX: 0,
    rotY: 0,
    rotZ: 0,
    renderOrder: 3,
    backDirX: 0,
    backDirZ: 0,
    tipOffsetY: 0,
  };

  // Camera rig state
  private cameraPreset: CameraPresetId = 'hd2d';
  private zoomScale = 1.0;
  private unlockedYawDeg = 0;
  private unlockedPitchOffsetDeg = 0;
  private isOrbitDragging = false;
  private orbitButton: number | null = null;
  private orbitLastX = 0;
  private orbitLastY = 0;
  private onCameraYAnglesChange: ((pitchDeg: number, yawDeg: number) => void) | null = null;
  private camFocusPos = new THREE.Vector3(0, 0.4, 1.4);
  private camCurrentPos = new THREE.Vector3(0, 19.9, 18.9);
  private camLookTarget = new THREE.Vector3(0, 0.8, 1.4);
  private camInitialized = false;
  private shakeOffsetX = 0;
  private shakeOffsetZ = 0;

  private engineRef: GameEngine | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private disposed = false;
  private isSoftwareGl = false;
  private simTime = 0;
  private baseFogDensity = 0.0052;
  private graphicsSettings: GraphicsSettings = { ...GRAPHICS_PRESETS.medium };
  private frameCounter = 0;
  private lastShadowSnapX = 1e9;
  private lastShadowSnapZ = 1e9;
  private lastRenderedStateKey = '';
  private prioritizeNextSoftwareFrame = false;

  constructor(container: HTMLElement) {
    this.container = container;

    const nativeDpr = window.devicePixelRatio || 1;
    this.isSoftwareGl = probeSoftwareWebGL();
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && nativeDpr < 1.5,
      powerPreference: 'high-performance',
    });

    this.renderer.setPixelRatio(Math.min(nativeDpr, this.isSoftwareGl ? 1 : 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.cursor = 'crosshair';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0x314029, 0.0052);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x314029);

    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(44, width / height, 0.3, 420);
    this.camera.position.copy(this.camCurrentPos);
    this.camera.lookAt(this.camLookTarget);
    this.renderer.setSize(width, height, false);

    // PMREM environment kept lightweight for terrain & water sheen
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envTarget = this.pmremGenerator.fromScene(roomEnv, 0.04);
    roomEnv.dispose();
    this.scene.environment = this.envTarget.texture;
    this.scene.environmentIntensity = 0.24;

    // Atmospheric lights (synchronized with green_forest manifest defaults)
    this.hemiLight = new THREE.HemisphereLight(0xa6dcb0, 0x354220, 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe7b4, 1.9);
    this.sunLight.position.set(28, 46, 22);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const shadowSize = this.isSoftwareGl ? 1024 : 1536;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 120;
    const d = 28;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.02;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.waterShaderUniform.uRipples.value = this.shaderRippleVecs;

    this.scene.add(this.chunksGroup);
    this.scene.add(this.waterGroup);
    this.scene.add(this.brazierLightsGroup);
    this.scene.add(this.entitiesGroup);
    this.scene.add(this.vfxGroup);
    this.debugGroup.visible = false;
    this.scene.add(this.debugGroup);

    this.initPreallocatedChunks();
    this.buildDebugChunkVisuals();

    this.groundRaycaster.layers.set(TERRAIN_LAYER);

    THREE.Cache.enabled = true;
    const gltfManager = new THREE.LoadingManager();
    const sharedImageHandler = {
      load: (
        url: string,
        onLoad?: (tex: THREE.Texture) => void,
        _onProgress?: (event: ProgressEvent) => void,
        onError?: (err: unknown) => void
      ) => {
        const tex = new THREE.Texture();
        this.loadGltfImageWithRetry(url)
          .then((img) => {
            tex.image = img;
            tex.needsUpdate = true;
            onLoad?.(tex);
          })
          .catch((err) => {
            onError?.(err);
          });
        return tex;
      },
    };
    gltfManager.addHandler(/\.(png|jpe?g|webp)$/i, sharedImageHandler as unknown as THREE.Loader);
    this.gltfLoader = new GLTFLoader(gltfManager);
    this.textureLoader = new THREE.TextureLoader();

    // Initialize sprite bank lazily; background preload runs after 3D world finishes loading
    this.spriteBank = new SpriteAssetBank();

    // Shared geometries
    this.shadowGeo = new THREE.PlaneGeometry(1, 1);
    this.shadowGeo.rotateX(-Math.PI / 2);

    this.ringGeo = new THREE.RingGeometry(0.72, 1.0, 28);
    this.ringGeo.rotateX(-Math.PI / 2);

    this.thinRingGeo = new THREE.RingGeometry(0.93, 1.0, 36);
    this.thinRingGeo.rotateX(-Math.PI / 2);

    this.crispRingGeo = new THREE.RingGeometry(0.978, 1.0, 64);
    this.crispRingGeo.rotateX(-Math.PI / 2);

    this.discGeo = new THREE.CircleGeometry(1, 28);
    this.discGeo.rotateX(-Math.PI / 2);

    this.slashGeo = new THREE.PlaneGeometry(2, 2);
    this.slashGeo.rotateX(-Math.PI / 2);

    this.hpGeo = new THREE.PlaneGeometry(1, 1);

    this.waterRippleGeo = new THREE.RingGeometry(0.68, 1.0, 28);
    this.waterRippleGeo.rotateX(-Math.PI / 2);
    for (let i = 0; i < MAX_WATER_RIPPLES; i++) {
      const material = new THREE.MeshBasicMaterial({
        color: 0xd8fbff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.waterRippleGeo, material);
      mesh.visible = false;
      mesh.renderOrder = 3;
      this.waterGroup.add(mesh);
      this.waterRipplePool.push({
        mesh,
        material,
        active: false,
        age: 0,
        duration: 0.9,
        maxRadius: 1.5,
        baseOpacity: 0.72,
      });
    }

    this.playerRig = this.createActorRig(false);
    this.botRig = this.createActorRig(true);

    const particleGeo = new THREE.PlaneGeometry(1, 1);
    const particleMat = new THREE.MeshBasicMaterial({
      map: this.spriteBank.getGlowDiscTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    this.particleInstMesh = new THREE.InstancedMesh(particleGeo, particleMat, MAX_PARTICLES);
    this.particleInstMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.particleInstMesh.frustumCulled = false;
    this.particleInstMesh.count = 0;
    this.particleInstMesh.renderOrder = 7;
    this.tmpColor.setHex(0xffffff);
    this.particleInstMesh.setColorAt(0, this.tmpColor);
    if (this.particleInstMesh.instanceColor) {
      this.particleInstMesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    }
    this.vfxGroup.add(this.particleInstMesh);

    this.aimCursorMat = new THREE.MeshBasicMaterial({
      color: 0x3bf0e4,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.aimCursorMesh = new THREE.Mesh(this.ringGeo, this.aimCursorMat);
    this.aimCursorMesh.scale.setScalar(0.55);
    this.aimCursorMesh.visible = false;
    this.vfxGroup.add(this.aimCursorMesh);

    this.thorStrikeLight = new THREE.PointLight(0xbae6fd, 0, 26, 1.5);
    this.thorStrikeLight.visible = false;
    this.vfxGroup.add(this.thorStrikeLight);

    this.bindInputEvents();

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private createActorRig(withHpBar: boolean): ActorVisualRig {
    const material = new THREE.SpriteMaterial({
      map: this.spriteBank.getFallbackTexture(),
      transparent: true,
      alphaTest: 0.08,
    });
    const sprite = new THREE.Sprite(material);
    sprite.center.set(0.5, 11 / 68);
    sprite.renderOrder = 4;
    this.entitiesGroup.add(sprite);

    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.spriteBank.getContactShadowTexture(),
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadow.scale.set(1.9, 1, 1.4);
    shadow.renderOrder = 2;
    this.entitiesGroup.add(shadow);

    const ringMaterial = new THREE.MeshBasicMaterial({
      color: withHpBar ? 0xff4769 : 0x3bf0e4,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(this.ringGeo, ringMaterial);
    ring.scale.setScalar(1.35);
    ring.renderOrder = 2;
    this.entitiesGroup.add(ring);

    let hpBg: THREE.Mesh | undefined;
    let hpFill: THREE.Mesh | undefined;
    let hpFillMat: THREE.MeshBasicMaterial | undefined;
    if (withHpBar) {
      hpBg = new THREE.Mesh(
        this.hpGeo,
        new THREE.MeshBasicMaterial({ color: 0x090e16, transparent: true, opacity: 0.85, depthWrite: false })
      );
      hpBg.scale.set(1.9, 0.18, 1);
      hpBg.renderOrder = 6;
      this.entitiesGroup.add(hpBg);

      hpFillMat = new THREE.MeshBasicMaterial({ color: 0xff4769, depthWrite: false });
      hpFill = new THREE.Mesh(this.hpGeo, hpFillMat);
      hpFill.scale.set(1.82, 0.11, 1);
      hpFill.renderOrder = 7;
      this.entitiesGroup.add(hpFill);
    }

    return { sprite, material, shadow, ring, ringMaterial, hpBg, hpFill, hpFillMat };
  }

  private bindInputEvents(): void {
    const dom = this.renderer.domElement;
    dom.addEventListener('pointermove', this.handlePointerMove);
    dom.addEventListener('mousedown', this.handleMouseDown);
    dom.addEventListener('auxclick', this.handleAuxClick);
    dom.addEventListener('contextmenu', this.handleContextMenu);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    window.addEventListener('pointermove', this.handleWindowPointerMove);
    window.addEventListener('mouseup', this.handleWindowMouseUp);
    window.addEventListener('keydown', this.handleWindowKeyDown);
  }

  private unbindInputEvents(): void {
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointermove', this.handlePointerMove);
    dom.removeEventListener('mousedown', this.handleMouseDown);
    dom.removeEventListener('auxclick', this.handleAuxClick);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    dom.removeEventListener('wheel', this.handleWheel);
    window.removeEventListener('pointermove', this.handleWindowPointerMove);
    window.removeEventListener('mouseup', this.handleWindowMouseUp);
    window.removeEventListener('keydown', this.handleWindowKeyDown);
    this.isOrbitDragging = false;
    this.orbitButton = null;
  }

  private static wrapDeg180(deg: number): number {
    let d = ((deg + 180) % 360 + 360) % 360 - 180;
    if (d === -180 && deg > 0) d = 180;
    return d;
  }

  private handlePointerMove = (e: PointerEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.hasPointer = true;
  };

  private handleWindowPointerMove = (e: PointerEvent): void => {
    if (!this.isOrbitDragging || !this.graphicsSettings.unlockYAxis) return;
    const dx = e.clientX - this.orbitLastX;
    const dy = e.clientY - this.orbitLastY;
    this.orbitLastX = e.clientX;
    this.orbitLastY = e.clientY;
    this.unlockedYawDeg = WorldRenderer.wrapDeg180(this.unlockedYawDeg + dx * 0.35);
    this.unlockedPitchOffsetDeg = THREE.MathUtils.clamp(
      this.unlockedPitchOffsetDeg + dy * 0.22,
      MIN_CAMERA_Y_ANGLE_DEG,
      MAX_CAMERA_Y_ANGLE_DEG
    );
    this.engineRef?.setCameraYawOffset(this.getActiveCamYaw());
  };

  private handleWindowMouseUp = (e: MouseEvent): void => {
    if (this.isOrbitDragging && (this.orbitButton === null || e.button === this.orbitButton)) {
      this.isOrbitDragging = false;
      this.orbitButton = null;
      this.onCameraYAnglesChange?.(
        Math.round(this.unlockedPitchOffsetDeg),
        Math.round(this.unlockedYawDeg)
      );
    }
  };

  private handleWindowKeyDown = (e: KeyboardEvent): void => {
    if (!this.graphicsSettings.unlockYAxis) return;
    const target = e.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
      return;
    }
    if (e.code === 'BracketLeft' || e.code === 'BracketRight') {
      e.preventDefault();
      const step = e.code === 'BracketLeft' ? -15 : 15;
      this.unlockedYawDeg = WorldRenderer.wrapDeg180(this.unlockedYawDeg + step);
      this.engineRef?.setCameraYawOffset(this.getActiveCamYaw());
      this.onCameraYAnglesChange?.(
        Math.round(this.unlockedPitchOffsetDeg),
        Math.round(this.unlockedYawDeg)
      );
    }
  };

  private handleMouseDown = (e: MouseEvent): void => {
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      this.mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      this.mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      this.hasPointer = true;
    }
    this.syncAimPoint();
    if (this.graphicsSettings.unlockYAxis && (e.button === 1 || (e.button === 0 && e.altKey))) {
      e.preventDefault();
      this.isOrbitDragging = true;
      this.orbitButton = e.button;
      this.orbitLastX = e.clientX;
      this.orbitLastY = e.clientY;
      return;
    }
    if (e.button === 0 || e.button === 2) {
      this.engineRef?.triggerExternalMouseButton(e.button);
    }
  };

  private handleAuxClick = (e: MouseEvent): void => {
    if (e.button === 1) {
      e.preventDefault();
    }
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    if (this.graphicsSettings.unlockYAxis && e.altKey) {
      this.unlockedYawDeg = WorldRenderer.wrapDeg180(
        this.unlockedYawDeg - Math.sign(e.deltaY) * 12
      );
      this.engineRef?.setCameraYawOffset(this.getActiveCamYaw());
      this.onCameraYAnglesChange?.(
        Math.round(this.unlockedPitchOffsetDeg),
        Math.round(this.unlockedYawDeg)
      );
      return;
    }
    if (this.graphicsSettings.unlockYAxis && e.shiftKey) {
      this.unlockedPitchOffsetDeg = THREE.MathUtils.clamp(
        this.unlockedPitchOffsetDeg - Math.sign(e.deltaY) * 3,
        MIN_CAMERA_Y_ANGLE_DEG,
        MAX_CAMERA_Y_ANGLE_DEG
      );
      this.onCameraYAnglesChange?.(
        Math.round(this.unlockedPitchOffsetDeg),
        Math.round(this.unlockedYawDeg)
      );
      return;
    }
    this.zoomScale = THREE.MathUtils.clamp(this.zoomScale + e.deltaY * 0.0009, 0.65, 1.65);
  };

  private getActiveCamYaw(): number {
    const baseYaw = CAMERA_PRESETS[this.cameraPreset].yawOffset;
    return this.graphicsSettings.unlockYAxis
      ? baseYaw + THREE.MathUtils.degToRad(this.unlockedYawDeg)
      : baseYaw;
  }

  public setOnCameraYAnglesChange(cb: ((pitchDeg: number, yawDeg: number) => void) | null): void {
    this.onCameraYAnglesChange = cb;
  }

  public attachEngine(engine: GameEngine | null): void {
    this.engineRef = engine;
    if (engine) {
      engine.setCameraYawOffset(this.getActiveCamYaw());
    }
  }

  public setCameraPreset(preset: CameraPresetId): void {
    this.cameraPreset = preset;
    const yawChanged = Math.round(this.unlockedYawDeg) !== 0;
    this.unlockedYawDeg = 0;
    const cfg = CAMERA_PRESETS[preset];
    this.camera.fov = cfg.fov;
    this.camera.updateProjectionMatrix();
    this.engineRef?.setCameraYawOffset(this.getActiveCamYaw());
    if (yawChanged) {
      this.onCameraYAnglesChange?.(Math.round(this.unlockedPitchOffsetDeg), 0);
    }
  }

  public getCameraPreset(): CameraPresetId {
    return this.cameraPreset;
  }

  public getDomElement(): HTMLCanvasElement {
    return this.renderer.domElement;
  }

  public isSoftwareRenderer(): boolean {
    return this.isSoftwareGl;
  }

  public requestImmediateSync(): void {
    this.prioritizeNextSoftwareFrame = true;
  }

  /**
   * When running on software WebGL (SwiftShader/llvmpipe), wait for GPU command fence completion
   * before pausing briefly so queued frames never starve compositor or screenshot capture.
   */
  public afterDraw(cb: () => void): () => void {
    if (!this.isSoftwareGl || this.disposed) {
      const raf = requestAnimationFrame(cb);
      return () => cancelAnimationFrame(raf);
    }

    let timerId = 0;
    let rafId = 0;
    let cancelled = false;
    const cancel = () => {
      cancelled = true;
      if (timerId) clearTimeout(timerId);
      if (rafId) cancelAnimationFrame(rafId);
    };

    const scheduleNext = () => {
      if (cancelled || this.disposed) return;
      const snap = this.engineRef?.getSnapshot();
      const currentStateKey = snap
        ? `${snap.phase}|${snap.player.heroId}|${snap.bot?.heroId ?? ''}`
        : this.lastRenderedStateKey;
      const urgent = this.prioritizeNextSoftwareFrame || currentStateKey !== this.lastRenderedStateKey;
      this.prioritizeNextSoftwareFrame = false;
      if (urgent) {
        rafId = requestAnimationFrame(cb);
      } else {
        timerId = window.setTimeout(() => {
          if (!cancelled && !this.disposed) {
            rafId = requestAnimationFrame(cb);
          }
        }, 80);
      }
    };

    const gl = this.renderer.getContext();
    if (typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext) {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (cancelled || this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          scheduleNext();
        }
      };
      timerId = window.setTimeout(poll, 5);
      return cancel;
    }

    scheduleNext();
    return cancel;
  }

  public getManifest(): MapManifest | null {
    return this.manifest;
  }

  public getStaticColliders(): readonly StaticColliderCircle[] {
    return this.staticColliders;
  }

  public buildExternalCollisionConfig(): External3DCollisionConfig {
    const obstacles: Obstacle[] = [];
    const circles: External3DCircle[] = [];

    for (let i = 0; i < this.staticColliders.length; i++) {
      const c = this.staticColliders[i];
      if (c.kind === 'water_lobe') continue;
      world3DTo2D(c.x, c.z, this.tmp2D);
      const r2d = c.radius * WORLD_SCALE_K;
      circles.push({ x: this.tmp2D.x, y: this.tmp2D.y, radius: r2d });
      obstacles.push({
        id: `3d-${c.kind}-${i}`,
        x: this.tmp2D.x - r2d,
        y: this.tmp2D.y - r2d,
        w: r2d * 2,
        h: r2d * 2,
        kind:
          c.kind === 'tree_trunk'
            ? 'tree'
            : c.kind === 'pillar'
              ? 'pillar'
              : c.kind === 'stela'
                ? 'obelisk'
                : 'wall',
      });
    }

    const half2D = 168 * WORLD_SCALE_K;
    return {
      enabled: true,
      obstacles,
      circles,
      bounds: {
        minX: WORLD_CENTER_2D_X - half2D,
        maxX: WORLD_CENTER_2D_X + half2D,
        minY: WORLD_CENTER_2D_Y - half2D,
        maxY: WORLD_CENTER_2D_Y + half2D,
      },
      isWaterAt2D: (x2d: number, y2d: number) => {
        const p3 = world2DTo3D(x2d, y2d, this.tmp3D);
        return this.isPointInWater(p3.x, p3.z);
      },
    };
  }

  public isPointInWater(x3d: number, z3d: number): boolean {
    const manifest = this.manifest;
    if (!manifest) return false;
    for (const pool of manifest.pools) {
      if (
        this.isPointInEllipse(x3d, z3d, pool.lobeA.x, pool.lobeA.z, pool.lobeA.rx, pool.lobeA.rz) ||
        this.isPointInEllipse(x3d, z3d, pool.lobeB.x, pool.lobeB.z, pool.lobeB.rx, pool.lobeB.rz)
      ) {
        return true;
      }
    }
    return false;
  }

  private isPointInEllipse(
    px: number,
    pz: number,
    cx: number,
    cz: number,
    rx: number,
    rz: number
  ): boolean {
    const dx = (px - cx) / Math.max(0.01, rx);
    const dz = (pz - cz) / Math.max(0.01, rz);
    return dx * dx + dz * dz <= 1;
  }

  public setGraphicsSettings(next: GraphicsSettings): void {
    const prev = this.graphicsSettings;
    const clampedDist = THREE.MathUtils.clamp(
      Math.round(next.renderDistanceMeters),
      MIN_RENDER_DISTANCE_M,
      MAX_RENDER_DISTANCE_M
    );
    const clampedRes = THREE.MathUtils.clamp(next.resolutionScale, 0.5, 1.0);
    const clampedYDeg = THREE.MathUtils.clamp(
      Math.round(next.cameraYOffsetDeg ?? 0),
      MIN_CAMERA_Y_ANGLE_DEG,
      MAX_CAMERA_Y_ANGLE_DEG
    );
    const clampedYawDeg = THREE.MathUtils.clamp(
      Math.round(next.cameraYYawDeg ?? 0),
      MIN_CAMERA_Y_YAW_DEG,
      MAX_CAMERA_Y_YAW_DEG
    );
    const unlockYAxis = Boolean(next.unlockYAxis);

    this.graphicsSettings = {
      preset: next.preset,
      renderDistanceMeters: clampedDist,
      shadows: next.shadows,
      resolutionScale: clampedRes,
      brazierLights: next.brazierLights,
      unlockYAxis,
      cameraYOffsetDeg: clampedYDeg,
      cameraYYawDeg: clampedYawDeg,
    };

    this.unlockedPitchOffsetDeg = unlockYAxis ? clampedYDeg : 0;
    this.unlockedYawDeg = unlockYAxis ? clampedYawDeg : 0;
    if (!unlockYAxis) {
      this.isOrbitDragging = false;
      this.orbitButton = null;
    }
    this.engineRef?.setCameraYawOffset(this.getActiveCamYaw());

    const renderGraphicsChanged =
      prev.preset !== next.preset ||
      prev.renderDistanceMeters !== clampedDist ||
      prev.shadows !== next.shadows ||
      Math.abs(prev.resolutionScale - clampedRes) > 0.001 ||
      prev.brazierLights !== next.brazierLights;

    if (!renderGraphicsChanged) {
      return;
    }

    const shadowsOn = next.shadows !== 'off' && !this.isSoftwareGl;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.renderer.shadowMap.autoUpdate = shadowsOn && next.shadows === 'high';
    this.sunLight.castShadow = shadowsOn;
    this.sunLight.shadow.autoUpdate = shadowsOn;
    if (shadowsOn) {
      const targetSize = next.shadows === 'high' ? 1536 : 1024;
      if (this.sunLight.shadow.mapSize.x !== targetSize) {
        this.sunLight.shadow.mapSize.set(targetSize, targetSize);
        this.sunLight.shadow.map?.dispose();
        this.sunLight.shadow.map = null;
      }
    }
    this.renderer.shadowMap.needsUpdate = shadowsOn;

    const maxDpr = this.isSoftwareGl ? 1 : next.preset === 'high' ? 1.5 : 1.25;
    const baseDpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    this.renderer.setPixelRatio(Math.max(0.5, baseDpr * clampedRes));
    this.handleResize();

    this.brazierLightsGroup.visible = next.brazierLights;
    const enableDynamicPointLight = next.brazierLights && next.preset === 'high' && !this.isSoftwareGl;
    for (let i = 0; i < this.brazierPointLights.length; i++) {
      this.brazierPointLights[i].light.visible = enableDynamicPointLight;
    }
    this.scene.environmentIntensity = next.brazierLights ? 0.24 : 0.14;
    this.chunkStateDirty = true;
  }

  public getGraphicsSettings(): GraphicsSettings {
    return { ...this.graphicsSettings };
  }

  public setChunkDebugEnabled(enabled: boolean): void {
    this.chunkDebugEnabled = enabled;
    this.debugGroup.visible = enabled;
    if (enabled) {
      this.refreshDebugChunkOverlay();
      const stats = this.getChunkDebugStats();
      console.info(
        `[ChunkDebug] visible=${stats.visibleChunks}/${stats.totalChunks} (LOD0=${stats.lod0Chunks}, LOD1=${stats.lod1Chunks}, LOD2=${stats.lod2Chunks}, Arena=${stats.arenaChunks}) | calls=${stats.drawCalls} | tris=${stats.triangles} | fps=${stats.fps}`
      );
    }
  }

  public toggleChunkDebug(): boolean {
    this.setChunkDebugEnabled(!this.chunkDebugEnabled);
    return this.chunkDebugEnabled;
  }

  public isChunkDebugEnabled(): boolean {
    return this.chunkDebugEnabled;
  }

  public setChunkCullingEnabled(enabled: boolean, bypassFrustum = false): void {
    const wasDisabled = !this.chunkCullingEnabled;
    this.chunkCullingEnabled = enabled;
    if (enabled && wasDisabled) {
      this.chunkVisibleState.fill(0);
    }
    const frustumOn = enabled || !bypassFrustum;
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      for (let j = 0; j < ch.terrainMeshes.length; j++) ch.terrainMeshes[j].frustumCulled = frustumOn;
      for (let j = 0; j < ch.groundMeshes.length; j++) ch.groundMeshes[j].frustumCulled = frustumOn;
      for (let j = 0; j < ch.detailMeshes.length; j++) ch.detailMeshes[j].frustumCulled = frustumOn;
      for (let j = 0; j < ch.farSilhouetteMeshes.length; j++) ch.farSilhouetteMeshes[j].frustumCulled = frustumOn;
    }
    this.chunkStateDirty = true;
    this.updateChunkVisibility(true);
  }

  public setDebugStressVfxCount(count: number): void {
    this.debugStressVfxCount = Math.max(0, Math.min(40, Math.floor(count)));
  }

  public getChunkDebugStats(): ChunkDebugStats {
    let visibleChunks = 0;
    let lod0Chunks = 0;
    let lod1Chunks = 0;
    let lod2Chunks = 0;
    let arenaChunks = 0;
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      if (ch.isArena) arenaChunks++;
      if (ch.group.visible) {
        visibleChunks++;
        if (ch.lodLevel === 0) lod0Chunks++;
        else if (ch.lodLevel === 1) lod1Chunks++;
        else lod2Chunks++;
      }
    }
    return {
      debugEnabled: this.chunkDebugEnabled,
      chunkCullingEnabled: this.chunkCullingEnabled,
      visibleChunks,
      totalChunks: this.chunks.length,
      lod0Chunks,
      lod1Chunks,
      lod2Chunks,
      arenaChunks,
      currentChunkKey: this.currentPlayerChunk.key,
      currentCx: this.currentPlayerChunk.cx,
      currentCz: this.currentPlayerChunk.cz,
      drawCalls: this.lastDrawCalls,
      triangles: this.lastTriangles,
      fps: Math.round(this.currentFps),
      renderMs: Number(this.lastRenderMs.toFixed(1)),
      frameCount: this.frameCounter,
      activeVfxCount: this.activeVfxCount,
    };
  }

  private initPreallocatedChunks(): void {
    this.chunks.length = 0;
    for (let cz = 0; cz < CHUNKS_PER_ROW; cz++) {
      for (let cx = 0; cx < CHUNKS_PER_ROW; cx++) {
        const key = cx + cz * CHUNKS_PER_ROW;
        const bounds = chunkCoordToBounds(cx, cz);
        const isArena = isChunkOverlappingBounds(cx, cz, ARENA_BOUNDS);
        this.chunkArenaPinned[key] = isArena ? 1 : 0;
        this.chunkVisibleState[key] = isArena ? 1 : 0;
        this.chunkLodState[key] = 0;

        const group = new THREE.Group();
        group.name = `chunk-${cx}-${cz}`;
        group.visible = isArena;
        this.chunksGroup.add(group);

        const box = new THREE.Box3(
          new THREE.Vector3(bounds.minX, -1.5, bounds.minZ),
          new THREE.Vector3(bounds.maxX, 8, bounds.maxZ)
        );
        const sphere = new THREE.Sphere();
        box.getBoundingSphere(sphere);

        this.chunks.push({
          key,
          cx,
          cz,
          group,
          box,
          sphere,
          bounds,
          isArena,
          lodLevel: 0,
          terrainMeshes: [],
          groundMeshes: [],
          detailMeshes: [],
          farSilhouetteMeshes: [],
        });
      }
    }
  }

  private buildDebugChunkVisuals(): void {
    const linePoints: number[] = [];
    const half = CHUNK_SIZE * CHUNKS_PER_ROW * 0.5;
    const lineY = 1.15;
    for (let i = 0; i <= CHUNKS_PER_ROW; i++) {
      const coord = -half + i * CHUNK_SIZE;
      linePoints.push(coord, lineY, -half, coord, lineY, half);
      linePoints.push(-half, lineY, coord, half, lineY, coord);
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePoints, 3));
    const lineMat = new THREE.LineBasicMaterial({
      color: 0xe2f8ff,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      depthTest: false,
    });
    const lines = new THREE.LineSegments(lineGeo, lineMat);
    lines.renderOrder = 10;
    lines.frustumCulled = false;
    this.debugGroup.add(lines);
    this.debugLines = lines;

    const tileGeo = new THREE.PlaneGeometry(CHUNK_SIZE - 1.4, CHUNK_SIZE - 1.4);
    tileGeo.rotateX(-Math.PI / 2);
    const tileMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
    });
    const overlay = new THREE.InstancedMesh(tileGeo, tileMat, TOTAL_CHUNKS);
    overlay.renderOrder = 9;
    overlay.frustumCulled = false;

    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      const cxPos = (ch.bounds.minX + ch.bounds.maxX) * 0.5;
      const czPos = (ch.bounds.minZ + ch.bounds.maxZ) * 0.5;
      this.tmpMat4.makeScale(0, 0, 0);
      this.tmpMat4.setPosition(cxPos, 0.95, czPos);
      overlay.setMatrixAt(i, this.tmpMat4);
      overlay.setColorAt(i, this.debugColorLod0);
    }
    overlay.instanceMatrix.needsUpdate = true;
    if (overlay.instanceColor) overlay.instanceColor.needsUpdate = true;

    this.debugGroup.add(overlay);
    this.debugOverlayInst = overlay;
  }

  private refreshDebugChunkOverlay(): void {
    const overlay = this.debugOverlayInst;
    if (!overlay || !this.chunkDebugEnabled) return;

    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      const cxPos = (ch.bounds.minX + ch.bounds.maxX) * 0.5;
      const czPos = (ch.bounds.minZ + ch.bounds.maxZ) * 0.5;
      const s = ch.group.visible ? 1 : 0;
      this.tmpMat4.makeScale(s, s, s);
      this.tmpMat4.setPosition(cxPos, 0.95, czPos);
      overlay.setMatrixAt(i, this.tmpMat4);

      if (ch.isArena) {
        overlay.setColorAt(i, this.debugColorArena);
      } else if (ch.lodLevel === 0) {
        overlay.setColorAt(i, this.debugColorLod0);
      } else if (ch.lodLevel === 1) {
        overlay.setColorAt(i, this.debugColorLod1);
      } else {
        overlay.setColorAt(i, this.debugColorLod2);
      }
    }
    overlay.instanceMatrix.needsUpdate = true;
    if (overlay.instanceColor) overlay.instanceColor.needsUpdate = true;
  }

  public handleResize(): void {
    if (this.disposed) return;
    const width = Math.max(1, this.container.clientWidth);
    const height = Math.max(1, this.container.clientHeight);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private loadGltfImageWithRetry(url: string): Promise<ImageBitmap | HTMLImageElement> {
    const normalizedUrl = url.split('?')[0];
    const existing = this.gltfImagePromiseCache.get(normalizedUrl);
    if (existing) return existing;

    const promise = this.loadWithRetry(async () => {
      const res = await fetch(normalizedUrl);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} (${normalizedUrl})`);
      }
      const blob = await res.blob();
      if (typeof createImageBitmap === 'function') {
        return await createImageBitmap(blob);
      }
      const objUrl = URL.createObjectURL(blob);
      try {
        return await new Promise<HTMLImageElement>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve(img);
          img.onerror = () => reject(new Error(`Image decode failed: ${normalizedUrl}`));
          img.src = objUrl;
        });
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    }, normalizedUrl, 4).catch((err) => {
      this.gltfImagePromiseCache.delete(normalizedUrl);
      throw err;
    });

    this.gltfImagePromiseCache.set(normalizedUrl, promise);
    return promise;
  }

  private async loadWithRetry<T>(fn: () => Promise<T>, label: string, attempts = 3): Promise<T> {
    let lastErr: unknown;
    for (let i = 0; i < attempts; i++) {
      if (this.disposed) throw new Error('Renderer disposed');
      try {
        return await fn();
      } catch (err) {
        lastErr = err;
        if (i < attempts - 1) {
          await new Promise((r) => setTimeout(r, 250 * (i + 1)));
        }
      }
    }
    const detail = lastErr instanceof Error ? lastErr.message : String(lastErr);
    throw new Error(`Không tải được ${label}: ${detail}`);
  }

  public async loadWorld(onProgress?: (progress: WorldLoadProgress) => void): Promise<void> {
    onProgress?.({ percent: 6, stageLabel: 'Đang tải cấu hình bản đồ 3D...' });
    const manifest: MapManifest = await this.loadWithRetry(async () => {
      const res = await fetch(`${WORLD_BASE}map_manifest.json`);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return (await res.json()) as MapManifest;
    }, 'map_manifest.json');
    if (this.disposed) return;
    this.manifest = manifest;

    onProgress?.({ percent: 15, stageLabel: 'Đang dựng bầu khí quyển & mặt nước...' });
    this.applyAtmosphere(manifest.biomes[0]);
    this.buildWaterPools(manifest);
    this.buildBrazierLights(manifest);
    this.buildStaticColliderIndex(manifest);

    let doneCore = 0;
    const reportCore = () => {
      doneCore++;
      onProgress?.({
        percent: doneCore === 1 ? 30 : 45,
        stageLabel: 'Đang tải địa hình & thánh địa cổ...',
      });
    };

    await Promise.all([
      this.loadTerrain(manifest).then(reportCore),
      this.loadSanctum(manifest).then(reportCore),
    ]);
    if (this.disposed) return;

    await this.loadManifestPlacements(manifest, (loaded, total) => {
      const ratio = total > 0 ? loaded / total : 1;
      onProgress?.({
        percent: Math.round(45 + ratio * 33),
        stageLabel: `Đang dựng mô hình rừng 3D (${loaded}/${total})...`,
      });
    });
    if (this.disposed) return;

    // Finalize precomputed chunk bounding spheres & initial camera-view chunk visibility
    for (let i = 0; i < this.chunks.length; i++) {
      this.chunks[i].box.getBoundingSphere(this.chunks[i].sphere);
    }
    this.chunkStateDirty = true;
    this.updateChunkVisibility(true);

    onProgress?.({ percent: 80, stageLabel: 'Đang nạp sprite tướng cốt lõi...' });
    await this.spriteBank.preloadEssentialSprites();
    if (this.disposed) return;

    onProgress?.({ percent: 82, stageLabel: 'Đang tải trước toàn bộ hiệu ứng VFX & kỹ năng...' });
    await this.spriteBank.preloadAll((done, total) => {
      if (this.disposed) return;
      const ratio = total > 0 ? done / total : 1;
      onProgress?.({
        percent: Math.round(82 + ratio * 14),
        stageLabel: `Đang nạp toàn bộ VFX & kỹ năng (${done}/${total})...`,
      });
    });
    if (this.disposed) return;

    onProgress?.({ percent: 97, stageLabel: 'Đang khởi tạo bộ nhớ GPU cho hiệu ứng...' });
    this.warmupVfxPoolsAndTextures();

    onProgress?.({ percent: 100, stageLabel: 'Sẵn sàng tiến vào Thánh Địa' });
  }

  private warmupVfxPoolsAndTextures(): void {
    // Pre-allocate VFX rigs so first skill casts inside combat never allocate geometries/materials
    for (let i = 0; i < 16; i++) {
      const rig = this.getOrCreateSkillRig(i);
      rig.mesh.visible = false;
      rig.crossMeshA.visible = false;
      rig.crossMeshB.visible = false;
    }
    for (let i = 0; i < 12; i++) {
      const rig = this.getOrCreateBulletSheetRig(i);
      rig.mesh.visible = false;
      rig.crossMeshA.visible = false;
      rig.crossMeshB.visible = false;
    }
    for (let i = 0; i < 4; i++) {
      const zRig = this.getOrCreateZoneRig(i);
      zRig.mesh.visible = false;
      zRig.innerMesh.visible = false;
      zRig.pulseMesh.visible = false;
      const sRig = this.getOrCreateSlashRig(i);
      sRig.mesh.visible = false;
    }
    for (let i = 0; i < 2; i++) {
      const pRig = this.getOrCreateGlowProjRig(i);
      pRig.sprite.visible = false;
      const bRig = this.getOrCreateDoraemonBarrierRig(i);
      bRig.root.visible = false;
    }

    // Upload all preloaded sprite & VFX textures to GPU upfront to eliminate first-cast frame hitch
    const textures = this.spriteBank.getAllLoadedTextures();
    for (let i = 0; i < textures.length; i++) {
      try {
        this.renderer.initTexture(textures[i]);
      } catch {
        // Ignore software WebGL fallback limits
      }
    }

    if (!this.isSoftwareGl) {
      try {
        this.renderer.compile(this.scene, this.camera);
      } catch {
        // Ignore shader precompile warnings
      }
    }
  }

  private applyAtmosphere(biome: ManifestBiome | undefined): void {
    if (!biome) return;
    const atmo = biome.atmosphere;
    this.baseFogDensity = atmo.fogDensity;
    this.fog.color.setHex(atmo.fogHex);
    this.fog.density = atmo.fogDensity;
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.setHex(atmo.fogHex);
    }
    this.sunLight.color.setHex(atmo.sunHex);
    this.sunLight.intensity = atmo.sunIntensity;
    this.hemiLight.color.setHex(atmo.hemiSkyHex);
    this.hemiLight.groundColor.setHex(atmo.hemiGroundHex);
    this.hemiLight.intensity = atmo.hemiIntensity;
  }

  private loadCachedTexture(
    relativePath: string,
    options: { srgb?: boolean; repeat?: number; clamp?: boolean } = {}
  ): THREE.Texture {
    const url = `${WORLD_BASE}${relativePath.replace(/^\/+/, '')}`;
    const cacheKey = `${url}|${options.srgb ? 1 : 0}|${options.repeat ?? 1}|${options.clamp ? 1 : 0}`;
    const existing = this.loadedTextures.get(cacheKey);
    if (existing) return existing;

    const tex = this.textureLoader.load(url);
    tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
    if (options.repeat && options.repeat > 1) {
      tex.repeat.set(options.repeat, options.repeat);
    }
    tex.anisotropy = this.isSoftwareGl ? 1 : 4;
    this.loadedTextures.set(cacheKey, tex);
    return tex;
  }

  private loadTextureAsync(
    relativePath: string,
    options: { srgb?: boolean; repeat?: number; clamp?: boolean } = {}
  ): Promise<THREE.Texture> {
    const url = `${WORLD_BASE}${relativePath.replace(/^\/+/, '')}`;
    const cacheKey = `${url}|${options.srgb ? 1 : 0}|${options.repeat ?? 1}|${options.clamp ? 1 : 0}`;
    const existing = this.loadedTextures.get(cacheKey);
    if (existing && existing.image) return Promise.resolve(existing);

    return this.loadWithRetry(
      () =>
        this.textureLoader.loadAsync(url).then((tex) => {
          tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
          tex.wrapS = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
          tex.wrapT = options.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
          if (options.repeat && options.repeat > 1) {
            tex.repeat.set(options.repeat, options.repeat);
          }
          tex.anisotropy = this.isSoftwareGl ? 1 : 4;
          this.loadedTextures.set(cacheKey, tex);
          return tex;
        }),
      relativePath
    );
  }

  private async loadTerrain(manifest: MapManifest): Promise<void> {
    const [gltf, splatTex, grassTex, dirtTex, sandTex, rockTex] = await Promise.all([
      this.loadWithRetry(
        () => this.gltfLoader.loadAsync(`${WORLD_BASE}${manifest.files.terrainGlb}`),
        manifest.files.terrainGlb
      ),
      this.loadTextureAsync(manifest.files.splatMapPng, { srgb: false, clamp: true }),
      this.loadTextureAsync(manifest.files.terrainTextures[0], { srgb: true, repeat: 1 }),
      this.loadTextureAsync(manifest.files.terrainTextures[1], { srgb: true, repeat: 1 }),
      this.loadTextureAsync(manifest.files.terrainTextures[2], { srgb: true, repeat: 1 }),
      this.loadTextureAsync(manifest.files.terrainTextures[3], { srgb: true, repeat: 1 }),
    ]);
    if (this.disposed) return;

    let sharedTerrainMat: THREE.MeshLambertMaterial | null = null;
    gltf.scene.updateMatrixWorld(true);

    gltf.scene.traverse((obj) => {
      if (!(obj instanceof THREE.Mesh)) return;
      const srcGeom = obj.geometry as THREE.BufferGeometry;

      if (!sharedTerrainMat) {
        sharedTerrainMat = new THREE.MeshLambertMaterial({
          map: grassTex,
          vertexColors: Boolean(srcGeom.getAttribute('color')),
        });

        const srcMat = Array.isArray(obj.material) ? obj.material[0] : obj.material;
        if (srcMat instanceof THREE.MeshStandardMaterial && srcMat.normalMap) {
          sharedTerrainMat.normalMap = srcMat.normalMap;
          sharedTerrainMat.normalScale.copy(srcMat.normalScale);
        }

        sharedTerrainMat.onBeforeCompile = (shader) => {
          shader.uniforms.uSplatMap = { value: splatTex };
          shader.uniforms.uDirtMap = { value: dirtTex };
          shader.uniforms.uSandMap = { value: sandTex };
          shader.uniforms.uRockMap = { value: rockTex };
          shader.uniforms.uTileRepeat = { value: 24.0 };

          shader.fragmentShader =
            `
            uniform sampler2D uSplatMap;
            uniform sampler2D uDirtMap;
            uniform sampler2D uSandMap;
            uniform sampler2D uRockMap;
            uniform float uTileRepeat;
            ` + shader.fragmentShader;

          shader.fragmentShader = shader.fragmentShader.replace(
            '#include <map_fragment>',
            `
            #ifdef USE_MAP
              vec2 splatUv = clamp(vMapUv, 0.0, 1.0);
              vec2 tiledUv = vMapUv * uTileRepeat;
              vec4 splat = texture2D(uSplatMap, splatUv);
              float wSum = max(0.0001, splat.r + splat.g + splat.b + splat.a);
              vec4 w = splat / wSum;
              vec4 cGrass = texture2D(map, tiledUv);
              vec4 cDirt = texture2D(uDirtMap, tiledUv);
              vec4 cSand = texture2D(uSandMap, tiledUv);
              vec4 cRock = texture2D(uRockMap, tiledUv);
              vec4 blendedSplat = cGrass * w.r + cDirt * w.g + cSand * w.b + cRock * w.a;
              diffuseColor *= blendedSplat;
            #endif
            `
          );
        };
        sharedTerrainMat.customProgramCacheKey = () => 'terrain-splat-lambert-v1';
      }

      this.sliceTerrainMeshIntoChunks(obj, sharedTerrainMat);
      srcGeom.dispose();
    });

    this.groundCache.clear();
  }

  private sliceTerrainMeshIntoChunks(srcMesh: THREE.Mesh, sharedMat: THREE.Material): void {
    const srcGeom = srcMesh.geometry;
    const posAttr = srcGeom.getAttribute('position');
    if (!posAttr) return;

    const normAttr = srcGeom.getAttribute('normal');
    const uvAttr = srcGeom.getAttribute('uv');
    const colorAttr = srcGeom.getAttribute('color');
    const indexAttr = srcGeom.getIndex();
    const vertCount = posAttr.count;
    const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(vertCount / 3);

    const worldPos = new Float32Array(vertCount * 3);
    const matWorld = srcMesh.matrixWorld;
    for (let v = 0; v < vertCount; v++) {
      this.tmpVec3A.fromBufferAttribute(posAttr, v).applyMatrix4(matWorld);
      worldPos[v * 3] = this.tmpVec3A.x;
      worldPos[v * 3 + 1] = this.tmpVec3A.y;
      worldPos[v * 3 + 2] = this.tmpVec3A.z;
    }

    const triBuckets: number[][] = Array.from({ length: TOTAL_CHUNKS }, () => []);
    for (let t = 0; t < triCount; t++) {
      const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
      const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
      const cx = (worldPos[i0 * 3] + worldPos[i1 * 3] + worldPos[i2 * 3]) / 3;
      const cz = (worldPos[i0 * 3 + 2] + worldPos[i1 * 3 + 2] + worldPos[i2 * 3 + 2]) / 3;
      const chunkKey = worldToChunkKey(cx, cz);
      triBuckets[chunkKey].push(i0, i1, i2);
    }

    const remap = new Int32Array(vertCount);
    for (let key = 0; key < TOTAL_CHUNKS; key++) {
      const tris = triBuckets[key];
      if (tris.length === 0) continue;

      remap.fill(-1);
      const localVerts: number[] = [];
      const localIndices = new Uint16Array(tris.length);

      for (let k = 0; k < tris.length; k++) {
        const gv = tris[k];
        let lv = remap[gv];
        if (lv === -1) {
          lv = localVerts.length;
          remap[gv] = lv;
          localVerts.push(gv);
        }
        localIndices[k] = lv;
      }

      const lvCount = localVerts.length;
      const lPos = new Float32Array(lvCount * 3);
      const lNorm = normAttr ? new Float32Array(lvCount * 3) : null;
      const lUv = uvAttr ? new Float32Array(lvCount * 2) : null;
      const lCol = colorAttr ? new Float32Array(lvCount * colorAttr.itemSize) : null;

      for (let i = 0; i < lvCount; i++) {
        const gv = localVerts[i];
        lPos[i * 3] = worldPos[gv * 3];
        lPos[i * 3 + 1] = worldPos[gv * 3 + 1];
        lPos[i * 3 + 2] = worldPos[gv * 3 + 2];
        if (lNorm && normAttr) {
          lNorm[i * 3] = normAttr.getX(gv);
          lNorm[i * 3 + 1] = normAttr.getY(gv);
          lNorm[i * 3 + 2] = normAttr.getZ(gv);
        }
        if (lUv && uvAttr) {
          lUv[i * 2] = uvAttr.getX(gv);
          lUv[i * 2 + 1] = uvAttr.getY(gv);
        }
        if (lCol && colorAttr) {
          const itemSize = colorAttr.itemSize;
          lCol[i * itemSize] = colorAttr.getX(gv);
          if (itemSize > 1) lCol[i * itemSize + 1] = colorAttr.getY(gv);
          if (itemSize > 2) lCol[i * itemSize + 2] = colorAttr.getZ(gv);
          if (itemSize > 3) lCol[i * itemSize + 3] = colorAttr.getW(gv);
        }
      }

      const tileGeom = new THREE.BufferGeometry();
      tileGeom.setAttribute('position', new THREE.BufferAttribute(lPos, 3));
      if (lNorm) tileGeom.setAttribute('normal', new THREE.BufferAttribute(lNorm, 3));
      if (lUv) tileGeom.setAttribute('uv', new THREE.BufferAttribute(lUv, 2));
      if (lCol && colorAttr) {
        tileGeom.setAttribute('color', new THREE.BufferAttribute(lCol, colorAttr.itemSize));
      }
      tileGeom.setIndex(new THREE.BufferAttribute(localIndices, 1));
      tileGeom.computeBoundingBox();
      tileGeom.computeBoundingSphere();

      const tileMesh = new THREE.Mesh(tileGeom, sharedMat);
      tileMesh.receiveShadow = true;
      tileMesh.castShadow = false;
      tileMesh.frustumCulled = true;
      tileMesh.layers.enable(TERRAIN_LAYER);

      const chunk = this.chunks[key];
      chunk.group.add(tileMesh);
      chunk.terrainMeshes.push(tileMesh);
      if (tileGeom.boundingBox) {
        chunk.box.union(tileGeom.boundingBox);
      }

      this.terrainMeshes.push(tileMesh);
      this.terrainMeshesByChunk[key].push(tileMesh);
    }
  }

  private async loadSanctum(manifest: MapManifest): Promise<void> {
    const gltf = await this.loadWithRetry(
      () => this.gltfLoader.loadAsync(`${WORLD_BASE}${manifest.files.sanctumGlb}`),
      manifest.files.sanctumGlb
    );
    if (this.disposed) return;

    gltf.scene.updateMatrixWorld(true);
    const meshes: THREE.Mesh[] = [];
    gltf.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        meshes.push(obj);
      }
    });

    const worldBox = new THREE.Box3();
    for (let i = 0; i < meshes.length; i++) {
      const obj = meshes[i];
      obj.castShadow = true;
      obj.receiveShadow = true;
      obj.frustumCulled = true;

      obj.geometry.computeBoundingBox();
      obj.geometry.computeBoundingSphere();
      const box = obj.geometry.boundingBox;
      worldBox.setFromObject(obj);
      worldBox.getCenter(this.tmpVec3A);

      const chunkKey = worldToChunkKey(this.tmpVec3A.x, this.tmpVec3A.z);
      const chunk = this.chunks[chunkKey];
      chunk.group.attach(obj);
      chunk.box.union(worldBox);

      if (box) {
        const spanX = box.max.x - box.min.x;
        const spanZ = box.max.z - box.min.z;
        // Walkable sanctum dais floor & steps: include in terrain raycasts so actors stand on top of the 0.46m stone dais
        if (spanX > 4 && spanZ > 4 && box.max.y <= 0.6) {
          obj.layers.enable(TERRAIN_LAYER);
          this.terrainMeshes.push(obj);
          this.terrainMeshesByChunk[chunkKey].push(obj);
          chunk.terrainMeshes.push(obj);
        } else {
          chunk.detailMeshes.push(obj);
          if (box.max.y - box.min.y > 1.8) {
            this.occludableMeshes.push(obj);
          }
        }
      } else {
        chunk.detailMeshes.push(obj);
      }
    }

    this.groundCache.clear();
  }

  private buildWaterPools(manifest: MapManifest): void {
    const pools = manifest.pools;
    if (pools.length === 0) return;

    const waterY = manifest.waterLevel;
    const cols = Math.max(1, Math.ceil(Math.sqrt(pools.length)));
    const rows = Math.max(1, Math.ceil(pools.length / cols));
    const atlasTex = this.createWaterPoolAtlasTexture(pools, cols, rows);

    const sharedMat = new THREE.MeshLambertMaterial({
      color: 0xffffff,
      emissive: 0x0d2d38,
      emissiveIntensity: 0.45,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      alphaMap: atlasTex,
      depthWrite: false,
    });

    sharedMat.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = this.waterShaderUniform.uTime;
      shader.uniforms.uRipples = this.waterShaderUniform.uRipples;

      shader.vertexShader =
        `varying vec3 vWaterWorldPos;\n` +
        shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `
          #include <worldpos_vertex>
          vWaterWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;
          `
        );

      shader.fragmentShader =
        `
        uniform float uTime;
        uniform vec4 uRipples[${MAX_SHADER_RIPPLES}];
        varying vec3 vWaterWorldPos;
        ` +
        shader.fragmentShader.replace(
          '#include <alphamap_fragment>',
          `
          #include <alphamap_fragment>
          float waveA = sin(vWaterWorldPos.x * 2.1 + uTime * 1.9 + cos(vWaterWorldPos.z * 1.7 - uTime * 1.3));
          float waveB = cos(vWaterWorldPos.z * 2.6 - uTime * 1.6 + sin(vWaterWorldPos.x * 1.4 + uTime * 1.1));
          float caustic = smoothstep(0.45, 0.98, 0.5 + 0.25 * (waveA + waveB));
          diffuseColor.rgb += vec3(0.05, 0.12, 0.14) * caustic;

          float rippleFoam = 0.0;
          for (int i = 0; i < ${MAX_SHADER_RIPPLES}; i++) {
            vec4 rp = uRipples[i];
            float age = uTime - rp.z;
            if (age >= 0.0 && age < 1.35) {
              float d = distance(vWaterWorldPos.xz, rp.xy);
              float radius = 0.22 + age * (1.85 + rp.w * 0.4);
              float ringDist = abs(d - radius);
              float ring = exp(-ringDist * ringDist * 26.0) * (1.0 - age / 1.35);
              float ringInner = exp(-abs(d - radius * 0.62) * abs(d - radius * 0.62) * 34.0) * 0.55 * (1.0 - age / 1.35);
              rippleFoam += (ring + ringInner) * rp.w;
            }
          }
          rippleFoam = clamp(rippleFoam, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.97, 1.0), rippleFoam * 0.72);
          diffuseColor.a = clamp(diffuseColor.a + rippleFoam * 0.22 * step(0.08, diffuseColor.a), 0.0, 0.96);
          `
        );
    };
    sharedMat.customProgramCacheKey = () => 'water-ripples-shared-v2';
    this.sharedWaterMaterial = sharedMat;

    const poolColor = new THREE.Color();
    for (let i = 0; i < pools.length; i++) {
      const pool = pools[i];
      const geom = new THREE.PlaneGeometry(pool.planeWidth, pool.planeDepth, 1, 1);
      geom.rotateX(-Math.PI / 2);

      // Remap UVs into this pool's atlas tile with 2px inset padding
      const col = i % cols;
      const row = Math.floor(i / cols);
      const padU = 2 / (cols * 128);
      const padV = 2 / (rows * 128);
      const u0 = col / cols + padU;
      const u1 = (col + 1) / cols - padU;
      const v1 = 1 - row / rows - padV;
      const v0 = 1 - (row + 1) / rows + padV;
      const uv = geom.getAttribute('uv');
      for (let vi = 0; vi < uv.count; vi++) {
        uv.setXY(
          vi,
          THREE.MathUtils.lerp(u0, u1, uv.getX(vi)),
          THREE.MathUtils.lerp(v0, v1, uv.getY(vi))
        );
      }
      uv.needsUpdate = true;

      poolColor.setHex(pool.id === 'violet_spring' ? 0x3b8ea5 : 0x2a8896);
      const vColors = new Float32Array(uv.count * 3);
      for (let vi = 0; vi < uv.count; vi++) {
        vColors[vi * 3] = poolColor.r;
        vColors[vi * 3 + 1] = poolColor.g;
        vColors[vi * 3 + 2] = poolColor.b;
      }
      geom.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
      geom.computeBoundingBox();
      geom.computeBoundingSphere();

      const mesh = new THREE.Mesh(geom, sharedMat);
      mesh.position.set(pool.centerX, waterY, pool.centerZ);
      mesh.receiveShadow = false;
      mesh.frustumCulled = true;
      mesh.renderOrder = 2;

      const chunkKey = worldToChunkKey(pool.centerX, pool.centerZ);
      const chunk = this.chunks[chunkKey];
      chunk.group.add(mesh);
      chunk.detailMeshes.push(mesh);
      chunk.box.min.x = Math.min(chunk.box.min.x, pool.centerX - pool.planeWidth * 0.5);
      chunk.box.max.x = Math.max(chunk.box.max.x, pool.centerX + pool.planeWidth * 0.5);
      chunk.box.min.z = Math.min(chunk.box.min.z, pool.centerZ - pool.planeDepth * 0.5);
      chunk.box.max.z = Math.max(chunk.box.max.z, pool.centerZ + pool.planeDepth * 0.5);
    }
  }

  private createWaterPoolAtlasTexture(
    pools: ManifestPool[],
    cols: number,
    rows: number
  ): THREE.CanvasTexture {
    const cellSize = 128;
    const canvas = document.createElement('canvas');
    canvas.width = cols * cellSize;
    canvas.height = rows * cellSize;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    const drawLobe = (pool: ManifestPool, lobe: ManifestPoolLobe, ox: number, oy: number) => {
      const u = (lobe.x - pool.centerX) / pool.planeWidth + 0.5;
      const v = (lobe.z - pool.centerZ) / pool.planeDepth + 0.5;
      const rx = (lobe.rx / pool.planeWidth) * cellSize;
      const rz = (lobe.rz / pool.planeDepth) * cellSize;
      const cx = ox + u * cellSize;
      const cz = oy + v * cellSize;

      ctx.save();
      ctx.translate(cx, cz);
      ctx.scale(1, rz / Math.max(1, rx));
      const grad = ctx.createRadialGradient(0, 0, rx * 0.45, 0, 0, rx * 1.12);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.78, 'rgba(255,255,255,0.92)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < pools.length; i++) {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const ox = col * cellSize;
      const oy = row * cellSize;
      drawLobe(pools[i], pools[i].lobeA, ox, oy);
      drawLobe(pools[i], pools[i].lobeB, ox, oy);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.NoColorSpace;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  }



  private buildBrazierLights(manifest: MapManifest): void {
    const braziers = manifest.structures.braziers;
    const glowTex = this.spriteBank.getGlowDiscTexture();
    const enableDynamicLight =
      this.graphicsSettings.brazierLights &&
      this.graphicsSettings.preset === 'high' &&
      !this.isSoftwareGl;

    // Warm additive flame halos (zero PBR shader loop overhead) + single central PointLight only on High
    for (let i = 0; i < braziers.length; i++) {
      const b = braziers[i];
      const haloMat = new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffa44c,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      });
      const halo = new THREE.Sprite(haloMat);
      halo.position.set(b.x, b.y + 1.38, b.z);
      halo.scale.set(2.4, 2.4, 1);
      halo.renderOrder = 3;
      this.brazierLightsGroup.add(halo);
      this.brazierHalos.push({
        sprite: halo,
        baseScale: 2.4,
        phase: i * 1.37,
      });
    }

    if (braziers.length > 0) {
      const light = new THREE.PointLight(0xff9b42, 2.4, 18, 1.6);
      light.position.set(0, 2.2, 0);
      light.castShadow = false;
      light.visible = enableDynamicLight;
      this.brazierLightsGroup.add(light);
      this.brazierPointLights.push({
        light,
        baseIntensity: 2.4,
        phase: 0.4,
      });
    }
  }

  private measureGltfFootprint(gltf: GLTF, mode: 'rock' | 'tree_trunk'): GltfFootprint {
    gltf.scene.updateMatrixWorld(true);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let count = 0;

    const minY = mode === 'rock' ? -0.45 : -0.35;
    const maxY = mode === 'rock' ? 2.25 : 0.88;

    const scan = (yLow: number, yHigh: number) => {
      minX = Infinity;
      maxX = -Infinity;
      minZ = Infinity;
      maxZ = -Infinity;
      count = 0;
      gltf.scene.traverse((node) => {
        if (!(node instanceof THREE.Mesh)) return;
        const mat = Array.isArray(node.material) ? node.material[0] : node.material;
        const matName = (mat?.name || '').toLowerCase();
        if (mode === 'tree_trunk' && (matName.includes('leaf') || matName.includes('leaves'))) {
          return;
        }
        const pos = node.geometry.getAttribute('position');
        if (!pos) return;
        for (let i = 0; i < pos.count; i++) {
          this.tmpVec3A.fromBufferAttribute(pos, i).applyMatrix4(node.matrixWorld);
          if (this.tmpVec3A.y < yLow || this.tmpVec3A.y > yHigh) continue;
          if (this.tmpVec3A.x < minX) minX = this.tmpVec3A.x;
          if (this.tmpVec3A.x > maxX) maxX = this.tmpVec3A.x;
          if (this.tmpVec3A.z < minZ) minZ = this.tmpVec3A.z;
          if (this.tmpVec3A.z > maxZ) maxZ = this.tmpVec3A.z;
          count++;
        }
      });
    };

    scan(minY, maxY);
    if (mode === 'tree_trunk' && count < 4) {
      scan(-0.35, 1.85);
    }

    if (count === 0 || !Number.isFinite(minX)) {
      return mode === 'rock' ? { cx: 0, cz: 0, radius: 1.25 } : { cx: 0, cz: 0, radius: 0.48 };
    }

    const cx = (minX + maxX) * 0.5;
    const cz = (minZ + maxZ) * 0.5;
    const avgHalfSpan = ((maxX - minX) + (maxZ - minZ)) * 0.25;
    const radius =
      mode === 'rock'
        ? THREE.MathUtils.clamp(avgHalfSpan * 0.9, 0.45, 2.2)
        : THREE.MathUtils.clamp(avgHalfSpan * 0.85, 0.34, 0.95);
    return { cx, cz, radius };
  }

  private buildStaticColliderIndex(
    manifest: MapManifest,
    loadedGltfs?: Map<string, GLTF>
  ): void {
    const colliders: StaticColliderCircle[] = [];

    // Central sanctuary monument + plinth step on the dais at (0, 0)
    colliders.push({ x: 0, z: 0, radius: 1.85, kind: 'pillar' });

    for (const p of manifest.structures.pillars) {
      colliders.push({ x: p.x, z: p.z, radius: 1.02, kind: 'pillar' });
    }
    for (const b of manifest.structures.braziers) {
      colliders.push({ x: b.x, z: b.z, radius: 0.72, kind: 'brazier' });
    }
    for (const s of manifest.structures.stelae) {
      colliders.push({ x: s.x, z: s.z, radius: 0.74, kind: 'stela' });
    }

    const footprintCache = new Map<string, GltfFootprint>();
    const getFootprint = (gltfName: string, mode: 'rock' | 'tree_trunk'): GltfFootprint => {
      const key = `${gltfName}|${mode}`;
      const cached = footprintCache.get(key);
      if (cached) return cached;
      const gltf = loadedGltfs?.get(gltfName);
      const fp = gltf
        ? this.measureGltfFootprint(gltf, mode)
        : mode === 'rock'
          ? { cx: 0, cz: 0, radius: 1.35 }
          : { cx: 0, cz: 0, radius: 0.5 };
      footprintCache.set(key, fp);
      return fp;
    };

    for (const pl of manifest.placements) {
      const recipe = manifest.recipes[pl.recipeKey];
      if (!recipe) continue;
      const isTree = pl.layer === 'canopy';
      const isRock =
        pl.layer === 'mid' &&
        (pl.recipeKey.includes('rock') || recipe.gltf.toLowerCase().startsWith('rock'));
      if (!isTree && !isRock) continue;

      const totalScale = pl.scale * recipe.baseScale;
      const fp = getFootprint(recipe.gltf, isRock ? 'rock' : 'tree_trunk');
      const cosY = Math.cos(pl.rotY);
      const sinY = Math.sin(pl.rotY);
      const worldX = pl.x + (fp.cx * cosY + fp.cz * sinY) * totalScale;
      const worldZ = pl.z + (-fp.cx * sinY + fp.cz * cosY) * totalScale;
      const worldRadius = isRock
        ? THREE.MathUtils.clamp(fp.radius * totalScale, 0.55, 3.2)
        : THREE.MathUtils.clamp(fp.radius * totalScale, 0.38, 1.25);

      colliders.push({
        x: worldX,
        z: worldZ,
        radius: worldRadius,
        kind: isRock ? 'rock' : 'tree_trunk',
      });
    }

    this.staticColliders = colliders;

    // Keep any chunk containing combat obstacles inside ARENA_BOUNDS permanently visible
    for (let i = 0; i < this.chunks.length; i++) {
      const ch = this.chunks[i];
      const basePinned = isChunkOverlappingBounds(ch.cx, ch.cz, ARENA_BOUNDS);
      ch.isArena = basePinned;
      this.chunkArenaPinned[i] = basePinned ? 1 : 0;
    }
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (
        c.x + c.radius >= ARENA_BOUNDS.minX &&
        c.x - c.radius <= ARENA_BOUNDS.maxX &&
        c.z + c.radius >= ARENA_BOUNDS.minZ &&
        c.z - c.radius <= ARENA_BOUNDS.maxZ
      ) {
        const key = worldToChunkKey(c.x, c.z);
        this.chunks[key].isArena = true;
        this.chunkArenaPinned[key] = 1;
      }
    }
  }

  private getOrLoadGltf(gltfName: string, gltfDir: string): Promise<GLTF> {
    const existing = this.loadedGltfCache.get(gltfName);
    if (existing) return existing;
    const url = `${WORLD_BASE}${gltfDir.replace(/^\/+|\/+$/g, '')}/${gltfName}.gltf`;
    const promise = this.loadWithRetry(() => this.gltfLoader.loadAsync(url), `${gltfName}.gltf`);
    this.loadedGltfCache.set(gltfName, promise);
    return promise;
  }

  private createRecipeMaterial(
    baseMat: THREE.Material,
    recipe: ManifestRecipe,
    gltfDir: string
  ): THREE.Material {
    const src = baseMat instanceof THREE.MeshStandardMaterial ? baseMat : null;
    if (!src) {
      return baseMat.clone();
    }

    const matName = (src.name || '').toLowerCase();
    const isBark = matName.includes('bark');
    const isLeaf = matName.includes('leaves') || matName.includes('leaf');
    const isRock = matName.includes('rock');
    const isFoliage =
      isLeaf ||
      matName.includes('grass') ||
      matName.includes('flower') ||
      matName.includes('petal') ||
      matName.includes('clover');

    // MeshLambertMaterial skips GGX PBR + PMREM cubemap sampling per fragment (~4-6x faster on dense foliage)
    const lambert = new THREE.MeshLambertMaterial({
      name: src.name,
      color: src.color.clone(),
      map: src.map,
      alphaTest: src.alphaTest,
      transparent: src.transparent,
      side: isFoliage ? THREE.DoubleSide : src.side,
      vertexColors: src.vertexColors,
    });

    if (isFoliage && lambert.map) {
      lambert.alphaTest = Math.max(lambert.alphaTest, 0.42);
      lambert.transparent = false;
    }

    if (isBark && recipe.barkTintHex !== undefined) {
      lambert.color.setHex(recipe.barkTintHex);
      if (recipe.key.includes('birch')) {
        lambert.map = this.loadCachedTexture('assets/custom_textures/birch_bark.png', { srgb: true });
      }
    } else if (!isBark && recipe.tintHex !== undefined) {
      lambert.color.setHex(recipe.tintHex);
    }

    if (isLeaf && recipe.leafTexture) {
      lambert.map = this.loadCachedTexture(`${gltfDir}/${recipe.leafTexture}`, { srgb: true });
      lambert.alphaTest = 0.42;
      lambert.transparent = false;
    }

    if (isRock && recipe.rockTexture) {
      const texPath =
        recipe.rockTexture === 'cold_slate'
          ? 'assets/custom_textures/cold_slate.png'
          : `${gltfDir}/${recipe.rockTexture}`;
      lambert.map = this.loadCachedTexture(texPath, { srgb: true });
    }

    const windKind = resolveFoliageWindKind({
      layer: recipe.layer,
      gltf: recipe.gltf,
      materialName: src.name || '',
    });
    applyFoliageWindToMaterial(lambert, windKind, this.foliageWindUniforms);

    lambert.needsUpdate = true;
    return lambert;
  }

  private ensureSharedFarLodAssets(): void {
    if (!this.farTreeGeo) {
      const trunkBase = new THREE.CylinderGeometry(0.16, 0.28, 1.5, 5, 1, true);
      trunkBase.translate(0, 0.75, 0);
      const trunk = trunkBase.toNonIndexed();
      trunkBase.dispose();
      trunk.deleteAttribute('uv');
      const trunkCount = trunk.getAttribute('position').count;
      const trunkColors = new Float32Array(trunkCount * 3);
      for (let i = 0; i < trunkCount; i++) {
        trunkColors[i * 3] = 0.28;
        trunkColors[i * 3 + 1] = 0.2;
        trunkColors[i * 3 + 2] = 0.14;
      }
      trunk.setAttribute('color', new THREE.BufferAttribute(trunkColors, 3));

      const crownBase = new THREE.ConeGeometry(1.3, 3.0, 6, 1, false);
      crownBase.translate(0, 2.55, 0);
      const crown = crownBase.toNonIndexed();
      crownBase.dispose();
      crown.deleteAttribute('uv');
      const crownCount = crown.getAttribute('position').count;
      const crownColors = new Float32Array(crownCount * 3);
      for (let i = 0; i < crownCount; i++) {
        crownColors[i * 3] = 0.78;
        crownColors[i * 3 + 1] = 0.84;
        crownColors[i * 3 + 2] = 0.74;
      }
      crown.setAttribute('color', new THREE.BufferAttribute(crownColors, 3));

      const merged = mergeGeometries([trunk, crown], false);
      trunk.dispose();
      crown.dispose();
      if (merged) {
        merged.computeBoundingBox();
        merged.computeBoundingSphere();
        this.farTreeGeo = merged;
      }
    }

    if (!this.farTreeMat) {
      this.farTreeMat = new THREE.MeshLambertMaterial({
        color: 0xffffff,
        vertexColors: true,
      });
    }

    if (!this.farRockGeo) {
      const rock = new THREE.DodecahedronGeometry(0.9, 0);
      rock.translate(0, 0.55, 0);
      rock.computeBoundingBox();
      rock.computeBoundingSphere();
      this.farRockGeo = rock;
    }

    if (!this.farRockMat) {
      this.farRockMat = new THREE.MeshLambertMaterial({
        color: 0x76807b,
      });
    }
  }

  private async loadManifestPlacements(
    manifest: MapManifest,
    onGltfProgress?: (loaded: number, total: number) => void
  ): Promise<void> {
    const uniqueGltfs = [...new Set(Object.values(manifest.recipes).map((r) => r.gltf))];
    let loadedGltfs = 0;
    onGltfProgress?.(0, uniqueGltfs.length);
    const loadedGltfMap = new Map<string, GLTF>();
    const GLTF_POOL_CONCURRENCY = 4;
    let gltfCursor = 0;
    const runGltfWorker = async () => {
      while (!this.disposed && gltfCursor < uniqueGltfs.length) {
        const g = uniqueGltfs[gltfCursor++];
        const res = await this.getOrLoadGltf(g, manifest.files.gltfDir);
        if (this.disposed) return;
        loadedGltfMap.set(g, res);
        loadedGltfs++;
        onGltfProgress?.(loadedGltfs, uniqueGltfs.length);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(GLTF_POOL_CONCURRENCY, uniqueGltfs.length) }, () => runGltfWorker())
    );
    if (this.disposed) return;

    // Rebuild static colliders using exact GLTF vertex footprints + baseScale + rotY
    this.buildStaticColliderIndex(manifest, loadedGltfMap);
    if (this.engineRef) {
      this.engineRef.setExternal3DCollision(this.buildExternalCollisionConfig());
    }

    this.ensureSharedFarLodAssets();

    // Cache prepared materials & primitive geometries ONCE across all 81 chunks
    const recipeVisualCache = new Map<
      string,
      {
        recipe: ManifestRecipe;
        parts: Array<{ geometry: THREE.BufferGeometry; material: THREE.Material; childMatrix: THREE.Matrix4 }>;
      }
    >();

    const getRecipeVisuals = async (recipeKey: string) => {
      const existing = recipeVisualCache.get(recipeKey);
      if (existing) return existing;
      const recipe = manifest.recipes[recipeKey];
      if (!recipe) return null;
      const gltf = await this.loadedGltfCache.get(recipe.gltf);
      if (!gltf || this.disposed) return null;
      gltf.scene.updateMatrixWorld(true);
      const parts: Array<{
        geometry: THREE.BufferGeometry;
        material: THREE.Material;
        childMatrix: THREE.Matrix4;
      }> = [];
      gltf.scene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          const mat = this.createRecipeMaterial(
            Array.isArray(node.material) ? node.material[0] : node.material,
            recipe,
            manifest.files.gltfDir
          );
          parts.push({
            geometry: node.geometry,
            material: mat,
            childMatrix: node.matrixWorld.clone(),
          });
        }
      });
      const entry = { recipe, parts };
      recipeVisualCache.set(recipeKey, entry);
      return entry;
    };

    // Assign placements into pre-allocated 9x9 (40m) chunks ONCE at load time
    const chunkBuckets: ManifestPlacement[][] = Array.from({ length: TOTAL_CHUNKS }, () => []);
    for (let i = 0; i < manifest.placements.length; i++) {
      const pl = manifest.placements[i];
      const chunkKey = worldToChunkKey(pl.x, pl.z);
      chunkBuckets[chunkKey].push(pl);
    }

    const dummyObj = new THREE.Object3D();
    const finalMatrix = new THREE.Matrix4();
    const instanceColor = new THREE.Color();

    for (let key = 0; key < TOTAL_CHUNKS; key++) {
      const chunkItems = chunkBuckets[key];
      if (chunkItems.length === 0) continue;

      const chunk = this.chunks[key];
      const groupedByRecipe = new Map<string, ManifestPlacement[]>();
      const farTrees: ManifestPlacement[] = [];
      const farRocks: ManifestPlacement[] = [];

      for (let i = 0; i < chunkItems.length; i++) {
        const pl = chunkItems[i];
        this.tmpVec3A.set(pl.x, pl.y, pl.z);
        chunk.box.expandByPoint(this.tmpVec3A);

        let arr = groupedByRecipe.get(pl.recipeKey);
        if (!arr) {
          arr = [];
          groupedByRecipe.set(pl.recipeKey, arr);
        }
        arr.push(pl);

        if (pl.layer === 'canopy') {
          farTrees.push(pl);
        } else if (pl.layer === 'mid' && pl.recipeKey.includes('rock_large')) {
          farRocks.push(pl);
        }
      }

      // Canopy height overhang inside chunk boundingBox
      chunk.box.max.y = Math.max(chunk.box.max.y, 12);

      for (const [recipeKey, items] of groupedByRecipe) {
        const cached = await getRecipeVisuals(recipeKey);
        if (!cached || cached.parts.length === 0 || items.length === 0) continue;
        const isGroundFoliage = cached.recipe.layer === 'ground';

        for (const part of cached.parts) {
          const inst = new THREE.InstancedMesh(part.geometry, part.material, items.length);
          const isLargeRock =
            cached.recipe.layer === 'mid' && cached.recipe.key.includes('rock_large');
          inst.castShadow = cached.recipe.layer === 'canopy' || isLargeRock;
          inst.receiveShadow = !isGroundFoliage;
          inst.frustumCulled = true;

          for (let i = 0; i < items.length; i++) {
            const item = items[i];
            const s = item.scale * cached.recipe.baseScale;
            dummyObj.position.set(item.x, item.y, item.z);
            dummyObj.rotation.set(item.tiltX, item.rotY, item.tiltZ, 'YXZ');
            dummyObj.scale.set(s, s, s);
            dummyObj.updateMatrix();

            finalMatrix.multiplyMatrices(dummyObj.matrix, part.childMatrix);
            inst.setMatrixAt(i, finalMatrix);

            const shade = 0.84 + item.tint * 0.28;
            instanceColor.setRGB(shade, shade, shade);
            inst.setColorAt(i, instanceColor);
          }

          inst.instanceMatrix.needsUpdate = true;
          if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
          inst.computeBoundingBox();
          inst.computeBoundingSphere();

          chunk.group.add(inst);
          this.instancedMeshes.push(inst);
          if (isGroundFoliage) {
            chunk.groundMeshes.push(inst);
          } else {
            chunk.detailMeshes.push(inst);
          }
        }
      }

      // LOD 2 shared low-poly tree & large rock silhouettes
      if (farTrees.length > 0 && this.farTreeGeo && this.farTreeMat) {
        const inst = new THREE.InstancedMesh(this.farTreeGeo, this.farTreeMat, farTrees.length);
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = true;
        inst.visible = false;

        for (let i = 0; i < farTrees.length; i++) {
          const item = farTrees[i];
          const recipe = manifest.recipes[item.recipeKey];
          const s = item.scale * (recipe ? recipe.baseScale : 1);
          dummyObj.position.set(item.x, item.y, item.z);
          dummyObj.rotation.set(0, item.rotY, 0);
          dummyObj.scale.set(s, s, s);
          dummyObj.updateMatrix();
          inst.setMatrixAt(i, dummyObj.matrix);

          if (recipe?.tintHex !== undefined) {
            instanceColor.setHex(recipe.tintHex);
          } else {
            const shade = 0.72 + item.tint * 0.26;
            instanceColor.setRGB(shade * 0.8, shade, shade * 0.72);
          }
          inst.setColorAt(i, instanceColor);
        }

        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingBox();
        inst.computeBoundingSphere();

        chunk.group.add(inst);
        this.instancedMeshes.push(inst);
        chunk.farSilhouetteMeshes.push(inst);
      }

      if (farRocks.length > 0 && this.farRockGeo && this.farRockMat) {
        const inst = new THREE.InstancedMesh(this.farRockGeo, this.farRockMat, farRocks.length);
        inst.castShadow = false;
        inst.receiveShadow = false;
        inst.frustumCulled = true;
        inst.visible = false;

        for (let i = 0; i < farRocks.length; i++) {
          const item = farRocks[i];
          const recipe = manifest.recipes[item.recipeKey];
          const s = item.scale * (recipe ? recipe.baseScale : 1);
          dummyObj.position.set(item.x, item.y, item.z);
          dummyObj.rotation.set(item.tiltX, item.rotY, item.tiltZ, 'YXZ');
          dummyObj.scale.set(s, s, s);
          dummyObj.updateMatrix();
          inst.setMatrixAt(i, dummyObj.matrix);

          const shade = 0.75 + item.tint * 0.25;
          instanceColor.setRGB(shade, shade, shade);
          inst.setColorAt(i, instanceColor);
        }

        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
        inst.computeBoundingBox();
        inst.computeBoundingSphere();

        chunk.group.add(inst);
        this.instancedMeshes.push(inst);
        chunk.farSilhouetteMeshes.push(inst);
      }
    }
  }

  private isInScene(x3d: number, y3d: number, z3d: number, radius = 2.0): boolean {
    const dx = x3d - this.camFocusPos.x;
    const dz = z3d - this.camFocusPos.z;
    const activeRadius = Math.max(
      this.graphicsSettings.renderDistanceMeters + 12,
      resolveViewRadiusForDistance(this.graphicsSettings.renderDistanceMeters) * CHUNK_SIZE
    );
    const maxR = activeRadius + Math.min(radius, 8);
    if (dx * dx + dz * dz > maxR * maxR) {
      return false;
    }
    this.cullSphere.center.set(x3d, y3d, z3d);
    this.cullSphere.radius = radius;
    return this.frustum.intersectsSphere(this.cullSphere);
  }

  /**
   * Raycast thẳng xuống CHỈ mesh địa hình thuộc chunk tại (x, z) (layer TERRAIN_LAYER), có cache theo ô lưới 0.25m.
   */
  public groundHeightAt(x: number, z: number): number {
    if (this.terrainMeshes.length === 0) return 0;

    const gx = Math.round(x / GROUND_CACHE_STEP);
    const gz = Math.round(z / GROUND_CACHE_STEP);
    const key = (gx + 4096) * 8192 + (gz + 4096);
    const cached = this.groundCache.get(key);
    if (cached !== undefined) return cached;

    this.groundRayOrigin.set(x, 120, z);
    this.groundRaycaster.set(this.groundRayOrigin, this.groundRayDir);
    const chunkKey = worldToChunkKey(x, z);
    const localMeshes = this.terrainMeshesByChunk[chunkKey];
    let hits =
      localMeshes && localMeshes.length > 0
        ? this.groundRaycaster.intersectObjects(localMeshes, false)
        : [];
    if (hits.length === 0) {
      hits = this.groundRaycaster.intersectObjects(this.terrainMeshes, false);
    }
    const y = hits.length > 0 ? hits[0].point.y : 0;

    if (this.groundCache.size > 32768) {
      this.groundCache.clear();
    }
    this.groundCache.set(key, y);
    return y;
  }

  private resolveWalkableGroundY(x3d: number, z3d: number): number {
    const rawY = this.groundHeightAt(x3d, z3d);
    const waterY = this.manifest?.waterLevel;
    if (waterY !== undefined && rawY < waterY) {
      return Math.max(rawY, waterY - 0.46);
    }
    return rawY;
  }

  private spawnWaterRipple(x3d: number, z3d: number, strength = 1.0): void {
    const waterY = this.manifest?.waterLevel ?? -0.18;
    const vec = this.shaderRippleVecs[this.shaderRippleCursor];
    vec.set(x3d, z3d, this.simTime, strength);
    this.shaderRippleCursor = (this.shaderRippleCursor + 1) % MAX_SHADER_RIPPLES;

    let slot: WaterRippleRig | null = null;
    for (let i = 0; i < this.waterRipplePool.length; i++) {
      if (!this.waterRipplePool[i].active) {
        slot = this.waterRipplePool[i];
        break;
      }
    }
    if (!slot && this.waterRipplePool.length > 0) {
      slot = this.waterRipplePool[this.shaderRippleCursor % this.waterRipplePool.length];
    }
    if (!slot) return;

    slot.active = true;
    slot.age = 0;
    slot.duration = 0.72 + Math.min(0.35, strength * 0.16);
    slot.maxRadius = 1.05 + strength * 0.55;
    slot.baseOpacity = THREE.MathUtils.clamp(0.45 + strength * 0.22, 0.35, 0.85);
    slot.mesh.visible = true;
    slot.mesh.position.set(x3d, waterY + 0.015, z3d);
    slot.mesh.scale.setScalar(0.28);
    slot.material.opacity = slot.baseOpacity;
  }

  private maybeEmitWaterRipple(
    entityKey: number,
    x3d: number,
    z3d: number,
    speed2d: number,
    isDash: boolean
  ): void {
    if (speed2d < 14 && !isDash) return;
    if (!this.isPointInWater(x3d, z3d)) return;

    const interval = isDash ? 0.09 : 0.22;
    const last = this.rippleEmitCooldowns.get(entityKey) ?? -999;
    if (this.simTime - last < interval) return;

    this.rippleEmitCooldowns.set(entityKey, this.simTime);
    this.spawnWaterRipple(x3d, z3d, isDash ? 1.25 : 0.85);
  }

  private updateWaterRipples(dt: number): void {
    this.waterShaderUniform.uTime.value = this.simTime;

    for (let i = 0; i < this.waterRipplePool.length; i++) {
      const rp = this.waterRipplePool[i];
      if (!rp.active) continue;
      rp.age += dt;
      const t = rp.age / rp.duration;
      if (t >= 1) {
        rp.active = false;
        rp.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - (1 - t) * (1 - t);
      const radius = 0.28 + easeOut * (rp.maxRadius - 0.28);
      rp.mesh.scale.setScalar(radius);
      rp.material.opacity = rp.baseOpacity * (1 - t) * (1 - t);
    }
  }

  private resolveActorAnimClip(actor: ActorSnapshot): {
    anim: SpriteAnimKey;
    frameIndex: number;
    anchorY: number;
    heightMeters: number;
  } {
    const anim: SpriteAnimKey =
      actor.animState === 'attack'
        ? 'attack'
        : actor.animState === 'running'
          ? 'running'
          : 'idle';

    const info = this.spriteBank.getHeroSpriteClipInfo(actor.heroId, anim);
    let frameIndex = 0;

    if (actor.heroId === 'doraemon') {
      if (actor.doraemonFlightActive) {
        frameIndex = Math.floor(this.simTime * 18) % 7;
      } else if (anim === 'attack') {
        frameIndex = Math.min(6, Math.floor(actor.attackProgress * 7));
      } else if (anim === 'running') {
        frameIndex = Math.floor((actor.walkDist / 16) % 7);
      } else {
        frameIndex = 7;
      }
    } else if (anim === 'attack') {
      frameIndex = Math.min(info.frameCount - 1, Math.floor(actor.attackProgress * info.frameCount));
    } else if (anim === 'running') {
      // Frame synced to distance traveled so feet never slide
      frameIndex = Math.floor((actor.walkDist / 16) % info.frameCount);
    } else {
      frameIndex = Math.floor(this.simTime * 8) % info.frameCount;
    }

    return {
      anim,
      frameIndex,
      anchorY: info.anchorY,
      heightMeters: info.heightMeters,
    };
  }

  private updateActorRig(
    rig: ActorVisualRig,
    actor: ActorSnapshot | null,
    camYaw: number,
    showTeamRing: boolean
  ): void {
    if (!actor || actor.hp <= 0 || actor.kakashiVanishActive) {
      rig.sprite.visible = false;
      rig.shadow.visible = false;
      rig.ring.visible = false;
      if (rig.hpBg) rig.hpBg.visible = false;
      if (rig.hpFill) rig.hpFill.visible = false;
      return;
    }

    world2DTo3D(actor.x, actor.y, this.tmp3D);
    const groundY = this.resolveWalkableGroundY(this.tmp3D.x, this.tmp3D.z);
    const waterY = this.manifest?.waterLevel;
    const inWater = waterY !== undefined && this.isPointInWater(this.tmp3D.x, this.tmp3D.z);
    if (inWater) {
      const speed2d = Math.hypot(actor.vx, actor.vy);
      this.maybeEmitWaterRipple(actor.id, this.tmp3D.x, this.tmp3D.z, speed2d, actor.dashTimer > 0);
    }

    const clip = this.resolveActorAnimClip(actor);
    const dir = angleToDir8(actor.facingAngle - camYaw);
    const tex = this.spriteBank.getHeroTexture(
      actor.heroId,
      actor.zoroSkin,
      clip.anim,
      dir,
      clip.frameIndex
    );

    rig.material.map = tex;
    if (actor.flashTimer > 0) {
      rig.material.color.setHex(0xff4d6d);
    } else if (actor.kakashiStasisActive) {
      rig.material.color.setHex(0x818cf8);
    } else if (actor.stunTimer > 0) {
      rig.material.color.setHex(0x93c5fd);
    } else if (actor.rootTimer > 0) {
      rig.material.color.setHex(0x67e8f9);
    } else if (actor.kakashiStealthActive) {
      rig.material.color.setHex(0x7dd3fc);
    } else if (actor.sasukeStealthActive) {
      rig.material.color.setHex(0xc4b5fd);
    } else {
      rig.material.color.setHex(0xffffff);
    }
    const flightLift =
      actor.heroId === 'doraemon' && actor.doraemonFlightActive
        ? 0.52 + 0.09 * Math.sin(this.simTime * 11)
        : 0;
    rig.material.opacity =
      actor.kakashiStealthActive
        ? actor.isBot
          ? 0.18
          : 0.42
        : actor.heroId === 'doraemon' && actor.doraemonPortalActive
          ? 0.68
          : actor.sasukeStealthActive
            ? 0.44
            : 1;

    rig.sprite.visible = true;
    rig.sprite.center.set(0.5, clip.anchorY);
    rig.sprite.position.set(this.tmp3D.x, groundY + flightLift, this.tmp3D.z);
    rig.sprite.scale.set(
      clip.heightMeters * actor.squashX,
      clip.heightMeters * actor.squashY,
      1
    );

    rig.shadow.visible = true;
    rig.shadow.position.set(this.tmp3D.x, groundY + 0.02, this.tmp3D.z);

    const hasPortalPostIframe =
      actor.heroId === 'doraemon' && actor.iframeTimer > 0 && !actor.doraemonPortalActive && !actor.doraemonFlightActive;

    if (
      showTeamRing ||
      actor.parryActive ||
      actor.shield > 0 ||
      actor.auraActive ||
      actor.doraemonFlightActive ||
      actor.doraemonPortalActive ||
      actor.luffyChanneling ||
      actor.sasukeSusanooActive ||
      actor.sasukeCounterStanceActive ||
      actor.sasukeStealthActive ||
      actor.kakashiStealthActive ||
      actor.kakashiStasisActive ||
      actor.sasukeWards > 0 ||
      actor.rootTimer > 0 ||
      hasPortalPostIframe
    ) {
      rig.ring.visible = true;
      const ringY = inWater && waterY !== undefined ? Math.max(groundY + 0.03, waterY + 0.02) : groundY + 0.04;
      rig.ring.position.set(this.tmp3D.x, ringY, this.tmp3D.z);
      if (actor.parryActive) {
        rig.ringMaterial.color.setHex(0xfbbf24);
        rig.ringMaterial.opacity = 0.85;
        rig.ring.scale.setScalar(1.35);
      } else if (actor.rootTimer > 0) {
        rig.ringMaterial.color.setHex(0x22d3ee);
        rig.ringMaterial.opacity = 0.78 + 0.16 * Math.sin(this.simTime * 12);
        rig.ring.scale.setScalar(1.42);
      } else if (actor.heroId === 'luffy' && (actor.luffyChanneling || actor.shield > 0)) {
        rig.ringMaterial.color.setHex(0xef4444);
        rig.ringMaterial.opacity = 0.78 + 0.16 * Math.sin(this.simTime * 12);
        rig.ring.scale.setScalar(1.44);
      } else if (actor.heroId === 'sasuke' && actor.sasukeSusanooActive) {
        rig.ringMaterial.color.setHex(0xa855f7);
        rig.ringMaterial.opacity = 0.28 + 0.08 * Math.sin(this.simTime * 12);
        rig.ring.scale.setScalar(1.38);
      } else if (actor.heroId === 'sasuke' && actor.sasukeCounterStanceActive) {
        if (!showTeamRing) {
          rig.ring.visible = false;
        } else {
          rig.ringMaterial.color.setHex(0x818cf8);
          rig.ringMaterial.opacity = 0.22;
          rig.ring.scale.setScalar(1.18);
        }
      } else if (actor.heroId === 'sasuke' && (actor.sasukeStealthActive || actor.sasukeWards > 0)) {
        rig.ringMaterial.color.setHex(0xc084fc);
        rig.ringMaterial.opacity = 0.68 + 0.15 * Math.sin(this.simTime * 10);
        rig.ring.scale.setScalar(1.4);
      } else if (actor.shield > 0) {
        rig.ringMaterial.color.setHex(0xe2e8f0);
        rig.ringMaterial.opacity = 0.72;
        rig.ring.scale.setScalar(1.35);
      } else if (actor.heroId === 'doraemon' && (actor.doraemonPortalActive || hasPortalPostIframe)) {
        rig.ringMaterial.color.setHex(0xe879f9);
        rig.ringMaterial.opacity = 0.78 + 0.16 * Math.sin(this.simTime * 12);
        rig.ring.scale.setScalar(1.48);
      } else if (actor.heroId === 'doraemon' && actor.doraemonFlightActive) {
        rig.ringMaterial.color.setHex(0x38bdf8);
        rig.ringMaterial.opacity = 0.76 + 0.16 * Math.sin(this.simTime * 14);
        rig.ring.scale.setScalar(1.42);
      } else if (actor.heroId === 'naruto' && actor.auraActive) {
        rig.ringMaterial.color.setHex(0xf97316);
        rig.ringMaterial.opacity = 0.72 + 0.18 * Math.sin(this.simTime * 10);
      } else if (actor.kakashiStasisActive) {
        rig.ringMaterial.color.setHex(0x818cf8);
        rig.ringMaterial.opacity = 0.78 + 0.16 * Math.sin(this.simTime * 10);
        rig.ring.scale.setScalar(1.42);
      } else if (actor.heroId === 'kakashi' && actor.kakashiStealthActive) {
        rig.ringMaterial.color.setHex(0x38bdf8);
        rig.ringMaterial.opacity = actor.isBot ? 0.16 : 0.62 + 0.14 * Math.sin(this.simTime * 10);
        rig.ring.scale.setScalar(1.36);
      } else if (actor.heroId === 'kakashi' && actor.auraActive) {
        rig.ringMaterial.color.setHex(0x38bdf8);
        rig.ringMaterial.opacity = 0.74 + 0.2 * Math.sin(this.simTime * 12);
        rig.ring.scale.setScalar(1.55 + 0.12 * Math.sin(this.simTime * 8));
      } else {
        rig.ringMaterial.color.setHex(actor.isBot ? 0xff4769 : 0x3bf0e4);
        rig.ringMaterial.opacity = 0.55;
        rig.ring.scale.setScalar(1.35);
      }
    } else {
      rig.ring.visible = false;
    }

    if (rig.hpBg && rig.hpFill && rig.hpFillMat) {
      const ratio = THREE.MathUtils.clamp(actor.hp / Math.max(1, actor.maxHp), 0, 1);
      rig.hpBg.visible = true;
      rig.hpFill.visible = true;
      rig.hpBg.position.set(this.tmp3D.x, groundY + flightLift + clip.heightMeters * 0.92, this.tmp3D.z);
      rig.hpBg.quaternion.copy(this.camera.quaternion);
      const fillW = 1.82 * ratio;
      rig.hpFill.position.set(
        this.tmp3D.x - (1.82 - fillW) * 0.5,
        groundY + flightLift + clip.heightMeters * 0.92,
        this.tmp3D.z
      );
      rig.hpFill.quaternion.copy(this.camera.quaternion);
      rig.hpFill.scale.set(Math.max(0.01, fillW), 0.11, 1);
    }
  }

  private getOrCreateEnemyRig(index: number): EnemyVisualRig {
    let rig = this.enemyPool[index];
    if (rig) return rig;

    const material = new THREE.SpriteMaterial({
      map: this.spriteBank.getFallbackTexture(),
      transparent: true,
      alphaTest: 0.08,
    });
    const sprite = new THREE.Sprite(material);
    sprite.center.set(0.5, 12 / 64);
    sprite.renderOrder = 4;
    this.entitiesGroup.add(sprite);

    const shadow = new THREE.Mesh(
      this.shadowGeo,
      new THREE.MeshBasicMaterial({
        map: this.spriteBank.getContactShadowTexture(),
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      })
    );
    shadow.renderOrder = 2;
    this.entitiesGroup.add(shadow);

    const hpBg = new THREE.Mesh(
      this.hpGeo,
      new THREE.MeshBasicMaterial({ color: 0x090e16, transparent: true, opacity: 0.8, depthWrite: false })
    );
    hpBg.scale.set(1.5, 0.14, 1);
    hpBg.renderOrder = 6;
    this.entitiesGroup.add(hpBg);

    const hpFillMat = new THREE.MeshBasicMaterial({ color: 0xff4769, depthWrite: false });
    const hpFill = new THREE.Mesh(this.hpGeo, hpFillMat);
    hpFill.scale.set(1.42, 0.09, 1);
    hpFill.renderOrder = 7;
    this.entitiesGroup.add(hpFill);

    rig = { sprite, material, shadow, hpBg, hpFill, hpFillMat };
    this.enemyPool[index] = rig;
    return rig;
  }

  private updateEnemies(enemies: readonly EnemySnapshot[]): void {
    for (let i = 0; i < enemies.length; i++) {
      const en = enemies[i];
      const rig = this.getOrCreateEnemyRig(i);
      world2DTo3D(en.x, en.y, this.tmp3D);

      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        rig.sprite.visible = false;
        rig.shadow.visible = false;
        rig.hpBg.visible = false;
        rig.hpFill.visible = false;
        continue;
      }

      const groundY = this.resolveWalkableGroundY(this.tmp3D.x, this.tmp3D.z);
      if (en.animState !== 'ko') {
        const speed2d = Math.hypot(en.vx, en.vy);
        this.maybeEmitWaterRipple(100000 + en.id, this.tmp3D.x, this.tmp3D.z, speed2d, false);
      }

      const anim: SpriteAnimKey =
        en.animState === 'attack'
          ? 'attack'
          : en.animState === 'running'
            ? 'running'
            : 'idle';
      const frameIndex =
        anim === 'attack'
          ? Math.floor(en.attackProgress * 2)
          : anim === 'running'
            ? Math.floor((en.walkDist / 18) % 2)
            : Math.floor(this.simTime * 4) % 2;

      rig.material.map = this.spriteBank.getEnemyTexture(en.kind, anim, frameIndex);
      if (en.flashTimer > 0) {
        rig.material.color.setHex(0xff4d6d);
      } else if (en.stasisActive) {
        rig.material.color.setHex(0x818cf8);
      } else if (en.stunTimer > 0) {
        rig.material.color.setHex(0x93c5fd);
      } else if (en.rootTimer > 0) {
        rig.material.color.setHex(0x67e8f9);
      } else {
        rig.material.color.setHex(0xffffff);
      }

      const koFade = en.animState === 'ko' ? THREE.MathUtils.clamp(en.koTimer / 0.35, 0, 1) : 1;
      rig.material.opacity = koFade;

      const size = en.kind === 'slime' ? 2.1 : 2.75;
      rig.sprite.visible = koFade > 0.01;
      rig.sprite.position.set(this.tmp3D.x, groundY, this.tmp3D.z);
      rig.sprite.scale.set(size * en.squashX, size * en.squashY * (0.4 + 0.6 * koFade), 1);

      rig.shadow.visible = en.animState !== 'ko';
      rig.shadow.position.set(this.tmp3D.x, groundY + 0.03, this.tmp3D.z);
      const shadowScale = (en.radius * 2) / WORLD_SCALE_K;
      rig.shadow.scale.set(shadowScale, 1, shadowScale * 0.75);

      const showHp = en.animState !== 'ko' && en.hp < en.maxHp;
      rig.hpBg.visible = showHp;
      rig.hpFill.visible = showHp;
      if (showHp) {
        const ratio = THREE.MathUtils.clamp(en.hp / Math.max(1, en.maxHp), 0, 1);
        rig.hpBg.position.set(this.tmp3D.x, groundY + size * 0.92, this.tmp3D.z);
        rig.hpBg.quaternion.copy(this.camera.quaternion);
        rig.hpFillMat.color.setHex(en.kind === 'slime' ? 0x7cf25b : 0xff4769);
        const fillW = 1.42 * ratio;
        rig.hpFill.position.set(this.tmp3D.x, groundY + size * 0.92, this.tmp3D.z);
        rig.hpFill.quaternion.copy(this.camera.quaternion);
        rig.hpFill.scale.set(Math.max(0.01, fillW), 0.09, 1);
      }
    }

    for (let i = enemies.length; i < this.enemyPool.length; i++) {
      const rig = this.enemyPool[i];
      rig.sprite.visible = false;
      rig.shadow.visible = false;
      rig.hpBg.visible = false;
      rig.hpFill.visible = false;
    }
  }

  private updateChests(snap: GameWorldSnapshot): void {
    const chests = snap.chests;
    for (let i = 0; i < chests.length; i++) {
      const ch = chests[i];
      let rig = this.chestPool[i];
      if (!rig) {
        const material = new THREE.SpriteMaterial({
          map: this.spriteBank.getChestTexture(ch.reward, ch.opened),
          transparent: true,
          alphaTest: 0.08,
        });
        const sprite = new THREE.Sprite(material);
        sprite.center.set(0.5, 12 / 64);
        sprite.renderOrder = 4;
        this.entitiesGroup.add(sprite);

        const shadow = new THREE.Mesh(
          this.shadowGeo,
          new THREE.MeshBasicMaterial({
            map: this.spriteBank.getContactShadowTexture(),
            transparent: true,
            opacity: 0.58,
            depthWrite: false,
          })
        );
        shadow.scale.set(2.1, 1, 1.5);
        shadow.renderOrder = 2;
        this.entitiesGroup.add(shadow);

        const ringMat = new THREE.MeshBasicMaterial({
          color: ch.reward === 'sword' ? 0x3bf0e4 : 0xffd166,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(this.ringGeo, ringMat);
        ring.scale.setScalar(1.35);
        ring.renderOrder = 2;
        this.entitiesGroup.add(ring);

        rig = { sprite, material, shadow, ring, ringMat };
        this.chestPool[i] = rig;
      }

      world2DTo3D(ch.x, ch.y, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        rig.sprite.visible = false;
        rig.shadow.visible = false;
        rig.ring.visible = false;
        continue;
      }

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      rig.material.map = this.spriteBank.getChestTexture(ch.reward, ch.opened);
      rig.sprite.visible = true;
      rig.sprite.position.set(this.tmp3D.x, groundY, this.tmp3D.z);
      rig.sprite.scale.set(2.2, 2.2, 1);

      rig.shadow.visible = true;
      rig.shadow.position.set(this.tmp3D.x, groundY + 0.03, this.tmp3D.z);

      rig.ring.visible = !ch.opened;
      if (!ch.opened) {
        rig.ring.position.set(this.tmp3D.x, groundY + 0.04, this.tmp3D.z);
        rig.ringMat.color.setHex(ch.reward === 'sword' ? 0x3bf0e4 : 0xffd166);
        rig.ringMat.opacity = 0.4 + 0.3 * Math.sin(this.simTime * 4 + ch.x);
      }
    }

    for (let i = chests.length; i < this.chestPool.length; i++) {
      this.chestPool[i].sprite.visible = false;
      this.chestPool[i].shadow.visible = false;
      this.chestPool[i].ring.visible = false;
    }
  }

  private getOrCreateBulletSheetRig(index: number): BulletSheetVisualRig {
    let rig = this.bulletSheetPool[index];
    if (rig) return rig;

    const geometry = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 5;
    this.vfxGroup.add(mesh);

    const crossMeshA = new THREE.Mesh(geometry, material);
    crossMeshA.renderOrder = 5;
    crossMeshA.visible = false;
    this.vfxGroup.add(crossMeshA);

    const crossMeshB = new THREE.Mesh(geometry, material);
    crossMeshB.renderOrder = 5;
    crossMeshB.visible = false;
    this.vfxGroup.add(crossMeshB);

    rig = { mesh, crossMeshA, crossMeshB, geometry, material };
    this.bulletSheetPool[index] = rig;
    return rig;
  }

  private getOrCreateGlowProjRig(index: number): ProjectileVisualRig {
    let rig = this.projPool[index];
    if (rig) return rig;

    const material = new THREE.SpriteMaterial({
      map: this.spriteBank.getGlowDiscTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.renderOrder = 5;
    this.vfxGroup.add(sprite);
    rig = { sprite, material };
    this.projPool[index] = rig;
    return rig;
  }

  private updateProjectiles(snap: GameWorldSnapshot): void {
    const projs = snap.projectiles;
    let sheetIdx = 0;
    let glowIdx = 0;

    for (let i = 0; i < projs.length; i++) {
      const pr = projs[i];
      world2DTo3D(pr.x, pr.y, this.tmp3D);

      let url = pr.bulletUrl;
      let cols = pr.bulletCols ?? 1;
      let rw = pr.bulletRenderWidth ?? pr.radius * 2.4;
      let rh = pr.bulletRenderHeight ?? pr.radius * 2.4;

      if (pr.zoroSkin && pr.tankId === '10000077') {
        const skin = ZORO_SKINS[pr.zoroSkin];
        if (pr.isZoroBasic) {
          url = skin.bullet1Url;
          cols = skin.bullet1Cols;
          rw = 22;
          rh = 36;
        } else if (pr.hasTrueDmgMissingPct) {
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

      const cullRadius = Math.max(10, Math.max(rw, rh) * BULLET_PX_TO_3D * 0.8);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, cullRadius)) {
        continue;
      }

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);

      if (url) {
        const tex = this.spriteBank.getVfxAtlasTexture(url);
        if (tex) {
          const img = tex.image as HTMLImageElement;
          const safeCols = Math.max(1, cols);
          const fps = pr.bulletFps ?? 24;
          const frameIdx = Math.floor(pr.elapsed * fps) % safeCols;
          const sw = pr.bulletFrameWidth ?? img.naturalWidth / safeCols;
          const sh = pr.bulletFrameHeight ?? img.naturalHeight;
          const sx = frameIdx * sw;
          const alpha = Math.atan2(pr.vy, pr.vx) + Math.PI / 2;

          const rig = this.getOrCreateBulletSheetRig(sheetIdx++);
          rig.material.map = tex;
          rig.material.color.setHex(0xffffff);
          rig.material.opacity = 1;
          const isChopperSphereWave = pr.tankId === '10000029' && rw >= 100;
          const isNarutoGlowBullet = pr.tankId === '10000044' && rw >= 40;
          rig.material.blending =
            (isChopperSphereWave || isNarutoGlowBullet || pr.isSpherical) && pr.tankId !== '10000055'
              ? THREE.AdditiveBlending
              : THREE.NormalBlending;
          setPlaneSubRectUV(rig.geometry, sx, 0, sw, sh, img.naturalWidth, img.naturalHeight);

          const wM = rw * BULLET_PX_TO_3D;
          const hM = rh * BULLET_PX_TO_3D;

          if (pr.isSpherical) {
            const centerY = groundY + 1.2;
            const isRoundOrb = Math.abs(wM - hM) <= Math.max(wM, hM) * 0.25;
            const sx3 = isRoundOrb ? Math.max(wM, hM) : wM * 1.3;
            const sy3 = isRoundOrb ? Math.max(wM, hM) : hM * 1.08;

            // Plane 1: Horizontal XZ along heading
            rig.mesh.visible = true;
            rig.mesh.position.set(this.tmp3D.x, centerY, this.tmp3D.z);
            this.tmpQuatA.setFromEuler(this.tmpEuler.set(-Math.PI / 2, -alpha, 0, 'YXZ'));
            rig.mesh.quaternion.copy(this.tmpQuatA);
            rig.mesh.scale.set(sx3, sy3, 1);

            // Plane 2 & 3: Roll around forward axis (+60deg / -60deg) to lift animation height into a 3D sphere
            this.tmpQuatB.setFromAxisAngle(UP_VECTOR, Math.PI / 3);
            rig.crossMeshA.visible = true;
            rig.crossMeshA.position.set(this.tmp3D.x, centerY, this.tmp3D.z);
            rig.crossMeshA.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
            rig.crossMeshA.scale.set(sx3, sy3, 1);

            this.tmpQuatB.setFromAxisAngle(UP_VECTOR, -Math.PI / 3);
            rig.crossMeshB.visible = true;
            rig.crossMeshB.position.set(this.tmp3D.x, centerY, this.tmp3D.z);
            rig.crossMeshB.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
            rig.crossMeshB.scale.set(sx3, sy3, 1);
          } else {
            rig.mesh.visible = true;
            rig.mesh.position.set(this.tmp3D.x, groundY + 1.05, this.tmp3D.z);
            rig.mesh.rotation.order = 'YXZ';
            rig.mesh.rotation.set(-Math.PI / 2, -alpha, 0);
            rig.mesh.scale.set(wM, hM, 1);
            rig.crossMeshA.visible = false;
            rig.crossMeshB.visible = false;
          }
          continue;
        }
      }

      // Fallback glowing orb (e.g. enemy acolyte projectile)
      const rig = this.getOrCreateGlowProjRig(glowIdx++);
      rig.sprite.visible = true;
      rig.sprite.position.set(this.tmp3D.x, groundY + 1.05, this.tmp3D.z);
      if (pr.zoroSkin && pr.tankId === '10000077') {
        rig.material.color.set(ZORO_SKINS[pr.zoroSkin].accentColor);
      } else {
        rig.material.color.set(pr.color || '#3bf0e4');
      }
      rig.material.opacity = 0.95;
      const scale = Math.max(0.75, (pr.radius * 2.8) / WORLD_SCALE_K);
      rig.sprite.scale.set(scale, scale, 1);
    }

    for (let i = sheetIdx; i < this.bulletSheetPool.length; i++) {
      this.bulletSheetPool[i].mesh.visible = false;
      this.bulletSheetPool[i].crossMeshA.visible = false;
      this.bulletSheetPool[i].crossMeshB.visible = false;
    }
    for (let i = glowIdx; i < this.projPool.length; i++) {
      this.projPool[i].sprite.visible = false;
    }
  }

  private getOrCreateSlashRig(index: number): SlashVisualRig {
    let rig = this.slashPool[index];
    if (rig) return rig;

    const material = new THREE.MeshBasicMaterial({
      map: this.spriteBank.getSlashArcTexture(),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.slashGeo, material);
    mesh.renderOrder = 5;
    this.vfxGroup.add(mesh);
    rig = { mesh, material };
    this.slashPool[index] = rig;
    return rig;
  }

  private updateSlashes(snap: GameWorldSnapshot): void {
    const slashes = snap.slashes;
    for (let i = 0; i < slashes.length; i++) {
      const sl = slashes[i];
      const rig = this.getOrCreateSlashRig(i);

      world2DTo3D(sl.x, sl.y, this.tmp3D);
      const radius3D = sl.radius / WORLD_SCALE_K;
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, Math.max(10, radius3D))) {
        rig.mesh.visible = false;
        continue;
      }

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      const t = THREE.MathUtils.clamp(sl.life / Math.max(0.001, sl.maxLife), 0, 1);
      const isFinisher = sl.comboStep === 3;
      const progress = 1 - t;
      const animatedRadius = radius3D * (0.9 + progress * 0.16);

      rig.mesh.visible = true;
      rig.mesh.position.set(this.tmp3D.x, groundY + 0.85, this.tmp3D.z);
      // In XZ plane, +X = angle 0, +Z = +PI/2 -> rotation.y = -sl.angle
      rig.mesh.rotation.set(0, -sl.angle, 0);
      rig.mesh.scale.setScalar(animatedRadius);

      if (sl.color) {
        rig.material.color.set(sl.color);
      } else {
        rig.material.color.setHex(isFinisher || sl.swordLevel > 1 ? 0xffd166 : 0x3bf0e4);
      }
      rig.material.opacity = Math.min(1, t * 1.35);
    }

    for (let i = slashes.length; i < this.slashPool.length; i++) {
      this.slashPool[i].mesh.visible = false;
    }
  }

  private updateAfterImages(snap: GameWorldSnapshot, camYaw: number): void {
    const list = snap.afterImages;
    const player = snap.player;
    const clipInfo = this.spriteBank.getHeroSpriteClipInfo(player.heroId, 'running');

    for (let i = 0; i < list.length; i++) {
      const af = list[i];
      let rig = this.afterImagePool[i];
      if (!rig) {
        const material = new THREE.SpriteMaterial({
          map: this.spriteBank.getFallbackTexture(),
          color: 0x3bf0e4,
          transparent: true,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
          alphaTest: 0.05,
        });
        const sprite = new THREE.Sprite(material);
        sprite.center.set(0.5, clipInfo.anchorY);
        sprite.renderOrder = 3;
        this.vfxGroup.add(sprite);
        rig = { sprite, material };
        this.afterImagePool[i] = rig;
      }

      world2DTo3D(af.x, af.y, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        rig.sprite.visible = false;
        continue;
      }

      const groundY = this.resolveWalkableGroundY(this.tmp3D.x, this.tmp3D.z);
      const dir = angleToDir8(af.facingAngle - camYaw);

      rig.material.map = this.spriteBank.getHeroTexture(
        player.heroId,
        player.zoroSkin,
        'running',
        dir,
        i % clipInfo.frameCount
      );
      rig.material.color.set(af.tint || '#3bf0e4');
      rig.material.opacity = THREE.MathUtils.clamp(af.alpha * 0.85, 0, 1);

      rig.sprite.visible = true;
      rig.sprite.center.set(0.5, clipInfo.anchorY);
      rig.sprite.position.set(this.tmp3D.x, groundY, this.tmp3D.z);
      rig.sprite.scale.set(clipInfo.heightMeters, clipInfo.heightMeters, 1);
    }

    for (let i = list.length; i < this.afterImagePool.length; i++) {
      this.afterImagePool[i].sprite.visible = false;
    }
  }

  private getOrCreateZoneRig(index: number): ZoneVisualRig {
    let rig = this.zonePool[index];
    if (rig) return rig;

    const material = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(this.ringGeo, material);
    mesh.renderOrder = 2;
    this.vfxGroup.add(mesh);

    const innerMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.2,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const innerMesh = new THREE.Mesh(this.discGeo, innerMat);
    innerMesh.renderOrder = 2;
    this.vfxGroup.add(innerMesh);

    const pulseMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.6,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const pulseMesh = new THREE.Mesh(this.ringGeo, pulseMat);
    pulseMesh.renderOrder = 2;
    this.vfxGroup.add(pulseMesh);

    rig = { mesh, material, innerMesh, innerMat, pulseMesh, pulseMat };
    this.zonePool[index] = rig;
    return rig;
  }

  private updateZones(snap: GameWorldSnapshot): void {
    const zones = snap.zones;
    let bestFlashIntensity = 0;
    let bestFlashX = 0;
    let bestFlashY = 0;
    let bestFlashZ = 0;

    const hideKamuiMeshes = (r: ZoneVisualRig) => {
      if (r.kamuiDome) r.kamuiDome.visible = false;
      if (r.kamuiRingA) r.kamuiRingA.visible = false;
      if (r.kamuiRingB) r.kamuiRingB.visible = false;
    };

    for (let i = 0; i < zones.length; i++) {
      const z = zones[i];
      const rig = this.getOrCreateZoneRig(i);

      world2DTo3D(z.x, z.y, this.tmp3D);
      const r3d = z.radius / WORLD_SCALE_K;
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, Math.max(10, r3d))) {
        rig.mesh.visible = false;
        rig.innerMesh.visible = false;
        rig.pulseMesh.visible = false;
        hideKamuiMeshes(rig);
        continue;
      }
      if (z.kind !== 'kakashiKamui') {
        hideKamuiMeshes(rig);
      }

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      rig.mesh.visible = true;
      rig.innerMesh.visible = true;
      rig.pulseMesh.visible = true;
      rig.mesh.position.set(this.tmp3D.x, groundY + 0.14, this.tmp3D.z);
      rig.innerMesh.position.set(this.tmp3D.x, groundY + 0.12, this.tmp3D.z);
      rig.pulseMesh.position.set(this.tmp3D.x, groundY + 0.16, this.tmp3D.z);

      rig.material.blending = THREE.AdditiveBlending;
      const useThinRing =
        z.kind === 'narutoVortex' ||
        z.kind === 'doraemonTrap' ||
        z.kind === 'doraemonSpaceCue' ||
        z.kind === 'doraemonPortal' ||
        z.kind === 'sasukeDecoy';
      rig.mesh.geometry =
        z.kind === 'sasukeSusanooRing'
          ? this.crispRingGeo
          : useThinRing
            ? this.thinRingGeo
            : this.ringGeo;
      rig.pulseMesh.geometry = useThinRing ? this.thinRingGeo : this.ringGeo;

      if (z.kind === 'thorStrikeCue' && !z.detonated) {
        const prog = THREE.MathUtils.clamp(1 - z.delay / 0.6, 0, 1);
        const pulse = 0.72 + 0.28 * Math.sin(this.simTime * 22);
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(prog > 0.7 ? 0xfef08a : 0x38bdf8);
        rig.material.opacity = 0.78 * pulse;

        rig.innerMesh.scale.setScalar(Math.max(0.05, r3d * prog));
        rig.innerMat.color.setHex(0xfde047);
        rig.innerMat.opacity = 0.16 + prog * 0.28;

        rig.pulseMesh.scale.setScalar(r3d * (1.06 - prog * 0.48));
        rig.pulseMat.color.setHex(0xe0f2fe);
        rig.pulseMat.opacity = 0.55 + prog * 0.4;
      } else if (z.kind === 'thorStrikeCue' && z.detonated) {
        const detProg = THREE.MathUtils.clamp(1 - z.life / Math.max(0.001, z.maxLife), 0, 1);
        const fade = Math.pow(1 - detProg, 1.4);
        rig.mesh.scale.setScalar(r3d * (1.0 + detProg * 0.22));
        rig.material.color.setHex(0xbae6fd);
        rig.material.opacity = 0.9 * fade;

        rig.innerMesh.scale.setScalar(r3d * (0.95 + detProg * 0.18));
        rig.innerMat.color.setHex(0x38bdf8);
        rig.innerMat.opacity = 0.42 * fade;

        rig.pulseMesh.scale.setScalar(r3d * (0.52 + detProg * 0.85));
        rig.pulseMat.color.setHex(0xfef08a);
        rig.pulseMat.opacity = 0.95 * fade;

        const flash = 8.5 * fade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.6;
          bestFlashZ = this.tmp3D.z;
        }
      } else if (z.kind === 'chopperAura') {
        const fade = THREE.MathUtils.clamp(z.life / 0.45, 0, 1);
        const ripple = (this.simTime * 0.85) % 1;
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0x4ade80);
        rig.material.opacity = (0.62 + 0.14 * Math.sin(this.simTime * 7 + z.id)) * fade;

        rig.innerMesh.scale.setScalar(r3d * 0.99);
        rig.innerMat.color.setHex(0x22c55e);
        rig.innerMat.opacity = (0.1 + 0.04 * Math.sin(this.simTime * 5 + z.id)) * fade;

        rig.pulseMesh.scale.setScalar(r3d * (0.28 + ripple * 0.72));
        rig.pulseMat.color.setHex(0x86efac);
        rig.pulseMat.opacity = (1 - ripple) * 0.55 * fade;
      } else if (z.kind === 'narutoVortex') {
        const fade = THREE.MathUtils.clamp(z.life / 0.45, 0, 1);
        const ripple = (this.simTime * 1.45) % 1;
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0xf97316);
        rig.material.opacity = (0.38 + 0.1 * Math.sin(this.simTime * 11 + z.id)) * fade;

        rig.innerMesh.scale.setScalar(r3d * 0.98);
        rig.innerMat.color.setHex(0xea580c);
        rig.innerMat.opacity = (0.05 + 0.02 * Math.sin(this.simTime * 8 + z.id)) * fade;

        rig.pulseMesh.scale.setScalar(r3d * (1 - ripple * 0.65));
        rig.pulseMat.color.setHex(0xfef08a);
        rig.pulseMat.opacity = (1 - ripple) * 0.44 * fade;
      } else if (z.kind === 'kakashiKamui') {
        if (!rig.kamuiDome) {
          rig.kamuiDomeMat = new THREE.MeshBasicMaterial({
            color: 0x6366f1,
            transparent: true,
            opacity: 0.28,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
            side: THREE.DoubleSide,
          });
          rig.kamuiDome = new THREE.Mesh(
            new THREE.SphereGeometry(1, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
            rig.kamuiDomeMat
          );
          rig.kamuiDome.renderOrder = 5;
          this.vfxGroup.add(rig.kamuiDome);

          rig.kamuiRingAMat = new THREE.MeshBasicMaterial({
            color: 0x818cf8,
            transparent: true,
            opacity: 0.85,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          rig.kamuiRingA = new THREE.Mesh(new THREE.TorusGeometry(1, 0.024, 8, 48), rig.kamuiRingAMat);
          rig.kamuiRingA.renderOrder = 6;
          this.vfxGroup.add(rig.kamuiRingA);

          rig.kamuiRingBMat = new THREE.MeshBasicMaterial({
            color: 0xc084fc,
            transparent: true,
            opacity: 0.78,
            depthWrite: false,
            blending: THREE.AdditiveBlending,
          });
          rig.kamuiRingB = new THREE.Mesh(new THREE.TorusGeometry(1, 0.022, 8, 48), rig.kamuiRingBMat);
          rig.kamuiRingB.renderOrder = 6;
          this.vfxGroup.add(rig.kamuiRingB);
        }

        if (z.delay > 0) {
          hideKamuiMeshes(rig);
          const prog = THREE.MathUtils.clamp(1 - z.delay / 0.25, 0, 1);
          rig.mesh.scale.setScalar(r3d);
          rig.material.color.setHex(0x818cf8);
          rig.material.opacity = 0.52 + prog * 0.3;

          rig.innerMesh.scale.setScalar(r3d * (0.25 + prog * 0.7));
          rig.innerMat.color.setHex(0x4f46e5);
          rig.innerMat.opacity = 0.14 + prog * 0.14;

          rig.pulseMesh.scale.setScalar(r3d * (1.05 - prog * 0.6));
          rig.pulseMat.color.setHex(0x38bdf8);
          rig.pulseMat.opacity = 0.45 + prog * 0.35;
        } else {
          const fade = THREE.MathUtils.clamp(z.life / 0.35, 0, 1);
          const ripple = (this.simTime * 1.55) % 1;
          rig.mesh.scale.setScalar(r3d);
          rig.material.color.setHex(0x818cf8);
          rig.material.opacity = (0.48 + 0.12 * Math.sin(this.simTime * 12 + z.id)) * fade;

          rig.innerMesh.scale.setScalar(r3d * 0.98);
          rig.innerMat.color.setHex(0x312e81);
          rig.innerMat.opacity = (0.1 + 0.03 * Math.sin(this.simTime * 9 + z.id)) * fade;

          rig.pulseMesh.scale.setScalar(r3d * (1 - ripple * 0.65));
          rig.pulseMat.color.setHex(0x38bdf8);
          rig.pulseMat.opacity = (1 - ripple) * 0.54 * fade;

          rig.kamuiDome.visible = true;
          rig.kamuiDome.position.set(this.tmp3D.x, groundY + 0.04, this.tmp3D.z);
          rig.kamuiDome.scale.set(r3d, r3d * 0.82, r3d);
          rig.kamuiDome.rotation.y = this.simTime * 0.85;
          if (rig.kamuiDomeMat) {
            rig.kamuiDomeMat.opacity = (0.22 + 0.06 * Math.sin(this.simTime * 9 + z.id)) * fade;
          }

          if (rig.kamuiRingA && rig.kamuiRingAMat) {
            rig.kamuiRingA.visible = true;
            rig.kamuiRingA.position.set(this.tmp3D.x, groundY + r3d * 0.36, this.tmp3D.z);
            rig.kamuiRingA.scale.setScalar(r3d * 0.96);
            rig.kamuiRingA.rotation.set(0.75 + Math.sin(this.simTime * 2.2) * 0.16, this.simTime * 2.1, 0.45);
            rig.kamuiRingAMat.opacity = 0.78 * fade;
          }

          if (rig.kamuiRingB && rig.kamuiRingBMat) {
            rig.kamuiRingB.visible = true;
            rig.kamuiRingB.position.set(this.tmp3D.x, groundY + r3d * 0.42, this.tmp3D.z);
            rig.kamuiRingB.scale.setScalar(r3d * 0.84);
            rig.kamuiRingB.rotation.set(-0.85, -this.simTime * 2.7, 0.65);
            rig.kamuiRingBMat.opacity = 0.68 * fade;
          }
        }
      } else if (z.kind === 'doraemonTrap') {
        // Rendered strictly as a single 3D straight-line electric barrier in updateDoraemonBarriers()
        rig.mesh.visible = false;
        rig.innerMesh.visible = false;
        rig.pulseMesh.visible = false;
      } else if (z.kind === 'doraemonSpaceCue') {
        const fade = THREE.MathUtils.clamp(z.life / 0.35, 0, 1);
        const ripple = (this.simTime * 2.1) % 1;
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0x818cf8);
        rig.material.opacity = 0.46 * fade;

        rig.innerMesh.scale.setScalar(r3d * 0.96);
        rig.innerMat.color.setHex(0x4c1d95);
        rig.innerMat.opacity = 0.06 * fade;

        rig.pulseMesh.scale.setScalar(r3d * (1 - ripple * 0.72));
        rig.pulseMat.color.setHex(0x38bdf8);
        rig.pulseMat.opacity = (1 - ripple) * 0.52 * fade;
      } else if (z.kind === 'doraemonPortal') {
        const fade = THREE.MathUtils.clamp(z.life / 0.45, 0, 1);
        const ripple = (this.simTime * 1.35) % 1;
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0xe879f9);
        rig.material.opacity = (0.52 + 0.12 * Math.sin(this.simTime * 9 + z.id)) * fade;

        rig.innerMesh.scale.setScalar(r3d * 0.96);
        rig.innerMat.color.setHex(0x38bdf8);
        rig.innerMat.opacity = 0.08 * fade;

        rig.pulseMesh.scale.setScalar(r3d * (0.35 + ripple * 0.65));
        rig.pulseMat.color.setHex(0xf5d0fe);
        rig.pulseMat.opacity = (1 - ripple) * 0.48 * fade;
      } else if (z.kind === 'sasukeIndraCue' && !z.detonated) {
        const prog = THREE.MathUtils.clamp(1 - z.delay / 0.45, 0, 1);
        const pulse = 0.75 + 0.25 * Math.sin(this.simTime * 24);
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0xa855f7);
        rig.material.opacity = 0.76 * pulse;

        rig.innerMesh.scale.setScalar(Math.max(0.05, r3d * prog));
        rig.innerMat.color.setHex(0x9333ea);
        rig.innerMat.opacity = 0.18 + prog * 0.24;

        rig.pulseMesh.scale.setScalar(r3d * (1.06 - prog * 0.52));
        rig.pulseMat.color.setHex(0xe879f9);
        rig.pulseMat.opacity = 0.52 + prog * 0.4;
      } else if (z.kind === 'sasukeIndraCue' && z.detonated) {
        const detProg = THREE.MathUtils.clamp(1 - z.life / Math.max(0.001, z.maxLife), 0, 1);
        const fade = Math.pow(1 - detProg, 1.4);
        rig.mesh.scale.setScalar(r3d * (1 + detProg * 0.22));
        rig.material.color.setHex(0xc084fc);
        rig.material.opacity = 0.9 * fade;

        rig.innerMesh.scale.setScalar(r3d * (0.95 + detProg * 0.18));
        rig.innerMat.color.setHex(0x7e22ce);
        rig.innerMat.opacity = 0.36 * fade;

        rig.pulseMesh.scale.setScalar(r3d * (0.5 + detProg * 0.8));
        rig.pulseMat.color.setHex(0xf5d0fe);
        rig.pulseMat.opacity = 0.9 * fade;

        const flash = 8.4 * fade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.6;
          bestFlashZ = this.tmp3D.z;
        }
      } else if (z.kind === 'sasukeSusanooRing') {
        const prog = THREE.MathUtils.clamp(1 - z.life / Math.max(0.001, z.maxLife), 0, 1);
        const fade = Math.pow(Math.max(0, 1 - prog), 0.55);
        rig.material.blending = THREE.NormalBlending;
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0xf056f5);
        rig.material.opacity = 0.96 * fade;

        rig.innerMesh.visible = false;
        rig.pulseMesh.visible = false;
      } else if (z.kind === 'sasukeDecoy' || z.kind === 'kakashiWood') {
        // Decoy visual is rendered cleanly in 3D via updateSasukeDecoys / updateKakashiWoodDecoys
        rig.mesh.visible = false;
        rig.innerMesh.visible = false;
        rig.pulseMesh.visible = false;
      } else {
        const fade = THREE.MathUtils.clamp(z.life / 0.45, 0, 1);
        const ripple = (this.simTime * 1.15) % 1;
        rig.mesh.scale.setScalar(r3d);
        rig.material.color.setHex(0x38bdf8);
        rig.material.opacity = (0.58 + 0.14 * Math.sin(this.simTime * 10 + z.id)) * fade;

        rig.innerMesh.scale.setScalar(r3d * 0.98);
        rig.innerMat.color.setHex(0x0ea5e9);
        rig.innerMat.opacity = (0.14 + 0.05 * Math.sin(this.simTime * 8 + z.id)) * fade;

        rig.pulseMesh.scale.setScalar(r3d * (0.38 + ripple * 0.62));
        rig.pulseMat.color.setHex(0xbae6fd);
        rig.pulseMat.opacity = (1 - ripple) * 0.65 * fade;
      }
    }

    let extraZoneIdx = zones.length;
    const renderMarkedTargetRings = (tx: number, ty: number, radius: number) => {
      world2DTo3D(tx, ty, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 12)) return;
      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);

      const outerRig = this.getOrCreateZoneRig(extraZoneIdx++);
      outerRig.mesh.visible = true;
      outerRig.innerMesh.visible = false;
      outerRig.pulseMesh.visible = false;
      outerRig.mesh.geometry = this.crispRingGeo;
      outerRig.material.blending = THREE.NormalBlending;
      outerRig.mesh.position.set(this.tmp3D.x, groundY + 0.14, this.tmp3D.z);
      outerRig.mesh.scale.setScalar(185 / WORLD_SCALE_K);
      outerRig.material.color.setHex(0xf056f5);
      outerRig.material.opacity = 0.95;

      const innerRig = this.getOrCreateZoneRig(extraZoneIdx++);
      innerRig.mesh.visible = true;
      innerRig.innerMesh.visible = true;
      innerRig.pulseMesh.visible = true;
      innerRig.mesh.geometry = this.ringGeo;
      innerRig.pulseMesh.geometry = this.thinRingGeo;
      innerRig.material.blending = THREE.AdditiveBlending;
      const innerR = (radius + 18) / WORLD_SCALE_K;
      innerRig.mesh.position.set(this.tmp3D.x, groundY + 0.16, this.tmp3D.z);
      innerRig.innerMesh.position.set(this.tmp3D.x, groundY + 0.14, this.tmp3D.z);
      innerRig.pulseMesh.position.set(this.tmp3D.x, groundY + 0.17, this.tmp3D.z);
      innerRig.mesh.scale.setScalar(innerR);
      innerRig.material.color.setHex(0xa855f7);
      innerRig.material.opacity = 0.88;
      innerRig.innerMesh.scale.setScalar(innerR * 0.92);
      innerRig.innerMat.color.setHex(0x581c87);
      innerRig.innerMat.opacity = 0.22;
      innerRig.pulseMesh.scale.setScalar(innerR * (1.16 + 0.06 * Math.sin(this.simTime * 10)));
      innerRig.pulseMat.color.setHex(0xf97316);
      innerRig.pulseMat.opacity = 0.92;
    };

    const collectCounterTargets = (caster: ActorSnapshot | null) => {
      if (!caster || caster.hp <= 0 || caster.sasukeCounterMarkTimer <= 0) return;
      if (snap.mode === 'pvp') {
        const opp = caster.isBot ? snap.player : snap.bot;
        if (opp && opp.hp > 0 && (caster.sasukeCounterTargetId === 0 || opp.id === caster.sasukeCounterTargetId)) {
          renderMarkedTargetRings(opp.x, opp.y, opp.radius);
        }
      } else if (!caster.isBot) {
        let target = snap.enemies.find((e) => e.animState !== 'ko' && e.id === caster.sasukeCounterTargetId);
        if (!target) {
          let bestDist = 720;
          for (const en of snap.enemies) {
            if (en.animState === 'ko') continue;
            const d = Math.hypot(en.x - caster.x, en.y - caster.y);
            if (d <= bestDist) {
              bestDist = d;
              target = en;
            }
          }
        }
        if (target) {
          renderMarkedTargetRings(target.x, target.y, target.radius);
        }
      }
    };
    collectCounterTargets(snap.player);
    collectCounterTargets(snap.bot);

    this.pendingFlashIntensity = bestFlashIntensity;
    this.pendingFlashX = bestFlashX;
    this.pendingFlashY = bestFlashY;
    this.pendingFlashZ = bestFlashZ;
    this.pendingFlashColor = 0xbae6fd;

    for (let i = extraZoneIdx; i < this.zonePool.length; i++) {
      const rig = this.zonePool[i];
      rig.mesh.visible = false;
      rig.innerMesh.visible = false;
      rig.pulseMesh.visible = false;
      hideKamuiMeshes(rig);
    }
  }

  private updateSasukeDecoys(snap: GameWorldSnapshot, camYaw: number): void {
    let decoyIdx = 0;
    const clipInfo = this.spriteBank.getHeroSpriteClipInfo('sasuke', 'idle');
    const frameIndex = Math.floor(this.simTime * 6) % clipInfo.frameCount;

    for (let i = 0; i < snap.zones.length; i++) {
      const z = snap.zones[i];
      if (z.kind !== 'sasukeDecoy' || z.detonated) continue;
      let rig = this.sasukeDecoyPool[decoyIdx];
      if (!rig) {
        rig = this.createActorRig(true);
        this.sasukeDecoyPool[decoyIdx] = rig;
      }
      decoyIdx++;

      world2DTo3D(z.x, z.y, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        rig.sprite.visible = false;
        rig.shadow.visible = false;
        rig.ring.visible = false;
        if (rig.hpBg) rig.hpBg.visible = false;
        if (rig.hpFill) rig.hpFill.visible = false;
        continue;
      }

      const groundY = this.resolveWalkableGroundY(this.tmp3D.x, this.tmp3D.z);
      const dir = angleToDir8((z.facingAngle ?? 0) - camYaw);
      const tex = this.spriteBank.getHeroTexture('sasuke', '593', 'idle', dir, frameIndex);

      rig.material.map = tex;
      rig.material.color.setHex(0xffffff);
      rig.material.opacity = 1;
      rig.sprite.visible = true;
      rig.sprite.center.set(0.5, clipInfo.anchorY);
      rig.sprite.position.set(this.tmp3D.x, groundY, this.tmp3D.z);
      rig.sprite.scale.set(clipInfo.heightMeters, clipInfo.heightMeters, 1);

      rig.shadow.visible = true;
      rig.shadow.position.set(this.tmp3D.x, groundY + 0.02, this.tmp3D.z);

      rig.ring.visible = true;
      rig.ring.position.set(this.tmp3D.x, groundY + 0.04, this.tmp3D.z);
      rig.ringMaterial.color.setHex(0xa855f7);
      rig.ringMaterial.opacity = 0.55;
      rig.ring.scale.setScalar(1.38);

      if (rig.hpBg && rig.hpFill && rig.hpFillMat) {
        const ratio = THREE.MathUtils.clamp(z.life / Math.max(0.001, z.maxLife), 0, 1);
        rig.hpBg.visible = true;
        rig.hpFill.visible = true;
        rig.hpBg.position.set(this.tmp3D.x, groundY + clipInfo.heightMeters * 0.92, this.tmp3D.z);
        rig.hpBg.quaternion.copy(this.camera.quaternion);
        rig.hpFillMat.color.setHex(0x38bdf8);
        const fillW = 1.82 * ratio;
        rig.hpFill.position.set(
          this.tmp3D.x - (1.82 - fillW) * 0.5,
          groundY + clipInfo.heightMeters * 0.92,
          this.tmp3D.z
        );
        rig.hpFill.quaternion.copy(this.camera.quaternion);
        rig.hpFill.scale.set(Math.max(0.01, fillW), 0.11, 1);
      }
    }

    for (let i = decoyIdx; i < this.sasukeDecoyPool.length; i++) {
      const rig = this.sasukeDecoyPool[i];
      rig.sprite.visible = false;
      rig.shadow.visible = false;
      rig.ring.visible = false;
      if (rig.hpBg) rig.hpBg.visible = false;
      if (rig.hpFill) rig.hpFill.visible = false;
    }
  }

  private updateKakashiWoodDecoys(snap: GameWorldSnapshot): void {
    let woodIdx = 0;
    for (let i = 0; i < snap.zones.length; i++) {
      const z = snap.zones[i];
      if (z.kind !== 'kakashiWood') continue;
      let group = this.kakashiWoodPool[woodIdx];
      if (!group) {
        group = new THREE.Group();
        const barkMat = new THREE.MeshStandardMaterial({
          color: 0x78492a,
          roughness: 0.88,
          metalness: 0.05,
          transparent: true,
          opacity: 1,
        });
        const barkMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 1.55, 14), barkMat);
        barkMesh.position.y = 0.78;
        barkMesh.castShadow = true;
        barkMesh.receiveShadow = true;
        group.add(barkMesh);

        const capMat = new THREE.MeshStandardMaterial({
          color: 0xd6b48c,
          roughness: 0.75,
          transparent: true,
          opacity: 1,
        });
        const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.04, 14), capMat);
        topCap.position.y = 1.56;
        group.add(topCap);

        const bandMat = new THREE.MeshStandardMaterial({
          color: 0x38bdf8,
          roughness: 0.5,
          transparent: true,
          opacity: 1,
        });
        const bandMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.455, 0.465, 0.3, 14), bandMat);
        bandMesh.position.y = 0.82;
        group.add(bandMesh);

        const shadowMat = new THREE.MeshBasicMaterial({
          map: this.spriteBank.getContactShadowTexture(),
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        });
        const shadowMesh = new THREE.Mesh(this.shadowGeo, shadowMat);
        shadowMesh.position.y = 0.03;
        shadowMesh.scale.set(1.5, 1, 1.15);
        shadowMesh.renderOrder = 2;
        group.add(shadowMesh);

        group.userData.mats = [barkMat, capMat, bandMat];
        group.userData.shadowMat = shadowMat;
        this.entitiesGroup.add(group);
        this.kakashiWoodPool[woodIdx] = group;
      }
      woodIdx++;

      world2DTo3D(z.x, z.y, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        group.visible = false;
        continue;
      }

      const groundY = this.resolveWalkableGroundY(this.tmp3D.x, this.tmp3D.z);
      const age = Math.max(0, z.maxLife - z.life);
      const popScale = age < 0.18 ? 0.65 + (age / 0.18) * 0.35 : 1;
      const bounceY = age < 0.22 ? Math.sin((age / 0.22) * Math.PI) * 0.38 : 0;
      const fade = THREE.MathUtils.clamp(z.life / 0.4, 0, 1);

      group.visible = true;
      group.position.set(this.tmp3D.x, groundY + bounceY, this.tmp3D.z);
      group.rotation.set(0.08, (z.facingAngle ?? 0) * 0.5, -0.06);
      group.scale.setScalar(popScale);

      const mats = group.userData.mats as THREE.MeshStandardMaterial[];
      for (let m = 0; m < mats.length; m++) {
        mats[m].opacity = fade;
      }
      const shadowMat = group.userData.shadowMat as THREE.MeshBasicMaterial;
      shadowMat.opacity = 0.55 * fade;
    }

    for (let i = woodIdx; i < this.kakashiWoodPool.length; i++) {
      this.kakashiWoodPool[i].visible = false;
    }
  }

  private getOrCreateSkillRig(index: number): SkillEffectVisualRig {
    let rig = this.skillPool[index];
    if (rig) return rig;

    const geometry = new THREE.PlaneGeometry(1, 1);
    const material = new THREE.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: false,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.renderOrder = 5;
    this.vfxGroup.add(mesh);

    const crossMeshA = new THREE.Mesh(geometry, material);
    crossMeshA.renderOrder = 5;
    crossMeshA.visible = false;
    this.vfxGroup.add(crossMeshA);

    const crossMeshB = new THREE.Mesh(geometry, material);
    crossMeshB.renderOrder = 5;
    crossMeshB.visible = false;
    this.vfxGroup.add(crossMeshB);

    rig = { mesh, crossMeshA, crossMeshB, geometry, material };
    this.skillPool[index] = rig;
    return rig;
  }

  private updateSpriteEffects(snap: GameWorldSnapshot): void {
    const effects = snap.spriteEffects;
    let poolIdx = 0;

    // Camera basis vectors for billboarded auras/buffs
    this.tmpVec3A.set(1, 0, 0).applyQuaternion(this.camera.quaternion);
    this.tmpVec3B.set(0, 1, 0).applyQuaternion(this.camera.quaternion);

    let bestFlashIntensity = this.pendingFlashIntensity;
    let bestFlashX = this.pendingFlashX;
    let bestFlashY = this.pendingFlashY;
    let bestFlashZ = this.pendingFlashZ;
    let bestFlashColor = this.pendingFlashColor;

    for (let i = 0; i < effects.length; i++) {
      const fx = effects[i];
      const def = resolveTankAnim(fx.anim, fx.tankId);
      if (!def || def.frames.length === 0) continue;

      const isNarutoQBuffRing = fx.tankId === '10000044' && fx.anim === 'xuanwo_buff' && fx.loop;
      const isSasukeCounterRing = fx.tankId === '10000093' && fx.anim === 'buff_zuozhu01' && fx.loop;
      const isSasukeSusanooSpirit = fx.tankId === '10000093' && fx.anim === 'buff_zuozhu5';
      const rawIdx = Math.floor(fx.elapsed * def.fps);
      let idx: number;
      if (isNarutoQBuffRing) {
        const effectiveLen = Math.min(def.frames.length, NARUTO_Q_RING_LOOP_FRAMES);
        idx = rawIdx % effectiveLen;
      } else if (isSasukeCounterRing && def.frames.length >= 97) {
        // Start immediately in the formed 2-arc phase and smoothly loop the rotating Sharingan arcs (frames 54..91)
        idx = rawIdx < 16 ? 38 + rawIdx : 54 + ((rawIdx - 16) % 38);
      } else {
        idx = fx.loop
          ? rawIdx % def.frames.length
          : Math.min(def.frames.length - 1, Math.max(0, rawIdx));
      }
      const frame = def.frames[idx];
      if (!frame || frame.empty) continue;

      const isDoraemonBeamAnim =
        fx.tankId === '10000080' &&
        (fx.anim === 'si_lanpangzi021_beam' || fx.anim === 'si_lanpangzi022_beam');
      const tex = isDoraemonBeamAnim
        ? this.spriteBank.getDoraemonCleanBeamTexture(frame.atlasUrl, def.frames)
        : this.spriteBank.getVfxAtlasTexture(frame.atlasUrl);
      if (!tex) continue;

      const img = tex.image as HTMLImageElement;
      const imgW = img.naturalWidth;
      const imgH = img.naturalHeight;
      if (imgW <= 0 || imgH <= 0) continue;

      world2DTo3D(fx.x, fx.y, this.tmp3D);
      const isThorAoe =
        fx.tankId === '10000039' &&
        (fx.anim === 'si_leishenk' || fx.anim === 'si_leishenr' || fx.anim === 'slow01');
      const isApocRail = fx.tankId === '10000072' && fx.anim === 'skill_tianqi01';
      const isApocAoe =
        fx.tankId === '10000072' &&
        (fx.anim === 'si_tianqi01_blow' || fx.anim === 'skill_tianqi03' || fx.anim === 'slow01');
      const isChopperSphere =
        fx.tankId === '10000029' &&
        (fx.anim === 'skill_xiaolimao01' ||
          fx.anim === 'buff_xiaolimao01' ||
          fx.anim === 'normal_bullet_blow02' ||
          fx.anim === 'slow01');
      const isNarutoAoe =
        fx.tankId === '10000044' &&
        (fx.anim === 'si_xuanwo_k01' ||
          fx.anim === 'skill_xuanwo_k01' ||
          fx.anim === 'skill_xuanwo_r01' ||
          fx.anim === 'xuanwo_buff' ||
          fx.anim === 'yingfenshenjiansu' ||
          fx.anim === 'buff_xuanwo_r01' ||
          fx.anim === 'slow01');
      const isNarutoNineTails = fx.tankId === '10000044' && fx.anim === 'buff_xuanwo_b01';
      const isKakashiAoe =
        fx.tankId === '10000055' &&
        (fx.anim === 'si_fuzhirenzhe_k01' ||
          fx.anim === 'si_fuzhirenzhe_k02' ||
          fx.anim === 'si_fuzhirenzhe_k03' ||
          fx.anim === 'si_fuzhirenzhe_r02' ||
          fx.anim === 'leiqie' ||
          fx.anim === 'slow01');
      const isDoraemonSpace =
        fx.tankId === '10000080' && (fx.anim === 'si_lanpangzi02' || fx.anim === 'si_lanpangzi022');
      const isDoraemonLarge =
        fx.tankId === '10000080' &&
        (fx.anim === 'si_lanpangzi021' ||
          fx.anim === 'si_lanpangzi021_beam' ||
          fx.anim === 'buff_lanpangzi01' ||
          fx.anim === 'si_lanpangzi022_beam');
      const isDoraemonDoor = fx.tankId === '10000080' && fx.anim === 'si_lanpangzi01';
      const isLuffyBig =
        fx.tankId === '10000046' &&
        (fx.anim === 'fxstart_xiangpijuquan' || fx.anim === 'fxstart_xiangpijiguanqiang');
      const isSasukeStrike =
        fx.tankId === '10000093' &&
        (fx.anim === 'si_zuozhu01' || fx.anim === 'skill_zuozhu06' || fx.anim === 'skill_zuozhu05' || fx.anim === 'skill_zuozhu01');
      const scale3dBoost =
        fx.tankId === '10000039'
          ? isThorAoe
            ? 1.85
            : 1.25
          : fx.tankId === '10000072'
            ? isApocRail
              ? 1.85
              : isApocAoe
                ? 1.45
                : 1.2
            : fx.tankId === '10000029'
              ? isChopperSphere
                ? 1.38
                : 1.2
              : fx.tankId === '10000044'
                ? isNarutoNineTails
                  ? 1.15
                  : isNarutoQBuffRing
                    ? 1.22
                    : isNarutoAoe
                      ? 1.42
                      : 1.25
                : fx.tankId === '10000055'
                  ? isKakashiAoe
                    ? 1.45
                    : 1.2
                  : fx.tankId === '10000080'
                    ? isDoraemonSpace
                      ? 1.48
                      : isDoraemonLarge
                        ? 1.15
                        : isDoraemonDoor
                          ? 1.02
                          : 1.18
                    : fx.tankId === '10000046'
                      ? isLuffyBig
                        ? 1.32
                        : 1.15
                      : fx.tankId === '10000093'
                        ? isSasukeStrike
                          ? 1.45
                          : isSasukeSusanooSpirit
                            ? 1.28
                            : isSasukeCounterRing
                              ? 1.36
                              : 1.22
                        : 1.0;
      const effScale = fx.scale * scale3dBoost;
      const wM = frame.w * effScale * VFX_PX_TO_3D;
      const hM = frame.h * effScale * VFX_PX_TO_3D;
      const cullRadius = Math.max(12, Math.hypot(wM, hM) * 0.85);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, cullRadius)) {
        continue;
      }

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      const rig = this.getOrCreateSkillRig(poolIdx++);
      rig.material.map = tex;
      const isThorGlowSprite =
        fx.tankId === '10000039' &&
        (fx.anim === 'si_leishenr' || fx.anim === 'normal_bullet_blow02' || fx.anim === 'slow01');
      const isApocGlowSprite =
        fx.tankId === '10000072' &&
        (fx.anim === 'si_tianqi01_blow' ||
          fx.anim === 'skill_tianqi01' ||
          fx.anim === 'skill_tianqi02' ||
          fx.anim === 'skill_tianqi03' ||
          fx.anim === 'tianqi02_blow' ||
          fx.anim === 'slow01');
      const isChopperGlowSprite =
        fx.tankId === '10000029' &&
        (fx.anim === 'skill_xiaolimao01' ||
          fx.anim === 'skill_xiaolimao02' ||
          fx.anim === 'buff_xiaolimao01' ||
          fx.anim === 'normal_bullet_blow02' ||
          fx.anim === 'slow01');
      const isNarutoGlowSprite =
        fx.tankId === '10000044' &&
        (fx.anim === 'si_xuanwo_k01' ||
          fx.anim === 'buff_xuanwo_b01' ||
          fx.anim === 'buff_xuanwo_r01' ||
          fx.anim === 'xuanwo_buff' ||
          fx.anim === 'yingfenshenjiansu' ||
          fx.anim === 'buff_speed' ||
          fx.anim === 'slow01' ||
          fx.anim === 'skill_xuanwo_k01' ||
          fx.anim === 'skill_xuanwo_r01' ||
          fx.anim === 'normal_bullet_blow');
      const isKakashiGlowSprite = fx.tankId === '10000055' && fx.anim !== 'fxstart_tishenshu';
      const isDoraemonGlowSprite =
        fx.tankId === '10000080' &&
        fx.anim !== 'si_lanpangzi01' &&
        fx.anim !== 'buff_chenmo' &&
        fx.anim !== 'buff_lanpangzi01' &&
        fx.anim !== 'si_lanpangzi021_beam' &&
        fx.anim !== 'si_lanpangzi022_beam';
      const isLuffyGlowSprite = fx.tankId === '10000046';
      const isSasukeGlowSprite =
        fx.tankId === '10000093' &&
        fx.anim !== 'buff_zuozhu01' &&
        fx.anim !== 'buff_zuozhu6' &&
        fx.anim !== 'buff_zuozhu';
      rig.material.blending =
        isThorGlowSprite ||
        isApocGlowSprite ||
        isChopperGlowSprite ||
        isNarutoGlowSprite ||
        isKakashiGlowSprite ||
        isDoraemonGlowSprite ||
        isLuffyGlowSprite ||
        isSasukeGlowSprite
          ? THREE.AdditiveBlending
          : THREE.NormalBlending;
      setPlaneSubRectUV(rig.geometry, frame.sx, frame.sy, frame.w, frame.h, imgW, imgH, false);

      if (fx.tankId === '10000072' && fx.anim === 'si_tianqi01_blow' && fx.elapsed < 0.65) {
        const apocFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.65), 1.35);
        const flash = 9.0 * apocFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.8;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor = 0xfb923c;
        }
      } else if (fx.tankId === '10000029' && fx.anim === 'skill_xiaolimao01' && fx.elapsed < 0.42) {
        const chopFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.42), 1.3);
        const flash = 7.2 * chopFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.2;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor = 0xf472b6;
        }
      } else if (
        fx.tankId === '10000044' &&
        (fx.anim === 'skill_xuanwo_r01' || fx.anim === 'skill_xuanwo_k01' || fx.anim === 'yingfenshenjiansu') &&
        fx.elapsed < 0.55
      ) {
        const narutoFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.55), 1.3);
        const flash = (fx.anim === 'yingfenshenjiansu' ? 6.2 : 8.4) * narutoFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.4;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor = 0xf97316;
        }
      } else if (
        fx.tankId === '10000055' &&
        (fx.anim === 'leiqie' || fx.anim === 'si_fuzhirenzhe_k03' || fx.anim === 'si_fuzhirenzhe_r02') &&
        fx.elapsed < 0.55
      ) {
        const kakashiFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.55), 1.3);
        const flash = (fx.anim === 'si_fuzhirenzhe_k03' ? 8.8 : 7.4) * kakashiFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.5;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor = fx.anim === 'si_fuzhirenzhe_k03' ? 0x818cf8 : 0x38bdf8;
        }
      } else if (
        fx.tankId === '10000080' &&
        (fx.anim === 'si_lanpangzi02' ||
          fx.anim === 'si_lanpangzi021' ||
          fx.anim === 'si_lanpangzi022' ||
          fx.anim === 'si_lanpangzi022_beam' ||
          fx.anim === 'lanpangzi_bullet_blow' ||
          fx.anim === 'si_lanpangzi01') &&
        fx.elapsed < 0.55
      ) {
        const doraFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.55), 1.3);
        const flash = (fx.anim === 'si_lanpangzi01' ? 6.0 : 8.2) * doraFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.4;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor =
            fx.anim === 'si_lanpangzi01'
              ? 0xe879f9
              : fx.anim === 'lanpangzi_bullet_blow' || fx.anim === 'si_lanpangzi022'
                ? 0x38bdf8
                : 0x818cf8;
        }
      } else if (
        fx.tankId === '10000046' &&
        (fx.anim === 'fxstart_xiangpijuquan' || fx.anim === 'fxstart_xiangpijiguanqiang') &&
        fx.elapsed < 0.48
      ) {
        const luffyFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.48), 1.3);
        const flash = 7.6 * luffyFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.2;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor = 0xef4444;
        }
      } else if (
        fx.tankId === '10000093' &&
        (fx.anim === 'si_zuozhu01' || fx.anim === 'skill_zuozhu06' || fx.anim === 'skill_zuozhu05' || fx.anim === 'skill_zuozhu02') &&
        fx.elapsed < 0.55
      ) {
        const sasukeFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.55), 1.3);
        const flash = (fx.anim === 'si_zuozhu01' || fx.anim === 'skill_zuozhu06' ? 8.8 : 7.0) * sasukeFade;
        if (flash > bestFlashIntensity) {
          bestFlashIntensity = flash;
          bestFlashX = this.tmp3D.x;
          bestFlashY = groundY + 2.5;
          bestFlashZ = this.tmp3D.z;
          bestFlashColor = fx.anim === 'skill_zuozhu05' ? 0x38bdf8 : 0xa855f7;
        }
      }

      const cxM = (frame.offsetX + frame.w * 0.5) * effScale * VFX_PX_TO_3D;
      const cyM = (frame.offsetY + frame.h * 0.5) * effScale * VFX_PX_TO_3D;

      rig.mesh.visible = true;
      rig.mesh.scale.set(wM, hM, 1);

      const isFlatGround =
        GROUND_SKILL_ANIMS.has(fx.anim) && !(fx.tankId === '10000055' && fx.anim === 'slow01');

      if (isFlatGround) {
        const isHorizontalBeam = HORIZONTAL_BEAM_ANIMS.has(fx.anim);
        const alpha = DIRECTIONAL_ANIMS.has(fx.anim)
          ? isHorizontalBeam
            ? fx.angle
            : fx.angle + Math.PI / 2
          : 0;
        const cosA = Math.cos(alpha);
        const sinA = Math.sin(alpha);
        const ox = cxM * cosA - cyM * sinA;
        const oz = cxM * sinA + cyM * cosA;

        if (fx.isSpherical || isHorizontalBeam) {
          // Lift beam/ground skill animation height using 3 intersecting planes rolled around the forward axis
          const baseY = groundY + 1.05 + (fx.id % 12) * 0.005;
          const posX = this.tmp3D.x + ox;
          const posZ = this.tmp3D.z + oz;
          const rollAxis = isHorizontalBeam ? X_VECTOR : UP_VECTOR;

          this.tmpQuatA.setFromEuler(this.tmpEuler.set(-Math.PI / 2, -alpha, 0, 'YXZ'));
          rig.mesh.position.set(posX, baseY, posZ);
          rig.mesh.quaternion.copy(this.tmpQuatA);
          rig.mesh.renderOrder = 5;

          this.tmpQuatB.setFromAxisAngle(rollAxis, Math.PI / 3);
          rig.crossMeshA.visible = true;
          rig.crossMeshA.position.set(posX, baseY, posZ);
          rig.crossMeshA.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
          rig.crossMeshA.scale.set(wM, hM, 1);
          rig.crossMeshA.renderOrder = 5;

          this.tmpQuatB.setFromAxisAngle(rollAxis, -Math.PI / 3);
          rig.crossMeshB.visible = true;
          rig.crossMeshB.position.set(posX, baseY, posZ);
          rig.crossMeshB.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
          rig.crossMeshB.scale.set(wM, hM, 1);
          rig.crossMeshB.renderOrder = 5;
        } else {
          const isDoraemonFlightHalo = fx.tankId === '10000080' && fx.anim === 'buff_lanpangzi_b';
          const flatY = isDoraemonFlightHalo
            ? groundY + 2.85 + 0.09 * Math.sin(this.simTime * 11)
            : isSasukeCounterRing
              ? groundY + 0.14
              : groundY + (fx.tankId === '10000029' ? 0.58 : 0.38) + (fx.id % 12) * 0.005;
          rig.mesh.position.set(this.tmp3D.x + ox, flatY, this.tmp3D.z + oz);
          rig.mesh.rotation.order = 'YXZ';
          rig.mesh.rotation.set(-Math.PI / 2, isDoraemonFlightHalo ? this.simTime * 6 : -alpha, 0);
          rig.mesh.renderOrder = isDoraemonFlightHalo ? 6 : 3;
          rig.crossMeshA.visible = false;
          rig.crossMeshB.visible = false;
        }
      } else if (fx.tankId === '10000055' && fx.anim === 'si_fuzhirenzhe_r02') {
        // Vertical 3D crossed lightning pillar anchored at ground level
        const pillarY = groundY + hM * 0.48;
        rig.material.blending = THREE.AdditiveBlending;

        rig.mesh.position.set(this.tmp3D.x, pillarY, this.tmp3D.z);
        rig.mesh.rotation.order = 'YXZ';
        rig.mesh.rotation.set(0, fx.angle + Math.PI / 4, 0);
        rig.mesh.scale.set(wM, hM, 1);
        rig.mesh.renderOrder = 6;

        rig.crossMeshA.visible = true;
        rig.crossMeshA.position.set(this.tmp3D.x, pillarY, this.tmp3D.z);
        rig.crossMeshA.rotation.order = 'YXZ';
        rig.crossMeshA.rotation.set(0, fx.angle + (3 * Math.PI) / 4, 0);
        rig.crossMeshA.scale.set(wM, hM, 1);
        rig.crossMeshA.renderOrder = 6;

        rig.crossMeshB.visible = false;

        if (fx.elapsed < 0.45) {
          const strikeFade = Math.pow(Math.max(0, 1 - fx.elapsed / 0.45), 1.3);
          const flash = 8.0 * strikeFade;
          if (flash > bestFlashIntensity) {
            bestFlashIntensity = flash;
            bestFlashX = this.tmp3D.x;
            bestFlashY = groundY + 2.8;
            bestFlashZ = this.tmp3D.z;
            bestFlashColor = 0x38bdf8;
          }
        }
      } else if (fx.isSpherical) {
        // Render spherical energy orbs/explosions with 3 orthogonal crossed planes (horizontal XZ + 2 perpendicular vertical planes)
        const side = Math.max(wM, hM);
        const centerY = groundY + 1.25;
        rig.material.blending = THREE.AdditiveBlending;

        rig.mesh.position.set(this.tmp3D.x, centerY, this.tmp3D.z);
        rig.mesh.rotation.order = 'YXZ';
        rig.mesh.rotation.set(-Math.PI / 2, 0, 0);
        rig.mesh.scale.set(side, side, 1);
        rig.mesh.renderOrder = 6;

        rig.crossMeshA.visible = true;
        rig.crossMeshA.position.set(this.tmp3D.x, centerY, this.tmp3D.z);
        rig.crossMeshA.rotation.order = 'YXZ';
        rig.crossMeshA.rotation.set(0, fx.angle, 0);
        rig.crossMeshA.scale.set(side, side, 1);
        rig.crossMeshA.renderOrder = 6;

        rig.crossMeshB.visible = true;
        rig.crossMeshB.position.set(this.tmp3D.x, centerY, this.tmp3D.z);
        rig.crossMeshB.rotation.order = 'YXZ';
        rig.crossMeshB.rotation.set(0, fx.angle + Math.PI / 2, 0);
        rig.crossMeshB.scale.set(side, side, 1);
        rig.crossMeshB.renderOrder = 6;
      } else if (isNarutoNineTails) {
        const nt = resolveNineTailsPlacement(
          this.tmp3D.x,
          groundY,
          this.tmp3D.z,
          fx.angle,
          this.getActiveCamYaw(),
          hM,
          this.nineTailsOut
        );
        const pulse = 1 + 0.045 * Math.sin(this.simTime * 8.5);
        this.tmpQuatA.setFromEuler(this.tmpEuler.set(nt.rotX, nt.rotY, nt.rotZ, 'YXZ'));

        rig.mesh.position.set(nt.centerX, nt.centerY, nt.centerZ);
        rig.mesh.quaternion.copy(this.tmpQuatA);
        rig.mesh.scale.set(wM * pulse, hM * pulse, 1);
        rig.mesh.renderOrder = nt.renderOrder;

        // 3D volumetric Nine-Tails chakra mantle: two crossed planes rolled around the tail spine axis
        const sideScale = 1.06 * pulse;
        this.tmpQuatB.setFromAxisAngle(UP_VECTOR, Math.PI / 5.2);
        rig.crossMeshA.visible = true;
        rig.crossMeshA.position.set(nt.centerX, nt.centerY + 0.14, nt.centerZ);
        rig.crossMeshA.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
        rig.crossMeshA.scale.set(wM * sideScale, hM * sideScale, 1);
        rig.crossMeshA.renderOrder = nt.renderOrder;

        this.tmpQuatB.setFromAxisAngle(UP_VECTOR, -Math.PI / 5.2);
        rig.crossMeshB.visible = true;
        rig.crossMeshB.position.set(nt.centerX, nt.centerY + 0.14, nt.centerZ);
        rig.crossMeshB.quaternion.copy(this.tmpQuatA).multiply(this.tmpQuatB);
        rig.crossMeshB.scale.set(wM * sideScale, hM * sideScale, 1);
        rig.crossMeshB.renderOrder = nt.renderOrder;

        const kyubiFlash = 5.4 + 1.3 * Math.sin(this.simTime * 11);
        if (kyubiFlash > bestFlashIntensity) {
          bestFlashIntensity = kyubiFlash;
          bestFlashX = this.tmp3D.x + nt.backDirX * 1.1;
          bestFlashY = groundY + 2.2;
          bestFlashZ = this.tmp3D.z + nt.backDirZ * 1.1;
          bestFlashColor = 0xf97316;
        }
      } else {
        // Anchor billboard aura/buff/explosion at torso height (or ground center for vertical sky strikes / Any-Door / Susanoo)
        const isChopperAuraTall =
          fx.tankId === '10000029' &&
          (fx.anim === 'buff_xiaolimao02' || fx.anim === 'fxstart_huifu' || fx.anim === 'skill_xiaolimao02');
        const basePivotY = isSasukeSusanooSpirit
          ? groundY + 1.88
          : isSasukeCounterRing
            ? groundY + 1.25
            : isChopperAuraTall
              ? groundY + 1.65
              : isDoraemonDoor
                ? groundY + 0.35
                : fx.anim === 'si_leishenr' ||
                    fx.anim === 'si_leishenk' ||
                    (fx.tankId === '10000072' && fx.anim === 'skill_tianqi02')
                  ? groundY + 0.3
                  : groundY + 1.15;
        const rawCenterY = basePivotY - this.tmpVec3B.y * cyM;
        const centerY =
          isChopperAuraTall || isDoraemonDoor || isSasukeSusanooSpirit
            ? Math.max(groundY + hM * (isDoraemonDoor ? 0.45 : isSasukeSusanooSpirit ? 0.48 : 0.42), rawCenterY)
            : rawCenterY;
        rig.mesh.position.set(
          this.tmp3D.x + this.tmpVec3A.x * cxM - this.tmpVec3B.x * cyM,
          centerY,
          this.tmp3D.z + this.tmpVec3A.z * cxM - this.tmpVec3B.z * cyM
        );
        rig.mesh.quaternion.copy(this.camera.quaternion);
        rig.mesh.renderOrder = fx.anim === 'si_leishenk' ? 3 : isSasukeCounterRing ? 7 : 6;
        rig.crossMeshA.visible = false;
        rig.crossMeshB.visible = false;
      }
    }

    if (!this.isSoftwareGl && this.graphicsSettings.preset !== 'low' && bestFlashIntensity > 0.15) {
      this.thorStrikeLight.visible = true;
      this.thorStrikeLight.color.setHex(bestFlashColor);
      this.thorStrikeLight.position.set(bestFlashX, bestFlashY, bestFlashZ);
      this.thorStrikeLight.intensity = bestFlashIntensity;
    } else {
      this.thorStrikeLight.visible = false;
    }

    // Optional stress VFX ring for deterministic 20-VFX FPS benchmarking
    if (this.debugStressVfxCount > 0) {
      const def = resolveTankAnim('skill_suolong01', '10000077');
      if (def && def.frames.length > 0) {
        const frame = def.frames[Math.floor(this.simTime * def.fps) % def.frames.length];
        const tex = frame && !frame.empty ? this.spriteBank.getVfxAtlasTexture(frame.atlasUrl) : null;
        if (tex) {
          const img = tex.image as HTMLImageElement;
          const imgW = img.naturalWidth;
          const imgH = img.naturalHeight;
          if (imgW > 0 && imgH > 0) {
            const wM = frame.w * 0.85 * VFX_PX_TO_3D;
            const hM = frame.h * 0.85 * VFX_PX_TO_3D;
            for (let k = 0; k < this.debugStressVfxCount; k++) {
              const ang = (k / this.debugStressVfxCount) * Math.PI * 2 + this.simTime * 0.9;
              const rad = 3.2 + (k % 3) * 1.4;
              const vx = this.camFocusPos.x + Math.cos(ang) * rad;
              const vz = this.camFocusPos.z + Math.sin(ang) * rad;
              const groundY = this.groundHeightAt(vx, vz);
              const rig = this.getOrCreateSkillRig(poolIdx++);
              rig.material.map = tex;
              setPlaneSubRectUV(rig.geometry, frame.sx, frame.sy, frame.w, frame.h, imgW, imgH);
              rig.mesh.visible = true;
              rig.mesh.scale.set(wM, hM, 1);
              rig.mesh.position.set(vx, groundY + 0.42 + (k % 6) * 0.01, vz);
              rig.mesh.rotation.order = 'YXZ';
              rig.mesh.rotation.set(-Math.PI / 2, -ang, 0);
              rig.mesh.renderOrder = 3;
              rig.crossMeshA.visible = false;
              rig.crossMeshB.visible = false;
            }
          }
        }
      }
    }

    const renderStaticLoopVfx = (
      anim: string,
      tankId: ActorSnapshot['tankId'],
      x2d: number,
      y2d: number,
      heightOffset: number,
      scaleFactor: number,
      additive: boolean,
      renderOrder: number,
      bobAmp = 0
    ) => {
      const def = resolveTankAnim(anim, tankId);
      if (!def || def.frames.length === 0) return;
      const frame = def.frames[Math.floor(this.simTime * def.fps) % def.frames.length];
      const tex = frame && !frame.empty ? this.spriteBank.getVfxAtlasTexture(frame.atlasUrl) : null;
      if (!tex) return;
      const img = tex.image as HTMLImageElement;
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) return;
      world2DTo3D(x2d, y2d, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) return;
      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      const rig = this.getOrCreateSkillRig(poolIdx++);
      rig.material.map = tex;
      rig.material.blending = additive ? THREE.AdditiveBlending : THREE.NormalBlending;
      setPlaneSubRectUV(rig.geometry, frame.sx, frame.sy, frame.w, frame.h, img.naturalWidth, img.naturalHeight, false);
      const s = scaleFactor * VFX_PX_TO_3D;
      rig.mesh.visible = true;
      rig.mesh.scale.set(frame.w * s, frame.h * s, 1);
      rig.mesh.position.set(
        this.tmp3D.x,
        groundY + heightOffset + (bobAmp > 0 ? bobAmp * Math.sin(this.simTime * 7) : 0),
        this.tmp3D.z
      );
      rig.mesh.quaternion.copy(this.camera.quaternion);
      rig.mesh.renderOrder = renderOrder;
      rig.crossMeshA.visible = false;
      rig.crossMeshB.visible = false;
    };

    if (snap.player.hp > 0 && snap.player.silenceTimer > 0) {
      const lift = snap.player.heroId === 'doraemon' && snap.player.doraemonFlightActive ? 0.55 : 0;
      renderStaticLoopVfx('buff_chenmo', '10000080', snap.player.x, snap.player.y, 2.75 + lift, 1.05, false, 8, 0.08);
    }
    if (snap.bot && snap.bot.hp > 0 && snap.bot.silenceTimer > 0) {
      const lift = snap.bot.heroId === 'doraemon' && snap.bot.doraemonFlightActive ? 0.55 : 0;
      renderStaticLoopVfx('buff_chenmo', '10000080', snap.bot.x, snap.bot.y, 2.75 + lift, 1.05, false, 8, 0.08);
    }
    for (let i = 0; i < snap.enemies.length; i++) {
      const en = snap.enemies[i];
      if (en.animState === 'ko') continue;
      if (en.silenceTimer > 0) {
        renderStaticLoopVfx('buff_chenmo', '10000080', en.x, en.y, en.kind === 'slime' ? 2.15 : 2.65, 1.05, false, 8, 0.08);
      }
      if (en.amaterasuTimer > 0) {
        renderStaticLoopVfx('buff_zuozhu6', '10000093', en.x, en.y, 1.15, 0.85, false, 6);
      }
    }

    if (snap.player.hp > 0 && snap.player.amaterasuTimer > 0) {
      renderStaticLoopVfx('buff_zuozhu6', '10000093', snap.player.x, snap.player.y, 1.3, 0.92, false, 6);
    }
    if (snap.bot && snap.bot.hp > 0 && snap.bot.amaterasuTimer > 0) {
      renderStaticLoopVfx('buff_zuozhu6', '10000093', snap.bot.x, snap.bot.y, 1.3, 0.92, false, 6);
    }

    const renderCounterTargetOverhead = (caster: ActorSnapshot | null) => {
      if (!caster || caster.hp <= 0 || caster.sasukeCounterMarkTimer <= 0) return;
      let tx = 0;
      let ty = 0;
      let found = false;
      if (snap.mode === 'pvp') {
        const opp = caster.isBot ? snap.player : snap.bot;
        if (opp && opp.hp > 0 && (caster.sasukeCounterTargetId === 0 || opp.id === caster.sasukeCounterTargetId)) {
          tx = opp.x;
          ty = opp.y;
          found = true;
        }
      } else if (!caster.isBot) {
        let target = snap.enemies.find((e) => e.animState !== 'ko' && e.id === caster.sasukeCounterTargetId);
        if (!target) {
          let bestDist = 720;
          for (const en of snap.enemies) {
            if (en.animState === 'ko') continue;
            const d = Math.hypot(en.x - caster.x, en.y - caster.y);
            if (d <= bestDist) {
              bestDist = d;
              target = en;
            }
          }
        }
        if (target) {
          tx = target.x;
          ty = target.y;
          found = true;
        }
      }
      if (!found) return;
      // Dark purple flame wing crest behind the glowing kunai (image_8bafd509.png)
      renderStaticLoopVfx('buff_zuozhu6', '10000093', tx, ty, 2.75, 1.02, false, 7);
      // Glowing white-violet downward kunai above marked enemy
      renderStaticLoopVfx('buff_zuozhu05', '10000093', tx, ty, 2.95, 1.15, true, 8, 0.06);
    };
    renderCounterTargetOverhead(snap.player);
    renderCounterTargetOverhead(snap.bot);

    for (let i = poolIdx; i < this.skillPool.length; i++) {
      this.skillPool[i].mesh.visible = false;
      this.skillPool[i].crossMeshA.visible = false;
      this.skillPool[i].crossMeshB.visible = false;
    }
  }

  private getDoraemonBarrierTextures(): {
    curtainTex: THREE.Texture;
    floorGlowTex: THREE.Texture;
  } {
    const curtainKey = 'doraemon:barrierCurtain';
    const floorKey = 'doraemon:barrierFloorGlow';
    let curtainTex = this.loadedTextures.get(curtainKey);
    if (!curtainTex) {
      const c = document.createElement('canvas');
      c.width = 256;
      c.height = 128;
      const ctx = c.getContext('2d')!;
      const vertGrad = ctx.createLinearGradient(0, 0, 0, c.height);
      vertGrad.addColorStop(0.0, 'rgba(224, 242, 254, 0.92)');
      vertGrad.addColorStop(0.14, 'rgba(56, 189, 248, 0.48)');
      vertGrad.addColorStop(0.52, 'rgba(14, 165, 233, 0.16)');
      vertGrad.addColorStop(0.88, 'rgba(56, 189, 248, 0.34)');
      vertGrad.addColorStop(1.0, 'rgba(186, 230, 253, 0.75)');
      ctx.fillStyle = vertGrad;
      ctx.fillRect(0, 0, c.width, c.height);

      // Subtle vertical laser curtain ribs
      for (let x = 16; x < c.width; x += 16) {
        const rib = ctx.createLinearGradient(x - 3, 0, x + 3, 0);
        rib.addColorStop(0, 'rgba(125, 211, 252, 0)');
        rib.addColorStop(0.5, 'rgba(186, 230, 253, 0.24)');
        rib.addColorStop(1, 'rgba(125, 211, 252, 0)');
        ctx.fillStyle = rib;
        ctx.fillRect(x - 3, 0, 6, c.height);
      }

      // Smooth fade at both ends so curtain blends cleanly into the 3D pylons
      ctx.globalCompositeOperation = 'destination-in';
      const horizMask = ctx.createLinearGradient(0, 0, c.width, 0);
      horizMask.addColorStop(0.0, 'rgba(255,255,255,0)');
      horizMask.addColorStop(0.08, 'rgba(255,255,255,1)');
      horizMask.addColorStop(0.92, 'rgba(255,255,255,1)');
      horizMask.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = horizMask;
      ctx.fillRect(0, 0, c.width, c.height);

      curtainTex = new THREE.CanvasTexture(c);
      curtainTex.colorSpace = THREE.SRGBColorSpace;
      curtainTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.loadedTextures.set(curtainKey, curtainTex);
    }

    let floorGlowTex = this.loadedTextures.get(floorKey);
    if (!floorGlowTex) {
      const c = document.createElement('canvas');
      c.width = 128;
      c.height = 64;
      const ctx = c.getContext('2d')!;
      const yGrad = ctx.createLinearGradient(0, 0, 0, c.height);
      yGrad.addColorStop(0.0, 'rgba(56, 189, 248, 0)');
      yGrad.addColorStop(0.28, 'rgba(56, 189, 248, 0.35)');
      yGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.96)');
      yGrad.addColorStop(0.72, 'rgba(56, 189, 248, 0.35)');
      yGrad.addColorStop(1.0, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = yGrad;
      ctx.fillRect(0, 0, c.width, c.height);

      ctx.globalCompositeOperation = 'destination-in';
      const xMask = ctx.createLinearGradient(0, 0, c.width, 0);
      xMask.addColorStop(0.0, 'rgba(255,255,255,0)');
      xMask.addColorStop(0.1, 'rgba(255,255,255,1)');
      xMask.addColorStop(0.9, 'rgba(255,255,255,1)');
      xMask.addColorStop(1.0, 'rgba(255,255,255,0)');
      ctx.fillStyle = xMask;
      ctx.fillRect(0, 0, c.width, c.height);

      floorGlowTex = new THREE.CanvasTexture(c);
      floorGlowTex.colorSpace = THREE.SRGBColorSpace;
      floorGlowTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.loadedTextures.set(floorKey, floorGlowTex);
    }

    return { curtainTex, floorGlowTex };
  }

  private createDoraemonPylon(): DoraemonPylon3D {
    const group = new THREE.Group();

    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.spriteBank.getContactShadowTexture(),
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(this.shadowGeo, shadowMat);
    shadow.position.y = 0.02;
    shadow.scale.set(1.05, 1, 1.05);
    shadow.renderOrder = 2;
    group.add(shadow);

    const baseGeo = new THREE.CylinderGeometry(0.28, 0.39, 0.16, 16);
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x1e3a5f,
      metalness: 0.78,
      roughness: 0.28,
    });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = 0.08;
    group.add(base);

    const collarGeo = new THREE.TorusGeometry(0.27, 0.045, 10, 24);
    const collarMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 1.6,
      metalness: 0.35,
      roughness: 0.22,
    });
    const collar = new THREE.Mesh(collarGeo, collarMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.16;
    group.add(collar);

    const postGeo = new THREE.CylinderGeometry(0.06, 0.105, 1.0, 12);
    const postMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      metalness: 0.85,
      roughness: 0.18,
    });
    const post = new THREE.Mesh(postGeo, postMat);
    post.position.y = 0.62;
    group.add(post);

    const orbGeo = new THREE.IcosahedronGeometry(0.27, 2);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0x38bdf8,
      emissiveIntensity: 2.3,
      metalness: 0.12,
      roughness: 0.14,
    });
    const orb = new THREE.Mesh(orbGeo, orbMat);
    orb.position.y = 1.18;
    group.add(orb);

    const gyroGeo = new THREE.TorusGeometry(0.41, 0.036, 10, 28);
    const gyroMat = new THREE.MeshStandardMaterial({
      color: 0x7dd3fc,
      emissive: 0x0ea5e9,
      emissiveIntensity: 1.7,
      metalness: 0.52,
      roughness: 0.2,
    });
    const gyroRing = new THREE.Mesh(gyroGeo, gyroMat);
    gyroRing.position.y = 1.18;
    group.add(gyroRing);

    return { group, shadow, base, collar, collarMat, post, orb, orbMat, gyroRing, gyroMat };
  }

  private static createDynamicRibbonGeometry(segments: number): THREE.BufferGeometry {
    const vertCount = (segments + 1) * 2;
    const positions = new Float32Array(vertCount * 3);
    const indices = new Uint16Array(segments * 6);
    for (let i = 0; i < segments; i++) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      const base = i * 6;
      indices[base] = a;
      indices[base + 1] = c;
      indices[base + 2] = b;
      indices[base + 3] = b;
      indices[base + 4] = c;
      indices[base + 5] = d;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setIndex(new THREE.BufferAttribute(indices, 1));
    return geo;
  }

  private static updateDynamicLightningRibbon(
    geo: THREE.BufferGeometry,
    segments: number,
    phase: number,
    amp: number,
    halfThick: number,
    vertical: boolean
  ): void {
    const pos = geo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i <= segments; i++) {
      const u = i / segments;
      const x = u - 0.5;
      const env = Math.sin(u * Math.PI);
      const wave =
        (Math.sin(u * 23 + phase) * 0.58 + Math.sin(u * 47 - phase * 1.45) * 0.42) * amp * env;
      const hw = halfThick * (0.55 + 0.45 * env);
      const idx = i * 2;
      if (vertical) {
        pos.setXYZ(idx, x, wave - hw, 0);
        pos.setXYZ(idx + 1, x, wave + hw, 0);
      } else {
        pos.setXYZ(idx, x, 0, wave - hw);
        pos.setXYZ(idx + 1, x, 0, wave + hw);
      }
    }
    pos.needsUpdate = true;
  }

  private getOrCreateDoraemonBarrierRig(index: number): DoraemonBarrier3DRig {
    let rig = this.doraemonBarrierPool[index];
    if (rig) return rig;

    const { curtainTex, floorGlowTex } = this.getDoraemonBarrierTextures();
    const root = new THREE.Group();
    this.vfxGroup.add(root);

    const pylonA = this.createDoraemonPylon();
    const pylonB = this.createDoraemonPylon();
    root.add(pylonA.group);
    root.add(pylonB.group);

    const beamGroup = new THREE.Group();
    root.add(beamGroup);

    const floorGlowMat = new THREE.MeshBasicMaterial({
      map: floorGlowTex,
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const floorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.72), floorGlowMat);
    floorGlow.rotation.x = -Math.PI / 2;
    floorGlow.renderOrder = 3;
    beamGroup.add(floorGlow);

    const curtainMat = new THREE.MeshBasicMaterial({
      map: curtainTex,
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.56,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const curtainMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), curtainMat);
    curtainMesh.renderOrder = 4;
    beamGroup.add(curtainMesh);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.9,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
    });
    const coreCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.085, 0.085, 1, 12, 1, true),
      coreMat
    );
    coreCylinder.rotation.z = Math.PI / 2;
    coreCylinder.renderOrder = 5;
    beamGroup.add(coreCylinder);

    const ARC_SEGMENTS = 18;
    const arcGeoA = WorldRenderer.createDynamicRibbonGeometry(ARC_SEGMENTS);
    const arcGeoB = WorldRenderer.createDynamicRibbonGeometry(ARC_SEGMENTS);
    const arcMat = new THREE.MeshBasicMaterial({
      color: 0xa5f3fc,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const arcMeshA = new THREE.Mesh(arcGeoA, arcMat);
    arcMeshA.renderOrder = 6;
    beamGroup.add(arcMeshA);

    const arcMeshB = new THREE.Mesh(arcGeoB, arcMat);
    arcMeshB.renderOrder = 6;
    beamGroup.add(arcMeshB);

    const beamGeo = new THREE.PlaneGeometry(1, 1);
    const beamMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
      toneMapped: false,
      side: THREE.DoubleSide,
    });
    const beamPlane0 = new THREE.Mesh(beamGeo, beamMat);
    beamPlane0.renderOrder = 5;
    beamGroup.add(beamPlane0);

    const beamPlane1 = new THREE.Mesh(beamGeo, beamMat);
    beamPlane1.rotation.x = Math.PI / 3;
    beamPlane1.renderOrder = 5;
    beamGroup.add(beamPlane1);

    const beamPlane2 = new THREE.Mesh(beamGeo, beamMat);
    beamPlane2.rotation.x = -Math.PI / 3;
    beamPlane2.renderOrder = 5;
    beamGroup.add(beamPlane2);

    rig = {
      root,
      pylonA,
      pylonB,
      beamGroup,
      floorGlow,
      floorGlowMat,
      curtainMesh,
      curtainMat,
      coreCylinder,
      coreMat,
      arcMeshA,
      arcGeoA,
      arcMeshB,
      arcGeoB,
      arcMat,
      beamPlane0,
      beamPlane1,
      beamPlane2,
      beamGeo,
      beamMat,
    };
    this.doraemonBarrierPool[index] = rig;
    return rig;
  }

  private updateDoraemonBarriers(snap: GameWorldSnapshot): void {
    const trapBeamDef = resolveTankAnim('si_lanpangzi021_beam', '10000080');
    let barrierIdx = 0;

    for (let zi = 0; zi < snap.zones.length; zi++) {
      const z = snap.zones[zi];
      if (z.kind !== 'doraemonTrap') continue;
      world2DTo3D(z.x, z.y, this.tmp3D);
      const r3d = z.radius / WORLD_SCALE_K;
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, r3d + 6)) continue;

      const rig = this.getOrCreateDoraemonBarrierRig(barrierIdx++);
      rig.root.visible = true;

      const angle = z.facingAngle ?? 0;
      const dirX = Math.cos(angle);
      const dirZ = Math.sin(angle);
      const halfSpan = r3d * 0.88;

      const ax = this.tmp3D.x - dirX * halfSpan;
      const az = this.tmp3D.z - dirZ * halfSpan;
      const bx = this.tmp3D.x + dirX * halfSpan;
      const bz = this.tmp3D.z + dirZ * halfSpan;
      const ayGround = this.groundHeightAt(ax, az);
      const byGround = this.groundHeightAt(bx, bz);

      const armed = z.detonated;
      const armProg = armed ? 1 : THREE.MathUtils.clamp(1 - z.delay / 0.5, 0, 1);
      const fade = armed ? THREE.MathUtils.clamp(z.life / 0.35, 0, 1) : 1;
      const orbH = armed ? 1.18 : 0.3 + armProg * 0.88;
      const pylonScale = (0.75 + 0.25 * armProg) * fade;

      const updatePylon = (pylon: DoraemonPylon3D, px: number, py: number, pz: number, phaseShift: number) => {
        pylon.group.position.set(px, py, pz);
        pylon.group.scale.setScalar(Math.max(0.01, pylonScale));
        const postH = Math.max(0.18, orbH - 0.14);
        pylon.post.scale.set(1, postH, 1);
        pylon.post.position.y = 0.12 + postH * 0.5;
        pylon.orb.position.y = orbH;
        const orbPulse = 1 + 0.08 * Math.sin(this.simTime * 14 + phaseShift);
        pylon.orb.scale.setScalar(orbPulse);
        pylon.gyroRing.position.y = orbH;
        pylon.gyroRing.rotation.set(0.62, this.simTime * 4.6 + phaseShift, this.simTime * 2.1);

        if (armed) {
          pylon.orbMat.color.setHex(0xbae6fd);
          pylon.orbMat.emissive.setHex(0x38bdf8);
          pylon.orbMat.emissiveIntensity = 2.3 * fade;
          pylon.collarMat.emissive.setHex(0x0284c7);
          pylon.gyroMat.emissive.setHex(0x0ea5e9);
        } else {
          pylon.orbMat.color.setHex(0xfef08a);
          pylon.orbMat.emissive.setHex(0xfacc15);
          pylon.orbMat.emissiveIntensity = 1.6 + 0.6 * Math.sin(this.simTime * 18);
          pylon.collarMat.emissive.setHex(0xca8a04);
          pylon.gyroMat.emissive.setHex(0xfacc15);
        }
      };

      updatePylon(rig.pylonA, ax, ayGround, az, z.id * 0.7);
      updatePylon(rig.pylonB, bx, byGround, bz, z.id * 0.7 + Math.PI * 0.5);

      const dx = bx - ax;
      const dy = byGround + orbH - (ayGround + orbH);
      const dz = bz - az;
      const span3D = Math.max(0.5, Math.hypot(dx, dy, dz));
      const yaw = -Math.atan2(dz, dx);
      const pitchZ = Math.atan2(dy, Math.hypot(dx, dz));

      rig.beamGroup.position.set(
        (ax + bx) * 0.5,
        (ayGround + byGround) * 0.5 + orbH,
        (az + bz) * 0.5
      );
      rig.beamGroup.rotation.order = 'YXZ';
      rig.beamGroup.rotation.set(0, yaw, pitchZ);

      rig.floorGlow.position.set(0, -orbH + 0.06, 0);
      rig.floorGlow.scale.set(span3D + 0.65, armed ? 1.0 : 0.45, 1);
      rig.floorGlowMat.color.setHex(armed ? 0x38bdf8 : 0xfacc15);
      rig.floorGlowMat.opacity = (armed ? 0.78 : 0.55) * fade;

      const curtainH = Math.max(0.15, orbH - 0.1);
      rig.curtainMesh.position.set(0, -curtainH * 0.5, 0);
      rig.curtainMesh.scale.set(span3D, curtainH, 1);
      rig.curtainMat.color.setHex(armed ? 0x7dd3fc : 0xfde047);
      rig.curtainMat.opacity = (armed ? 0.54 + 0.08 * Math.sin(this.simTime * 16) : 0.24) * fade;

      if (!armed) {
        rig.coreCylinder.visible = true;
        rig.coreCylinder.scale.set(0.38, span3D, 0.38);
        rig.coreMat.color.setHex(0xfef08a);
        rig.coreMat.opacity = 0.55 * armProg;
        rig.arcMeshA.visible = false;
        rig.arcMeshB.visible = false;
        rig.beamPlane0.visible = false;
        rig.beamPlane1.visible = false;
        rig.beamPlane2.visible = false;
        continue;
      }

      const corePulse = 0.88 + 0.24 * Math.sin(this.simTime * 22 + z.id);
      rig.coreCylinder.visible = true;
      rig.coreCylinder.scale.set(corePulse, span3D, corePulse);
      rig.coreMat.color.setHex(0xe0f2fe);
      rig.coreMat.opacity = 0.88 * fade;

      rig.arcMeshA.visible = true;
      rig.arcMeshB.visible = true;
      rig.arcMeshA.scale.set(span3D, 1, 1);
      rig.arcMeshB.scale.set(span3D, 1, 1);
      rig.arcMat.opacity = 0.92 * fade;
      const arcPhase = this.simTime * 28 + z.id * 1.9;
      WorldRenderer.updateDynamicLightningRibbon(rig.arcGeoA, 18, arcPhase, 0.24, 0.055, true);
      WorldRenderer.updateDynamicLightningRibbon(rig.arcGeoB, 18, arcPhase + 2.3, 0.24, 0.055, false);

      let hasBeamSprite = false;
      if (trapBeamDef && trapBeamDef.frames.length > 4) {
        const trapAge = Math.max(0, z.maxLife - z.life);
        const rawIdx = Math.floor(trapAge * trapBeamDef.fps);
        const frameIdx =
          rawIdx < 4 ? 4 + rawIdx : 4 + ((rawIdx - 4) % (trapBeamDef.frames.length - 4));
        const frame = trapBeamDef.frames[frameIdx];
        const tex =
          frame && !frame.empty
            ? this.spriteBank.getDoraemonCleanBeamTexture(frame.atlasUrl, trapBeamDef.frames)
            : null;
        if (tex) {
          const texImg = tex.image as {
            naturalWidth?: number;
            naturalHeight?: number;
            width?: number;
            height?: number;
          };
          const imgW = texImg.naturalWidth || texImg.width || 0;
          const imgH = texImg.naturalHeight || texImg.height || 0;
          if (imgW > 0 && imgH > 0) {
            const cxL = frame.w < 260 ? 27 : 33;
            const orbSpanRatio = Math.max(0.45, 1 - (2 * cxL) / frame.w);
            const wM = span3D / orbSpanRatio;
            const hM = frame.h * (wM / frame.w) * 0.62;
            rig.beamMat.map = tex;
            rig.beamMat.opacity = 0.94 * fade;
            setPlaneSubRectUV(rig.beamGeo, frame.sx, frame.sy, frame.w, frame.h, imgW, imgH, false);
            rig.beamPlane0.scale.set(wM, hM, 1);
            rig.beamPlane1.scale.set(wM, hM, 1);
            rig.beamPlane2.scale.set(wM, hM, 1);
            hasBeamSprite = true;
          }
        }
      }
      rig.beamPlane0.visible = hasBeamSprite;
      rig.beamPlane1.visible = hasBeamSprite;
      rig.beamPlane2.visible = hasBeamSprite;
    }

    for (let i = barrierIdx; i < this.doraemonBarrierPool.length; i++) {
      this.doraemonBarrierPool[i].root.visible = false;
    }
  }

  private updateParticles(snap: GameWorldSnapshot): void {
    const particles = snap.particles;
    let count = 0;

    for (let i = 0; i < particles.length && count < MAX_PARTICLES; i++) {
      const pt = particles[i];
      const ratio = pt.maxLife > 0 ? Math.max(0, pt.life / pt.maxLife) : 0;
      if (ratio <= 0.01) continue;

      world2DTo3D(pt.x, pt.y, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        continue;
      }

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      const size3D = Math.max(0.14, ((pt.size * 2.2) / WORLD_SCALE_K) * (0.4 + ratio * 0.6));

      this.tmpVec3A.set(this.tmp3D.x, groundY + 0.72, this.tmp3D.z);
      this.tmpScale.set(size3D, size3D, 1);
      this.tmpMat4.compose(this.tmpVec3A, this.camera.quaternion, this.tmpScale);
      this.particleInstMesh.setMatrixAt(count, this.tmpMat4);

      const fade = THREE.MathUtils.clamp(pt.alpha * ratio * (pt.glow ? 1.0 : 0.65), 0, 1);
      this.tmpColor.set(pt.color || '#ffffff').multiplyScalar(fade);
      this.particleInstMesh.setColorAt(count, this.tmpColor);
      count++;
    }

    this.particleInstMesh.count = count;
    if (count > 0) {
      this.particleInstMesh.instanceMatrix.needsUpdate = true;
      if (this.particleInstMesh.instanceColor) {
        this.particleInstMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private updateFloatingTexts(snap: GameWorldSnapshot): void {
    const texts = snap.floatingTexts;
    let poolIdx = 0;

    for (let i = 0; i < texts.length; i++) {
      const ft = texts[i];
      if (ft.life <= 0 || ft.maxLife <= 0) continue;

      world2DTo3D(ft.x, ft.y, this.tmp3D);
      if (!this.isInScene(this.tmp3D.x, this.camFocusPos.y, this.tmp3D.z, 10)) {
        continue;
      }

      let rig = this.floatTextPool[poolIdx];
      if (!rig) {
        const material = new THREE.SpriteMaterial({
          map: this.spriteBank.getFallbackTexture(),
          transparent: true,
          depthWrite: false,
          depthTest: false,
          toneMapped: false,
        });
        const sprite = new THREE.Sprite(material);
        sprite.renderOrder = 8;
        this.vfxGroup.add(sprite);
        rig = { sprite, material };
        this.floatTextPool[poolIdx] = rig;
      }
      poolIdx++;

      const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);
      const entry = this.spriteBank.getFloatingTextTexture(ft.text, ft.color);
      const ratio = THREE.MathUtils.clamp(ft.life / ft.maxLife, 0, 1);
      const riseY = (1 - ratio) * 1.45;
      const heightM = 0.78 * ft.scale;

      rig.material.map = entry.texture;
      rig.material.opacity = Math.min(1, ratio * 1.5);
      rig.sprite.visible = true;
      rig.sprite.position.set(this.tmp3D.x, groundY + 2.35 + riseY, this.tmp3D.z);
      rig.sprite.scale.set(heightM * entry.aspect, heightM, 1);
    }

    for (let i = poolIdx; i < this.floatTextPool.length; i++) {
      this.floatTextPool[i].sprite.visible = false;
    }
  }

  private updateCameraRig(snap: GameWorldSnapshot, dt: number): void {
    const preset = CAMERA_PRESETS[this.cameraPreset];
    const activeYaw = this.getActiveCamYaw();
    const baseHoriz = Math.hypot(preset.offsetX, preset.offsetZ);
    const baseDist = Math.hypot(baseHoriz, preset.offsetY);
    const basePitch = Math.atan2(preset.offsetY, baseHoriz);
    const pitchOffsetRad = this.graphicsSettings.unlockYAxis
      ? THREE.MathUtils.degToRad(this.unlockedPitchOffsetDeg)
      : 0;
    const pitch = THREE.MathUtils.clamp(
      basePitch + pitchOffsetRad,
      THREE.MathUtils.degToRad(18),
      THREE.MathUtils.degToRad(78)
    );
    const horizDist = baseDist * Math.cos(pitch);
    const azimuth = -activeYaw;
    const effOffsetX = horizDist * Math.sin(azimuth);
    const effOffsetY = baseDist * Math.sin(pitch);
    const effOffsetZ = horizDist * Math.cos(azimuth);

    world2DTo3D(snap.player.x, snap.player.y, this.tmp3D);
    const groundY = this.groundHeightAt(this.tmp3D.x, this.tmp3D.z);

    // Subtle look-ahead along aim vector (capped at ~1.15m)
    const aimDx3D = (snap.mouseWorldX - snap.player.x) / WORLD_SCALE_K;
    const aimDz3D = (snap.mouseWorldY - snap.player.y) / WORLD_SCALE_K;
    const aimLen = Math.hypot(aimDx3D, aimDz3D);
    const leadMax = 1.15;
    const leadScale = aimLen > 0.01 ? Math.min(leadMax, aimLen * 0.16) / aimLen : 0;

    const targetX = this.tmp3D.x + aimDx3D * leadScale;
    const targetY = groundY + 0.65;
    const targetZ = this.tmp3D.z + aimDz3D * leadScale;

    if (!this.camInitialized) {
      this.camFocusPos.set(targetX, targetY, targetZ);
      this.camLookTarget.set(targetX, targetY, targetZ);
      this.camCurrentPos.set(
        targetX + effOffsetX * this.zoomScale,
        targetY + effOffsetY * this.zoomScale,
        targetZ + effOffsetZ * this.zoomScale
      );
      this.camInitialized = true;
    } else {
      this.camFocusPos.x = THREE.MathUtils.damp(this.camFocusPos.x, targetX, 10, dt);
      this.camFocusPos.y = THREE.MathUtils.damp(this.camFocusPos.y, targetY, 8, dt);
      this.camFocusPos.z = THREE.MathUtils.damp(this.camFocusPos.z, targetZ, 10, dt);
    }

    const desiredCamX = this.camFocusPos.x + effOffsetX * this.zoomScale;
    const desiredCamY = this.camFocusPos.y + effOffsetY * this.zoomScale;
    const desiredCamZ = this.camFocusPos.z + effOffsetZ * this.zoomScale;

    this.camCurrentPos.x = THREE.MathUtils.damp(this.camCurrentPos.x, desiredCamX, 9, dt);
    this.camCurrentPos.y = THREE.MathUtils.damp(this.camCurrentPos.y, desiredCamY, 9, dt);
    this.camCurrentPos.z = THREE.MathUtils.damp(this.camCurrentPos.z, desiredCamZ, 9, dt);

    const shakeMag = snap.shakeTrauma * snap.shakeTrauma * 0.45;
    this.shakeOffsetX = (Math.random() * 2 - 1) * shakeMag;
    this.shakeOffsetZ = (Math.random() * 2 - 1) * shakeMag;

    this.camera.position.set(
      this.camCurrentPos.x + this.shakeOffsetX,
      this.camCurrentPos.y,
      this.camCurrentPos.z + this.shakeOffsetZ
    );
    this.camLookTarget.set(
      this.camFocusPos.x + this.shakeOffsetX * 0.5,
      this.camFocusPos.y,
      this.camFocusPos.z + this.shakeOffsetZ * 0.5
    );
    this.camera.lookAt(this.camLookTarget);
    this.camera.updateMatrixWorld(true);

    // Sync far plane & fog smoothly with renderDistanceMeters (min 15m around player)
    const camDist = this.camera.position.distanceTo(this.camFocusPos);
    const maxDist = this.graphicsSettings.renderDistanceMeters;
    const effectiveRadius = resolveViewRadiusForDistance(maxDist);
    const desiredFar = Math.max(95, camDist + Math.max(maxDist, effectiveRadius * CHUNK_SIZE) + 28);
    if (Math.abs(this.camera.far - desiredFar) > 0.5) {
      this.camera.far = desiredFar;
      this.camera.updateProjectionMatrix();
    }
    this.fog.density = Math.max(this.baseFogDensity, 1.45 / (camDist + maxDist));

    // Update camera frustum (for dynamic entities) & only update chunk visibility/LOD when chunk changes
    this.projScreenMatrix.multiplyMatrices(
      this.camera.projectionMatrix,
      this.camera.matrixWorldInverse
    );
    this.frustum.setFromProjectionMatrix(this.projScreenMatrix);
    this.updateChunkVisibility(false);

    // Follow player with tight directional shadow frustum; throttle shadow-map passes on 'low' quality
    if (this.graphicsSettings.shadows !== 'off' && !this.isSoftwareGl) {
      const movedShadowDist = Math.hypot(
        this.tmp3D.x - this.lastShadowSnapX,
        this.tmp3D.z - this.lastShadowSnapZ
      );
      if (this.graphicsSettings.shadows === 'high' || (this.frameCounter & 1) === 0 || movedShadowDist > 1.5) {
        this.lastShadowSnapX = this.tmp3D.x;
        this.lastShadowSnapZ = this.tmp3D.z;
        this.sunLight.position.set(this.tmp3D.x + 22, groundY + 38, this.tmp3D.z + 18);
        this.sunLight.target.position.set(this.tmp3D.x, groundY, this.tmp3D.z);
        this.sunLight.target.updateMatrixWorld();
        this.renderer.shadowMap.needsUpdate = true;
      }
    }

    if (this.frameCounter % 3 === 0) {
      this.updateCameraOcclusion(this.tmp3D.x, groundY + 1.1, this.tmp3D.z);
    }
  }

  private applyChunkLod(ch: SpatialChunk, lod: ChunkLodLevel): void {
    ch.lodLevel = lod;
    const showGround = lod === 0;
    const showDetail = lod <= 1;
    const showFar = lod === 2;

    for (let i = 0; i < ch.groundMeshes.length; i++) {
      ch.groundMeshes[i].visible = showGround;
    }
    for (let i = 0; i < ch.detailMeshes.length; i++) {
      ch.detailMeshes[i].visible = showDetail;
    }
    for (let i = 0; i < ch.farSilhouetteMeshes.length; i++) {
      ch.farSilhouetteMeshes[i].visible = showFar;
    }
  }

  private updateChunkVisibility(force: boolean): void {
    if (this.chunks.length === 0) return;

    if (!this.chunkCullingEnabled) {
      if (force || this.chunkStateDirty || this.lastCullingEnabled) {
        this.chunkStateDirty = false;
        this.lastCullingEnabled = false;
        for (let i = 0; i < this.chunks.length; i++) {
          const ch = this.chunks[i];
          this.chunkVisibleState[i] = 1;
          this.chunkLodState[i] = 0;
          ch.group.visible = true;
          this.applyChunkLod(ch, 0);
        }
        this.refreshDebugChunkOverlay();
      }
      return;
    }

    // Compute camera-visible ground region (top-down camera sees farther north than player position)
    const planeY = this.camFocusPos.y;
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;

    let minViewX = this.camFocusPos.x;
    let maxViewX = this.camFocusPos.x;
    let minViewZ = this.camFocusPos.z;
    let maxViewZ = this.camFocusPos.z;

    for (let c = 0; c < 4; c++) {
      const ndcX = c === 0 || c === 2 ? -1 : 1;
      const ndcY = c < 2 ? -1 : 1;
      this.tmpVec3A.set(ndcX, ndcY, 0.5).unproject(this.camera);
      this.tmpVec3B.subVectors(this.tmpVec3A, this.camera.position).normalize();
      if (this.tmpVec3B.y < -0.05) {
        const t = Math.min(75, Math.max(0, (planeY - this.camera.position.y) / this.tmpVec3B.y));
        const hx = THREE.MathUtils.clamp(
          camX + this.tmpVec3B.x * t,
          this.camFocusPos.x - 65,
          this.camFocusPos.x + 65
        );
        const hz = THREE.MathUtils.clamp(
          camZ + this.tmpVec3B.z * t,
          this.camFocusPos.z - 65,
          this.camFocusPos.z + 65
        );
        if (hx < minViewX) minViewX = hx;
        if (hx > maxViewX) maxViewX = hx;
        if (hz < minViewZ) minViewZ = hz;
        if (hz > maxViewZ) maxViewZ = hz;
      }
    }

    const viewCenterX = (minViewX + maxViewX) * 0.5;
    const viewCenterZ = (minViewZ + maxViewZ) * 0.5;
    worldToChunkCoord(viewCenterX, viewCenterZ, this.currentCamChunk);
    worldToChunkCoord(this.tmp3D.x, this.tmp3D.z, this.currentPlayerChunk);
    worldToChunkCoord(minViewX, minViewZ, this.tmpChunkCoordA);
    worldToChunkCoord(maxViewX, maxViewZ, this.tmpChunkCoordB);

    const viewRadius = resolveViewRadiusForDistance(this.graphicsSettings.renderDistanceMeters);
    if (
      !force &&
      !this.chunkStateDirty &&
      this.lastCullingEnabled &&
      this.currentCamChunk.key === this.lastCamChunkKey &&
      this.currentPlayerChunk.key === this.lastPlayerChunkKey &&
      this.tmpChunkCoordA.cx === this.lastViewMinCx &&
      this.tmpChunkCoordB.cx === this.lastViewMaxCx &&
      this.tmpChunkCoordA.cz === this.lastViewMinCz &&
      this.tmpChunkCoordB.cz === this.lastViewMaxCz &&
      viewRadius === this.lastViewRadius
    ) {
      return;
    }

    this.chunkStateDirty = false;
    this.lastCullingEnabled = true;
    this.lastCamChunkKey = this.currentCamChunk.key;
    this.lastPlayerChunkKey = this.currentPlayerChunk.key;
    this.lastViewMinCx = this.tmpChunkCoordA.cx;
    this.lastViewMaxCx = this.tmpChunkCoordB.cx;
    this.lastViewMinCz = this.tmpChunkCoordA.cz;
    this.lastViewMaxCz = this.tmpChunkCoordB.cz;
    this.lastViewRadius = viewRadius;

    const changed = evaluateChunkGrid({
      visible: this.chunkVisibleState,
      lod: this.chunkLodState,
      arenaPinned: this.chunkArenaPinned,
      camViewCx: this.currentCamChunk.cx,
      camViewCz: this.currentCamChunk.cz,
      playerCx: this.currentPlayerChunk.cx,
      playerCz: this.currentPlayerChunk.cz,
      viewMinCx: this.tmpChunkCoordA.cx,
      viewMaxCx: this.tmpChunkCoordB.cx,
      viewMinCz: this.tmpChunkCoordA.cz,
      viewMaxCz: this.tmpChunkCoordB.cz,
      viewRadius,
    });

    if (changed > 0 || force) {
      for (let i = 0; i < this.chunks.length; i++) {
        const ch = this.chunks[i];
        const nextVis = this.chunkVisibleState[i] === 1;
        if (ch.group.visible !== nextVis) {
          ch.group.visible = nextVis;
        }
        const nextLod = this.chunkLodState[i] as ChunkLodLevel;
        if (nextVis && ch.lodLevel !== nextLod) {
          this.applyChunkLod(ch, nextLod);
        }
      }
      this.refreshDebugChunkOverlay();
    }
  }

  private updateCameraOcclusion(px: number, py: number, pz: number): void {
    this.currentlyOccluding.clear();

    if (this.occludableMeshes.length > 0) {
      this.occOrigin.copy(this.camera.position);
      this.occTarget.set(px, py, pz);
      this.occDir.subVectors(this.occTarget, this.occOrigin);
      const dist = this.occDir.length();
      if (dist > 0.1) {
        this.occDir.divideScalar(dist);
        this.occRaycaster.set(this.occOrigin, this.occDir);
        this.occRaycaster.near = 0.5;
        this.occRaycaster.far = dist - 0.5;
        const hits = this.occRaycaster.intersectObjects(this.occludableMeshes, false);

        for (let i = 0; i < hits.length; i++) {
          const obj = hits[i].object;
          if (!(obj instanceof THREE.Mesh)) continue;
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const mat of mats) {
            if (!mat) continue;
            this.currentlyOccluding.add(mat);
            if (!this.fadedMaterials.has(mat)) {
              const wasTransparent = mat.transparent;
              this.fadedMaterials.set(mat, {
                transparent: wasTransparent,
                opacity: mat.opacity,
                depthWrite: mat.depthWrite,
              });
              mat.transparent = true;
              mat.opacity = 0.28;
              mat.depthWrite = false;
              if (!wasTransparent) {
                mat.needsUpdate = true;
              }
            }
          }
        }
      }
    }

    for (const [mat, saved] of this.fadedMaterials) {
      if (!this.currentlyOccluding.has(mat)) {
        const changedTransparent = mat.transparent !== saved.transparent;
        mat.transparent = saved.transparent;
        mat.opacity = saved.opacity;
        mat.depthWrite = saved.depthWrite;
        if (changedTransparent) {
          mat.needsUpdate = true;
        }
        this.fadedMaterials.delete(mat);
      }
    }
  }

  /**
   * Raycast chuột xuống plane ngang tại độ cao chân người chơi mỗi frame.
   */
  private syncAimPoint(): void {
    const engine = this.engineRef;
    if (!engine || !this.hasPointer) return;

    const snap = engine.getSnapshot();
    if (snap.phase !== 'playing') {
      this.aimCursorMesh.visible = false;
      return;
    }

    world2DTo3D(snap.player.x, snap.player.y, this.tmp3D);
    const playerGroundY = this.resolveWalkableGroundY(this.tmp3D.x, this.tmp3D.z);

    this.aimPlane.set(UP_VECTOR, -playerGroundY);
    this.aimRaycaster.setFromCamera(this.mouseNDC, this.camera);
    if (this.aimRaycaster.ray.intersectPlane(this.aimPlane, this.aimHitVec)) {
      world3DTo2D(this.aimHitVec.x, this.aimHitVec.z, this.tmp2D);
      engine.setAimPoint(this.tmp2D.x, this.tmp2D.y);

      const cursorGroundY = this.resolveWalkableGroundY(this.aimHitVec.x, this.aimHitVec.z);
      const waterY = this.manifest?.waterLevel;
      const cursorY =
        waterY !== undefined && this.isPointInWater(this.aimHitVec.x, this.aimHitVec.z)
          ? Math.max(cursorGroundY + 0.04, waterY + 0.03)
          : cursorGroundY + 0.05;
      this.aimCursorMesh.visible = true;
      this.aimCursorMesh.position.set(this.aimHitVec.x, cursorY, this.aimHitVec.z);
    }
  }

  public renderFrameFromEngine(engine: GameEngine, dt: number): void {
    if (this.disposed) return;
    this.engineRef = engine;
    this.frameCounter++;
    const clampedDt = Math.min(Math.max(dt, 0.0001), 0.05);
    this.simTime += clampedDt;

    if (this.graphicsSettings.brazierLights) {
      for (let i = 0; i < this.brazierHalos.length; i++) {
        const h = this.brazierHalos[i];
        const flicker = Math.sin(this.simTime * 7.5 + h.phase) * 0.12 + Math.sin(this.simTime * 13.1 + h.phase) * 0.06;
        const sc = h.baseScale * (1 + flicker);
        h.sprite.scale.set(sc, sc, 1);
        h.sprite.material.opacity = 0.5 + flicker * 0.6;
      }
      for (let i = 0; i < this.brazierPointLights.length; i++) {
        const b = this.brazierPointLights[i];
        if (!b.light.visible) continue;
        b.light.intensity =
          b.baseIntensity +
          Math.sin(this.simTime * 7.5 + b.phase) * 0.28 +
          Math.sin(this.simTime * 13.1 + b.phase) * 0.14;
      }
    }

    this.updateWaterRipples(clampedDt);

    const snap = engine.getSnapshot();
    this.lastRenderedStateKey = `${snap.phase}|${snap.player.heroId}|${snap.bot?.heroId ?? ''}`;
    const camYaw = this.getActiveCamYaw();

    this.foliageWindUniforms.uWindTime.value = this.simTime;
    if (snap.phase === 'playing' && snap.player.hp > 0) {
      world2DTo3D(snap.player.x, snap.player.y, this.tmp3D);
      this.foliageWindUniforms.uPlayerPos.value.set(this.tmp3D.x, 0, this.tmp3D.z);
    } else {
      this.foliageWindUniforms.uPlayerPos.value.set(9999, 0, 9999);
    }

    this.updateCameraRig(snap, clampedDt);
    // Keep aim synced every frame even when moving WASD without moving the mouse
    this.syncAimPoint();

    this.updateActorRig(this.playerRig, snap.player, camYaw, Boolean(snap.bot));
    this.updateActorRig(this.botRig, snap.bot, camYaw, true);
    this.updateSasukeDecoys(snap, camYaw);
    this.updateKakashiWoodDecoys(snap);
    this.updateEnemies(snap.enemies);
    this.updateChests(snap);
    this.updateProjectiles(snap);
    this.updateSlashes(snap);
    this.updateAfterImages(snap, camYaw);
    this.updateZones(snap);
    this.updateDoraemonBarriers(snap);
    this.updateSpriteEffects(snap);
    this.updateParticles(snap);
    this.updateFloatingTexts(snap);

    this.activeVfxCount =
      snap.spriteEffects.length +
      snap.projectiles.length +
      snap.slashes.length +
      snap.zones.length +
      this.debugStressVfxCount;

    const tRenderStart = performance.now();
    this.renderer.render(this.scene, this.camera);
    this.lastRenderMs = performance.now() - tRenderStart;
    this.lastDrawCalls = this.renderer.info.render.calls;
    this.lastTriangles = this.renderer.info.render.triangles;

    const nowWallMs = performance.now();
    if (this.lastWallMs > 0) {
      const wallDt = Math.max(0.0001, (nowWallMs - this.lastWallMs) / 1000);
      this.fpsAccumTime += wallDt;
      this.fpsAccumFrames++;
      if (this.fpsAccumTime >= 0.4) {
        this.currentFps = this.fpsAccumFrames / this.fpsAccumTime;
        this.fpsAccumTime = 0;
        this.fpsAccumFrames = 0;
      }
    }
    this.lastWallMs = nowWallMs;
  }

  public dispose(): void {
    if (this.disposed) return;
    this.disposed = true;

    this.unbindInputEvents();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;

    this.engineRef?.clearAimPoint();
    this.engineRef?.setExternalRenderMode(false);
    this.engineRef = null;

    // Restore any faded materials before disposing
    for (const [mat, saved] of this.fadedMaterials) {
      mat.transparent = saved.transparent;
      mat.opacity = saved.opacity;
      mat.depthWrite = saved.depthWrite;
    }
    this.fadedMaterials.clear();
    this.currentlyOccluding.clear();

    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();

    this.scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
        if (obj.geometry && !disposedGeos.has(obj.geometry)) {
          disposedGeos.add(obj.geometry);
          obj.geometry.dispose();
        }
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && !disposedMats.has(m)) {
            disposedMats.add(m);
            m.dispose();
          }
        }
      } else if (obj instanceof THREE.Sprite) {
        if (!disposedMats.has(obj.material)) {
          disposedMats.add(obj.material);
          obj.material.dispose();
        }
      }
    });

    this.shadowGeo.dispose();
    this.ringGeo.dispose();
    this.thinRingGeo.dispose();
    this.crispRingGeo.dispose();
    this.discGeo.dispose();
    this.slashGeo.dispose();
    this.hpGeo.dispose();
    this.waterRippleGeo.dispose();
    this.spriteBank.dispose();

    for (const tex of this.loadedTextures.values()) {
      tex.dispose();
    }
    this.loadedTextures.clear();
    this.gltfImagePromiseCache.clear();

    if (this.sharedWaterMaterial) {
      this.sharedWaterMaterial.alphaMap?.dispose();
      this.sharedWaterMaterial.dispose();
      this.sharedWaterMaterial = null;
    }
    if (this.farTreeGeo) {
      this.farTreeGeo.dispose();
      this.farTreeGeo = null;
    }
    if (this.farTreeMat) {
      this.farTreeMat.dispose();
      this.farTreeMat = null;
    }
    if (this.farRockGeo) {
      this.farRockGeo.dispose();
      this.farRockGeo = null;
    }
    if (this.farRockMat) {
      this.farRockMat.dispose();
      this.farRockMat = null;
    }
    this.waterRipplePool.length = 0;
    this.brazierHalos.length = 0;
    this.brazierPointLights.length = 0;
    this.rippleEmitCooldowns.clear();
    this.instancedMeshes.length = 0;
    this.chunks.length = 0;
    for (let i = 0; i < this.terrainMeshesByChunk.length; i++) {
      this.terrainMeshesByChunk[i].length = 0;
    }
    this.debugOverlayInst = null;
    this.debugLines = null;
    this.skillPool.length = 0;
    this.doraemonBarrierPool.length = 0;
    this.kakashiWoodPool.length = 0;
    this.sasukeDecoyPool.length = 0;
    this.bulletSheetPool.length = 0;
    this.floatTextPool.length = 0;
    this.terrainMeshes.length = 0;
    this.occludableMeshes.length = 0;
    this.groundCache.clear();

    this.envTarget.dispose();
    this.pmremGenerator.dispose();
    this.renderer.dispose();

    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
