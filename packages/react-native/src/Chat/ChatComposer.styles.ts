// Copyright (c) Meta Platforms, Inc. and affiliates.

// ChatComposer styles (rn-library.md section 4; proposal B §2.2). Core ChatComposer: the body is
// `color.backgroundPopover` with `radius.chat`; inner parts use the concentric radius (chat − padding, never below
// `radius.inner`). Padding `space.s3` (compact `space.s2`) and `space.s2` (compact `space.s1`) between drawer, header,
// input and footer; core has no spacious step, so spacious keeps the balanced values. Elevation `low` is `shadow.low` at
// rest and `shadow.med` while the input has focus; `none` is flat with a `borderEmphasized` hairline that turns
// `accent` with core's inset 2 px `accentMuted` ring while the input has focus. Header/footer actions are slot
// size sm. The status sits detached above or below the body (B07 FieldStatus).
//
// ChatComposerCapsule (library addition, sharing these styles; iOS 26.2 Messages composer study): one row,
// `CHAT_COMPOSER_CAPSULE_HEIGHT` (40 pt) tall at the default text size — Messages' field (y 483–523) — and taller with the text size: the larger of
// 40, the grouped field's box plus `space.s1` above and below, and the sm send circle plus `space.s1_5` above and below.
// A full capsule (`radius.full`) while the body holds that one row; once it grows (more lines, a drawer or a header row)
// a rounded rectangle whose corners keep the one-row radius (half the row), as Messages' field does, so it never
// becomes a pill blob. On iOS each added text line grows it 20 pt, as Messages' (`chatComposerCapsuleLines`: a 20 pt
// line, the first line's box filling the field's one row); Android keeps the body line. The text starts `space.s2` inside the field's own `space.s2` (16 pt from the edge, Messages'
// 68 → 84); the trailing circle keeps the same distance from the end as from the top and bottom (6 pt). Fill,
// elevation and focus are the stacked body's: Android and iOS alike, no glass (a translucent field would need Reduce
// Transparency's solid fallback; this one is opaque at every setting). The leading accessory sits `space.s3` (12 pt,
// Messages') before the capsule, centred on its one row (`capsuleLeading`, `capsuleLeadingGap`); `space.s2` beside the
// stacked body.
// The capsule's flat edge (`elevation="none"`) keeps core's border but takes the container-edge token
// (theme/contrast `separatorColor`): `a.border()` in light — iOS 26.2 Messages draws no outline at rest, its white field
// sits on the bar at about 1.04–1.09:1, and `borderEmphasized` (#d4d4d4 in Neutral, about 1.3:1 against the body) read as a
// dark 1 pt ring around a 40 pt field — and `borderEmphasized` in dark, as before (Messages' dark field keeps a light rim).
// Increase Contrast moves the light edge to `borderEmphasized` (`a.border()`). The stacked body keeps core's
// `borderEmphasized` (`flat`).
import {isIOS} from '../platform/constants';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import {separatorColor} from '../theme/contrast';
import {scaledLineHeight} from '../theme/typography';
import type {Astryx} from '../theme/useAstryx';

export const CHAT_COMPOSER_ACTION_SLOT = 'sm' as const;
/** Core `elevationStyles.none` focus ring: `inset 0 0 0 2px var(--color-accent-muted)` (2 px, a literal). */
export const CHAT_COMPOSER_FOCUS_RING_WIDTH = 2;
/** The capsule's one-row height at the default text size (Messages' field, iOS 26.2: 40 pt). */
export const CHAT_COMPOSER_CAPSULE_HEIGHT = 40;
/** The capsule's default send button size (a 28 pt circle at the default text size, inside the 40 pt row). */
export const CHAT_COMPOSER_CAPSULE_SEND_SIZE = 'sm' as const;
/**
 * iOS: the capsule's text line at the default text size. iOS 26.2 Messages sets its 17 pt text on a ~20.3 pt line and
 * its field grows 20 pt per added line; the body token's line (24 pt at 16 pt) grew the capsule 24 pt per line. Grown with the text size.
 */
export const CHAT_COMPOSER_CAPSULE_IOS_LINE = 20;

/**
 * ChatComposerCapsule's input lines on iOS (null elsewhere: Android keeps Material's body line, as does the stacked
 * ChatComposer): `line`, each text line (Messages' 20 pt at the default text size, scaled with Dynamic Type); `first`,
 * the first line's box: the body line, or the grouped field's element height less its `space.s1` above and below when
 * that is taller (24 pt in a 32 pt field: the 40 pt row; 28 pt in iOS's 36 pt field: the 44 pt row), so the one row is
 * exactly the field and the text stays centred in it; and `inset`, the padding above and below the text in that box.
 * Each added line then grows the field by `line` alone.
 */
export function chatComposerCapsuleLines(
  a: Astryx,
  element: number = a.tokens.size.elementMd,
): {line: number; inset: number; first: number} | null {
  if (!isIOS()) return null;
  const body = scaledLineHeight(a, 'body');
  const first = Math.max(body, element - 2 * a.tokens.space.s1);
  const line = Math.min(first, a.scaled(CHAT_COMPOSER_CAPSULE_IOS_LINE));
  return {line, inset: (first - line) / 2, first};
}

