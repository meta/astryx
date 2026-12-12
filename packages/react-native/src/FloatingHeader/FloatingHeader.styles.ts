// Copyright (c) Meta Platforms, Inc. and affiliates.

// FloatingHeader styles (nav chrome, LIBRARY ADDITION). Every part is absolutely placed in the header's own space
// (internal/layout) and moved by transforms on the native driver. A control's face: a 44 pt circle on the platform's
// chrome glass (GlassSurface: tinted with the surface at 0.6; solid with an edge under Reduce Transparency, Increase
// Contrast or an opaque app), or for a controls-row
// button at rest a 36 pt `backgroundMuted` circle that turns to glass as it rises; on (`isSelected`) it is
// `backgroundBlue` with the `textBlue` glyph. The search field at rest is a `backgroundMuted` capsule with the secondary
// placeholder. The title is heading 1 (the large title) at rest and heading 4 (the bar's title) collapsed, inside a
// glass pill `PILL_PADDING` wide on each side.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {textStyle, typeSize} from '../theme/typography';
import {TARGET} from './internal/layout';

export const useFloatingHeaderStyles = createStyles(a => {
  const c = a.tokens.color;
  const {space} = a.tokens;
  return {
    root: {alignSelf: 'stretch'} satisfies ViewStyle,
    screen: {
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
    } satisfies ViewStyle,
    part: {position: 'absolute', left: 0, top: 0} satisfies ViewStyle,
    leading: {height: TARGET, justifyContent: 'center'} satisfies ViewStyle,
    /** A menu button's own trigger draws no glyph (the face does): an empty box the glyph's size. */
    bareGlyph: {width: 20, height: 20} satisfies ViewStyle,
    /** The title shrinks about its leading edge (the right edge in right-to-left). */
    fromStart: {transformOrigin: 'left center'} satisfies ViewStyle,
    fromEnd: {transformOrigin: 'right center'} satisfies ViewStyle,
    target: {
      position: 'absolute',
      left: 0,
      top: 0,
      width: TARGET,
      height: TARGET,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    face: {
      width: TARGET,
      height: TARGET,
      borderRadius: TARGET / 2,
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** The collapsed title's pill face: as tall as a circle, as wide as the shrunk title plus its padding. */
    pillFace: {height: TARGET, borderRadius: TARGET / 2} satisfies ViewStyle,
    layer: {
      position: 'absolute',
      top: 0,
      left: 0,
      right: 0,
      bottom: 0,
      borderRadius: TARGET / 2,
    } satisfies ViewStyle,
    muted: {backgroundColor: c.backgroundMuted} satisfies ViewStyle,
    selected: {backgroundColor: c.backgroundBlue} satisfies ViewStyle,
    /** The reference app's filter count: a 16 pt blue capsule at the target's top trailing corner. */
    countCapsule: {
      position: 'absolute',
      minWidth: 16,
      height: 16,
      borderRadius: 8,
      paddingHorizontal: 4,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.textBlue,
    } satisfies ViewStyle,
    /** 2 pt inside the 44 pt target's corner (in the header). */
    countInside: {top: 2, end: 2} satisfies ViewStyle,
    /** 2 pt over the corner (a plain bar button's). */
    countOutside: {top: -2, end: -2} satisfies ViewStyle,
    /** 10 pt bold digits in the surface colour, tabular. */
    countDigits: {
      ...textStyle(a, 'supporting'),
      fontSize: typeSize(a, a.tokens.font.size.xs),
      lineHeight: undefined,
      ...fontWeights(a).body.bold,
      fontVariant: ['tabular-nums'],
      color: c.backgroundSurface,
    } satisfies TextStyle,
    title: {
      ...textStyle(a, {heading: 1}),
      color: c.textPrimary,
    } satisfies TextStyle,
    titleBar: {...textStyle(a, {heading: 4})} satisfies TextStyle,
    field: {
      position: 'absolute',
      left: 0,
      top: 0,
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      paddingHorizontal: space.s3,
      overflow: 'hidden',
    } satisfies ViewStyle,
    placeholder: {
      ...textStyle(a, 'body'),
      color: c.textSecondary,
      flexShrink: 1,
    } satisfies TextStyle,
    /** An editable search field's slot: the field centred on the controls row. */
    fieldSlot: {justifyContent: 'center'} satisfies ViewStyle,
    /** Content props: the field's own glyph at its leading end. */
    fieldGlyph: {
      alignItems: 'center',
      justifyContent: 'center',
    } satisfies ViewStyle,
    /** Content props: the merged trailing capsule and a words button's glass (44 pt tall). */
    capsule: {height: TARGET, borderRadius: TARGET / 2} satisfies ViewStyle,
    wordsTarget: {
      height: TARGET,
      paddingHorizontal: space.s3,
      alignItems: 'center',
      justifyContent: 'center',
      borderRadius: TARGET / 2,
    } satisfies ViewStyle,
    words: {
      ...textStyle(a, 'label'),
      ...fontWeights(a).body.medium,
      color: c.textPrimary,
    } satisfies TextStyle,
    wordsProminent: {color: c.onAccent} satisfies TextStyle,
    /** The starter's placeholder line: the room left of the field, so its words shrink to fit it. */
    placeholderBox: {flexShrink: 1, minWidth: 0} satisfies ViewStyle,
  };
});
