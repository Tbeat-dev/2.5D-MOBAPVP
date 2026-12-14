import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ARENA_BOUNDS,
  CHUNK_SIZE,
  CHUNKS_PER_ROW,
  TOTAL_CHUNKS,
  VIEW_RADIUS,
  chunkKeyToCoord,
  evaluateChunkGrid,
  isChunkOverlappingBounds,
  worldToChunkCoord,
  worldToChunkKey,
} from './chunkGrid';

test('chunk grid dimensions and coordinate mapping match 360x360 / 40m = 9x9 = 81 chunks', () => {
  assert.equal(CHUNK_SIZE, 40);
  assert.equal(CHUNKS_PER_ROW, 9);
  assert.equal(TOTAL_CHUNKS, 81);

  const origin = worldToChunkCoord(0, 0);
  assert.equal(origin.cx, 4);
  assert.equal(origin.cz, 4);
  assert.equal(origin.key, 4 + 4 * 9);

  const minCorner = worldToChunkCoord(-180, -180);
  assert.equal(minCorner.cx, 0);
  assert.equal(minCorner.cz, 0);
  assert.equal(minCorner.key, 0);

  const maxCorner = worldToChunkCoord(195, 195);
  assert.equal(maxCorner.cx, 8);
  assert.equal(maxCorner.cz, 8);
  assert.equal(maxCorner.key, 80);

  const roundTrip = chunkKeyToCoord(40);
  assert.equal(roundTrip.cx, 4);
  assert.equal(roundTrip.cz, 4);
  assert.equal(worldToChunkKey(-24.28, -1.07), 3 + 4 * 9);
});

test('evaluateChunkGrid enables 5x5 around center with LOD 0/1/2 and keeps arena pinned far away', () => {
  const visible = new Uint8Array(TOTAL_CHUNKS);
  const lod = new Uint8Array(TOTAL_CHUNKS);
  const arenaPinned = new Uint8Array(TOTAL_CHUNKS);

  for (let cz = 0; cz < CHUNKS_PER_ROW; cz++) {
    for (let cx = 0; cx < CHUNKS_PER_ROW; cx++) {
      if (isChunkOverlappingBounds(cx, cz, ARENA_BOUNDS)) {
        arenaPinned[cx + cz * CHUNKS_PER_ROW] = 1;
      }
    }
  }

  evaluateChunkGrid({
    visible,
    lod,
    arenaPinned,
    camViewCx: 4,
    camViewCz: 4,
    playerCx: 4,
    playerCz: 4,
    viewMinCx: 4,
    viewMaxCx: 4,
    viewMinCz: 4,
    viewMaxCz: 4,
    viewRadius: VIEW_RADIUS,
  });

  let visCount = 0;
  for (let i = 0; i < TOTAL_CHUNKS; i++) visCount += visible[i];
  assert.equal(visCount, 25); // 5x5 around center
  assert.equal(lod[4 + 4 * 9], 0);
  assert.equal(lod[3 + 3 * 9], 0);
  assert.equal(lod[2 + 2 * 9], 1);

  // Move camera & player to far north-west corner (0, 0): hysteresis keeps dist=3 visible at LOD 2,
  // while far away chunks beyond dist 3 hide—EXCEPT pinned arena chunks stay visible at LOD 0.
  evaluateChunkGrid({
    visible,
    lod,
    arenaPinned,
    camViewCx: 0,
    camViewCz: 0,
    playerCx: 0,
    playerCz: 0,
    viewMinCx: 0,
    viewMaxCx: 0,
    viewMinCz: 0,
    viewMaxCz: 0,
    viewRadius: VIEW_RADIUS,
  });

  // Pinned central sanctum + PvP arena chunks (3,4), (4,4), (5,4) must remain visible at LOD 0
  assert.equal(visible[3 + 4 * 9], 1);
  assert.equal(visible[4 + 4 * 9], 1);
  assert.equal(visible[5 + 4 * 9], 1);
  assert.equal(lod[4 + 4 * 9], 0);

  // Previously-visible chunk (2,2) is distance 2 from (0,0) -> still visible at LOD 1
  assert.equal(visible[2 + 2 * 9], 1);
  assert.equal(lod[2 + 2 * 9], 1);

  // Previously-visible chunk (3,3) is distance 3 from (0,0) -> kept visible by hysteresis at LOD 2
  assert.equal(visible[3 + 3 * 9], 1);
  assert.equal(lod[3 + 3 * 9], 2);

  // Chunk (8, 8) is far outside both view and arena -> hidden
  assert.equal(visible[8 + 8 * 9], 0);
});

test('hysteresis prevents flickering when stepping back and forth across a chunk border', () => {
  const visible = new Uint8Array(TOTAL_CHUNKS);
  const lod = new Uint8Array(TOTAL_CHUNKS);
  const arenaPinned = new Uint8Array(TOTAL_CHUNKS);

  // Start at (4, 4): chunk (6, 4) is distance 2 -> visible
  evaluateChunkGrid({
    visible,
    lod,
    arenaPinned,
    camViewCx: 4,
    camViewCz: 4,
    playerCx: 4,
    playerCz: 4,
    viewMinCx: 4,
    viewMaxCx: 4,
    viewMinCz: 4,
    viewMaxCz: 4,
    viewRadius: 2,
  });
  assert.equal(visible[6 + 4 * 9], 1);

  // Step 1 chunk west to (3, 4): chunk (6, 4) is now distance 3 (inside hysteresis pad 2+1) -> stays visible
  evaluateChunkGrid({
    visible,
    lod,
    arenaPinned,
    camViewCx: 3,
    camViewCz: 4,
    playerCx: 3,
    playerCz: 4,
    viewMinCx: 3,
    viewMaxCx: 3,
    viewMinCz: 4,
    viewMaxCz: 4,
    viewRadius: 2,
  });
  assert.equal(visible[6 + 4 * 9], 1);
  assert.equal(lod[6 + 4 * 9], 2);

  // Step another chunk west to (2, 4): chunk (6, 4) is now distance 4 (> 3) -> hides
  evaluateChunkGrid({
    visible,
    lod,
    arenaPinned,
    camViewCx: 2,
    camViewCz: 4,
    playerCx: 2,
    playerCz: 4,
    viewMinCx: 2,
    viewMaxCx: 2,
    viewMinCz: 4,
    viewMaxCz: 4,
    viewRadius: 2,
  });
  assert.equal(visible[6 + 4 * 9], 0);

  // Step back east to (3, 4): chunk (6, 4) is distance 3 (not <= 2) -> remains hidden until stepping into (4, 4)
  evaluateChunkGrid({
    visible,
    lod,
    arenaPinned,
    camViewCx: 3,
    camViewCz: 4,
    playerCx: 3,
    playerCz: 4,
    viewMinCx: 3,
    viewMaxCx: 3,
    viewMinCz: 4,
    viewMaxCz: 4,
    viewRadius: 2,
  });
  assert.equal(visible[6 + 4 * 9], 0);
});
