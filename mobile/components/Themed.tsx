import type { ComponentProps } from 'react';
import { StyleSheet, Text as DefaultText, View as DefaultView } from 'react-native';

import { C, fontFor, isDark } from '@/src/theme';

type ThemeProps = {
  lightColor?: string;
  darkColor?: string;
};

export type TextProps = ThemeProps & ComponentProps<typeof DefaultText>;
export type ViewProps = ThemeProps & ComponentProps<typeof DefaultView>;

export function Text(props: TextProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  const color = (isDark ? darkColor : lightColor) ?? C.ink;

  const { fontWeight, fontFamily } = StyleSheet.flatten(style) ?? {};

  // The weight is part of the font file, so it is reset to avoid the phone making the text bold a second time.
  return <DefaultText style={[{ color }, style, { fontFamily: fontFamily ?? fontFor(fontWeight), fontWeight: 'normal' }]} {...otherProps} />;
}

export function View(props: ViewProps) {
  const { style, lightColor, darkColor, ...otherProps } = props;
  // See-through unless a colour is given: the navigator paints the screen background, and views inside cards keep the card's colour.
  const backgroundColor = isDark ? darkColor : lightColor;

  return <DefaultView style={[{ backgroundColor }, style]} {...otherProps} />;
}
