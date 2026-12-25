// The picture a note is shared as. It is drawn entirely in SVG so what is on screen is what gets saved.
import type { ReactNode, Ref } from "react";
import Svg, { ClipPath, Defs, FeColorMatrix, Filter, G, Image, Line, Path, Rect, Text } from "react-native-svg";

export const STYLES = ["classic", "full", "grid", "film", "postcard", "words", "stack", "polaroid", "polaroids"] as const;
export type Style = (typeof STYLES)[number];

/** Height of each size for a card 1000 wide. */
export const SIZES = { story: 1778, post: 1250, square: 1000, postcard: 700, wide: 563 } as const;
export type Size = keyof typeof SIZES;

// Colour matrices: rows are red, green, blue, alpha.
export const LOOKS = {
  original: null,
  warm: "1.15 0 0 0 0.03  0 1.02 0 0 0.01  0 0 0.82 0 0  0 0 0 1 0",
  flash: "1.18 0 0 0 0.02  0 1.18 0 0 0.02  0 0 1.24 0 0.04  0 0 0 1 0",
  mono: "0.33 0.59 0.11 0 0  0.33 0.59 0.11 0 0  0.33 0.59 0.11 0 0  0 0 0 1 0",
} as const;
export type Look = keyof typeof LOOKS;

export type CardProps = {
  style: Style;
  size: Size;
  look: Look;
  /** Paper colour, or "photo" to use the first photo as the paper. */
  paper: string;
  photos: string[]; // links to the pictures
  title: string;
  words: string;
  date: string; // empty to leave it off
  place: string; // empty to leave it off
};

const isDark = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 < 140;
};