export const useChatComposerStyles = createStyles(a => {
  const {space, radius, color, size, shadow} = a.tokens;
  const inner = (pad: number) => ({
    borderRadius: Math.max(radius.inner, radius.chat - pad),
  });
  // Capsule metrics (see the file comment): the grouped field's box at each density (its min height, or one body line
  // plus its `space.s1` block padding), the sm circle, and the one-row height.
  const line = scaledLineHeight(a, 'body');
  const fieldBox = (element: number) =>
    Math.max(a.scaled(element), line + 2 * space.s1);
  const sendCircle = a.scaled(size.elementSm);
  const capsuleRow = (box: number) =>
    Math.max(
      CHAT_COMPOSER_CAPSULE_HEIGHT,
      box + 2 * space.s1,
      sendCircle + 2 * space.s1_5,
    );
  const capsule = (box: number, border: number) => {
    const row = capsuleRow(box);
    return {
      row: {
        minHeight: row - 2 * border,
        paddingVertical: (row - box) / 2 - border,
        paddingStart: space.s2 - border,
        paddingEnd: (row - sendCircle) / 2 - border,
      },
      slot: {height: box},
      leading: {height: row},
      /** Grown past one row: a rounded rectangle with the one-row radius. */
      expanded: {borderRadius: row / 2},
    };
  };
  const smBox = fieldBox(size.elementSm);
  const mdBox = fieldBox(size.elementMd);
  return {
    root: {gap: space.s1_5, alignSelf: 'stretch'},
    body: {
      backgroundColor: color.backgroundPopover,
      borderRadius: radius.chat,
      alignSelf: 'stretch',
    },
    pad: {
      compact: {padding: space.s2, gap: space.s1},
      balanced: {padding: space.s3, gap: space.s2},
      spacious: {padding: space.s3, gap: space.s2},
    },
    innerRadius: {
      compact: inner(space.s2),
      balanced: inner(space.s3),
      spacious: inner(space.s3),
    },
    low: shadowStyle(shadow.low),
    med: shadowStyle(shadow.med),
    flat: {borderWidth: size.borderWidth, borderColor: color.borderEmphasized},
    /** ChatComposerCapsule's flat edge: the container-edge token (see the file comment), never a dark ring in light. */
    capsuleFlatEdge: {
      borderWidth: size.borderWidth,
      borderColor: separatorColor(a),
    },
    /** Core `elevationStyles.none` pads `calc(padding − border width)`, so the content stays where the shadowed body puts it. */
    flatPad: {
      compact: {padding: space.s2 - size.borderWidth},
      balanced: {padding: space.s3 - size.borderWidth},
      spacious: {padding: space.s3 - size.borderWidth},
    },
    flatFocused: {
      borderColor: color.accent,
      ...shadowStyle([
        {
          offsetX: 0,
          offsetY: 0,
          blurRadius: 0,
          spreadDistance: CHAT_COMPOSER_FOCUS_RING_WIDTH,
          color: color.accentMuted,
          inset: true,
        },
      ]),
    },
    disabled: {backgroundColor: color.backgroundMuted},
    row: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    actions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flexShrink: 0,
    },
    start: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flex: 1,
      minWidth: 0,
    },
    context: {flexShrink: 1, alignItems: 'flex-end'},
    input: {flexDirection: 'row', alignSelf: 'stretch'},
    /** ChatComposerCapsule: metrics per density (compact groups the field at sm) and per edge (elevation none draws a border). */
    capsule: {
      compact: capsule(smBox, 0),
      balanced: capsule(mdBox, 0),
      spacious: capsule(mdBox, 0),
    },
    capsuleFlat: {
      compact: capsule(smBox, size.borderWidth),
      balanced: capsule(mdBox, size.borderWidth),
      spacious: capsule(mdBox, size.borderWidth),
    },
    capsuleBody: {
      backgroundColor: color.backgroundPopover,
      alignSelf: 'stretch',
      flexShrink: 1,
      flexGrow: 1,
      minWidth: 0,
    },
    capsuleOneRow: {borderRadius: radius.full},
    capsuleRow: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: space.s1,
      alignSelf: 'stretch',
    },
    capsuleInput: {flexDirection: 'row', flex: 1, minWidth: 0},
    capsuleSlot: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s1,
      flexShrink: 0,
    },
    capsuleTop: {
      paddingHorizontal: space.s3,
      paddingTop: space.s2,
      gap: space.s2,
    },
    capsuleFrame: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      gap: space.s2,
      alignSelf: 'stretch',
    },
    capsuleLeading: {
      justifyContent: 'center',
      alignItems: 'center',
      flexShrink: 0,
    },
    /** ChatComposerCapsule: the + sits `space.s3` (12 pt) before the field, as Messages' does (16–56 → 68). */
    capsuleLeadingGap: {gap: space.s3},
    stackedBody: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    /** The leading accessory beside the stacked body: on its footer row's line (the body's padding below it). */
    stackedLeading: {
      compact: {
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
        marginBottom: space.s2,
      },
      balanced: {
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
        marginBottom: space.s3,
      },
      spacious: {
        justifyContent: 'center',
        alignItems: 'center',
        flexShrink: 0,
        marginBottom: space.s3,
      },
    },
  };
});
