# delaunay-triangulation-lib

Computes the Delaunay triangulation of a set of 2D points using Bowyer-Watson insertion.

```js
import { triangulate } from './src/index.js';

const points = [
  { x: 0, y: 0, id: 0 },
  { x: 1, y: 0, id: 1 },
  { x: 0, y: 1, id: 2 },
];

const triangles = triangulate(points);
// triangles === [{ a: 0, b: 1, c: 2 }]
```

## Why this exists

Delaunay triangulations maximize the minimum angle of the mesh, which makes them
useful for interpolation and finite-element meshing. This library implements the
classic incremental Bowyer-Watson algorithm directly, with no third-party code.
The trade-off is simplicity: the implementation uses a floating-point
circumcircle determinant test and a single large super-triangle, which is fast
and easy to audit but not robust against exactly collinear or numerically
pathological inputs. For those cases the algorithm may produce fewer triangles
than a fully robust implementation would; the test suite documents the
behaviour that is actually guaranteed.

## Behaviour and edge cases

- Points are inserted in the order given. Duplicate coordinates are ignored;
only the first point with a given `(x, y)` is kept, and its `id` is used in the
output.
- Fewer than three distinct points, or all points collinear, produce an empty
triangulation.
- Points that lie exactly on a circumcircle are treated as outside it, so
cocircular sets are triangulated without spurious triangles.
- The returned triangles contain the original point `id` values. A triangle
`{ a, b, c }` lists three distinct ids; the order is not guaranteed to be
counter-clockwise.
- `triangulate` throws a `TypeError` if `points` is not an array, if a point is
missing numeric `x` or `y`, or if a point's `id` is not an integer.

## Design notes

The window stores values eagerly rather than keeping running aggregates. Running
sums drift with floating point over long streams, and recomputing from a small
buffer is cheap enough that the drift is not worth the speed.

