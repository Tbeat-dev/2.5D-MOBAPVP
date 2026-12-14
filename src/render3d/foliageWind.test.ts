import test from 'node:test';
import assert from 'node:assert/strict';
import { buildFoliageWindVertexPatch, resolveFoliageWindKind } from './foliageWind';

test('resolveFoliageWindKind classifies trees, bushes, grass, and static rocks/petals accurately', () => {
  assert.equal(
    resolveFoliageWindKind({ layer: 'canopy', gltf: 'CommonTree_1', materialName: 'Bark_NormalTree' }),
    'tree-bark'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'canopy', gltf: 'CommonTree_1', materialName: 'Leaves_NormalTree' }),
    'tree-leaf'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'canopy', gltf: 'DeadTree_3', materialName: 'Bark_DeadTree' }),
    'tree-bark-stiff'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'mid', gltf: 'Bush_Common_Flowers', materialName: 'Flowers' }),
    'bush'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'mid', gltf: 'Plant_7_Big', materialName: 'Leaves' }),
    'bush'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'ground', gltf: 'Grass_Common_Tall', materialName: 'Grass' }),
    'grass'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'ground', gltf: 'Flower_3_Group', materialName: 'Flowers' }),
    'grass'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'ground', gltf: 'Flower_3_Group', materialName: 'Leaves' }),
    'grass'
  );

  // Static props must never sway
  assert.equal(
    resolveFoliageWindKind({ layer: 'mid', gltf: 'Rock_Medium_1', materialName: 'Rocks' }),
    'none'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'ground', gltf: 'Pebble_Round_2', materialName: 'PathRocks' }),
    'none'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'ground', gltf: 'Mushroom_Common', materialName: 'Mushrooms' }),
    'none'
  );
  assert.equal(
    resolveFoliageWindKind({ layer: 'ground', gltf: 'Petal_2', materialName: 'Flowers' }),
    'none'
  );
});

test('buildFoliageWindVertexPatch produces shared world-space instanced wind patches', () => {
  const barkPatch = buildFoliageWindVertexPatch('tree-bark');
  const leafPatch = buildFoliageWindVertexPatch('tree-leaf');
  const grassPatch = buildFoliageWindVertexPatch('grass');

  assert.ok(barkPatch.includes('USE_INSTANCING'));
  assert.ok(barkPatch.includes('trunkGain'));
  assert.ok(leafPatch.includes('leafFlutter') || leafPatch.includes('leafSway'));
  assert.ok(leafPatch.includes('trunkGain'));
  assert.ok(grassPatch.includes('uPlayerPos'));
  assert.ok(grassPatch.includes('uWindTime'));
});
