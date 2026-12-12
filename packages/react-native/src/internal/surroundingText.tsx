// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file src/internal/surroundingText.tsx
 * @input An owner's text colour and text style (Button label, Badge, later Banner, Item, Link …)
 * @output What `color="inherit"` / `type="inherit"` resolve to inside that owner: Text, Heading, Icon, Spinner
 * @position Shared runtime (rn-library.md section 3.2). `SurroundingText` and its value type are on the root API
 *   (src/helpers), so an app's own owner (a custom button) publishes its colour too; the context stays internal. Owners that set a
 *   foreground colour or text style provide it; Text, Heading, Icon and Spinner read it. React Native views do
 *   not inherit text colour or font the way web CSS does, so an owner publishes them here. Outside any owner the
 *   readers fall back to their own theme defaults (`color.textPrimary` / `color.iconPrimary`, the body type).
 *   Written by B03; moved here from src/Text/internal by the wave-2 integrator.
 */
import React from 'react';
import type {TextStyle} from 'react-native';
import type {ColorValue} from '../theme/generated/Tokens';

/** @since 0.1.0 */
export interface SurroundingTextValue {
  /** The owner's foreground colour: what `color="inherit"` draws with. */
  readonly color?: ColorValue;
  /** The owner's text style (size, line height, family, weight): what `type="inherit"` takes. */
  readonly textStyle?: TextStyle;
  /**
   * The app's own limit on how far the text size grows the words inside (React Native's `maxFontSizeMultiplier`): Text
   * inside takes it unless it sets its own, and keeps its line box with the limited font (Android). A nested owner keeps
   * the outer limit unless it sets one. React Native passes a limit on a React Native Text to the Text inside natively,
   * where the library cannot read it, so an app that limits words around a library Text gives it here or on the Text.
   */
  readonly maxFontSizeMultiplier?: number;
}

const NONE: SurroundingTextValue = {};

export const SurroundingTextContext =
  React.createContext<SurroundingTextValue>(NONE);
SurroundingTextContext.displayName = 'AstryxSurroundingTextContext';

/** The nearest owner's text colour and style; empty outside an owner. */
export function useSurroundingText(): SurroundingTextValue {
  return React.useContext(SurroundingTextContext);
}

/**
 * Publishes an owner's foreground colour and text style to the parts drawn inside it: Text, Heading, Icon and Spinner
 * with `color="inherit"` / `type="inherit"` take them. Public on the root API:
 *
 *   <SurroundingText color={tokens.color.onAccent}>
 *     <Icon icon="check" color="inherit" /><Text color="inherit">Saved</Text>
 *   </SurroundingText>
 *
 * @since 0.1.0
 */
export function SurroundingText({
  color,
  textStyle,
  maxFontSizeMultiplier,
  children,
}: SurroundingTextValue & {children: React.ReactNode}): React.JSX.Element {
  const outer = React.useContext(SurroundingTextContext).maxFontSizeMultiplier;
  const limit = maxFontSizeMultiplier ?? outer;
  const value = React.useMemo<SurroundingTextValue>(
    () => ({
      ...(color !== undefined ? {color} : null),
      ...(textStyle !== undefined ? {textStyle} : null),
      ...(limit !== undefined ? {maxFontSizeMultiplier: limit} : null),
    }),
    [color, textStyle, limit],
  );
  return (
    <SurroundingTextContext.Provider value={value}>
      {children}
    </SurroundingTextContext.Provider>
  );
}
