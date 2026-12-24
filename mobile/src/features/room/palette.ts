// Shared colours and lines for everything drawn in the nook, so the room, the decor and the pet look like one picture.

export const P = {
  ink: "#6f4a40", // outlines
  soft: "#b8917f", // folds, seams and other inside lines
  wall: "#fdf6e6",
  floor: "#eddac1",
  plank: "#d9bea2",
  cream: "#fcf8ef",
  linen: "#f3e9da",
  blush: "#e6cfc4",
  sage: "#b3c7a0",
  sageDeep: "#86a274",
  leaf: "#8fae80",
  peach: "#f2b8a0",
  rose: "#e9a99c",
  coral: "#e0806a",
  butter: "#f6cd78",
  blue: "#bdd5da",
  wood: "#a9846e",
  woodLight: "#d8b594",
  shadow: "#8a6350",
} as const;

/** Outline of every object. Sizes are in nook canvas units (see CANVAS in logic.ts). */
export const OUTLINE = { stroke: P.ink, strokeWidth: 8, strokeLinejoin: "round", strokeLinecap: "round" } as const;
/** Lines inside an object. */
export const DETAIL = { fill: "none", stroke: P.soft, strokeWidth: 6, strokeLinejoin: "round", strokeLinecap: "round" } as const;

/** An oval with a curly edge: clouds, fluffy fur, scalloped rugs. */
export function scallop(cx: number, cy: number, rx: number, ry: number, bumps: number, turn = 0): string {
  const at = (i: number) => {
    const a = ((i + turn) / bumps) * 2 * Math.PI;
    return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)];
  };
  const [x0, y0] = at(0);
  let path = `M${x0.toFixed(1)} ${y0.toFixed(1)}`;
  for (let i = 1; i <= bumps; i++) {
    const [ax, ay] = at(i - 1);
    const [bx, by] = at(i);
    const r = (Math.hypot(bx - ax, by - ay) * 0.58).toFixed(1);
    path += ` A${r} ${r} 0 0 1 ${bx.toFixed(1)} ${by.toFixed(1)}`;
  }
  return `${path} Z`;
}
