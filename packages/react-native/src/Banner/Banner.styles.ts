// Copyright (c) Meta Platforms, Inc. and affiliates.

// Banner styles (rn-library.md section 4; proposal B §2.2). Per status (core Banner `statusStyles`): the status surface
// is `color.<status>Muted` with `color.on<Status>Muted` words and icon (core's title, description and icon inherit the
// header's on-colour), no border; `space.s3` block / `space.s4` inline padding, `space.s2` between columns and
// `space.s3` between wrapped rows. The title is label size in semibold, the description supporting size in normal
// weight. The content surface below is `color.backgroundCard` with the theme border on its three outer sides and
// `space.s3`/`space.s4` padding. `card` rounds with `radius.container`; `section` is square and full width.
// Elevation is `shadow.low/med/high` through `shadowStyle`. The controls pull into the header's block padding by
// `space.s3 − space.s2` (core `endArea` marginBlock), so a 28 dp control does not grow a one-line header.
import type {TextStyle, ViewStyle} from 'react-native';
import {shadowStyle} from '../platform/shadowStyle';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import type {ColorValue} from '../theme/generated/Tokens';
import {textStyle} from '../theme/typography';
import type {BannerCoreProps} from './Banner.contract';

export type BannerStatus = BannerCoreProps['status'];

export const useBannerStyles = createStyles(a => {
  const c = a.tokens.color;
  const look = (fill: ColorValue, words: ColorValue) => ({
    surface: {backgroundColor: fill} as ViewStyle,
    words: {color: words} as TextStyle & {color: ColorValue},
    icon: {color: words} as TextStyle & {color: ColorValue},
  });
  const status: Record<BannerStatus, ReturnType<typeof look>> = {
    info: look(c.infoMuted, c.onInfoMuted),
    warning: look(c.warningMuted, c.onWarningMuted),
    error: look(c.errorMuted, c.onErrorMuted),
    success: look(c.successMuted, c.onSuccessMuted),
  };
  const {space} = a.tokens;
  const radius = a.tokens.radius.container;
  const border = a.tokens.size.borderWidth;
  return {
    frame: {alignSelf: 'stretch'},
    frameCard: {borderRadius: radius},
    elevation: {
      none: {},
      low: shadowStyle(a.tokens.shadow.low),
      med: shadowStyle(a.tokens.shadow.med),
      high: shadowStyle(a.tokens.shadow.high),
    },
    statusSurface: {paddingHorizontal: space.s4, paddingVertical: space.s3},
    surfaceCard: {borderRadius: radius},
    surfaceCardWithContent: {
      borderBottomStartRadius: 0,
      borderBottomEndRadius: 0,
    },
    surfaceSection: {borderRadius: 0},
    header: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      columnGap: space.s2,
      rowGap: space.s3,
    },
    lead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: a.tokens.space.s2,
      flexGrow: 1,
      flexShrink: 1,
      flexBasis: a.tokens.space.s12 * 4,
    },
    iconBox: {
      minHeight: textStyle(a, 'label').lineHeight ?? 0,
      justifyContent: 'center',
    },
    text: {flexShrink: 1, flexGrow: 1},
    title: {...textStyle(a, 'label'), ...fontWeights(a).body.semibold},
    description: {
      ...textStyle(a, 'supporting'),
      ...fontWeights(a).body.normal,
      color: c.textSecondary,
    },
    controls: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: space.s2,
      marginStart: 'auto',
      marginVertical: -(space.s3 - space.s2),
    },
    /** Compact width: endContent on its own row, under the words (indented past the status icon). */
    endBelow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: space.s2,
      marginTop: space.s2,
      paddingStart: a.scaled(ICON_SIZE_DP.md) + a.tokens.space.s2,
    },
    toggle: {
      width: a.scaled(a.tokens.size.elementSm),
      height: a.scaled(a.tokens.size.elementSm),
      borderRadius: a.tokens.radius.element,
      alignItems: 'center',
      justifyContent: 'center',
    },
    content: {
      backgroundColor: c.backgroundCard,
      borderWidth: border,
      borderTopWidth: 0,
      borderStartColor: a.border(),
      borderEndColor: a.border(),
      borderBottomColor: a.border(),
      paddingVertical: space.s3,
      paddingHorizontal: space.s4,
    },
    contentCard: {
      borderBottomStartRadius: radius,
      borderBottomEndRadius: radius,
    },
    // Core keeps the content area's side borders in a section too.
    contentSection: {},
    contentWords: {...textStyle(a, 'body'), color: c.textPrimary},
    status: {
      surface: Object.fromEntries(
        Object.entries(status).map(([name, value]) => [name, value.surface]),
      ) as Record<BannerStatus, ViewStyle>,
      words: Object.fromEntries(
        Object.entries(status).map(([name, value]) => [name, value.words]),
      ) as Record<BannerStatus, TextStyle & {color: ColorValue}>,
      icon: Object.fromEntries(
        Object.entries(status).map(([name, value]) => [name, value.icon]),
      ) as Record<BannerStatus, TextStyle & {color: ColorValue}>,
    },
  };
});
