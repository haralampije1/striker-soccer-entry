// Vector math utilities

/** 2D vector operations */
export const Vec2 = {
  create(x = 0, y = 0) {
    return { x, y };
  },
  copy(v) {
    return { x: v.x, y: v.y };
  },
  set(out, x, y) {
    out.x = x;
    out.y = y;
    return out;
  },
  add(out, a, b) {
    out.x = a.x + b.x;
    out.y = a.y + b.y;
    return out;
  },
  sub(out, a, b) {
    out.x = a.x - b.x;
    out.y = a.y - b.y;
    return out;
  },
  scale(out, v, s) {
    out.x = v.x * s;
    out.y = v.y * s;
    return out;
  },
  scaleAndAdd(out, a, b, s) {
    out.x = a.x + b.x * s;
    out.y = a.y + b.y * s;
    return out;
  },
  length(v) {
    return Math.hypot(v.x, v.y);
  },
  lengthSq(v) {
    return v.x * v.x + v.y * v.y;
  },
  distance(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.hypot(dx, dy);
  },
  distanceSq(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return dx * dx + dy * dy;
  },
  normalize(out, v) {
    const len = Math.hypot(v.x, v.y);
    if (len > 0) {
      out.x = v.x / len;
      out.y = v.y / len;
    } else {
      out.x = 0;
      out.y = 0;
    }
    return out;
  },
  dot(a, b) {
    return a.x * b.x + a.y * b.y;
  },
  clamp(out, v, min, max) {
    out.x = Math.max(min, Math.min(max, v.x));
    out.y = Math.max(min, Math.min(max, v.y));
    return out;
  },
  lerp(out, a, b, t) {
    out.x = a.x + (b.x - a.x) * t;
    out.y = a.y + (b.y - a.y) * t;
    return out;
  },
  angle(v) {
    return Math.atan2(v.y, v.x);
  },
  fromAngle(out, angle, length = 1) {
    out.x = Math.cos(angle) * length;
    out.y = Math.sin(angle) * length;
    return out;
  },
  rotate(out, v, angle) {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = v.x * cos - v.y * sin;
    const y = v.x * sin + v.y * cos;
    out.x = x;
    out.y = y;
    return out;
  },
  zero(out) {
    out.x = 0;
    out.y = 0;
    return out;
  },
};

/** Line-circle intersection */
export function lineCircleIntersection(p1, p2, center, radius) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const fx = p1.x - center.x;
  const fy = p1.y - center.y;

  const a = dx * dx + dy * dy;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;

  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;

  const sqrtD = Math.sqrt(discriminant);
  const t1 = (-b - sqrtD) / (2 * a);
  const t2 = (-b + sqrtD) / (2 * a);

  const intersections = [];
  if (t1 >= 0 && t1 <= 1) intersections.push(t1);
  if (t2 >= 0 && t2 <= 1 && t2 !== t1) intersections.push(t2);
  return intersections.length > 0 ? intersections : null;
}

/** Clamp value */
export function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/** Lerp */
export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/** Random in range */
export function random(min, max) {
  return Math.random() * (max - min) + min;
}

/** Random integer */
export function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Normalize angle to [-PI, PI] */
export function normalizeAngle(angle) {
  while (angle > Math.PI) angle -= 2 * Math.PI;
  while (angle < -Math.PI) angle += 2 * Math.PI;
  return angle;
}

/** Angle difference (shortest) */
export function angleDiff(a, b) {
  let diff = a - b;
  while (diff > Math.PI) diff -= 2 * Math.PI;
  while (diff < -Math.PI) diff += 2 * Math.PI;
  return diff;
}