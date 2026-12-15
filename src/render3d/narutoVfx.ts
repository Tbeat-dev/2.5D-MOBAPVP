export interface NineTailsPlacementOut {
  centerX: number;
  centerY: number;
  centerZ: number;
  rotX: number;
  rotY: number;
  rotZ: number;
  renderOrder: number;
  backDirX: number;
  backDirZ: number;
  tipOffsetY: number;
}

export const NARUTO_NINE_TAILS_TILT_RAD = 0.36;
export const NARUTO_Q_RING_LOOP_FRAMES = 34;

/**
 * Computes 3D world position, Euler('YXZ') rotation, and renderOrder for Naruto's
 * Nine-Tails (`buff_xuanwo_b01`) so the root anchors behind his waist and the 9 tails
 * fan outward behind his back across all 360° / 8 directions.
 *
 * In `buff_xuanwo_b01`, the top of each frame (+Y local) is the root arch and the
 * bottom (-Y local) is the fanned tail tips. With Euler order `'YXZ'` and
 * `(rotX = -PI/2 - tilt, rotY = -(facingAngle + PI/2), rotZ = 0)`:
 * - Local -Y (tail tips) maps to `(-cos(facingAngle)*cos(tilt), +sin(tilt), -sin(facingAngle)*cos(tilt))`,
 *   which always points directly opposite to `facingAngle` and tilts slightly upward.
 */
export function resolveNineTailsPlacement(
  actorX: number,
  groundY: number,
  actorZ: number,
  facingAngle: number,
  camYaw: number,
  hMeters: number,
  out: NineTailsPlacementOut = {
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
  }
): NineTailsPlacementOut {
  const backDirX = -Math.cos(facingAngle);
  const backDirZ = -Math.sin(facingAngle);
  const tilt = NARUTO_NINE_TAILS_TILT_RAD;
  const cosTilt = Math.cos(tilt);
  const sinTilt = Math.sin(tilt);

  const rootBackDist = 0.28;
  const rootHeight = groundY + 0.98;
  const centerAlongTail = hMeters * 0.36;

  out.centerX = actorX + backDirX * (rootBackDist + centerAlongTail * cosTilt);
  out.centerY = rootHeight + centerAlongTail * sinTilt;
  out.centerZ = actorZ + backDirZ * (rootBackDist + centerAlongTail * cosTilt);
  out.rotX = -Math.PI / 2 - tilt;
  out.rotY = -(facingAngle + Math.PI / 2);
  out.rotZ = 0;

  // When Naruto faces away from the camera (North / NE / NW relative to camYaw),
  // his back faces the camera so the tails should draw above his sprite (renderOrder 5 > 4).
  const relSin = Math.sin(facingAngle - camYaw);
  out.renderOrder = relSin < -0.15 ? 5 : 3;

  out.backDirX = backDirX * cosTilt;
  out.backDirZ = backDirZ * cosTilt;
  out.tipOffsetY = sinTilt;
  return out;
}
