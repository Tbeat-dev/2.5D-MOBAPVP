import * as THREE from 'three';

export type FoliageWindKind =
  | 'none'
  | 'grass'
  | 'bush'
  | 'tree-bark'
  | 'tree-bark-stiff'
  | 'tree-leaf';

export interface FoliageWindUniforms {
  uWindTime: { value: number };
  uPlayerPos: { value: THREE.Vector3 };
}

export function resolveFoliageWindKind(params: {
  layer: 'path' | 'ground' | 'mid' | 'canopy';
  gltf: string;
  materialName: string;
}): FoliageWindKind {
  const mat = (params.materialName || '').toLowerCase();
  const gltf = (params.gltf || '').toLowerCase();

  if (
    mat.includes('rock') ||
    gltf.startsWith('rock') ||
    gltf.startsWith('pebble') ||
    mat.includes('mushroom') ||
    gltf.startsWith('mushroom') ||
    gltf.startsWith('petal')
  ) {
    return 'none';
  }

  const isBark = mat.includes('bark');
  const isLeaf = mat.includes('leaves') || mat.includes('leaf');

  if (params.layer === 'canopy') {
    if (isLeaf) return 'tree-leaf';
    if (isBark) return gltf.startsWith('deadtree') ? 'tree-bark-stiff' : 'tree-bark';
    return 'none';
  }

  if (params.layer === 'mid') {
    if (isLeaf || mat.includes('flower') || mat.includes('grass') || gltf.startsWith('bush') || gltf.startsWith('fern') || gltf.startsWith('plant')) {
      return 'bush';
    }
    return 'none';
  }

  if (params.layer === 'ground') {
    if (
      mat.includes('grass') ||
      isLeaf ||
      mat.includes('flower') ||
      mat.includes('clover') ||
      gltf.startsWith('grass') ||
      gltf.startsWith('flower') ||
      gltf.startsWith('clover')
    ) {
      return 'grass';
    }
  }

  return 'none';
}

