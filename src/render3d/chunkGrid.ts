export const CHUNK_SIZE = 40;
export const WORLD_SIZE = 360;
export const WORLD_HALF = WORLD_SIZE * 0.5;
export const CHUNKS_PER_ROW = Math.ceil(WORLD_SIZE / CHUNK_SIZE); // 9
export const TOTAL_CHUNKS = CHUNKS_PER_ROW * CHUNKS_PER_ROW; // 81

export const VIEW_RADIUS = 2; // Default 2 -> 5x5 chunks around camera view
export const HYSTERESIS_PAD = 1; // Only hide when dist > VIEW_RADIUS + HYSTERESIS_PAD

// Main Sanctum + PvP duel ground (always visible, identical for all players regardless of camera)
export const ARENA_BOUNDS = {
  minX: -28,
  maxX: 28,
  minZ: -18,
  maxZ: 18,
} as const;

export type ChunkLodLevel = 0 | 1 | 2;

export interface ChunkCoord {
  cx: number;
  cz: number;
  key: number;
}

export interface ChunkBounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface ChunkEvalInput {
  visible: Uint8Array;
  lod: Uint8Array;
  arenaPinned: Uint8Array;
  camViewCx: number;
  camViewCz: number;
  playerCx: number;
  playerCz: number;
  viewMinCx: number;
  viewMaxCx: number;
  viewMinCz: number;
  viewMaxCz: number;
  viewRadius: number;
  hysteresisPad?: number;
}

export function clampChunkIndex(idx: number): number {
  if (idx < 0) return 0;
  if (idx >= CHUNKS_PER_ROW) return CHUNKS_PER_ROW - 1;
  return idx;
}

export function worldToChunkCoord(
  x: number,
  z: number,
  out: ChunkCoord = { cx: 0, cz: 0, key: 0 }
): ChunkCoord {
  const cx = clampChunkIndex(Math.floor((x + WORLD_HALF) / CHUNK_SIZE));
  const cz = clampChunkIndex(Math.floor((z + WORLD_HALF) / CHUNK_SIZE));
  out.cx = cx;
  out.cz = cz;
  out.key = cx + cz * CHUNKS_PER_ROW;
  return out;
}

export function worldToChunkKey(x: number, z: number): number {
  const cx = clampChunkIndex(Math.floor((x + WORLD_HALF) / CHUNK_SIZE));
  const cz = clampChunkIndex(Math.floor((z + WORLD_HALF) / CHUNK_SIZE));
  return cx + cz * CHUNKS_PER_ROW;
}

export function chunkKeyToCoord(
  key: number,
  out: ChunkCoord = { cx: 0, cz: 0, key: 0 }
): ChunkCoord {
  const safeKey = Math.max(0, Math.min(TOTAL_CHUNKS - 1, Math.floor(key)));
  const cx = safeKey % CHUNKS_PER_ROW;
  const cz = Math.floor(safeKey / CHUNKS_PER_ROW);
  out.cx = cx;
  out.cz = cz;
  out.key = safeKey;
  return out;
}

export function chunkCoordToBounds(cx: number, cz: number): ChunkBounds {
  const minX = -WORLD_HALF + cx * CHUNK_SIZE;
  const minZ = -WORLD_HALF + cz * CHUNK_SIZE;
  return {
    minX,
    maxX: minX + CHUNK_SIZE,
    minZ,
    maxZ: minZ + CHUNK_SIZE,
  };
}

export function isChunkOverlappingBounds(
  cx: number,
  cz: number,
  bounds: ChunkBounds = ARENA_BOUNDS
): boolean {
  const b = chunkCoordToBounds(cx, cz);
  return b.maxX >= bounds.minX && b.minX <= bounds.maxX && b.maxZ >= bounds.minZ && b.minZ <= bounds.maxZ;
}

export function resolveViewRadiusForDistance(renderDistanceMeters: number): number {
  if (renderDistanceMeters <= 20) return 1;
  if (renderDistanceMeters <= 80) return VIEW_RADIUS;
  return 3;
}

/**
 * Evaluates chunk visibility and LOD in-place on pre-allocated Uint8Arrays (zero GC).
 * Returns the number of chunks whose visible or LOD state changed.
 */
export function evaluateChunkGrid(input: ChunkEvalInput): number {
  const {
    visible,
    lod,
    arenaPinned,
    camViewCx,
    camViewCz,
    playerCx,
    playerCz,
    viewMinCx,
    viewMaxCx,
    viewMinCz,
    viewMaxCz,
    viewRadius,
    hysteresisPad = HYSTERESIS_PAD,
  } = input;

  const hideCutoff = viewRadius + Math.max(0, hysteresisPad);
  let changed = 0;

  for (let cz = 0; cz < CHUNKS_PER_ROW; cz++) {
    for (let cx = 0; cx < CHUNKS_PER_ROW; cx++) {
      const key = cx + cz * CHUNKS_PER_ROW;

      if (arenaPinned[key] === 1) {
        if (visible[key] !== 1 || lod[key] !== 0) {
          visible[key] = 1;
          lod[key] = 0;
          changed++;
        }
        continue;
      }

      const dCamX = cx > camViewCx ? cx - camViewCx : camViewCx - cx;
      const dCamZ = cz > camViewCz ? cz - camViewCz : camViewCz - cz;
      const distCam = dCamX > dCamZ ? dCamX : dCamZ;

      const dPlX = cx > playerCx ? cx - playerCx : playerCx - cx;
      const dPlZ = cz > playerCz ? cz - playerCz : playerCz - cz;
      const distPlayer = dPlX > dPlZ ? dPlX : dPlZ;

      const dxBox = cx < viewMinCx ? viewMinCx - cx : cx > viewMaxCx ? cx - viewMaxCx : 0;
      const dzBox = cz < viewMinCz ? viewMinCz - cz : cz > viewMaxCz ? cz - viewMaxCz : 0;
      const distViewBox = dxBox > dzBox ? dxBox : dzBox;

      // Primary metric is camera-visible region; immediate 3x3 around player & exact camera footprint never pop
      let effDist = distCam;
      if (distPlayer <= 1 && distPlayer < effDist) {
        effDist = distPlayer;
      }
      if (distViewBox === 0 && effDist > 1) {
        effDist = 1;
      }

      let nextVisible = visible[key];
      if (effDist <= viewRadius) {
        nextVisible = 1;
      } else if (effDist > hideCutoff) {
        nextVisible = 0;
      }

      let nextLod: ChunkLodLevel = 2;
      if (effDist <= 1) {
        nextLod = 0;
      } else if (effDist === 2) {
        nextLod = 1;
      }

      if (visible[key] !== nextVisible || (nextVisible === 1 && lod[key] !== nextLod)) {
        visible[key] = nextVisible;
        lod[key] = nextLod;
        changed++;
      }
    }
  }

  return changed;
}
