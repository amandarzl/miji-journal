// Every piece of decor, drawn in code. Each drawing uses nook canvas units and fills the box of its slot (SLOT_BOXES in logic.ts),
// so sizes, line widths and the points where things touch always match. Shadows are part of each drawing.
import { memo, type ReactNode } from "react";
import { Image } from "react-native";
import Svg, { Circle, ClipPath, Defs, Ellipse, G, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { ITEM_IMAGES, ITEM_THUMBNAILS } from "./art";
import { SLOT_BOXES, type Slot } from "./logic";
import { DETAIL, OUTLINE, P, scallop } from "./palette";

type Drawing = {
  art: ReactNode;
  /** Part of the drawing shown in the shop card, as an SVG viewBox. Without it, the whole box is shown. */
  thumb: string;
};

const Shadow = ({ cx, cy, rx, ry = 16 }: { cx: number; cy: number; rx: number; ry?: number }) => (
  <G>
    <Ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill={P.shadow} opacity={0.12} />
    <Ellipse cx={cx} cy={cy} rx={rx * 0.86} ry={ry * 0.62} fill={P.shadow} opacity={0.14} />
  </G>
);

/** Warm light around a lamp. */
const Glow = ({ id, cx, cy, r }: { id: string; cx: number; cy: number; r: number }) => (
  <G>
    <Defs>
      <RadialGradient id={id} cx={cx} cy={cy} r={r} gradientUnits="userSpaceOnUse">
        <Stop offset="0" stopColor="#f9b84f" stopOpacity={0.85} />
        <Stop offset="0.45" stopColor="#fbd48a" stopOpacity={0.4} />
        <Stop offset="1" stopColor="#fbe3b2" stopOpacity={0} />
      </RadialGradient>
    </Defs>
    <Circle cx={cx} cy={cy} r={r} fill={`url(#${id})`} />
  </G>
);

const Daisy = ({ x, y, r = 13, flat = 0.55 }: { x: number; y: number; r?: number; flat?: number }) => (
  <G>
    {[0, 72, 144, 216, 288].map((deg) => (
      <Ellipse key={deg} cx={x + r * Math.cos((deg * Math.PI) / 180)} cy={y + r * flat * Math.sin((deg * Math.PI) / 180)} rx={r * 0.72} ry={r * 0.72 * flat} fill={P.cream} />
    ))}
    <Ellipse cx={x} cy={y} rx={r * 0.55} ry={r * 0.55 * flat} fill={P.butter} />
  </G>
);

// ---------- Beds: 696 x 646, floor at y 622 ----------

const creamSofa = (
  <G>
    <Shadow cx={348} cy={618} rx={336} ry={20} />
    <Path d="M92 588 V618 M604 588 V618" {...OUTLINE} strokeWidth={20} />
    <Path d="M72 440 V176 Q72 106 142 100 Q348 84 554 100 Q624 106 624 176 V440 Z" fill={P.cream} {...OUTLINE} />
    <Path d="M348 100 V420" {...DETAIL} opacity={0.5} />
    <Path d="M110 158 Q112 136 136 134 M586 158 Q584 136 560 134" {...DETAIL} opacity={0.7} />
    <Path d="M70 452 Q348 430 626 452 V534 H70 Z" fill="#f8f1e4" />
    <Path d="M74 446 Q348 424 622 446" {...DETAIL} />
    <Path d="M66 530 Q348 520 630 530 V592 Q348 602 66 592 Z" fill={P.blush} {...OUTLINE} />
    <Path d="M36 598 Q18 598 18 574 L22 410 Q24 350 72 348 Q122 350 122 408 V580 Q122 600 100 600 Z" fill={P.cream} {...OUTLINE} />
    <Path d="M660 598 Q678 598 678 574 L674 410 Q672 350 624 348 Q574 350 574 408 V580 Q574 600 596 600 Z" fill={P.cream} {...OUTLINE} />
    <Path d="M48 408 Q52 376 78 376 Q98 380 98 412 M648 408 Q644 376 618 376 Q598 380 598 412" {...DETAIL} />
  </G>
);

const roseArmchair = (
  <G transform="translate(45 0)">
    <Shadow cx={303} cy={618} rx={286} ry={20} />
    <Path d="M104 580 L90 618 M502 580 L516 618" {...OUTLINE} stroke={P.wood} strokeWidth={22} />
    <Path d="M76 450 C40 280 64 120 146 84 Q172 54 210 78 Q236 42 276 66 Q303 40 330 66 Q370 42 396 78 Q434 54 460 84 C542 120 566 280 530 450 Z" fill={P.rose} {...OUTLINE} />
    <Path d="M210 84 Q214 240 236 430 M276 72 Q280 240 284 430 M330 72 Q326 240 322 430 M396 84 Q392 240 370 430 M146 92 Q150 250 186 430 M460 92 Q456 250 420 430" {...DETAIL} stroke="#cf887c" />
    <Path d="M70 454 Q303 426 536 454 V536 H70 Z" fill="#f3c3b6" />
    <Path d="M76 450 Q303 424 530 450" {...DETAIL} stroke="#cf887c" />
    <Path d="M58 532 Q303 520 548 532 V572 Q548 598 516 598 H90 Q58 598 58 572 Z" fill="#dd978a" {...OUTLINE} />
    <Path d="M36 590 Q14 560 20 470 Q22 380 74 376 Q124 380 122 450 V572 Q120 598 92 598 Q50 602 36 590 Z" fill={P.rose} {...OUTLINE} />
    <Path d="M570 590 Q592 560 586 470 Q584 380 532 376 Q482 380 484 450 V572 Q486 598 514 598 Q556 602 570 590 Z" fill={P.rose} {...OUTLINE} />
    <Path d="M50 450 Q54 408 80 410 M556 450 Q552 408 526 410" {...DETAIL} stroke="#cf887c" />
  </G>
);

const sageCushion = (
  <G transform="translate(45 0)">
    <Shadow cx={303} cy={616} rx={282} ry={22} />
    <Path d="M36 556 C14 500 110 462 303 462 C496 462 592 500 570 556 C590 606 480 626 303 626 C126 626 16 606 36 556 Z" fill={P.sage} {...OUTLINE} />
    <Path d="M36 556 C60 592 170 604 303 604 C436 604 546 592 570 556" {...DETAIL} stroke={P.sageDeep} />
    <Ellipse cx={303} cy={530} rx={206} ry={44} fill="#c4d5b3" />
    <Path d="M74 520 Q92 498 130 488 M532 520 Q514 498 476 488" {...DETAIL} stroke={P.sageDeep} opacity={0.7} />
  </G>
);

const sunnyCushion = (
  <G transform="translate(45 0)">
    <Shadow cx={303} cy={616} rx={284} ry={22} />
    <Path d={scallop(303, 546, 262, 70, 22)} fill={P.butter} {...OUTLINE} />
    <Ellipse cx={303} cy={536} rx={222} ry={50} fill="#fbe0a3" stroke="#d9a34b" strokeWidth={6} />
    <Path d="M190 592 V600 M260 600 V608 M346 600 V608 M416 592 V600" {...DETAIL} stroke="#d9a34b" />
  </G>
);

// ---------- Rugs: 916 x 286 ----------

const CHECK_ROWS = [0, 34, 74, 120, 172, 226, 286];
const greenCheckRug = (
  <G>
    <Defs>
      <ClipPath id="check-rug">
        <Ellipse cx={458} cy={143} rx={446} ry={134} />
      </ClipPath>
    </Defs>
    <Ellipse cx={458} cy={150} rx={452} ry={135} fill={P.shadow} opacity={0.14} />
    <Ellipse cx={458} cy={143} rx={446} ry={134} fill={P.cream} />
    <G clipPath="url(#check-rug)">
      {CHECK_ROWS.slice(0, -1).map((top, row) => {
        const bottom = CHECK_ROWS[row + 1];
        // Squares get wider towards the front, which makes the rug lie flat on the floor.
        const wide = (y: number) => 74 + y * 0.13;
        return [-7, -5, -3, -1, 1, 3, 5, 7].map((n) => {
          const col = n + (row % 2);
          const x = (c: number, y: number) => 458 + c * wide(y);
          return <Path key={`${row}-${n}`} d={`M${x(col - 0.5, top)} ${top} H${x(col + 0.5, top)} L${x(col + 0.5, bottom)} ${bottom} H${x(col - 0.5, bottom)} Z`} fill={P.sage} />;
        });
      })}
    </G>
    <Ellipse cx={458} cy={143} rx={446} ry={134} fill="none" {...OUTLINE} />
  </G>
);

const cloudyRug = (
  <G>
    <Path d={scallop(458, 143, 412, 98, 15)} fill={P.shadow} opacity={0.14} />
    <Path d={scallop(458, 134, 408, 94, 15)} fill={P.blue} {...OUTLINE} />
    <Path d={scallop(458, 134, 346, 70, 15)} fill="#d9e8ea" />
    <Path d="M250 196 q18 -18 36 0 q18 -18 36 0 M600 212 q18 -18 36 0 q18 -18 36 0 M160 142 q16 -16 32 0 M720 150 q16 -16 32 0" {...DETAIL} stroke="#93b4bb" />
  </G>
);

const FRINGE = Array.from({ length: 40 }, (_, i) => (i / 40) * 2 * Math.PI);
const daisyRug = (
  <G>
    <Ellipse cx={458} cy={152} rx={444} ry={130} fill={P.shadow} opacity={0.14} />
    <Path d={FRINGE.map((a) => `M${458 + 424 * Math.cos(a)} ${143 + 122 * Math.sin(a)} L${458 + 446 * Math.cos(a)} ${143 + 135 * Math.sin(a)}`).join(" ")} {...OUTLINE} strokeWidth={6} />
    <Ellipse cx={458} cy={143} rx={426} ry={122} fill={P.peach} {...OUTLINE} />
    <Ellipse cx={458} cy={143} rx={388} ry={104} fill="none" stroke={P.cream} strokeWidth={6} strokeDasharray="20 16" strokeLinecap="round" />
    <Daisy x={128} y={150} r={20} />
    <Daisy x={214} y={204} r={22} />
    <Daisy x={322} y={226} r={22} />
    <Daisy x={458} y={222} r={24} />
    <Daisy x={594} y={226} r={22} />
    <Daisy x={704} y={204} r={22} />
    <Daisy x={790} y={150} r={20} />
    <Daisy x={458} y={76} r={18} />
    <Daisy x={300} y={92} r={18} />
    <Daisy x={616} y={92} r={18} />
  </G>
);

// ---------- Plants: 236 x 350, standing on the table at y 336 ----------

const tulipVase = (
  <G>
    <Shadow cx={118} cy={336} rx={56} ry={9} />
    <Path d="M108 236 C104 180 96 150 74 122 M128 236 C130 170 140 120 158 76" {...OUTLINE} stroke={P.sageDeep} strokeWidth={11} fill="none" />
    <Path d="M104 224 C70 226 34 196 22 156 C64 160 96 184 104 224 Z" fill={P.leaf} {...OUTLINE} strokeWidth={7} />
    <Path d="M130 220 C134 176 170 142 216 136 C210 184 176 218 130 220 Z" fill={P.leaf} {...OUTLINE} strokeWidth={7} />
    <Path d="M40 70 Q54 78 62 58 Q74 74 92 64 Q108 128 74 130 Q34 128 40 70 Z" fill={P.peach} {...OUTLINE} />
    <Path d="M126 16 Q142 24 154 6 Q168 24 188 16 Q202 80 160 84 Q118 80 126 16 Z" fill={P.butter} {...OUTLINE} />
    <Path d="M58 86 Q56 108 68 118 M146 40 Q146 62 156 72" {...DETAIL} />
    <Path d="M86 222 H150 Q152 240 164 256 Q186 300 160 336 H76 Q50 300 72 256 Q84 240 86 222 Z" fill="#dcebee" {...OUTLINE} />
    <Path d="M72 292 Q118 304 166 292 Q172 316 158 332 H78 Q64 316 72 292 Z" fill={P.blue} />
    <Path d="M118 250 L88 236 V266 Z M118 250 L148 236 V266 Z" fill={P.peach} {...OUTLINE} strokeWidth={6} />
    <Path d="M114 254 L102 288 M122 254 L134 288" {...OUTLINE} stroke={P.coral} strokeWidth={7} />
    <Circle cx={118} cy={250} r={9} fill={P.peach} {...OUTLINE} strokeWidth={5} />
  </G>
);

const leafPath = "M0 0 C-30 -4 -54 -24 -56 -48 L-32 -48 L-58 -64 C-60 -80 -54 -94 -46 -104 L-27 -84 L-32 -122 C-10 -118 12 -106 24 -90 L4 -74 L34 -74 C42 -60 42 -46 37 -33 L10 -42 L30 -18 C22 -6 12 0 0 0 Z";
const Leaf = ({ x, y, turn, size = 1, fill = P.leaf }: { x: number; y: number; turn: number; size?: number; fill?: string }) => (
  <G transform={`translate(${x} ${y}) rotate(${turn}) scale(${size})`}>
    <Path d={leafPath} fill={fill} {...OUTLINE} strokeWidth={8 / size} />
    <Path d="M-3 -12 Q-10 -56 -22 -94" {...DETAIL} stroke="#6d8f60" strokeWidth={6 / size} />
  </G>
);
const monstera = (
  <G>
    <Shadow cx={118} cy={336} rx={62} ry={9} />
    <Path d="M112 250 C108 220 96 204 82 192 M120 250 C122 180 122 150 122 132 M126 250 C130 222 144 208 156 200" fill="none" {...OUTLINE} stroke={P.sageDeep} strokeWidth={10} />
    <Leaf x={122} y={134} turn={12} size={1} fill="#9cba8c" />
    <Leaf x={82} y={196} turn={-30} size={0.74} />
    <Leaf x={156} y={204} turn={50} size={0.74} />
    <Path d="M66 252 H170 L160 326 Q158 336 146 336 H90 Q78 336 76 326 Z" fill="#dd9c7c" {...OUTLINE} />
    <Path d="M58 234 H178 V260 H58 Z" fill="#e8ae90" {...OUTLINE} />
  </G>
);

const littleCactus = (
  <G>
    <Shadow cx={118} cy={336} rx={56} ry={9} />
    <Path d="M80 172 H56 Q38 172 38 152 V132" fill="none" {...OUTLINE} strokeWidth={42} />
    <Path d="M80 172 H56 Q38 172 38 152 V132" fill="none" stroke={P.leaf} strokeWidth={27} strokeLinecap="round" />
    <Path d="M156 200 H182 Q198 200 198 180 V166" fill="none" {...OUTLINE} strokeWidth={42} />
    <Path d="M156 200 H182 Q198 200 198 180 V166" fill="none" stroke={P.leaf} strokeWidth={27} strokeLinecap="round" />
    <Path d="M74 256 V104 Q74 56 118 56 Q162 56 162 104 V256 Z" fill="#a4c095" {...OUTLINE} />
    <Path d="M100 88 V104 M136 88 V104 M118 126 V142 M98 164 V180 M138 164 V180 M118 202 V218" {...DETAIL} stroke="#6d8f60" />
    <Path d={scallop(118, 46, 18, 16, 6)} fill={P.peach} {...OUTLINE} strokeWidth={6} />
    <Path d="M68 252 H168 L160 326 Q158 336 146 336 H90 Q78 336 76 326 Z" fill={P.cream} {...OUTLINE} />
    <Path d="M76 284 L92 298 L108 284 L124 298 L140 284 L158 298" {...DETAIL} stroke={P.coral} />
  </G>
);

// ---------- Lamps: 300 x 1000, floor at y 978 ----------

const floorLamp = (
  <G>
    <Glow id="floor-glow" cx={150} cy={244} r={148} />
    <Shadow cx={150} cy={978} rx={88} ry={14} />
    <Path d="M150 340 V962" {...OUTLINE} strokeWidth={26} />
    <Path d="M150 340 V958" stroke={P.wood} strokeWidth={11} />
    <Path d="M82 976 Q86 950 150 950 Q214 950 218 976 Z" fill={P.wood} {...OUTLINE} />
    <Path d="M84 128 H216 L252 346 Q150 362 48 346 Z" fill="#fffaf0" {...OUTLINE} />
    <Glow id="shade-glow" cx={150} cy={246} r={76} />
    <Path d="M210 354 V430" {...OUTLINE} strokeWidth={5} />
    <Circle cx={210} cy={440} r={9} fill={P.butter} {...OUTLINE} strokeWidth={5} />
  </G>
);

const paperLantern = (
  <G>
    <Glow id="lantern-glow" cx={130} cy={330} r={150} />
    <Shadow cx={196} cy={978} rx={84} ry={14} />
    <Path d="M196 956 V190 Q196 128 130 128 V196" fill="none" {...OUTLINE} strokeWidth={24} />
    <Path d="M196 956 V190 Q196 128 130 128 V196" fill="none" stroke={P.woodLight} strokeWidth={9} />
    <Path d="M130 976 Q134 950 196 950 Q258 950 262 976 Z" fill={P.woodLight} {...OUTLINE} />
    <Path d="M130 208 C54 208 20 262 20 324 C20 388 54 440 130 440 C206 440 240 388 240 324 C240 262 206 208 130 208 Z" fill="#fff6df" {...OUTLINE} />
    <Glow id="paper-glow" cx={130} cy={330} r={96} />
    <Path d="M46 254 Q130 272 214 254 M24 300 Q130 322 236 300 M24 350 Q130 372 236 350 M48 398 Q130 416 212 398" {...DETAIL} stroke="#dcb27c" />
    <Path d="M100 200 H160 V214 H100 Z M104 434 H156 V450 H104 Z" fill={P.wood} {...OUTLINE} strokeWidth={6} />
    <Path d="M130 452 V500" {...OUTLINE} stroke={P.coral} strokeWidth={10} />
  </G>
);

const mushroomLamp = (
  <G>
    <Glow id="mushroom-glow" cx={150} cy={650} r={150} />
    <Shadow cx={150} cy={976} rx={104} ry={15} />
    <Path d="M112 660 Q124 820 82 940 Q78 976 112 976 H188 Q222 976 218 940 Q176 820 188 660 Z" fill="#fff6e2" {...OUTLINE} />
    <Path d="M96 936 Q150 950 204 936" {...DETAIL} />
    <Path d="M10 670 C10 560 74 500 150 500 C226 500 290 560 290 670 Q290 700 256 700 H44 Q10 700 10 670 Z" fill={P.coral} {...OUTLINE} />
    <Path d="M26 672 Q150 700 274 672" {...DETAIL} stroke="#b9594a" />
    <Ellipse cx={96} cy={584} rx={24} ry={19} fill={P.cream} />
    <Ellipse cx={176} cy={552} rx={19} ry={14} fill={P.cream} />
    <Ellipse cx={218} cy={626} rx={23} ry={18} fill={P.cream} />
    <Ellipse cx={142} cy={638} rx={15} ry={11} fill={P.cream} />
  </G>
);

// ---------- Tables: 312 x 420, top surface around y 30, floor at y 400 ----------

const roundTable = (
  <G>
    <Shadow cx={156} cy={398} rx={128} ry={15} />
    <Path d="M84 50 L58 394 M228 50 L254 394" {...OUTLINE} strokeWidth={27} />
    <Path d="M84 50 L58 392 M228 50 L254 392" stroke={P.wood} strokeWidth={12} strokeLinecap="round" />
    <Path d="M76 236 H236" {...OUTLINE} strokeWidth={22} />
    <Path d="M76 236 H236" stroke={P.wood} strokeWidth={8} />
    <Path d="M14 34 V48 Q14 72 156 74 Q298 72 298 48 V34 Z" fill={P.wood} {...OUTLINE} />
    <Ellipse cx={156} cy={34} rx={142} ry={26} fill={P.woodLight} {...OUTLINE} />
  </G>
);

const BOOKS = [
  { y: 46, x: 30, w: 250, h: 58, color: P.sage },
  { y: 104, x: 16, w: 268, h: 66, color: P.peach },
  { y: 170, x: 36, w: 246, h: 58, color: P.blue },
  { y: 228, x: 20, w: 274, h: 72, color: P.butter },
  { y: 300, x: 12, w: 286, h: 94, color: P.coral },
];
const bookStack = (
  <G>
    <Shadow cx={156} cy={396} rx={152} ry={15} />
    {BOOKS.map((b) => (
      <G key={b.y}>
        <Rect x={b.x} y={b.y} width={b.w} height={b.h} rx={12} fill={b.color} {...OUTLINE} />
        <Path d={`M${b.x + b.w - 4} ${b.y + 13} H${b.x + 74} Q${b.x + 60} ${b.y + b.h / 2} ${b.x + 74} ${b.y + b.h - 13} H${b.x + b.w - 4} Z`} fill={P.cream} />
        <Path d={`M${b.x + 84} ${b.y + b.h / 2} H${b.x + b.w - 26}`} {...DETAIL} strokeWidth={5} opacity={0.6} />
        <Path d={`M${b.x + 28} ${b.y + 14} V${b.y + b.h - 14}`} {...OUTLINE} strokeWidth={5} opacity={0.5} />
      </G>
    ))}
    <Path d="M30 50 L52 14 H262 L280 50 Z" fill="#c4d5b3" {...OUTLINE} />
  </G>
);

const drawerTable = (
  <G>
    <Shadow cx={156} cy={398} rx={142} ry={15} />
    <Path d="M50 350 V392 M262 350 V392" {...OUTLINE} strokeWidth={26} />
    <Path d="M50 350 V390 M262 350 V390" stroke={P.wood} strokeWidth={11} strokeLinecap="round" />
    <Rect x={26} y={60} width={260} height={302} rx={16} fill={P.cream} {...OUTLINE} />
    <Rect x={50} y={92} width={212} height={112} rx={12} fill={P.linen} stroke={P.soft} strokeWidth={6} />
    <Rect x={50} y={224} width={212} height={112} rx={12} fill={P.linen} stroke={P.soft} strokeWidth={6} />
    <Circle cx={156} cy={148} r={12} fill={P.peach} {...OUTLINE} strokeWidth={6} />
    <Circle cx={156} cy={280} r={12} fill={P.peach} {...OUTLINE} strokeWidth={6} />
    <Path d="M12 56 L34 14 H278 L300 56 V66 Q300 74 290 74 H22 Q12 74 12 66 Z" fill={P.woodLight} {...OUTLINE} />
    <Path d="M16 54 H296" {...DETAIL} />
  </G>
);

// ---------- Baskets: 286 x 306, floor at y 290 ----------

const wovenBasket = (
  <G>
    <Shadow cx={143} cy={288} rx={122} ry={15} />
    <Path d="M56 118 Q52 60 98 62 Q112 28 152 44 Q196 30 208 70 Q242 78 232 118 Z" fill={P.peach} {...OUTLINE} />
    <Path d="M98 66 Q92 90 104 110 M152 48 Q160 80 150 110 M206 72 Q198 90 204 110" {...DETAIL} />
    <Path d="M30 116 H256 L236 268 Q234 288 212 288 H74 Q52 288 50 268 Z" fill={P.woodLight} {...OUTLINE} />
    <Path d="M42 164 Q143 178 246 164 M46 204 Q143 218 240 204 M52 244 Q143 258 234 244" {...DETAIL} />
    <Path d="M92 136 L98 284 M143 140 V286 M194 136 L188 284" {...DETAIL} opacity={0.6} />
    <Rect x={20} y={102} width={246} height={32} rx={16} fill="#e6c8a8" {...OUTLINE} />
  </G>
);

const toyBasket = (
  <G>
    <Shadow cx={143} cy={288} rx={122} ry={15} />
    <Circle cx={92} cy={86} r={44} fill={P.butter} {...OUTLINE} />
    <Path d="M56 72 Q92 84 122 54 M62 114 Q96 100 134 94" {...DETAIL} stroke={P.cream} />
    <G transform="translate(182 82) rotate(-32)">
      <Path d="M-14 -44 A18 18 0 1 1 0 -58 A18 18 0 1 1 14 -44 V40 H-14 Z" fill={P.cream} {...OUTLINE} />
    </G>
    <Path d="M28 124 Q143 140 258 124 L242 262 Q240 288 212 288 H74 Q46 288 44 262 Z" fill={P.blue} {...OUTLINE} />
    <Path d="M28 124 Q143 140 258 124 L254 156 Q143 172 32 156 Z" fill={P.cream} {...OUTLINE} />
    <G fill={P.cream}>
      <Ellipse cx={143} cy={238} rx={24} ry={19} />
      <Circle cx={112} cy={214} r={10} />
      <Circle cx={132} cy={200} r={10} />
      <Circle cx={154} cy={200} r={10} />
      <Circle cx={174} cy={214} r={10} />
    </G>
  </G>
);

const picnicBag = (
  <G>
    <Shadow cx={143} cy={288} rx={116} ry={15} />
    <Path d="M92 130 Q88 26 143 26 Q198 26 194 130" fill="none" {...OUTLINE} strokeWidth={25} />
    <Path d="M92 130 Q88 26 143 26 Q198 26 194 130" fill="none" stroke={P.coral} strokeWidth={10} />
    <Path d="M40 118 H246 L256 266 Q256 288 232 288 H54 Q30 288 30 266 Z" fill={P.cream} {...OUTLINE} />
    <Path d="M37 156 H249 M34 204 H252 M31 252 H255 M84 122 L80 284 M143 122 V284 M202 122 L206 284" {...DETAIL} stroke={P.rose} strokeWidth={16} opacity={0.6} />
    <Path d="M40 118 H246 L256 266 Q256 288 232 288 H54 Q30 288 30 266 Z" fill="none" {...OUTLINE} />
    <Path d="M143 178 C126 152 92 168 104 196 Q114 216 143 232 Q172 216 182 196 C194 168 160 152 143 178 Z" fill={P.coral} {...OUTLINE} strokeWidth={7} />
  </G>
);

// ---------- Wall: 246 x 246 ----------

const petPicture = (
  <G>
    <Rect x={18} y={24} width={214} height={214} rx={10} fill={P.shadow} opacity={0.13} />
    <Rect x={12} y={12} width={214} height={214} rx={8} fill={P.wood} {...OUTLINE} />
    <Rect x={40} y={40} width={158} height={158} rx={4} fill={P.coral} {...OUTLINE} strokeWidth={6} />
    <Path d="M56 176 Q84 164 104 178 T150 176 M140 66 q12 -12 24 0 q10 -10 18 0" {...DETAIL} stroke={P.butter} />
    <Path d="M66 150 C62 108 104 92 140 102 C180 106 190 146 170 162 Q118 174 78 166 Q68 162 66 150 Z" fill={P.cream} {...OUTLINE} strokeWidth={6} />
    <Path d="M66 118 L62 88 L84 100 Q96 96 106 100 L126 90 L126 122 Q126 148 96 148 Q66 146 66 118 Z" fill={P.cream} {...OUTLINE} strokeWidth={6} />
    <Path d="M80 122 q5 5 10 0 M102 122 q5 5 10 0 M93 131 q3 3 6 0" {...DETAIL} stroke={P.ink} strokeWidth={4} />
  </G>
);

const wallNote = (
  <G>
    <G transform="rotate(-4 123 123)">
      <Rect x={36} y={42} width={184} height={188} rx={6} fill={P.shadow} opacity={0.13} />
      <Path d="M30 32 H214 V186 L176 222 H30 Z" fill="#fbe3a6" {...OUTLINE} />
      <Path d="M214 186 H182 Q176 186 176 192 V222 Z" fill={P.butter} {...OUTLINE} strokeWidth={6} />
      <Path d="M58 84 H186 M58 116 H172 M58 148 H122" {...DETAIL} />
      <Path d="M152 162 C144 148 126 156 132 172 Q138 182 152 190 Q166 182 172 172 C178 156 160 148 152 162 Z" fill={P.coral} />
      <Path d="M88 14 H156 V46 H88 Z" fill={P.sage} opacity={0.9} />
    </G>
  </G>
);

const moonPrint = (
  <G>
    <Path d="M50 22 L123 -6 L196 22" {...DETAIL} stroke={P.wood} transform="translate(0 14)" />
    <Rect x={34} y={42} width={184} height={196} rx={8} fill={P.shadow} opacity={0.13} />
    <Rect x={28} y={34} width={190} height={196} rx={4} fill="#8fa9b8" stroke="none" />
    <Rect x={18} y={26} width={210} height={18} rx={9} fill={P.woodLight} {...OUTLINE} strokeWidth={6} />
    <Rect x={18} y={220} width={210} height={18} rx={9} fill={P.woodLight} {...OUTLINE} strokeWidth={6} />
    <Path d="M28 44 V220 M218 44 V220" {...OUTLINE} strokeWidth={6} />
    <Path d="M142 76 A54 54 0 1 0 168 170 A60 60 0 0 1 142 76 Z" fill="#fbe3a6" {...OUTLINE} strokeWidth={6} />
    <Path d="M176 84 l5 11 11 5 -11 5 -5 11 -5 -11 -11 -5 11 -5 Z M62 66 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4 Z M190 146 l4 8 8 4 -8 4 -4 8 -4 -8 -8 -4 8 -4 Z" fill={P.cream} />
  </G>
);

export const DRAWINGS: Record<string, Drawing> = {
  "cream-sofa": { art: creamSofa, thumb: "-5 70 706 570" },
  "sage-cushion": { art: sageCushion, thumb: "45 440 606 210" },
  "sunny-cushion": { art: sunnyCushion, thumb: "45 440 606 210" },
  "rose-armchair": { art: roseArmchair, thumb: "35 30 626 620" },
  "green-check-rug": { art: greenCheckRug, thumb: "0 0 916 290" },
  "cloudy-rug": { art: cloudyRug, thumb: "0 0 916 290" },
  "daisy-rug": { art: daisyRug, thumb: "0 0 916 290" },
  "tulip-vase": { art: tulipVase, thumb: "0 -5 236 356" },
  monstera: { art: monstera, thumb: "-10 0 256 350" },
  "little-cactus": { art: littleCactus, thumb: "0 15 236 335" },
  "floor-lamp": { art: floorLamp, thumb: "0 110 300 885" },
  "paper-lantern": { art: paperLantern, thumb: "0 112 280 884" },
  "mushroom-lamp": { art: mushroomLamp, thumb: "-10 480 320 520" },
  "round-table": { art: roundTable, thumb: "0 0 312 420" },
  "book-stack": { art: bookStack, thumb: "0 0 312 420" },
  "drawer-table": { art: drawerTable, thumb: "0 0 312 420" },
  "woven-basket": { art: wovenBasket, thumb: "0 15 286 295" },
  "toy-basket": { art: toyBasket, thumb: "0 10 286 300" },
  "picnic-bag": { art: picnicBag, thumb: "0 5 286 305" },
  "pet-picture": { art: petPicture, thumb: "-32 -26 310 304" },
  "wall-note": { art: wallNote, thumb: "-32 -26 310 304" },
  "moon-print": { art: moonPrint, thumb: "-32 -26 310 304" },
};

type Item = { id: string; image_key?: string | null };

/** An item as it stands in the room. A picture in art.ts wins over the drawing. */
export const ItemArt = memo(function ItemArt({ item, slot }: { item: Item; slot: Slot }) {
  const key = item.image_key ?? item.id;
  const image = ITEM_IMAGES[key];
  if (image) return <Image source={image} resizeMode="contain" style={{ width: "100%", height: "100%" }} />;
  const box = SLOT_BOXES[slot];
  return (
    <Svg width="100%" height="100%" viewBox={`0 0 ${box.width} ${box.height}`}>
      {DRAWINGS[key]?.art}
    </Svg>
  );
});

/** The same item centred in a shop card. */
export const ItemThumbnail = memo(function ItemThumbnail({ item }: { item: Item }) {
  const key = item.image_key ?? item.id;
  const image = ITEM_THUMBNAILS[key] ?? ITEM_IMAGES[key];
  if (image) return <Image source={image} resizeMode="contain" style={{ width: "100%", height: "100%" }} />;
  const drawing = DRAWINGS[key];
  if (!drawing) return null;
  return (
    <Svg width="100%" height="100%" viewBox={drawing.thumb}>
      {drawing.art}
    </Svg>
  );
});
