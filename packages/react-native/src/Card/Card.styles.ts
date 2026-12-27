// Copyright (c) Meta Platforms, Inc. and affiliates.

// Card styles (rn-library.md section 4; proposal B §2.2). The only Card-family file with visual values; ClickableCard
// and SelectableCard read this table through Card/internal/surface.tsx. Frame: `radius.container` (core
// `--_card-radius`), clipped content (core: a card clips what cannot wrap). Variants: `default` =
// `color.backgroundCard` with the theme border width in `a.border()` (core `withBorder`, drawn on the default variant
// only; the border sits inside the padding, so Card/internal/surface.tsx subtracts its width from each padded side),
// `muted` = `color.backgroundMuted`, the named colours = `color.background<Name>` (no border, as core), `transparent`
// paints nothing. Elevation = `shadow.low|med|high` (core's shadow scale).
// Selection ring (SelectableCard, core `--_card-ring`): an inset ring two border widths wide in `color.accent` for the
// neutral variants and in each named variant's own `color.border<Name>` (core: "the built-in variants each ring in
// their own border token"), composed with the elevation shadow so a selected card keeps its shadow; the card's own
// border turns the ring colour too (core SelectableCard `selected*` borderColor; drawn only where a border is, the
// default variant).
import type {BoxShadowValue, ColorValue, ViewStyle} from 'react-native';
import {shadowStyle} from '../platform/shadowStyle';
import {createStyles} from '../styles/createStyles';
import type {SpaceStep} from '../Stack/Stack.styles';
import type {CardCoreProps} from './Card.contract';

export type CardVariant = NonNullable<CardCoreProps['variant']>;
export type CardElevation = NonNullable<CardCoreProps['elevation']>;

/**
 * core: "Omit it and the card takes the theme's card padding (spacing step 4 with no theme)". The RN token set has no
 * card-padding token (listed in Card's gaps), so every theme gets step 4.
 */
export const CARD_DEFAULT_PADDING: SpaceStep = 4;

export const useCardStyles = createStyles(a => {
  const c = a.tokens.color;
  const ringWidth = a.tokens.size.borderWidth * 2;
  const ring = (color: ColorValue): BoxShadowValue => ({
    offsetX: 0,
    offsetY: 0,
    blurRadius: 0,
    spreadDistance: ringWidth,
    color,
    inset: true,
  });
  return {
    frame: {
      borderRadius: a.tokens.radius.container,
      overflow: 'hidden',
      flexShrink: 1,
      minWidth: 0,
    },
    // Inside a Carousel item (internal/rowItemFill): the card grows to the item's height, the row's tallest.
    fillItem: {flexGrow: 1},
    variant: {
      default: {
        backgroundColor: c.backgroundCard,
        borderWidth: a.tokens.size.borderWidth,
        borderColor: a.border(),
      },
      transparent: {},
      muted: {backgroundColor: c.backgroundMuted},
      blue: {backgroundColor: c.backgroundBlue},
      cyan: {backgroundColor: c.backgroundCyan},
      gray: {backgroundColor: c.backgroundGray},
      green: {backgroundColor: c.backgroundGreen},
      orange: {backgroundColor: c.backgroundOrange},
      pink: {backgroundColor: c.backgroundPink},
      purple: {backgroundColor: c.backgroundPurple},
      red: {backgroundColor: c.backgroundRed},
      teal: {backgroundColor: c.backgroundTeal},
      yellow: {backgroundColor: c.backgroundYellow},
      // LIBRARY ADDITION: background roles, bordered like default (Card.additions.ts libraryValues).
      body: {
        backgroundColor: c.backgroundBody,
        borderWidth: a.tokens.size.borderWidth,
        borderColor: a.border(),
      },
      surface: {
        backgroundColor: c.backgroundSurface,
        borderWidth: a.tokens.size.borderWidth,
        borderColor: a.border(),
      },
    } satisfies Record<CardVariant, ViewStyle>,
    /** Resting shadow layers per elevation step (named `shadow`: the source rules reserve `elevation` for strings). */
    shadow: {
      none: shadowStyle([]),
      low: shadowStyle(a.tokens.shadow.low),
      med: shadowStyle(a.tokens.shadow.med),
      high: shadowStyle(a.tokens.shadow.high),
    } satisfies Record<CardElevation, ViewStyle>,
    /** SelectableCard: the selected ring and the shadow composed into one `boxShadow` list per elevation step. */
    selectedShadow: Object.fromEntries(
      (
        [
          'default',
          'transparent',
          'muted',
          'blue',
          'cyan',
          'gray',
          'green',
          'orange',
          'pink',
          'purple',
          'red',
          'teal',
          'yellow',
          'body',
          'surface',
        ] as const
      ).map(variant => {
        const color = {
          default: c.accent,
          transparent: c.accent,
          muted: c.accent,
          body: c.accent,
          surface: c.accent,
          blue: c.borderBlue,
          cyan: c.borderCyan,
          gray: c.borderGray,
          green: c.borderGreen,
          orange: c.borderOrange,
          pink: c.borderPink,
          purple: c.borderPurple,
          red: c.borderRed,
          teal: c.borderTeal,
          yellow: c.borderYellow,
        }[variant];
        return [
          variant,
          {
            none: {...shadowStyle([ring(color)]), borderColor: color},
            low: {
              ...shadowStyle([...a.tokens.shadow.low, ring(color)]),
              borderColor: color,
            },
            med: {
              ...shadowStyle([...a.tokens.shadow.med, ring(color)]),
              borderColor: color,
            },
            high: {
              ...shadowStyle([...a.tokens.shadow.high, ring(color)]),
              borderColor: color,
            },
          } satisfies Record<CardElevation, ViewStyle>,
        ];
      }),
    ) as Record<CardVariant, Record<CardElevation, ViewStyle>>,
    /** Disabled interactive cards: the content's words and icons in the disabled ink (never opacity). */
    disabledInk: {color: c.textDisabled},
    disabledFrame: {borderColor: a.border()},
    /** SelectableCard's check, in the card's top-end corner. */
    check: {
      position: 'absolute',
      top: a.tokens.space.s2,
      end: a.tokens.space.s2,
    },
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
