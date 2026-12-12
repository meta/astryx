// Copyright (c) Meta Platforms, Inc. and affiliates.

// Step styles (rn-library.md section 4; proposal B §2.2). The only file with a step's visual values (Stepper.styles.ts
// holds the frame and summary row). Track: core's `space.s1` bar (`radius.full`) on `color.border`, `color.accent`
// where progress has reached; a status colours the reached track and the indicator in `color.<status>`. Indicator:
// core's `space.s4` badge (grown with text, `radius.full`, no border): not started is `color.backgroundMuted` with
// `textSecondary` digits in `font.size.xs` semibold on a line box the dot's height (centred; `boxedLine`); completed and active fill with the progress colour (`accent`, its
// digits or check in `backgroundSurface`; a status draws its on-colour); disabled draws `backgroundMuted` with
// `textDisabled`. Label: body words in normal weight, semibold on the active step (`textPrimary`; `textSecondary` not
// started; `textDisabled` disabled); description: supporting words on a `space.s4` line in `textSecondary`; optional
// marker: body `textSecondary`. Density pads the step's block: compact `space.s1`, balanced `space.s2`, spacious
// `space.s3`. Vertical with a separated indicator, the body (endContent, children) is indented to the label column
// (dot + `space.s2`). Gaps: `space.s2` beside the indicator, `space.s0_5` between a vertical bar and its body; connectors on
// the on-track layouts are the same track.
import type {TextStyle, ViewStyle} from 'react-native';
import {createStyles} from '../styles/createStyles';
import {fontWeights} from '../Text/Text.styles';
import {boxedLine, textStyle, typeSize} from '../theme/typography';
import type {StepCoreProps} from './Step.contract';
import type {StepDensity} from './internal/context';

export type StepStatus = NonNullable<StepCoreProps['status']>;

export const useStepStyles = createStyles(a => {
  const {color: c, space, radius} = a.tokens;
  const dot = a.scaled(space.s4);
  /** core's bar thickness (`BAR_WIDTH`, `space.s1`). */
  const TRACK = space.s1;
  return {
    root: {flexGrow: 1, flexShrink: 1, flexBasis: 0, minWidth: 0},
    rootVertical: {flexDirection: 'row', gap: space.s0_5, alignSelf: 'stretch'},
    /** On-track vertical: the indicator rail beside the body, `space.s2` apart (core `otRowWrap`). */
    rootVerticalOnTrack: {gap: space.s2},
    density: {
      compact: {paddingVertical: space.s1},
      balanced: {paddingVertical: space.s2},
      spacious: {paddingVertical: space.s3},
    } satisfies Record<StepDensity, ViewStyle>,
    header: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: space.s2,
      borderRadius: a.tokens.radius.element,
    },
    headerCentered: {
      flexDirection: 'column',
      alignItems: 'center',
      gap: space.s1,
    },
    text: {flexGrow: 1, flexShrink: 1, minWidth: 0},
    textCentered: {alignItems: 'center'},
    labelRow: {flexDirection: 'row', alignItems: 'center', gap: space.s2},
    label: {
      ...textStyle(a, 'body'),
      ...fontWeights(a).body.normal,
      color: c.textPrimary,
      flexShrink: 1,
    } satisfies TextStyle,
    labelActive: fontWeights(a).body.semibold,
    labelMuted: {color: c.textSecondary},
    disabledWords: {color: c.textDisabled},
    description: {
      ...textStyle(a, 'supporting'),
      lineHeight: a.scaled(space.s4),
      color: c.textSecondary,
    } satisfies TextStyle,
    optional: {
      ...textStyle(a, 'body'),
      color: c.textSecondary,
    } satisfies TextStyle,
    children: {paddingTop: space.s2},
    /** Vertical, separated indicator: endContent and children start at the label column (the dot + the header gap; audit G6). */
    bodyIndent: {marginStart: dot + space.s2},
    hidden: {display: 'none'},
    track: {
      height: TRACK,
      borderRadius: radius.full,
      backgroundColor: c.border,
      marginBottom: space.s0_5,
      alignSelf: 'stretch',
    },
    trackVertical: {
      width: TRACK,
      borderRadius: radius.full,
      backgroundColor: c.border,
      alignSelf: 'stretch',
    },
    connectorRow: {
      flexDirection: 'row',
      alignItems: 'center',
      alignSelf: 'stretch',
      gap: space.s1,
    },
    connector: {
      flexGrow: 1,
      flexBasis: 0,
      height: TRACK,
      borderRadius: radius.full,
      backgroundColor: c.border,
    },
    connectorVertical: {
      flexGrow: 1,
      width: TRACK,
      borderRadius: radius.full,
      backgroundColor: c.border,
      marginTop: space.s1,
    },
    connectorNone: {backgroundColor: 'transparent'},
    rail: {alignItems: 'center'},
    reached: {
      progress: {backgroundColor: c.accent},
      accent: {backgroundColor: c.accent},
      success: {backgroundColor: c.success},
      warning: {backgroundColor: c.warning},
      error: {backgroundColor: c.error},
    } satisfies Record<StepStatus | 'progress', ViewStyle>,
    reachedDisabled: {backgroundColor: c.iconDisabled},
    indicator: {
      width: dot,
      height: dot,
      borderRadius: radius.full,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.backgroundMuted,
      flexShrink: 0,
    },
    /** The digit's line box is the dot (`boxedLine`): centred in it, never laid low on the supporting 20 pt line (audit G1). */
    indicatorWords: {
      ...textStyle(a, 'supporting'),
      fontSize: typeSize(a, a.tokens.font.size.xs),
      ...boxedLine(a, space.s4),
      ...fontWeights(a).body.semibold,
      color: c.textSecondary,
      textAlign: 'center',
    } satisfies TextStyle,
    indicatorFilled: {
      progress: {backgroundColor: c.accent},
      accent: {backgroundColor: c.accent},
      success: {backgroundColor: c.success},
      warning: {backgroundColor: c.warning},
      error: {backgroundColor: c.error},
    } satisfies Record<StepStatus | 'progress', ViewStyle>,
    onFilled: {
      progress: {color: c.backgroundSurface},
      accent: {color: c.onAccent},
      success: {color: c.onSuccess},
      warning: {color: c.onWarning},
      error: {color: c.onError},
    } satisfies Record<StepStatus | 'progress', TextStyle>,
    indicatorDisabled: {backgroundColor: c.backgroundMuted},
    focusRing: {
      outlineStyle: 'solid',
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineOffset: a.tokens.focus.outlineOffset,
      outlineColor: a.tokens.focus.outlineColor,
    },
  };
});
