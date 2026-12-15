import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { resolveNineTailsPlacement } from './narutoVfx';

const ALL_8_DIRECTIONS: Array<{ name: string; angle: number }> = [
  { name: 'east', angle: 0 },
  { name: 'south-east', angle: Math.PI / 4 },
  { name: 'south', angle: Math.PI / 2 },
  { name: 'south-west', angle: (3 * Math.PI) / 4 },
  { name: 'west', angle: Math.PI },
  { name: 'north-west', angle: (-3 * Math.PI) / 4 },
  { name: 'north', angle: -Math.PI / 2 },
  { name: 'north-east', angle: -Math.PI / 4 },
];

test('Nine-Tails (buff_xuanwo_b01) fans behind Naruto back across all 8 directions in 3D space', () => {
  const actorX = 4;
  const groundY = 1.5;
  const actorZ = -6;
  const hMeters = 3.8;

  for (const { name, angle } of ALL_8_DIRECTIONS) {
    const res = resolveNineTailsPlacement(actorX, groundY, actorZ, angle, 0, hMeters);
    const euler = new THREE.Euler(res.rotX, res.rotY, res.rotZ, 'YXZ');
    // Local -Y on PlaneGeometry corresponds to the fanned tail tips in buff_xuanwo_b01
    const tailTipsDir = new THREE.Vector3(0, -1, 0).applyEuler(euler);

    const expectedBackX = -Math.cos(angle);
    const expectedBackZ = -Math.sin(angle);
    const dotXZ = tailTipsDir.x * expectedBackX + tailTipsDir.z * expectedBackZ;

    assert.ok(
      dotXZ > 0.9,
      `${name}: expected tail tips to point behind back (${expectedBackX.toFixed(2)}, ${expectedBackZ.toFixed(2)}), got (${tailTipsDir.x.toFixed(2)}, ${tailTipsDir.z.toFixed(2)})`
    );
    assert.ok(
      tailTipsDir.y > 0.25,
      `${name}: expected tail tips to tilt upward off the ground, got y=${tailTipsDir.y.toFixed(3)}`
    );

    // Quad center itself must also sit behind Naruto relative to facingAngle
    const offsetX = res.centerX - actorX;
    const offsetZ = res.centerZ - actorZ;
    const offsetDotBack = offsetX * expectedBackX + offsetZ * expectedBackZ;
    assert.ok(
      offsetDotBack > 1.0,
      `${name}: expected quad center to sit behind actor, dot=${offsetDotBack.toFixed(3)}`
    );
  }
});

test('Nine-Tails renderOrder places tails behind body when facing camera and over back when facing away', () => {
  const north = resolveNineTailsPlacement(0, 0, 0, -Math.PI / 2, 0, 3.8);
  assert.equal(north.renderOrder, 5);

  const northEast = resolveNineTailsPlacement(0, 0, 0, -Math.PI / 4, 0, 3.8);
  assert.equal(northEast.renderOrder, 5);

  const south = resolveNineTailsPlacement(0, 0, 0, Math.PI / 2, 0, 3.8);
  assert.equal(south.renderOrder, 3);

  const east = resolveNineTailsPlacement(0, 0, 0, 0, 0, 3.8);
  assert.equal(east.renderOrder, 3);

  // Respects camera yaw offset (e.g. iso camera rotated by -PI/4)
  const rotatedAway = resolveNineTailsPlacement(0, 0, 0, -Math.PI * 0.75, -Math.PI / 4, 3.8);
  assert.equal(rotatedAway.renderOrder, 5);
});

test('Nine-Tails 3D crossed planes stay aligned behind Naruto back across all 8 directions', () => {
  const upVec = new THREE.Vector3(0, 1, 0);
  const rollA = new THREE.Quaternion().setFromAxisAngle(upVec, Math.PI / 5.2);
  const rollB = new THREE.Quaternion().setFromAxisAngle(upVec, -Math.PI / 5.2);

  for (const { name, angle } of ALL_8_DIRECTIONS) {
    const res = resolveNineTailsPlacement(0, 0, 0, angle, 0, 4.5);
    const baseQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(res.rotX, res.rotY, res.rotZ, 'YXZ')
    );
    const quatA = baseQuat.clone().multiply(rollA);
    const quatB = baseQuat.clone().multiply(rollB);

    const tipDirA = new THREE.Vector3(0, -1, 0).applyQuaternion(quatA);
    const tipDirB = new THREE.Vector3(0, -1, 0).applyQuaternion(quatB);
    const expectedBackX = -Math.cos(angle);
    const expectedBackZ = -Math.sin(angle);

    assert.ok(
      tipDirA.x * expectedBackX + tipDirA.z * expectedBackZ > 0.9,
      `${name}: crossMeshA should fan behind back`
    );
    assert.ok(
      tipDirB.x * expectedBackX + tipDirB.z * expectedBackZ > 0.9,
      `${name}: crossMeshB should fan behind back`
    );
    assert.ok(tipDirA.y > 0.3 && tipDirB.y > 0.3, `${name}: crossed planes tilt upward`);
  }
});
