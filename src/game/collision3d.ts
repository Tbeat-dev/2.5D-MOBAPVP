import { clamp, lerp } from './rules';

export interface CircleCollider2D {
  x: number;
  y: number;
  radius: number;
}

export interface WorldBounds2D {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

const DEFAULT_CELL_SIZE = 140;
const GRID_STRIDE = 4096;
const GRID_OFFSET = 2048;

export class SpatialCircleGrid {
  private readonly cellSize: number;
  private readonly grid = new Map<number, number[]>();
  private circles: readonly CircleCollider2D[] = [];
  private visitStamp = new Int32Array(0);
  private stampCounter = 0;

  constructor(cellSize = DEFAULT_CELL_SIZE) {
    this.cellSize = Math.max(32, cellSize);
  }

  private cellKey(cx: number, cy: number): number {
    return (cx + GRID_OFFSET) * GRID_STRIDE + (cy + GRID_OFFSET);
  }

  public rebuild(circles: readonly CircleCollider2D[]): void {
    this.grid.clear();
    this.circles = circles;
    if (this.visitStamp.length < circles.length) {
      this.visitStamp = new Int32Array(circles.length);
      this.stampCounter = 0;
    } else {
      this.visitStamp.fill(0);
      this.stampCounter = 0;
    }

    const inv = 1 / this.cellSize;
    for (let i = 0; i < circles.length; i++) {
      const c = circles[i];
      const minCx = Math.floor((c.x - c.radius) * inv);
      const maxCx = Math.floor((c.x + c.radius) * inv);
      const minCy = Math.floor((c.y - c.radius) * inv);
      const maxCy = Math.floor((c.y + c.radius) * inv);

      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const key = this.cellKey(cx, cy);
          let bucket = this.grid.get(key);
          if (!bucket) {
            bucket = [];
            this.grid.set(key, bucket);
          }
          bucket.push(i);
        }
      }
    }
  }

  private nextStamp(): number {
    this.stampCounter += 1;
    if (this.stampCounter >= 0x7fffffff) {
      this.visitStamp.fill(0);
      this.stampCounter = 1;
    }
    return this.stampCounter;
  }

  public isPointInsideCircle(x: number, y: number, radius: number): boolean {
    const circles = this.circles;
    if (circles.length === 0) return false;

    const inv = 1 / this.cellSize;
    const minCx = Math.floor((x - radius) * inv);
    const maxCx = Math.floor((x + radius) * inv);
    const minCy = Math.floor((y - radius) * inv);
    const maxCy = Math.floor((y + radius) * inv);
    const stamp = this.nextStamp();

    for (let cy = minCy; cy <= maxCy; cy++) {
      for (let cx = minCx; cx <= maxCx; cx++) {
        const bucket = this.grid.get(this.cellKey(cx, cy));
        if (!bucket) continue;
        for (let i = 0; i < bucket.length; i++) {
          const idx = bucket[i];
          if (this.visitStamp[idx] === stamp) continue;
          this.visitStamp[idx] = stamp;

          const c = circles[idx];
          const minDist = radius + c.radius;
          const dx = x - c.x;
          const dy = y - c.y;
          if (dx * dx + dy * dy < minDist * minDist) {
            return true;
          }
        }
      }
    }
    return false;
  }

  public resolveCircle(
    pos: { x: number; y: number },
    radius: number,
    bounds: WorldBounds2D,
    iterations = 2
  ): void {
    pos.x = clamp(pos.x, bounds.minX + radius, bounds.maxX - radius);
    pos.y = clamp(pos.y, bounds.minY + radius, bounds.maxY - radius);

    const circles = this.circles;
    if (circles.length === 0) return;

    const inv = 1 / this.cellSize;
    const passCount = Math.max(1, iterations);
    let anyMoved = false;

    for (let iter = 0; iter < passCount; iter++) {
      let moved = false;
      const minCx = Math.floor((pos.x - radius) * inv);
      const maxCx = Math.floor((pos.x + radius) * inv);
      const minCy = Math.floor((pos.y - radius) * inv);
      const maxCy = Math.floor((pos.y + radius) * inv);
      const stamp = this.nextStamp();

      for (let cy = minCy; cy <= maxCy; cy++) {
        for (let cx = minCx; cx <= maxCx; cx++) {
          const bucket = this.grid.get(this.cellKey(cx, cy));
          if (!bucket) continue;
          for (let i = 0; i < bucket.length; i++) {
            const idx = bucket[i];
            if (this.visitStamp[idx] === stamp) continue;
            this.visitStamp[idx] = stamp;

            const c = circles[idx];
            const minDist = radius + c.radius;
            const dx = pos.x - c.x;
            const dy = pos.y - c.y;
            const distSq = dx * dx + dy * dy;
            if (distSq < minDist * minDist) {
              if (distSq > 0.0001) {
                const dist = Math.sqrt(distSq);
                const push = minDist - dist;
                pos.x += (dx / dist) * push;
                pos.y += (dy / dist) * push;
              } else {
                pos.y += minDist;
              }
              moved = true;
              anyMoved = true;
            }
          }
        }
      }

      pos.x = clamp(pos.x, bounds.minX + radius, bounds.maxX - radius);
      pos.y = clamp(pos.y, bounds.minY + radius, bounds.maxY - radius);
      if (!moved) break;
    }

    // Pinch escape: if squeezed between closely-spaced collinear colliders, find nearest open spot
    if (anyMoved && this.isPointInsideCircle(pos.x, pos.y, Math.max(0.5, radius - 0.25))) {
      const step = Math.max(8, radius * 0.75);
      for (let r = step; r <= step * 5; r += step) {
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          const cx = clamp(pos.x + Math.cos(ang) * r, bounds.minX + radius, bounds.maxX - radius);
          const cy = clamp(pos.y + Math.sin(ang) * r, bounds.minY + radius, bounds.maxY - radius);
          if (!this.isPointInsideCircle(cx, cy, radius)) {
            pos.x = cx;
            pos.y = cy;
            return;
          }
        }
      }
    }
  }

  public segmentIntersectsCircles(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    pad = 0
  ): boolean {
    if (this.circles.length === 0) return false;
    const steps = Math.max(4, Math.ceil(Math.hypot(x2 - x1, y2 - y1) / 14));
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = lerp(x1, x2, t);
      const py = lerp(y1, y2, t);
      if (this.isPointInsideCircle(px, py, pad)) return true;
    }
    return false;
  }

  public computeSafeMoveDest(
    startX: number,
    startY: number,
    dirX: number,
    dirY: number,
    maxDist: number,
    radius: number,
    bounds: WorldBounds2D,
    margin = 0
  ): { x: number; y: number } {
    const len = Math.max(1e-6, Math.hypot(dirX, dirY));
    const ux = dirX / len;
    const uy = dirY / len;
    const step = 10;
    const steps = Math.max(1, Math.floor(maxDist / step));
    let safeX = startX;
    let safeY = startY;

    for (let i = 1; i <= steps; i++) {
      const d = Math.min(maxDist, i * step);
      const tx = startX + ux * d;
      const ty = startY + uy * d;
      if (
        tx < bounds.minX + margin + radius ||
        tx > bounds.maxX - margin - radius ||
        ty < bounds.minY + margin + radius ||
        ty > bounds.maxY - margin - radius ||
        this.isPointInsideCircle(tx, ty, radius)
      ) {
        break;
      }
      safeX = tx;
      safeY = ty;
    }
    return { x: safeX, y: safeY };
  }

  public computeBlinkDest(
    startX: number,
    startY: number,
    aimX: number,
    aimY: number,
    maxDist: number,
    radius: number,
    bounds: WorldBounds2D,
    margin = 0
  ): { x: number; y: number } {
    const dx = aimX - startX;
    const dy = aimY - startY;
    const rawDist = Math.hypot(dx, dy);
    const angle = rawDist > 1 ? Math.atan2(dy, dx) : 0;
    const targetDist = Math.min(maxDist, Math.max(36, rawDist));

    for (let d = targetDist; d >= 0; d -= 8) {
      const cx = clamp(
        startX + Math.cos(angle) * d,
        bounds.minX + margin + radius,
        bounds.maxX - margin - radius
      );
      const cy = clamp(
        startY + Math.sin(angle) * d,
        bounds.minY + margin + radius,
        bounds.maxY - margin - radius
      );
      if (!this.isPointInsideCircle(cx, cy, radius)) {
        return { x: cx, y: cy };
      }
    }
    return { x: startX, y: startY };
  }
}
