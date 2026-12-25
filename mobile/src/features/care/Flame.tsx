// The flame is Google's animated fire emoji (Noto Emoji), CC BY 4.0. The credit is shown in Settings.
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { AccessibilityInfo, Image } from "react-native";

const MOVING = require("@/assets/streak/fire.gif");
const STILL = require("@/assets/streak/fire.png");
const BURN_MS = 3000;

/** A fire that burns for a few seconds each time its page is opened, then stands still. */
export function Flame({ size = 36 }: { size?: number }) {
  const [run, setRun] = useState(0); // a new number starts the animation from its first frame
  const [burning, setBurning] = useState(false);

  useFocusEffect(
    useCallback(() => {
      let left = false;
      let stop: ReturnType<typeof setTimeout> | undefined;
      // Someone who has asked their phone for less motion gets the still picture.
      AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
        if (left || reduce) return;
        setRun((n) => n + 1);
        setBurning(true);
        stop = setTimeout(() => setBurning(false), BURN_MS);
      });
      return () => {
        left = true;
        clearTimeout(stop);
        setBurning(false);
      };
    }, []),
  );

  return <Image key={burning ? run : "still"} source={burning ? MOVING : STILL} fadeDuration={0} style={{ width: size, height: size }} />;
}
