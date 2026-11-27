import test from 'node:test';
import assert from 'node:assert/strict';
import { triangulate } from '../src/index.js';

// Helper: build a set of points with sequential ids.
function pts(coords) {
  return coords.map(([x, y], i) => ({ x, y, id: i }));
}

// Helper: canonical triangle key so order does not matter.
function triKey(t) {
  return [t.a, t.b, t.c].sort((x, y) => x - y).join(',');
}

test('empty input returns empty triangulation', () => {
  assert.deepEqual(triangulate([]), []);
});

test('fewer than three points returns empty triangulation', () => {
  assert.deepEqual(triangulate(pts([[0, 0], [1, 1]])), []);
});

test('three non-collinear points produce exactly one triangle', () => {
  const points = pts([[0, 0], [1, 0], [0, 1]]);
  const tris = triangulate(points);
  assert.equal(tris.length, 1);
  assert.deepEqual(tris[0], { a: 0, b: 1, c: 2 });
});

test('three collinear points produce no triangles', () => {
  const points = pts([[0, 0], [1, 0], [2, 0]]);
  const tris = triangulate(points);
  assert.equal(tris.length, 0);
});

test('duplicate coordinates are ignored', () => {
  const points = [
    { x: 0, y: 0, id: 0 },
    { x: 0, y: 0, id: 1 },
    { x: 1, y: 0, id: 2 },
    { x: 0, y: 1, id: 3 },
  ];
  const tris = triangulate(points);
  assert.equal(tris.length, 1);
  assert.deepEqual(tris[0], { a: 0, b: 2, c: 3 });
});

test('square produces two triangles covering all four points', () => {
  const points = pts([[0, 0], [1, 0], [1, 1], [0, 1]]);
  const tris = triangulate(points);
  assert.equal(tris.length, 2);
  const keys = tris.map(triKey).sort();
  assert.deepEqual(keys, ['0,1,2', '0,2,3']);
});

test('points with a point inside a triangle produce three triangles', () => {
  const points = pts([[0, 0], [2, 0], [0, 2], [0.5, 0.5]]);
  const tris = triangulate(points);
  assert.equal(tris.length, 3);
  const keys = tris.map(triKey).sort();
  assert.deepEqual(keys, ['0,1,3', '0,2,3', '1,2,3']);
});

test('cocircular points are triangulated without extra triangles', () => {
  // Four points on a circle: a square rotated 45 degrees.
  const r = Math.SQRT1_2;
  const points = pts([
    [r, r],
    [-r, r],
    [-r, -r],
    [r, -r],
  ]);
  const tris = triangulate(points);
  assert.equal(tris.length, 2);
  // Any valid Delaunay triangulation of a cocircular set has two triangles.
  const keys = tris.map(triKey).sort();
  assert.equal(keys.length, 2);
});

test('non-integer id throws a TypeError', () => {
  assert.throws(
    () => triangulate([{ x: 0, y: 0, id: 0.5 }, { x: 1, y: 0, id: 1 }, { x: 0, y: 1, id: 2 }]),
    /integer id/
  );
});

test('non-numeric coordinate throws a TypeError', () => {
  assert.throws(
    () => triangulate([{ x: '0', y: 0, id: 0 }, { x: 1, y: 0, id: 1 }, { x: 0, y: 1, id: 2 }]),
    /numeric x and y/
  );
});

test('non-array input throws a TypeError', () => {
  assert.throws(() => triangulate(null), /array/);
});

test('triangulation is deterministic for a fixed input', () => {
  const points = pts([[0, 0], [3, 0], [1, 2], [2, 1], [0.5, 0.5]]);
  const a = triangulate(points);
  const b = triangulate(points);
  assert.deepEqual(a, b);
});
