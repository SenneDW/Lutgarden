import { ExtrudeGeometry, Shape, ShapeGeometry } from "three";
import { CARD_HEIGHT, CARD_THICKNESS, CARD_WIDTH } from "../game/layout";

/** A rounded rectangle centred on the origin, in the XY plane. */
function roundedRect(width: number, height: number, radius: number): Shape {
  const w = width / 2;
  const h = height / 2;
  const r = radius;
  const shape = new Shape();
  shape.moveTo(-w + r, -h);
  shape.lineTo(w - r, -h);
  shape.quadraticCurveTo(w, -h, w, -h + r);
  shape.lineTo(w, h - r);
  shape.quadraticCurveTo(w, h, w - r, h);
  shape.lineTo(-w + r, h);
  shape.quadraticCurveTo(-w, h, -w, h - r);
  shape.lineTo(-w, -h + r);
  shape.quadraticCurveTo(-w, -h, -w + r, -h);
  return shape;
}

/** A flat rounded face facing +z, with UVs from 0 to 1 for a canvas texture. */
export function roundedFace(
  width: number,
  height: number,
  radius: number,
): ShapeGeometry {
  const geometry = new ShapeGeometry(roundedRect(width, height, radius), 6);
  const pos = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(i, pos.getX(i) / width + 0.5, pos.getY(i) / height + 0.5);
    }
    uv.needsUpdate = true;
  }
  return geometry;
}

/**
 * A thin rounded slab, from z = 0 to z = depth. With a `bevel`, the edge is rounded off: it
 * reaches `bevel` further out and `bevel` further up and down than the flat faces.
 */
export function roundedSlab(
  width: number,
  height: number,
  radius: number,
  depth: number,
  bevel = 0,
): ExtrudeGeometry {
  return new ExtrudeGeometry(roundedRect(width, height, radius), {
    depth,
    bevelEnabled: bevel > 0,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 6,
  });
}

const CARD_RADIUS = 0.07;

/** The card's edge: a thin rounded slab, centred on z = 0. */
export const bodyGeometry = roundedSlab(
  CARD_WIDTH,
  CARD_HEIGHT,
  CARD_RADIUS,
  CARD_THICKNESS,
);
bodyGeometry.translate(0, 0, -CARD_THICKNESS / 2);

/** The front and back art of a card. */
export const faceGeometry = roundedFace(CARD_WIDTH, CARD_HEIGHT, CARD_RADIUS);