/** SVG text does not wrap, so split the words into lines. The font is monospaced: about 0.62em a letter. */
export function wrap(text: string, width: number, fontSize: number, maxLines: number): string[] {
  const max = Math.max(1, Math.floor(width / (fontSize * 0.63)));
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (let word of paragraph.split(/\s+/).filter(Boolean)) {
      if (line && line.length + 1 + word.length > max) {
        lines.push(line);
        line = "";
      }
      while (word.length > max) {
        lines.push(word.slice(0, max));
        word = word.slice(max);
      }
      line = line ? `${line} ${word}` : word;
    }
    if (line) lines.push(line);
  }
  if (lines.length > maxLines) return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1].slice(0, max - 1)}…`];
  return lines;
}

function Words({ text, x, y, width, size, lines, color, anchor = "start" }: { text: string; x: number; y: number; width: number; size: number; lines: number; color: string; anchor?: "start" | "middle" | "end" }) {
  return (
    <>
      {wrap(text, width, size, lines).map((line, i) => (
        <Text key={i} x={x} y={y + i * size * 1.45} fontFamily="SpaceMono" fontSize={size} fill={color} textAnchor={anchor}>
          {line}
        </Text>
      ))}
    </>
  );
}

export function Card({ svgRef, width, height, ...p }: CardProps & { svgRef?: Ref<Svg>; width: number; height?: number }) {
  const W = 1000;
  const H = SIZES[p.size];
  const onPhoto = p.paper === "photo" && p.photos.length > 0;
  const paper = p.paper === "photo" ? "#24372f" : p.paper;
  const ink = onPhoto || isDark(paper) ? "#f8f7f3" : "#24372f";
  const n = p.photos.length;
  const look = LOOKS[p.look] ? `url(#look-${p.look})` : undefined;

  // A photo cropped to fill a box.
  const photo = (i: number, x: number, y: number, w: number, h: number, radius = 0) => {
    const id = `c${i}-${Math.round(x)}-${Math.round(y)}`;
    return (
      <G key={id}>
        {radius ? (
          <Defs>
            <ClipPath id={id}>
              <Rect x={x} y={y} width={w} height={h} rx={radius} />
            </ClipPath>
          </Defs>
        ) : null}
        <Rect x={x} y={y} width={w} height={h} rx={radius} fill="#6b766f" />
        {n ? <Image href={{ uri: p.photos[((i % n) + n) % n] }} x={x} y={y} width={w} height={h} preserveAspectRatio="xMidYMid slice" clipPath={radius ? `url(#${id})` : undefined} filter={look} /> : null}
      </G>
    );
  };

  const polaroid = (i: number, cx: number, cy: number, w: number, tilt = 0) => {
    const h = w * 1.6;
    const x = cx - w / 2;
    const y = cy - h / 2;
    return (
      <G key={`p${i}-${Math.round(cx)}`} rotation={tilt} origin={`${cx}, ${cy}`}>
        <Rect x={x} y={y} width={w} height={h} rx={w * 0.015} fill="#f1f3f4" />
        {photo(i, x + w * 0.065, y + w * 0.13, w * 0.87, h - w * 0.36)}
      </G>
    );
  };

  // Up to four photos in a block.
  const grid = (x: number, y: number, w: number, h: number, gap: number, radius: number) => {
    const count = Math.min(n || 1, 4);
    const cols = count === 1 ? 1 : 2;
    const rows = count > 2 ? 2 : 1;
    const cw = (w - gap * (cols - 1)) / cols;
    const ch = (h - gap * (rows - 1)) / rows;
    return Array.from({ length: count }, (_, i) => photo(i, x + (i % cols) * (cw + gap), y + Math.floor(i / cols) * (ch + gap), count === 3 && i === 2 ? w : cw, ch, radius));
  };

  const stamp = [p.date, p.place].filter(Boolean);
  const footer = (words: boolean): ReactNode => (
    <G>
      <Path d={`M20 ${H - 105} Q 180 ${H - 118} 340 ${H - 110} T 660 ${H - 108} T 980 ${H - 108}`} stroke={ink} strokeOpacity={0.4} strokeWidth={1.5} fill="none" />
      {stamp.map((line, i) => (
        <Text key={i} x={110} y={H - 70 + i * 28} fontFamily="SpaceMono" fontSize={20} fill={ink}>
          {line}
        </Text>
      ))}
      {words ? <Words text={p.words} x={890} y={H - 70} width={360} size={20} lines={2} color={ink} anchor="end" /> : null}
    </G>
  );

  const body = H - 140; // the room above the footer
  let art: ReactNode;
  switch (p.style) {
    case "classic": {
      const top = p.title ? 150 : 60;
      const textRoom = p.words ? Math.min(body * 0.28, 200) : 0;
      art = (
        <>
          {p.title ? <Words text={p.title} x={70} y={100} width={860} size={44} lines={1} color={ink} /> : null}
          {n ? grid(70, top, 860, body - top - textRoom, 18, 24) : null}
          <Words text={p.words} x={70} y={n ? body - textRoom + 55 : top + 40} width={860} size={28} lines={n ? Math.max(1, Math.floor(textRoom / 41)) : Math.floor((body - top) / 41)} color={ink} />
          {footer(false)}
        </>
      );
      break;
    }
    case "full":
      art = (
        <>
          {n ? photo(0, 0, 0, W, H) : null}
          <Rect x={0} y={H * 0.62} width={W} height={H * 0.38} fill="#000000" opacity={n && (p.title || p.words || stamp.length) ? 0.45 : 0} />
          <Words text={p.title || p.words} x={70} y={H - 190} width={860} size={40} lines={2} color={n ? "#ffffff" : ink} />
          {stamp.map((line, i) => (
            <Text key={i} x={70} y={H - 75 + i * 30} fontFamily="SpaceMono" fontSize={22} fill={n ? "#ffffff" : ink}>
              {line}
            </Text>
          ))}
        </>
      );
      break;
    case "grid":
      art = (
        <>
          {grid(30, 30, 940, body - 40, 12, 0)}
          {footer(true)}
        </>
      );
      break;
    case "film": {
      const count = Math.min(n || 1, H > 900 ? 3 : 1);
      const frame = (body - 80) / count;
      const holes = Math.floor((body - 40) / 60);
      art = (
        <>
          <Rect x={220} y={20} width={560} height={body - 40} fill="#141414" />
          {Array.from({ length: holes }, (_, i) => (
            <G key={i}>
              <Rect x={240} y={42 + i * 60} width={30} height={24} rx={5} fill="#f1f3f4" />
              <Rect x={730} y={42 + i * 60} width={30} height={24} rx={5} fill="#f1f3f4" />
            </G>
          ))}
          {Array.from({ length: count }, (_, i) => photo(i, 295, 40 + i * frame, 410, frame - 16, 6))}
          {footer(true)}
        </>
      );
      break;
    }
    case "postcard": {
      const h = Math.min(body - 80, 620);
      const y = 40 + (body - 80 - h) / 2;
      art = (
        <>
          <Rect x={40} y={y} width={920} height={h} fill="#fbf8ef" />
          {photo(0, 70, y + 30, 450, h - 60)}
          <Line x1={550} y1={y + 40} x2={550} y2={y + h - 40} stroke="#24372f" strokeOpacity={0.3} strokeWidth={2} />
          <Rect x={830} y={y + 30} width={100} height={120} fill="none" stroke="#24372f" strokeOpacity={0.4} strokeWidth={2} strokeDasharray="8 6" />
          <Words text={p.title} x={580} y={y + 190} width={350} size={28} lines={2} color="#24372f" />
          <Words text={p.words} x={580} y={y + (p.title ? 280 : 190)} width={350} size={22} lines={Math.max(1, Math.floor((h - (p.title ? 310 : 220)) / 32))} color="#24372f" />
          {footer(false)}
        </>
      );
      break;
    }
    case "words": {
      const side = n ? Math.min(260, body * 0.32) : 0;
      art = (
        <>
          <Words text={p.words || p.title} x={90} y={130} width={820} size={46} lines={Math.max(1, Math.floor((body - side - 140) / 67))} color={ink} />
          {n ? photo(0, 90, body - side - 20, side, side, 20) : null}
          {footer(false)}
        </>
      );
      break;
    }
    case "stack": {
      const w = Math.min(480, (body - 80) / 1.45);
      const count = Math.min(n || 1, 3);
      art = (
        <>
          {Array.from({ length: count }, (_, k) => count - 1 - k).map((i) => polaroid(i, 500 + [0, -90, 100][i], body / 2 + [0, -20, 20][i], w * 0.88, [3, -10, 11][i]))}
          {footer(true)}
        </>
      );
      break;
    }
    case "polaroid": {
      const w = Math.min(430, (body - 90) / 1.6);
      art = (
        <>
          {polaroid(0, 500, body / 2 + 10, w, 1.2)}
          {footer(true)}
        </>
      );
      break;
    }
    case "polaroids": {
      const w = Math.min(400, (body - 90) / 1.6);
      const step = w + 36;
      art = (
        <>
          {(n > 1 ? [-1, 0, 1] : [0]).map((k) => polaroid(k, 500 + k * step, body / 2 + 10, w))}
          {footer(true)}
        </>
      );
      break;
    }
  }

  return (
    <Svg ref={svgRef} width={width} height={height ?? (width * H) / W} viewBox={`0 0 ${W} ${H}`}>
      {LOOKS[p.look] ? (
        <Defs>
          <Filter id={`look-${p.look}`}>
            <FeColorMatrix type="matrix" values={LOOKS[p.look]!} />
          </Filter>
        </Defs>
      ) : null}
      <Rect x={0} y={0} width={W} height={H} fill={paper} />
      {onPhoto ? (
        <>
          <Image href={{ uri: p.photos[0] }} x={0} y={0} width={W} height={H} preserveAspectRatio="xMidYMid slice" filter={look} />
          <Rect x={0} y={0} width={W} height={H} fill="#000000" opacity={0.5} />
        </>
      ) : null}
      {art}
    </Svg>
  );
}