export function buildFoliageWindVertexPatch(kind: Exclude<FoliageWindKind, 'none'>): string {
  if (kind === 'grass') {
    return `
      #include <begin_vertex>
      vec3 windInstPos = vec3(0.0);
      #ifdef USE_INSTANCING
        windInstPos = instanceMatrix[3].xyz;
      #endif
      float wHeight = max(0.0, position.y);
      float wBend = min(wHeight * wHeight, wHeight * 2.2);
      float wGust = 0.68 + 0.32 * sin(uWindTime * 0.95 + windInstPos.x * 0.08 + windInstPos.z * 0.06);
      float wPhase = windInstPos.x * 0.43 + windInstPos.z * 0.37 + position.x * 0.65 + position.z * 0.55;
      float wWave = sin(uWindTime * 2.45 + wPhase) * wGust
                  + 0.28 * sin(uWindTime * 4.30 + wPhase * 1.7);
      vec2 windXZ = vec2(0.095, 0.062) * wWave * wBend;
      vec2 toPlant = windInstPos.xz - uPlayerPos.xz;
      float pDistSq = dot(toPlant, toPlant);
      if (pDistSq < 2.56 && pDistSq > 0.0004) {
        float pDist = sqrt(pDistSq);
        float pPush = (1.0 - pDist / 1.6) * min(wHeight, 1.35) * 0.48;
        windXZ += (toPlant / pDist) * pPush;
      }
      float windY = -min(0.18, dot(windXZ, windXZ) * 0.28);
      vec3 windWorld = vec3(windXZ.x, windY, windXZ.y);
      #ifdef USE_INSTANCING
        mat3 wInstRot = mat3(instanceMatrix);
        float wInvScaleSq = 1.0 / max(0.0001, dot(wInstRot[0], wInstRot[0]));
        transformed += (windWorld * wInstRot) * wInvScaleSq;
      #else
        transformed += windWorld;
      #endif
    `;
  }

  if (kind === 'bush') {
    return `
      #include <begin_vertex>
      vec3 windInstPos = vec3(0.0);
      #ifdef USE_INSTANCING
        windInstPos = instanceMatrix[3].xyz;
      #endif
      float wHeight = max(0.0, position.y - 0.02);
      float wGust = 0.70 + 0.30 * sin(uWindTime * 0.90 + windInstPos.x * 0.08 + windInstPos.z * 0.06);
      float wPhase = windInstPos.x * 0.31 + windInstPos.z * 0.27;
      float wWave = sin(uWindTime * 2.10 + wPhase) * wGust;
      float wFlutter = sin(uWindTime * 3.90 + position.x * 3.6 + position.z * 3.2 + wPhase) * 0.032;
      vec2 windXZ = vec2(0.088 * wWave + wFlutter, 0.058 * wWave - wFlutter * 0.75) * wHeight;
      vec2 toPlant = windInstPos.xz - uPlayerPos.xz;
      float pDistSq = dot(toPlant, toPlant);
      if (pDistSq < 2.25 && pDistSq > 0.0004) {
        float pDist = sqrt(pDistSq);
        float pPush = (1.0 - pDist / 1.5) * min(wHeight, 0.90) * 0.22;
        windXZ += (toPlant / pDist) * pPush;
      }
      float windY = -min(0.08, dot(windXZ, windXZ) * 0.18);
      vec3 windWorld = vec3(windXZ.x, windY, windXZ.y);
      #ifdef USE_INSTANCING
        mat3 wInstRot = mat3(instanceMatrix);
        float wInvScaleSq = 1.0 / max(0.0001, dot(wInstRot[0], wInstRot[0]));
        transformed += (windWorld * wInstRot) * wInvScaleSq;
      #else
        transformed += windWorld;
      #endif
    `;
  }

  const trunkStrength = kind === 'tree-bark-stiff' ? '0.013' : '0.028';
  const leafPatch =
    kind === 'tree-leaf'
      ? `
      float leafMask = smoothstep(1.2, 3.2, wHeight);
      float leafPhase = position.x * 1.85 + position.z * 2.15 + windInstPos.x * 0.53 + windInstPos.z * 0.41;
      float leafSway = sin(uWindTime * 3.30 + leafPhase) * 0.068 * wGust;
      float leafLift = cos(uWindTime * 2.80 + position.y * 2.0 + leafPhase) * 0.038 * wGust;
      windXZ += vec2(leafSway, -leafSway * 0.72) * leafMask;
      windY += leafLift * leafMask;
    `
      : '';

  return `
    #include <begin_vertex>
    vec3 windInstPos = vec3(0.0);
    #ifdef USE_INSTANCING
      windInstPos = instanceMatrix[3].xyz;
    #endif
    float wHeight = max(0.0, position.y);
    float wGust = 0.72 + 0.28 * sin(uWindTime * 0.80 + windInstPos.x * 0.06 + windInstPos.z * 0.05);
    float treeWave = sin(uWindTime * 1.20 + windInstPos.x * 0.15 + windInstPos.z * 0.12) * wGust
                   + 0.32 * sin(uWindTime * 2.15 + windInstPos.x * 0.29 - windInstPos.z * 0.21);
    float trunkGain = ${trunkStrength} * wHeight * smoothstep(0.0, 2.4, wHeight);
    vec2 windXZ = vec2(0.85, 0.55) * treeWave * trunkGain;
    float windY = 0.0;
    ${leafPatch}
    vec3 windWorld = vec3(windXZ.x, windY, windXZ.y);
    #ifdef USE_INSTANCING
      mat3 wInstRot = mat3(instanceMatrix);
      float wInvScaleSq = 1.0 / max(0.0001, dot(wInstRot[0], wInstRot[0]));
      transformed += (windWorld * wInstRot) * wInvScaleSq;
    #else
      transformed += windWorld;
    #endif
  `;
}

export function applyFoliageWindToMaterial(
  material: THREE.Material,
  kind: FoliageWindKind,
  uniforms: FoliageWindUniforms
): void {
  if (kind === 'none') return;
  const patch = buildFoliageWindVertexPatch(kind);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = uniforms.uWindTime;
    shader.uniforms.uPlayerPos = uniforms.uPlayerPos;
    shader.vertexShader =
      `
      uniform float uWindTime;
      uniform vec3 uPlayerPos;
      ` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', patch);
  };
  material.customProgramCacheKey = () => `foliage-wind-${kind}-v1`;
}
