import test from 'node:test';
import assert from 'node:assert/strict';
import { SpatialCircleGrid, type WorldBounds2D } from './collision3d';

const BOUNDS: WorldBounds2D = {
  minX: -1452,
  maxX: 3252,
  minY: -1652,
  maxY: 3052,
};

test('SpatialCircleGrid resolves overlapping rock and tree colliders in multiple passes', () => {
  const grid = new SpatialCircleGrid(140);
  grid.rebuild([
    { x: 900, y: 700, radius: 17.5 }, // central monument
    { x: 942, y: 700, radius: 18 },   // nearby pillar
  ]);

  const pos = { x: 915, y: 700 };
  grid.resolveCircle(pos, 18, BOUNDS, 2);

  assert.equal(grid.isPointInsideCircle(pos.x, pos.y, 17.9), false);
});

test('SpatialCircleGrid blocks segments and blink destinations inside boulders while honoring 3D bounds', () => {
  const grid = new SpatialCircleGrid(140);
  grid.rebuild([
    { x: 2400, y: 1800, radius: 36 },
  ]);

  assert.equal(grid.segmentIntersectsCircles(2300, 1800, 2500, 1800, 6), true);
  assert.equal(grid.segmentIntersectsCircles(2300, 1700, 2500, 1700, 6), false);

  const blink = grid.computeBlinkDest(2280, 1800, 2400, 1800, 456, 18, BOUNDS);
  assert.equal(grid.isPointInsideCircle(blink.x, blink.y, 17.9), false);

  const farMove = grid.computeSafeMoveDest(2500, 1800, 1, 0, 240, 18, BOUNDS);
  assert.ok(farMove.x > 2700, '3D movement beyond old 1800px 2D width should not be clamped');
});
