// Core Delaunay triangulation using Bowyer-Watson insertion.
// The algorithm maintains a triangulation that satisfies the empty-circumcircle
// property: no point lies strictly inside the circumcircle of any triangle.
// Points exactly on a circumcircle are allowed (cocircular points), which is the
// standard Delaunay condition and avoids numerical jitter in degenerate cases.

/**
 * A point in 2D with a unique id.
 * @typedef {{x: number, y: number, id: number}} Point
 */

/**
 * A triangle referencing three point ids.
 * @typedef {{a: number, b: number, c: number}} Triangle
 */

/**
 * Computes the Delaunay triangulation of the given points.
 *
 * Points are inserted one at a time. For each insertion we find all triangles
 * whose circumcircle contains the new point ("bad" triangles), remove them, and
 * re-triangulate the resulting star-shaped polygon by connecting the new point
 * to every boundary edge. This is the Bowyer-Watson algorithm.
 *
 * Duplicate coordinates are ignored: only the first point with a given (x, y)
 * is kept. The returned triangles reference the original point ids.
 *
 * @param {Point[]} points - Array of points with numeric x, y and integer id.
 * @returns {Triangle[]} Array of triangles, each with three distinct point ids.
 */
export function triangulate(points) {
  if (!Array.isArray(points)) {
    throw new TypeError('points must be an array');
  }
  // Filter out duplicates by coordinate. We keep the first occurrence so that
  // the caller's ids remain stable.
  const seen = new Set();
  const unique = [];
  for (const p of points) {
    if (typeof p.x !== 'number' || typeof p.y !== 'number') {
      throw new TypeError('each point must have numeric x and y');
    }
    if (typeof p.id !== 'number' || !Number.isInteger(p.id)) {
      throw new TypeError('each point must have an integer id');
    }
    const key = `${p.x},${p.y}`;
    if (!seen.has(key)) {
      seen.add(key);
      unique.push({ x: p.x, y: p.y, id: p.id });
    }
  }

  if (unique.length < 3) {
    return [];
  }

  // Build a super-triangle that contains all points. The triangle is large
  // enough that its circumcircle contains the original points, which is
  // required for the Bowyer-Watson insertion order to be correct.
  const { superA, superB, superC } = makeSuperTriangle(unique);
  const coords = unique.map(p => ({ x: p.x, y: p.y }));
  const superCoords = [superA, superB, superC];
  const allCoords = coords.concat(superCoords);

  // Triangles store indices into allCoords. The first `unique.length` are real
  // points; the last three are the super-triangle vertices.
  let triangles = [{
    a: unique.length,
    b: unique.length + 1,
    c: unique.length + 2,
  }];

  for (let i = 0; i < unique.length; i++) {
    triangles = insertPoint(allCoords, triangles, i);
  }

  // Remove triangles that use any super-triangle vertex.
  const realTriangles = [];
  for (const t of triangles) {
    if (t.a < unique.length && t.b < unique.length && t.c < unique.length) {
      realTriangles.push({ a: unique[t.a].id, b: unique[t.b].id, c: unique[t.c].id });
    }
  }
  return realTriangles;
}

/**
 * Inserts a point into the current triangulation, returning the new triangle list.
 * @param {{x: number, y: number}[]} coords
 * @param {Triangle[]} triangles
 * @param {number} pointIndex
 * @returns {Triangle[]}
 */
function insertPoint(coords, triangles, pointIndex) {
  const p = coords[pointIndex];
  const bad = [];
  const good = [];
  for (const t of triangles) {
    if (inCircumcircle(coords[t.a], coords[t.b], coords[t.c], p)) {
      bad.push(t);
    } else {
      good.push(t);
    }
  }
  if (bad.length === 0) {
    // Should not happen when the super-triangle contains all points, but we
    // guard against numerical failure rather than producing a corrupt mesh.
    return triangles;
  }

  // Collect boundary edges: edges that belong to exactly one bad triangle.
  const edgeCount = new Map();
  for (const t of bad) {
    for (const [u, v] of [[t.a, t.b], [t.b, t.c], [t.c, t.a]]) {
      const key = u < v ? `${u},${v}` : `${v},${u}`;
      edgeCount.set(key, (edgeCount.get(key) || 0) + 1);
    }
  }

  const newTriangles = good.slice();
  for (const [key, count] of edgeCount) {
    if (count === 1) {
      const [u, v] = key.split(',').map(Number);
      newTriangles.push({ a: u, b: v, c: pointIndex });
    }
  }
  return newTriangles;
}

/**
 * Returns true if point p lies strictly inside the circumcircle of triangle abc.
 * The determinant test is used because it is robust and avoids explicit
 * circumcenter computation. The sign convention is chosen so that a
 * counter-clockwise triangle gives a positive determinant for points inside.
 * @param {{x: number, y: number}} a
 * @param {{x: number, y: number}} b
 * @param {{x: number, y: number}} c
 * @param {{x: number, y: number}} p
 * @returns {boolean}
 */
function inCircumcircle(a, b, c, p) {
  const ax = a.x - p.x;
  const ay = a.y - p.y;
  const bx = b.x - p.x;
  const by = b.y - p.y;
  const cx = c.x - p.x;
  const cy = c.y - p.y;
  const det = (ax * ax + ay * ay) * (bx * cy - by * cx)
            - (bx * bx + by * by) * (ax * cy - ay * cx)
            + (cx * cx + cy * cy) * (ax * by - ay * bx);
  // Orient the triangle so the determinant sign is consistent regardless of
  // vertex order. A counter-clockwise triangle has a positive orientation; for
  // clockwise triangles the determinant is negated. Points exactly on the
  // circumcircle give det === 0 and are treated as outside (strict inequality).
  const orient = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
  return orient > 0 ? det > 0 : det < 0;
}

/**
 * Builds a large triangle that contains all points. The triangle is scaled by
 * a factor that guarantees containment even for points far from the origin.
 * @param {Point[]} points
 * @returns {{superA: {x: number, y: number}, superB: {x: number, y: number}, superC: {x: number, y: number}}}
 */
function makeSuperTriangle(points) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of points) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  const dx = maxX - minX;
  const dy = maxY - minY;
  const dmax = Math.max(dx, dy);
  const midX = (minX + maxX) / 2;
  const midY = (minY + maxY) / 2;
  // A factor of 20 gives ample margin; the exact value only affects numerical
  // conditioning, not the final triangulation of the real points.
  const scale = dmax > 0 ? dmax * 20 : 1;
  return {
    superA: { x: midX - scale, y: midY - scale },
    superB: { x: midX + scale, y: midY - scale },
    superC: { x: midX, y: midY + scale },
  };
}
