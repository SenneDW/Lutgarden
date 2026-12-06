import { ExtrudeGeometry, Shape, ShapeGeometry } from "three";
import { CARD_HEIGHT, CARD_THICKNESS, CARD_WIDTH } from "../game/layout";

const RADIUS = 0.07;

function roundedCard(): Shape {
  const w = CARD_WIDTH / 2;
  const h = CARD_HEIGHT / 2;
  const r = RADIUS;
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

const shape = roundedCard();

/** The card's edge: a thin rounded slab, centred on z = 0. */
export const bodyGeometry = new ExtrudeGeometry(shape, {
  depth: CARD_THICKNESS,
  bevelEnabled: false,
  curveSegments: 6,
});
bodyGeometry.translate(0, 0, -CARD_THICKNESS / 2);

/** A rounded face with UVs from 0 to 1, for the front and back art. */
export const faceGeometry = new ShapeGeometry(shape, 6);
{
  const pos = faceGeometry.attributes.position;
  const uv = faceGeometry.attributes.uv;
  if (pos && uv) {
    for (let i = 0; i < pos.count; i++) {
      uv.setXY(
        i,
        pos.getX(i) / CARD_WIDTH + 0.5,
        pos.getY(i) / CARD_HEIGHT + 0.5,
      );
    }
    uv.needsUpdate = true;
  }
}
