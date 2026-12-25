/** A crop frame in parts of the photo: 0 is the left or top edge, 1 the right or bottom one. */
export type Box = { x: number; y: number; width: number; height: number };
export type Part = "move" | "topLeft" | "topRight" | "bottomLeft" | "bottomRight";

const SMALLEST = 0.15;
const between = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** The frame after dragging one part of it by (dx, dy), kept inside the photo. */
export function dragBox(box: Box, part: Part, dx: number, dy: number): Box {
  if (part === "move") return { ...box, x: between(box.x + dx, 0, 1 - box.width), y: between(box.y + dy, 0, 1 - box.height) };
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  const left = part.endsWith("Left") ? between(box.x + dx, 0, right - SMALLEST) : box.x;
  const top = part.startsWith("top") ? between(box.y + dy, 0, bottom - SMALLEST) : box.y;
  const newRight = part.endsWith("Right") ? between(right + dx, box.x + SMALLEST, 1) : right;
  const newBottom = part.startsWith("bottom") ? between(bottom + dy, box.y + SMALLEST, 1) : bottom;
  return { x: left, y: top, width: newRight - left, height: newBottom - top };
}
