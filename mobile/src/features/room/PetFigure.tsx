import { memo, useEffect, type ReactNode } from "react";
import { Image, View } from "react-native";
import Animated, { cancelAnimation, Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from "react-native-reanimated";
import Svg, { Circle, Ellipse, G, Path } from "react-native-svg";

import { PET_ART } from "./art";
import { PET_BOX } from "./logic";
import { hexOf, type Look, type ShapeKey } from "./look";
import { DETAIL, OUTLINE, P, scallop } from "./palette";

const VIEW_BOX = `0 0 ${PET_BOX.width} ${PET_BOX.height}`;
const DARK_FUR = ["black", "chocolate"];

type Colors = { fur: string; patch: string; line: string };

/** The virtual pet, resting with its head up. `size` is its width. Only an animated pet blinks and wags. */
export const PetFigure = memo(function PetFigure({ look, size, animated = false }: { look: Look; size: number; animated?: boolean }) {
  const shape = look.shape as ShapeKey;
  const fur = hexOf(look.color) ?? "#e2b265";
  const markings = hexOf(look.markings); // null = no markings
  const box = { width: size, height: (size * PET_BOX.height) / PET_BOX.width };
  const layer = { position: "absolute", ...box } as const;

  const image = PET_ART[shape];
  if (image) {
    return (
      <View style={box}>
        <Image source={image.body} resizeMode="contain" style={[layer, { tintColor: fur }]} />
        {image.markings && markings ? <Image source={image.markings} resizeMode="contain" style={[layer, { tintColor: markings }]} /> : null}
        <Image source={image.lines} resizeMode="contain" style={layer} />
      </View>
    );
  }

  const pet = PETS[shape] ?? PETS.furball;
  const dark = DARK_FUR.includes(look.color);
  const colors: Colors = { fur, patch: markings ?? fur, line: dark ? "#8d7a70" : P.soft };
  const tail = pet.tail(colors);
  const body = pet.body(colors);
  // Dark eyes would disappear on dark fur, so there they get a light rim.
  const eyes = { x: pet.eyes.x, y: pet.eyes.y, rim: dark ? "#f3e4cf" : null };

  if (!animated) {
    return (
      <Svg {...box} viewBox={VIEW_BOX}>
        {tail}
        {body}
        <OpenEyes {...eyes} />
      </Svg>
    );
  }
  return (
    <View style={box}>
      <Wag layer={layer} base={pet.tailBase} scale={size / PET_BOX.width} angle={pet.wag.angle} duration={pet.wag.duration}>
        <Svg {...box} viewBox={VIEW_BOX}>
          {tail}
        </Svg>
      </Wag>
      <Svg {...box} viewBox={VIEW_BOX} style={layer}>
        {body}
      </Svg>
      <Blink
        layer={layer}
        open={
          <Svg {...box} viewBox={VIEW_BOX}>
            <OpenEyes {...eyes} />
          </Svg>
        }
        closed={
          <Svg {...box} viewBox={VIEW_BOX}>
            <ClosedEyes {...eyes} />
          </Svg>
        }
      />
    </View>
  );
});

// ---------- Idle animations: only whole layers move, on the UI thread ----------

type Layer = { position: "absolute"; width: number; height: number };

/** Swings the tail around its base. The body is drawn over the base, so the tail never comes loose. */
function Wag({ layer, base, scale, angle, duration, children }: { layer: Layer; base: { x: number; y: number }; scale: number; angle: number; duration: number; children: ReactNode }) {
  const still = useReducedMotion();
  const swing = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    const ease = { duration, easing: Easing.inOut(Easing.sin) };
    swing.set(withSequence(withTiming(-1, ease), withRepeat(withTiming(1, ease), -1, true)));
    return () => cancelAnimation(swing);
  }, [still, duration, swing]);
  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${swing.get() * angle}deg` }] }));
  return <Animated.View style={[layer, { transformOrigin: [base.x * scale, base.y * scale, 0] }, style]}>{children}</Animated.View>;
}

export const BLINK_MS = { min: 3000, max: 5000, shut: 130 };
export const nextBlink = (random = Math.random()): number => BLINK_MS.min + random * (BLINK_MS.max - BLINK_MS.min);

function Blink({ layer, open, closed }: { layer: Layer; open: ReactNode; closed: ReactNode }) {
  const still = useReducedMotion();
  const shut = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      timer = setTimeout(() => {
        shut.set(withSequence(withTiming(1, { duration: 40 }), withDelay(BLINK_MS.shut, withTiming(0, { duration: 60 }))));
        wait();
      }, nextBlink());
    };
    wait();
    return () => {
      clearTimeout(timer);
      cancelAnimation(shut);
      shut.set(0);
    };
  }, [still, shut]);
  const openStyle = useAnimatedStyle(() => ({ opacity: 1 - shut.get() }));
  const closedStyle = useAnimatedStyle(() => ({ opacity: shut.get() }));
  return (
    <>
      <Animated.View style={[layer, openStyle]}>{open}</Animated.View>
      <Animated.View style={[layer, closedStyle]}>{closed}</Animated.View>
    </>
  );
}

// ---------- Drawings: 420 x 380, paws at y 350, facing left like the couch picture's soft round pets ----------

type Eyes = { x: readonly [number, number]; y: number; rim: string | null };

const OpenEyes = ({ x, y, rim }: Eyes) => (
  <G>
    {x.map((cx) => (
      <G key={cx}>
        {rim ? <Circle cx={cx} cy={y} r={13} fill={rim} /> : null}
        <Ellipse cx={cx} cy={y} rx={8.5} ry={9.5} fill="#4b3029" />
        <Circle cx={cx + 3} cy={y - 4} r={2.6} fill="#fff" />
      </G>
    ))}
  </G>
);

const ClosedEyes = ({ x, y, rim }: Eyes) => (
  <Path d={x.map((cx) => `M${cx - 11} ${y - 1} q11 10 22 0`).join(" ")} fill="none" stroke={rim ?? "#4b3029"} strokeWidth={6} strokeLinecap="round" />
);

/** Nose, mouth and blush around the middle of the face. */
const Face = ({ x, y, cat = false }: { x: number; y: number; cat?: boolean }) => (
  <G>
    <Ellipse cx={x - 54} cy={y + 17} rx={13} ry={8} fill="#ef9d8c" opacity={0.4} />
    <Ellipse cx={x + 54} cy={y + 17} rx={13} ry={8} fill="#ef9d8c" opacity={0.4} />
    {cat ? <Path d={`M${x - 7} ${y + 1} h14 l-7 8 Z`} fill="#cf7f78" stroke="#cf7f78" strokeWidth={4} strokeLinejoin="round" /> : <Ellipse cx={x} cy={y + 4} rx={11} ry={7.5} fill="#4b3029" />}
    <Path d={`M${x - 14} ${y + 17} q7 8 14 0 q7 8 14 0`} fill="none" stroke={P.ink} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
  </G>
);

const Whiskers = ({ x, y }: { x: number; y: number }) => (
  <Path d={`M${x - 84} ${y + 2} l-34 -7 M${x - 84} ${y + 18} l-34 5 M${x + 84} ${y + 2} l34 -7 M${x + 84} ${y + 18} l34 5`} fill="none" stroke={P.ink} strokeWidth={4} strokeLinecap="round" />
);

/** Lying body with a chest patch, one back foot and two front legs stretched forward. */
const Body = ({ fur, patch, line }: Colors) => (
  <G>
    <Path d="M124 346 C104 276 124 214 194 206 C264 196 344 212 372 266 C390 304 380 346 346 348 Z" fill={fur} {...OUTLINE} />
    <Path d="M252 330 C240 280 284 246 334 262" {...DETAIL} stroke={line} />
    <Path d="M136 330 C122 284 138 240 166 224 C196 236 206 284 194 322 Z" fill={patch} />
    <Path d="M262 351 C236 351 236 319 264 319 H322 C346 322 346 351 322 351 Z" fill={patch} {...OUTLINE} />
    <Path d="M182 290 H92 C62 290 62 326 92 326 H190" fill={patch} {...OUTLINE} />
    <Path d="M202 313 C164 306 112 313 74 315 C42 318 42 351 74 351 H202 C228 348 226 318 202 313 Z" fill={patch} {...OUTLINE} />
    <Path d="M66 342 V332 M82 343 V333 M256 342 V334 M272 343 V335" {...DETAIL} stroke={line} strokeWidth={5} />
  </G>
);

const Head = ({ color }: { color: string }) => <Path d="M150 46 C222 44 264 88 264 146 C264 206 216 234 150 234 C84 234 36 206 36 146 C36 88 78 44 150 46 Z" fill={color} {...OUTLINE} />;

type Pet = {
  tail: (c: Colors) => ReactNode;
  /** The point the tail turns around. Must be under the body. */
  tailBase: { x: number; y: number };
  wag: { angle: number; duration: number };
  body: (c: Colors) => ReactNode;
  eyes: { x: readonly [number, number]; y: number };
};

const DOG_WAG = { angle: 9, duration: 420 };
const CAT_SWAY = { angle: 6, duration: 1500 };
const EYES = { x: [98, 180], y: 158 } as const;

const PETS: Record<ShapeKey, Pet> = {
  "dog-floppy": {
    tail: ({ fur, patch }) => (
      <G>
        <Path d="M330 286 C384 274 412 236 404 192 C398 168 370 172 370 194 C370 220 350 236 320 242 Z" fill={fur} {...OUTLINE} />
        <Path d="M400 212 C402 180 374 176 374 198 Q376 212 400 212 Z" fill={patch} />
      </G>
    ),
    tailBase: { x: 336, y: 268 },
    wag: DOG_WAG,
    eyes: EYES,
    body: (c) => (
      <G>
        <Body {...c} />
        <Head color={c.fur} />
        <Ellipse cx={139} cy={184} rx={46} ry={32} fill={c.patch} />
        <Path d="M96 54 C40 46 12 104 20 166 C26 204 62 204 68 170 C74 132 78 92 96 54 Z" fill={c.patch} {...OUTLINE} />
        <Path d="M204 54 C260 46 290 104 282 166 C276 204 240 204 234 170 C228 132 222 92 204 54 Z" fill={c.patch} {...OUTLINE} />
        <Face x={139} y={166} />
      </G>
    ),
  },
  "dog-pointy": {
    tail: ({ fur, patch }) => (
      <G>
        <Path d="M326 290 C396 296 426 232 398 186 C374 152 326 170 334 206 C340 226 362 224 364 208 C362 236 342 246 316 246 Z" fill={fur} {...OUTLINE} />
        <Path d="M388 184 C368 160 334 174 340 204 C346 218 358 216 361 200 C366 188 376 184 388 184 Z" fill={patch} />
      </G>
    ),
    tailBase: { x: 334, y: 272 },
    wag: DOG_WAG,
    eyes: EYES,
    body: (c) => (
      <G>
        <Body {...c} />
        <Path d="M48 104 L50 20 Q54 6 68 14 L128 62 Z M252 104 L250 20 Q246 6 232 14 L172 62 Z" fill={c.fur} {...OUTLINE} />
        <Path d="M64 78 L66 34 L98 60 Z M236 78 L234 34 L202 60 Z" fill="#eda596" />
        <Head color={c.fur} />
        <Path d="M42 166 C56 126 104 122 139 154 C174 122 232 126 258 166 C250 212 204 230 150 230 C96 230 50 212 42 166 Z" fill={c.patch} />
        <Path d="M139 66 V96" {...DETAIL} stroke={c.line} />
        <Face x={139} y={166} />
      </G>
    ),
  },
  "dog-fluffy": {
    tail: ({ patch }) => <Path d={scallop(376, 222, 36, 38, 9)} fill={patch} {...OUTLINE} />,
    tailBase: { x: 340, y: 272 },
    wag: DOG_WAG,
    eyes: EYES,
    body: (c) => (
      <G>
        <Path d={scallop(244, 274, 124, 72, 16)} fill={c.fur} {...OUTLINE} />
        <Path d="M186 296 H92 C62 296 62 328 92 328 H190" fill={c.patch} {...OUTLINE} />
        <Path d="M276 351 C250 351 250 319 278 319 H330 C354 322 354 351 330 351 Z" fill={c.patch} {...OUTLINE} />
        <Path d="M202 313 C164 306 112 313 74 315 C42 318 42 351 74 351 H202 C228 348 226 318 202 313 Z" fill={c.patch} {...OUTLINE} />
        <Path d="M66 342 V332 M82 343 V333 M270 342 V334 M286 343 V335" {...DETAIL} stroke={c.line} strokeWidth={5} />
        <Path d={scallop(150, 140, 98, 82, 14, 0.5)} fill={c.fur} {...OUTLINE} />
        <Path d={scallop(48, 146, 26, 42, 8)} fill={c.patch} {...OUTLINE} />
        <Path d={scallop(250, 146, 26, 42, 8)} fill={c.patch} {...OUTLINE} />
        <Path d={scallop(142, 66, 40, 22, 8)} fill={c.patch} {...OUTLINE} />
        <Ellipse cx={139} cy={184} rx={46} ry={30} fill={c.patch} />
        <Face x={139} y={166} />
      </G>
    ),
  },
  "dog-short": {
    tail: ({ patch }) => <Path d={scallop(384, 262, 22, 22, 7)} fill={patch} {...OUTLINE} />,
    tailBase: { x: 352, y: 284 },
    wag: { angle: 12, duration: 300 },
    eyes: EYES,
    body: (c) => (
      <G>
        <Path d="M124 346 C104 286 130 236 200 230 C270 224 352 232 376 280 C392 312 382 348 350 350 Z" fill={c.fur} {...OUTLINE} />
        <Path d="M278 334 C268 296 300 268 340 280" {...DETAIL} stroke={c.line} />
        <Path d="M138 330 C124 292 142 252 170 232 C200 246 214 288 202 324 Z" fill={c.patch} />
        <Path d="M294 351 C268 351 268 323 296 323 H336 C360 326 360 351 336 351 Z" fill={c.patch} {...OUTLINE} />
        <Path d="M192 298 H122 C94 298 94 328 122 328 H200" fill={c.patch} {...OUTLINE} />
        <Path d="M208 317 C178 312 140 317 104 319 C74 322 74 351 104 351 H208 C232 348 230 322 208 317 Z" fill={c.patch} {...OUTLINE} />
        <Path d="M96 342 V333 M112 343 V334 M288 342 V335 M304 343 V336" {...DETAIL} stroke={c.line} strokeWidth={5} />
        <Path d="M44 112 L30 18 Q32 2 48 8 L126 62 Z M256 112 L270 18 Q268 2 252 8 L174 62 Z" fill={c.fur} {...OUTLINE} />
        <Path d="M60 84 L50 32 L94 62 Z M240 84 L250 32 L206 62 Z" fill="#eda596" />
        <Head color={c.fur} />
        <Path d="M139 52 C132 104 122 132 88 172 C80 210 108 230 139 230 C170 230 198 210 190 172 C156 132 148 104 139 52 Z" fill={c.patch} />
        <Face x={139} y={166} />
      </G>
    ),
  },
  "cat-short": {
    tail: ({ fur, patch }) => (
      <G>
        <Path d="M326 306 C396 314 398 250 374 222 C354 196 360 164 384 156" fill="none" {...OUTLINE} strokeWidth={38} />
        <Path d="M326 306 C396 314 398 250 374 222 C354 196 360 164 384 156" fill="none" stroke={fur} strokeWidth={23} strokeLinecap="round" />
        <Path d="M365 184 Q368 162 384 156" fill="none" stroke={patch} strokeWidth={23} strokeLinecap="round" />
      </G>
    ),
    tailBase: { x: 340, y: 306 },
    wag: CAT_SWAY,
    eyes: EYES,
    body: (c) => (
      <G>
        <Body {...c} />
        <Path d="M40 122 L42 34 Q46 20 60 28 L122 62 Z M260 122 L258 34 Q254 20 240 28 L178 62 Z" fill={c.fur} {...OUTLINE} />
        <Path d="M56 90 L58 48 L92 64 Z M244 90 L242 48 L208 64 Z" fill="#eda596" />
        <Head color={c.fur} />
        <Path d="M139 58 V88 M114 62 V80 M164 62 V80" {...DETAIL} stroke={c.line} strokeWidth={7} />
        <Ellipse cx={139} cy={188} rx={42} ry={26} fill={c.patch} />
        <Face x={139} y={168} cat />
        <Whiskers x={139} y={174} />
      </G>
    ),
  },
  "cat-long": {
    tail: ({ fur, patch }) => (
      <G>
        <Path d="M322 330 C404 342 428 270 408 214 C402 180 384 156 360 148 C362 172 346 184 340 206 C334 232 344 246 318 262 Z" fill={fur} {...OUTLINE} />
        <Path d="M404 212 C398 184 384 164 364 154 C364 174 350 186 345 204 Q374 194 404 212 Z" fill={patch} />
      </G>
    ),
    tailBase: { x: 336, y: 300 },
    wag: CAT_SWAY,
    eyes: EYES,
    body: (c) => (
      <G>
        <Body {...c} />
        <Path d={scallop(156, 232, 56, 36, 9)} fill={c.patch} {...OUTLINE} />
        <Path d="M40 122 L42 34 Q46 20 60 28 L122 62 Z M260 122 L258 34 Q254 20 240 28 L178 62 Z" fill={c.fur} {...OUTLINE} />
        <Path d="M56 90 L58 48 L92 64 Z M244 90 L242 48 L208 64 Z" fill="#eda596" />
        <Path d="M150 46 C222 44 262 84 262 138 L280 158 L260 170 L268 192 L242 196 C222 226 190 234 150 234 C110 234 78 226 58 196 L32 192 L40 170 L20 158 L38 138 C38 84 78 44 150 46 Z" fill={c.fur} {...OUTLINE} />
        <Path d="M139 58 V88 M114 62 V80 M164 62 V80" {...DETAIL} stroke={c.line} strokeWidth={7} />
        <Ellipse cx={139} cy={188} rx={42} ry={26} fill={c.patch} />
        <Face x={139} y={168} cat />
        <Whiskers x={139} y={174} />
      </G>
    ),
  },
  furball: {
    tail: ({ patch }) => <Path d={scallop(338, 280, 26, 24, 7)} fill={patch} {...OUTLINE} />,
    tailBase: { x: 318, y: 290 },
    wag: { angle: 8, duration: 700 },
    eyes: { x: [146, 236], y: 214 },
    body: (c) => (
      <G>
        <Path d={scallop(202, 224, 124, 112, 16)} fill={c.fur} {...OUTLINE} />
        <Ellipse cx={191} cy={278} rx={74} ry={50} fill={c.patch} />
        <Path d="M124 351 C98 351 98 321 126 321 H156 C182 324 182 351 156 351 Z M242 351 C216 351 216 321 244 321 H274 C300 324 300 351 274 351 Z" fill={c.patch} {...OUTLINE} />
        <Face x={191} y={224} />
      </G>
    ),
  },
};
