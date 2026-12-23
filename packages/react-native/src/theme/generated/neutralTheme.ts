// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies).
// Theme: neutral from @astryxdesign/theme-neutral.
import type {ThemeDefinition} from './Tokens';

// Strings the theme's component report repeats, each written once (repeatedStrings in the generator).
const S0 = 'fontFamily';
const S1 = 'level:1';
const S2 = 'heading';
const S3 = 'var(--font-family-heading)';
const S4 = 'fontSize';
const S5 = 'fontWeight';
const S6 = 'lineHeight';
const S7 = 'level:2';
const S8 = 'level:3';
const S9 = 'level:4';
const S10 = 'level:5';
const S11 = 'level:6';
const S12 = 'type:display-1';
const S13 = 'var(--text-display-1-size)';
const S14 = 'var(--text-display-1-leading)';
const S15 = 'type:display-2';
const S16 = 'var(--text-display-2-size)';
const S17 = 'var(--text-display-2-leading)';
const S18 = 'type:display-3';
const S19 = 'var(--text-display-3-size)';
const S20 = 'var(--text-display-3-leading)';
const S21 = 'type:body';
const S22 = 'text';
const S23 = 'var(--font-family-body)';
const S24 = 'type:large';
const S25 = 'type:label';
const S26 = 'type:code';
const S27 = 'type:supporting';
const S28 = '--color-text-secondary';
const S29 = 'card';
const S30 = '#b9b9b9ff';
const S31 = '#474747ff';
const S32 = 'unmapped';
const S33 = 'no React Native component draws this target';
const S34 = 'selected';
const S35 = 'light-dark(#474747, #c6c6c6)';
const S36 = 'segmented-control-item';
const S37 = 'computed';
const S38 = 'height';
const S39 = 'a computed value React Native cannot express';
const S40 = 'backgroundColor';
const S41 = 'a computed colour React Native cannot express';
const S42 = 'progress-bar-fill';
const S43 = 'light-dark(var(--color-text-secondary), #b9b9b9)';

export const neutralTheme: ThemeDefinition = {
  adaptations: [
    {
      dark: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2222,
            size: 36,
          },
          display3: {
            leading: 1.4667,
            size: 30,
          },
          heading1: {
            leading: 1.3846,
            size: 26,
          },
          heading2: {
            leading: 1.4545,
            size: 22,
          },
          heading3: {
            leading: 1.4737,
            size: 19,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.4286,
            size: 14,
          },
          heading6: {
            leading: 1.6667,
            size: 12,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4737,
            size: 19,
          },
          size: {
            base: 16,
            lg: 19,
            s2xl: 26,
            s2xs: 10,
            s3xl: 30,
            s3xs: 8,
            s4xl: 36,
            s4xs: 7,
            sm: 14,
            xl: 22,
            xs: 12,
          },
          supporting: {
            leading: 1.4286,
            size: 14,
          },
        },
      },
      light: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2222,
            size: 36,
          },
          display3: {
            leading: 1.4667,
            size: 30,
          },
          heading1: {
            leading: 1.3846,
            size: 26,
          },
          heading2: {
            leading: 1.4545,
            size: 22,
          },
          heading3: {
            leading: 1.4737,
            size: 19,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.4286,
            size: 14,
          },
          heading6: {
            leading: 1.6667,
            size: 12,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4737,
            size: 19,
          },
          size: {
            base: 16,
            lg: 19,
            s2xl: 26,
            s2xs: 10,
            s3xl: 30,
            s3xs: 8,
            s4xl: 36,
            s4xs: 7,
            sm: 14,
            xl: 22,
            xs: 12,
          },
          supporting: {
            leading: 1.4286,
            size: 14,
          },
        },
      },
      when: {
        pointer: 'coarse',
        widthBelow: 1024,
      },
    },
    {
      dark: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2222,
            size: 36,
          },
          display3: {
            leading: 1.4667,
            size: 30,
          },
          heading1: {
            leading: 1.3846,
            size: 26,
          },
          heading2: {
            leading: 1.4545,
            size: 22,
          },
          heading3: {
            leading: 1.4737,
            size: 19,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.4286,
            size: 14,
          },
          heading6: {
            leading: 1.6667,
            size: 12,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4737,
            size: 19,
          },
          size: {
            base: 16,
            lg: 19,
            s2xl: 26,
            s2xs: 10,
            s3xl: 30,
            s3xs: 8,
            s4xl: 36,
            s4xs: 7,
            sm: 14,
            xl: 22,
            xs: 12,
          },
          supporting: {
            leading: 1.4286,
            size: 14,
          },
        },
        size: {
          buttonMd: 34.3333,
          elementLg: 44,
          elementMd: 36,
          elementSm: 28,
        },
      },
      light: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2222,
            size: 36,
          },
          display3: {
            leading: 1.4667,
            size: 30,
          },
          heading1: {
            leading: 1.3846,
            size: 26,
          },
          heading2: {
            leading: 1.4545,
            size: 22,
          },
          heading3: {
            leading: 1.4737,
            size: 19,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.4286,
            size: 14,
          },
          heading6: {
            leading: 1.6667,
            size: 12,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4737,
            size: 19,
          },
          size: {
            base: 16,
            lg: 19,
            s2xl: 26,
            s2xs: 10,
            s3xl: 30,
            s3xs: 8,
            s4xl: 36,
            s4xs: 7,
            sm: 14,
            xl: 22,
            xs: 12,
          },
          supporting: {
            leading: 1.4286,
            size: 14,
          },
        },
        size: {
          buttonMd: 34.3333,
          elementLg: 44,
          elementMd: 36,
          elementSm: 28,
        },
      },
      when: {
        platform: 'ios',
      },
    },
    {
      dark: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2222,
            size: 36,
          },
          display3: {
            leading: 1.4667,
            size: 30,
          },
          heading1: {
            leading: 1.3846,
            size: 26,
          },
          heading2: {
            leading: 1.4545,
            size: 22,
          },
          heading3: {
            leading: 1.4737,
            size: 19,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.4286,
            size: 14,
          },
          heading6: {
            leading: 1.6667,
            size: 12,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4737,
            size: 19,
          },
          size: {
            base: 16,
            lg: 19,
            s2xl: 26,
            s2xs: 10,
            s3xl: 30,
            s3xs: 8,
            s4xl: 36,
            s4xs: 7,
            sm: 14,
            xl: 22,
            xs: 12,
          },
          supporting: {
            leading: 1.4286,
            size: 14,
          },
        },
        size: {
          elementLg: 44,
          elementMd: 36,
          elementSm: 28,
        },
      },
      light: {
        font: {
          body: {
            leading: 1.5,
            size: 16,
          },
          code: {
            leading: 1.5,
            size: 16,
          },
          display2: {
            leading: 1.2222,
            size: 36,
          },
          display3: {
            leading: 1.4667,
            size: 30,
          },
          heading1: {
            leading: 1.3846,
            size: 26,
          },
          heading2: {
            leading: 1.4545,
            size: 22,
          },
          heading3: {
            leading: 1.4737,
            size: 19,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.4286,
            size: 14,
          },
          heading6: {
            leading: 1.6667,
            size: 12,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4737,
            size: 19,
          },
          size: {
            base: 16,
            lg: 19,
            s2xl: 26,
            s2xs: 10,
            s3xl: 30,
            s3xs: 8,
            s4xl: 36,
            s4xs: 7,
            sm: 14,
            xl: 22,
            xs: 12,
          },
          supporting: {
            leading: 1.4286,
            size: 14,
          },
        },
        size: {
          elementLg: 44,
          elementMd: 36,
          elementSm: 28,
        },
      },
      when: {
        platform: 'android',
      },
    },
  ],
  componentReport: {
    approximations: [],
    equivalent: [
      {
        property: S0,
        rule: S1,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S1,
        target: S2,
        value: 'var(--text-heading-1-size)',
      },
      {
        property: S5,
        rule: S1,
        target: S2,
        value: 'var(--text-heading-1-weight)',
      },
      {
        property: S6,
        rule: S1,
        target: S2,
        value: 'var(--text-heading-1-leading)',
      },
      {
        property: S0,
        rule: S7,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S7,
        target: S2,
        value: 'var(--text-heading-2-size)',
      },
      {
        property: S5,
        rule: S7,
        target: S2,
        value: 'var(--text-heading-2-weight)',
      },
      {
        property: S6,
        rule: S7,
        target: S2,
        value: 'var(--text-heading-2-leading)',
      },
      {
        property: S0,
        rule: S8,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S8,
        target: S2,
        value: 'var(--text-heading-3-size)',
      },
      {
        property: S5,
        rule: S8,
        target: S2,
        value: 'var(--text-heading-3-weight)',
      },
      {
        property: S6,
        rule: S8,
        target: S2,
        value: 'var(--text-heading-3-leading)',
      },
      {
        property: S0,
        rule: S9,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S9,
        target: S2,
        value: 'var(--text-heading-4-size)',
      },
      {
        property: S5,
        rule: S9,
        target: S2,
        value: 'var(--text-heading-4-weight)',
      },
      {
        property: S6,
        rule: S9,
        target: S2,
        value: 'var(--text-heading-4-leading)',
      },
      {
        property: S0,
        rule: S10,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S10,
        target: S2,
        value: 'var(--text-heading-5-size)',
      },
      {
        property: S5,
        rule: S10,
        target: S2,
        value: 'var(--text-heading-5-weight)',
      },
      {
        property: S6,
        rule: S10,
        target: S2,
        value: 'var(--text-heading-5-leading)',
      },
      {
        property: S0,
        rule: S11,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S11,
        target: S2,
        value: 'var(--text-heading-6-size)',
      },
      {
        property: S5,
        rule: S11,
        target: S2,
        value: 'var(--text-heading-6-weight)',
      },
      {
        property: S6,
        rule: S11,
        target: S2,
        value: 'var(--text-heading-6-leading)',
      },
      {
        property: S0,
        rule: S12,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S12,
        target: S2,
        value: S13,
      },
      {
        property: S6,
        rule: S12,
        target: S2,
        value: S14,
      },
      {
        property: S0,
        rule: S15,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S15,
        target: S2,
        value: S16,
      },
      {
        property: S6,
        rule: S15,
        target: S2,
        value: S17,
      },
      {
        property: S0,
        rule: S18,
        target: S2,
        value: S3,
      },
      {
        property: S4,
        rule: S18,
        target: S2,
        value: S19,
      },
      {
        property: S6,
        rule: S18,
        target: S2,
        value: S20,
      },
      {
        property: S0,
        rule: S21,
        target: S22,
        value: S23,
      },
      {
        property: S4,
        rule: S21,
        target: S22,
        value: 'var(--text-body-size)',
      },
      {
        property: S6,
        rule: S21,
        target: S22,
        value: 'var(--text-body-leading)',
      },
      {
        property: S0,
        rule: S24,
        target: S22,
        value: S23,
      },
      {
        property: S4,
        rule: S24,
        target: S22,
        value: 'var(--text-large-size)',
      },
      {
        property: S6,
        rule: S24,
        target: S22,
        value: 'var(--text-large-leading)',
      },
      {
        property: S0,
        rule: S25,
        target: S22,
        value: S23,
      },
      {
        property: S4,
        rule: S25,
        target: S22,
        value: 'var(--text-label-size)',
      },
      {
        property: S6,
        rule: S25,
        target: S22,
        value: 'var(--text-label-leading)',
      },
      {
        property: S0,
        rule: S26,
        target: S22,
        value: 'var(--font-family-code)',
      },
      {
        property: S4,
        rule: S26,
        target: S22,
        value: 'var(--text-code-size)',
      },
      {
        property: S6,
        rule: S26,
        target: S22,
        value: 'var(--text-code-leading)',
      },
      {
        property: S0,
        rule: S27,
        target: S22,
        value: S23,
      },
      {
        property: S4,
        rule: S27,
        target: S22,
        value: 'var(--text-supporting-size)',
      },
      {
        property: S6,
        rule: S27,
        target: S22,
        value: 'var(--text-supporting-leading)',
      },
      {
        property: S0,
        rule: S12,
        target: S22,
        value: S3,
      },
      {
        property: S4,
        rule: S12,
        target: S22,
        value: S13,
      },
      {
        property: S6,
        rule: S12,
        target: S22,
        value: S14,
      },
      {
        property: S0,
        rule: S15,
        target: S22,
        value: S3,
      },
      {
        property: S4,
        rule: S15,
        target: S22,
        value: S16,
      },
      {
        property: S6,
        rule: S15,
        target: S22,
        value: S17,
      },
      {
        property: S0,
        rule: S18,
        target: S22,
        value: S3,
      },
      {
        property: S4,
        rule: S18,
        target: S22,
        value: S19,
      },
      {
        property: S6,
        rule: S18,
        target: S22,
        value: S20,
      },
    ],
    literals: [
      {
        property: S28,
        rule: 'variant:blue',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:cyan',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:green',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:orange',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:pink',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:purple',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:red',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:teal',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
      {
        property: S28,
        rule: 'variant:yellow',
        target: S29,
        value: {
          dark: S30,
          light: S31,
        },
      },
    ],
    unsupported: [
      {
        kind: S32,
        property: S28,
        reason: S33,
        rule: S34,
        target: 'item',
        value: S35,
      },
      {
        kind: S32,
        property: S28,
        reason: S33,
        rule: S34,
        target: 'tree-list-item',
        value: S35,
      },
      {
        kind: S32,
        property: S28,
        reason: S33,
        rule: 'mode:dropzone',
        target: 'file-input',
        value: S35,
      },
      {
        kind: S32,
        property: S28,
        reason: S33,
        rule: 'variant:number',
        target: 'citation',
        value: S35,
      },
      {
        kind: S32,
        property: S28,
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: S36,
        value: S35,
      },
      {
        kind: S37,
        property: S38,
        reason: S39,
        rule: 'size:sm',
        target: S36,
        value: 'max(calc(var(--size-element-sm) - 8px), 1lh)',
      },
      {
        kind: S37,
        property: S38,
        reason: S39,
        rule: 'size:md',
        target: S36,
        value: 'max(calc(var(--size-element-md) - 8px), 1lh)',
      },
      {
        kind: S37,
        property: S38,
        reason: S39,
        rule: 'size:lg',
        target: S36,
        value: 'max(calc(var(--size-element-lg) - 8px), 1lh)',
      },
      {
        kind: S37,
        property: S40,
        reason: S41,
        rule: 'variant:neutral',
        target: S42,
        value: S43,
      },
      {
        kind: S37,
        property: S40,
        reason: S41,
        rule: 'variant:disabled',
        target: S42,
        value: S43,
      },
    ],
  },
  components: {
    Badge: [
      {
        root: {
          backgroundColor: '$color.backgroundGray',
        },
        text: {
          color: '$color.textGray',
        },
        when: {
          variant: 'neutral',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundRed',
        },
        text: {
          color: '$color.textRed',
        },
        when: {
          variant: 'red',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundOrange',
        },
        text: {
          color: '$color.textOrange',
        },
        when: {
          variant: 'orange',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundYellow',
        },
        text: {
          color: '$color.textYellow',
        },
        when: {
          variant: 'yellow',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundGreen',
        },
        text: {
          color: '$color.textGreen',
        },
        when: {
          variant: 'green',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundTeal',
        },
        text: {
          color: '$color.textTeal',
        },
        when: {
          variant: 'teal',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundCyan',
        },
        text: {
          color: '$color.textCyan',
        },
        when: {
          variant: 'cyan',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundBlue',
        },
        text: {
          color: '$color.textBlue',
        },
        when: {
          variant: 'blue',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundPurple',
        },
        text: {
          color: '$color.textPurple',
        },
        when: {
          variant: 'purple',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundPink',
        },
        text: {
          color: '$color.textPink',
        },
        when: {
          variant: 'pink',
        },
      },
      {
        root: {
          backgroundColor: '$color.backgroundGray',
        },
        text: {
          color: '$color.textGray',
        },
        when: {
          variant: 'gray',
        },
      },
    ],
    Button: [
      {
        root: {
          backgroundColor: '$color.errorMuted',
        },
        text: {
          color: '$color.onErrorMuted',
        },
        when: {
          variant: 'destructive',
        },
      },
    ],
    Card: [
      {
        root: {
          padding: '$space.s3',
        },
        when: {},
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'blue',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'cyan',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'green',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'orange',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'pink',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'purple',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'red',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'teal',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#b9b9b9ff',
            light: '#474747ff',
          },
        },
        when: {
          variant: 'yellow',
        },
      },
    ],
    ProgressBar: [
      {
        track: {
          backgroundColor: '$color.borderEmphasized',
        },
        when: {},
      },
    ],
    Section: [
      {
        root: {
          padding: '$space.s3',
        },
        when: {},
      },
    ],
    SegmentedControl: [
      {
        root: {
          padding: '$space.s1',
        },
        when: {},
      },
    ],
    SegmentedControlItem: [
      {
        root: {
          boxShadow: [],
        },
        when: {
          selected: 'true',
        },
      },
    ],
    Switch: [
      {
        track: {
          backgroundColor: '$color.borderEmphasized',
        },
        when: {},
      },
    ],
  },
  dark: {
    color: {
      accent: '#f1f1f1ff',
      accentMuted: '#474747ff',
      backgroundBlue: '#253c5aff',
      backgroundBody: '#1b1b1bff',
      backgroundCard: '#1b1b1bff',
      backgroundCyan: '#274046ff',
      backgroundErrorInverted: '#e3193bff',
      backgroundGray: '#303030ff',
      backgroundGreen: '#2b422bff',
      backgroundInverted: '#ffffffff',
      backgroundMuted: '#1b1b1bff',
      backgroundOrange: '#503424ff',
      backgroundPink: '#572b3dff',
      backgroundPopover: '#1b1b1bff',
      backgroundPurple: '#4a2f51ff',
      backgroundRed: '#5b2b28ff',
      backgroundSurface: '#262626ff',
      backgroundTeal: '#28413cff',
      backgroundYellow: '#453a1cff',
      border: '#ffffff1a',
      borderBlue: '#5aa0f8ff',
      borderControl: '#777777ff',
      borderCyan: '#49adc4ff',
      borderEmphasized: '#525252ff',
      borderError: '#ffaea7ff',
      borderGray: '#262626ff',
      borderGreen: '#6ab26bff',
      borderInfo: '#a1caffff',
      borderOrange: '#df843fff',
      borderPink: '#fc78b1ff',
      borderPurple: '#d885ebff',
      borderRed: '#fa6762ff',
      borderSuccess: '#90ca90ff',
      borderTeal: '#4fb1a0ff',
      borderWarning: '#eec448ff',
      borderYellow: '#c29900ff',
      dataBlue1: '#dbecffff',
      dataBlue2: '#78beffff',
      dataBlue3: '#2694feff',
      dataBlue4: '#004cbcff',
      dataBlue5: '#02165eff',
      dataCategoricalBlue: '#0171e3ff',
      dataCategoricalBrown: '#965e03ff',
      dataCategoricalCyan: '#0171a4ff',
      dataCategoricalGreen: '#0b991fff',
      dataCategoricalIndigo: '#6f8affff',
      dataCategoricalOrange: '#eb6e00ff',
      dataCategoricalPink: '#f351c0ff',
      dataCategoricalPurple: '#6b1efdff',
      dataCategoricalRed: '#f5394fff',
      dataCategoricalTeal: '#08a3a3ff',
      dataGray1: '#f2f4f6ff',
      dataGray2: '#d0d3d6ff',
      dataGray3: '#b2b8beff',
      dataGray4: '#666a72ff',
      dataGray5: '#333338ff',
      dataNeutral: '#8c939bff',
      dataOrange1: '#ffe6cfff',
      dataOrange2: '#fdb876ff',
      dataOrange3: '#fd9537ff',
      dataOrange4: '#d66100ff',
      dataOrange5: '#a13f04ff',
      dataPink1: '#fce3f4ff',
      dataPink2: '#feade3ff',
      dataPink3: '#f989d3ff',
      dataPink4: '#d123a1ff',
      dataPink5: '#8e1073ff',
      dataPurple1: '#e8e8fbff',
      dataPurple2: '#b3b0feff',
      dataPurple3: '#9081ffff',
      dataPurple4: '#6b1efdff',
      dataPurple5: '#3e0697ff',
      dataRed1: '#fee4e6ff',
      dataRed2: '#ffb2b8ff',
      dataRed3: '#fb7d87ff',
      dataRed4: '#d31130ff',
      dataRed5: '#9d0519ff',
      dataShamrock1: '#d6fee4ff',
      dataShamrock2: '#8ef7aaff',
      dataShamrock3: '#24bb5eff',
      dataShamrock4: '#138546ff',
      dataShamrock5: '#0b603dff',
      dataTeal1: '#d7fcf8ff',
      dataTeal2: '#6ce6d8ff',
      dataTeal3: '#0db7afff',
      dataTeal4: '#0c9293ff',
      dataTeal5: '#08767dff',
      dataYellow1: '#fdf6baff',
      dataYellow2: '#fcec85ff',
      dataYellow3: '#fbce03ff',
      dataYellow4: '#d69804ff',
      dataYellow5: '#8a5001ff',
      error: '#ff705dff',
      errorMuted: '#ff98903d',
      iconAccent: '#f1f1f1ff',
      iconBlue: '#88bcffff',
      iconCyan: '#71c7ddff',
      iconDisabled: '#525252ff',
      iconError: '#ffaea7ff',
      iconGray: '#9e9e9eff',
      iconGreen: '#90ca90ff',
      iconInfo: '#a1caffff',
      iconOrange: '#ff9e55ff',
      iconPink: '#fd92bdff',
      iconPrimary: '#ffffffff',
      iconPurple: '#e496f6ff',
      iconRed: '#ff9890ff',
      iconSecondary: '#9e9e9eff',
      iconSuccess: '#90ca90ff',
      iconTeal: '#81c9bbff',
      iconWarning: '#eec448ff',
      iconYellow: '#e2b623ff',
      info: '#6d9cfeff',
      infoMuted: '#88bcff3d',
      neutral: '#ffffff1a',
      onAccent: '#111111ff',
      onDark: '#ffffffff',
      onError: '#111111ff',
      onErrorMuted: '#ffaea7ff',
      onInfo: '#111111ff',
      onInfoMuted: '#a1caffff',
      onLight: '#111111ff',
      onSuccess: '#111111ff',
      onSuccessMuted: '#90ca90ff',
      onWarning: '#111111ff',
      onWarningMuted: '#eec448ff',
      overlay: '#000000cc',
      overlayHover: '#ffffff0d',
      overlayPressed: '#ffffff1a',
      shadow: '#0000004d',
      skeleton: '#525252ff',
      success: '#64af4cff',
      successMuted: '#90ca903d',
      syntaxAdded: '#90ca900f',
      syntaxAddedMarker: '#b9b9b9ff',
      syntaxAttribute: '#eec448ff',
      syntaxBackground: '#111111ff',
      syntaxComment: '#b9b9b9ff',
      syntaxConstant: '#ffb37eff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#a1caffff',
      syntaxKeyword: '#efa8ffff',
      syntaxNumber: '#ffb37eff',
      syntaxOperator: '#b9b9b9ff',
      syntaxProperty: '#90d7c8ff',
      syntaxPunctuation: '#b9b9b9ff',
      syntaxRemoved: '#ff98900f',
      syntaxRemovedMarker: '#b9b9b9ff',
      syntaxString: '#a4d6a3ff',
      syntaxTag: '#ffaea7ff',
      syntaxType: '#efa8ffff',
      syntaxVariable: '#e2e2e2ff',
      textAccent: '#f1f1f1ff',
      textBlue: '#a1caffff',
      textCyan: '#85d5e9ff',
      textDisabled: '#525252ff',
      textError: '#ffaea7ff',
      textGray: '#d4d4d4ff',
      textGreen: '#90ca90ff',
      textInfo: '#a1caffff',
      textOrange: '#ffb37eff',
      textPink: '#ffa9caff',
      textPrimary: '#ffffffff',
      textPurple: '#eaacf8ff',
      textRed: '#ffaea7ff',
      textSecondary: '#9e9e9eff',
      textSuccess: '#90ca90ff',
      textTeal: '#90d7c8ff',
      textWarning: '#eec448ff',
      textYellow: '#eec448ff',
      tintHover: '#ffffffff',
      track: '#5a5e66ff',
      warning: '#ffce2fff',
      warningMuted: '#e2b6233d',
    },
    focus: {
      outlineColor: '#f1f1f1ff',
      outlineOffset: 3,
      outlineWidth: 2,
    },
    font: {
      body: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      code: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      display1: {
        leading: 1.2381,
        size: 42,
        weight: 400,
      },
      display2: {
        leading: 1.2571,
        size: 35,
        weight: 400,
      },
      display3: {
        leading: 1.3793,
        size: 29,
        weight: 400,
      },
      family: {
        body: [
          'Figtree',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        code: [
          'ui-monospace',
          'SF Mono',
          'Monaco',
          'Consolas',
          'Liberation Mono',
          'Courier New',
          'monospace',
        ],
        heading: [
          'Figtree',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      heading1: {
        leading: 1.3333,
        size: 24,
        weight: 600,
      },
      heading2: {
        leading: 1.4,
        size: 20,
        weight: 600,
      },
      heading3: {
        leading: 1.4118,
        size: 17,
        weight: 700,
      },
      heading4: {
        leading: 1.4286,
        size: 14,
        weight: 700,
      },
      heading5: {
        leading: 1.6667,
        size: 12,
        weight: 600,
      },
      heading6: {
        leading: 1.6,
        size: 10,
        weight: 600,
      },
      label: {
        leading: 1.4286,
        size: 14,
        weight: 500,
      },
      large: {
        leading: 1.4118,
        size: 17,
        weight: 600,
      },
      size: {
        base: 14,
        lg: 17,
        s2xl: 24,
        s2xs: 8,
        s3xl: 29,
        s3xs: 7,
        s4xl: 35,
        s4xs: 6,
        s5xl: 42,
        sm: 12,
        xl: 20,
        xs: 10,
      },
      supporting: {
        leading: 1.6667,
        size: 12,
        weight: 400,
      },
      weight: {
        bold: 700,
        medium: 500,
        normal: 400,
        semibold: 600,
      },
    },
    motion: {
      easeStandard: [0.24, 1, 0.4, 1],
      exit: 125,
      fast: 125,
      fastMax: 165,
      fastMin: 95,
      medium: 300,
      mediumMax: 400,
      mediumMin: 225,
      slow: 700,
      slowMax: 935,
      slowMin: 525,
    },
    radius: {
      chat: 28,
      container: 12,
      element: 10,
      full: 9999,
      inner: 6,
      none: 0,
      page: 28,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#00000080',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#000000b3',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
        {
          blurRadius: 0,
          color: '#ffffff26',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 1,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#de47454d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#0074e24d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#0074e280',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#2f7d334d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#f8d36a4d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#00000040',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#00000066',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 0,
          color: '#ffffff14',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 1,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#00000059',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#00000080',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 0,
          color: '#ffffff1f',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 1,
        },
      ],
    },
    size: {
      borderWidth: 1,
      elementLg: 36,
      elementMd: 32,
      elementSm: 28,
    },
    space: {
      s0: 0,
      s0_5: 2,
      s1: 4,
      s10: 40,
      s11: 44,
      s12: 48,
      s1_5: 6,
      s2: 8,
      s3: 12,
      s4: 16,
      s5: 20,
      s6: 24,
      s7: 28,
      s8: 32,
      s9: 36,
    },
  },
  light: {
    color: {
      accent: '#1b1b1bff',
      accentMuted: '#d4d4d4ff',
      backgroundBlue: '#b9d7ffff',
      backgroundBody: '#f1f1f1ff',
      backgroundCard: '#ffffffff',
      backgroundCyan: '#9ae2f4ff',
      backgroundErrorInverted: '#aa071eff',
      backgroundGray: '#e2e2e2ff',
      backgroundGreen: '#bce0bbff',
      backgroundInverted: '#0a1317ff',
      backgroundMuted: '#f1f1f1ff',
      backgroundOrange: '#ffc7a1ff',
      backgroundPink: '#ffc0d7ff',
      backgroundPopover: '#ffffffff',
      backgroundPurple: '#f7d5ffff',
      backgroundRed: '#ffc4beff',
      backgroundSurface: '#ffffffff',
      backgroundTeal: '#a9e2d6ff',
      backgroundYellow: '#fae19eff',
      border: '#00000014',
      borderBlue: '#a1caffff',
      borderControl: '#848484ff',
      borderCyan: '#85d5e9ff',
      borderEmphasized: '#d4d4d4ff',
      borderError: '#c0262cff',
      borderGray: '#d4d4d4ff',
      borderGreen: '#aad4a9ff',
      borderInfo: '#0067ceff',
      borderOrange: '#ffc7a1ff',
      borderPink: '#ffc0d7ff',
      borderPurple: '#f3bfffff',
      borderRed: '#ffaea7ff',
      borderSuccess: '#2f7d33ff',
      borderTeal: '#90d7c8ff',
      borderWarning: '#836700ff',
      borderYellow: '#e3c36cff',
      dataBlue1: '#dbecffff',
      dataBlue2: '#78beffff',
      dataBlue3: '#2694feff',
      dataBlue4: '#004cbcff',
      dataBlue5: '#02165eff',
      dataCategoricalBlue: '#0171e3ff',
      dataCategoricalBrown: '#965e03ff',
      dataCategoricalCyan: '#0171a4ff',
      dataCategoricalGreen: '#0b991fff',
      dataCategoricalIndigo: '#6f8affff',
      dataCategoricalOrange: '#eb6e00ff',
      dataCategoricalPink: '#f351c0ff',
      dataCategoricalPurple: '#6b1efdff',
      dataCategoricalRed: '#f5394fff',
      dataCategoricalTeal: '#08a3a3ff',
      dataGray1: '#f1f4f7ff',
      dataGray2: '#ccd3dbff',
      dataGray3: '#afb9c4ff',
      dataGray4: '#5d6c7bff',
      dataGray5: '#25363fff',
      dataNeutral: '#8494a3ff',
      dataOrange1: '#ffe6cfff',
      dataOrange2: '#fdb876ff',
      dataOrange3: '#fd9537ff',
      dataOrange4: '#d66100ff',
      dataOrange5: '#a13f04ff',
      dataPink1: '#fce3f4ff',
      dataPink2: '#feade3ff',
      dataPink3: '#f989d3ff',
      dataPink4: '#d123a1ff',
      dataPink5: '#8e1073ff',
      dataPurple1: '#e8e8fbff',
      dataPurple2: '#b3b0feff',
      dataPurple3: '#9081ffff',
      dataPurple4: '#6b1efdff',
      dataPurple5: '#3e0697ff',
      dataRed1: '#fee4e6ff',
      dataRed2: '#ffb2b8ff',
      dataRed3: '#fb7d87ff',
      dataRed4: '#d31130ff',
      dataRed5: '#9d0519ff',
      dataShamrock1: '#d6fee4ff',
      dataShamrock2: '#8ef7aaff',
      dataShamrock3: '#24bb5eff',
      dataShamrock4: '#138546ff',
      dataShamrock5: '#0b603dff',
      dataTeal1: '#d7fcf8ff',
      dataTeal2: '#6ce6d8ff',
      dataTeal3: '#0db7afff',
      dataTeal4: '#0c9293ff',
      dataTeal5: '#08767dff',
      dataYellow1: '#fdf6baff',
      dataYellow2: '#fcec85ff',
      dataYellow3: '#fbce03ff',
      dataYellow4: '#d69804ff',
      dataYellow5: '#8a5001ff',
      error: '#c9303aff',
      errorMuted: '#ffc4beff',
      iconAccent: '#1b1b1bff',
      iconBlue: '#003978ff',
      iconCyan: '#004351ff',
      iconDisabled: '#919191ff',
      iconError: '#c0262cff',
      iconGray: '#474747ff',
      iconGreen: '#00490bff',
      iconInfo: '#0067ceff',
      iconOrange: '#622700ff',
      iconPink: '#70003fff',
      iconPrimary: '#000000ff',
      iconPurple: '#5c0e6cff',
      iconRed: '#76000cff',
      iconSecondary: '#6a6a6aff',
      iconSuccess: '#2f7d33ff',
      iconTeal: '#00463dff',
      iconWarning: '#836700ff',
      iconYellow: '#4b3900ff',
      info: '#0074e2ff',
      infoMuted: '#b9d7ffff',
      neutral: '#0000000f',
      onAccent: '#ffffffff',
      onDark: '#ffffffff',
      onError: '#ffffffff',
      onErrorMuted: '#76000cff',
      onInfo: '#ffffffff',
      onInfoMuted: '#003978ff',
      onLight: '#111111ff',
      onSuccess: '#ffffffff',
      onSuccessMuted: '#00490bff',
      onWarning: '#111111ff',
      onWarningMuted: '#4b3900ff',
      overlay: '#00000080',
      overlayHover: '#0000000d',
      overlayPressed: '#0000001a',
      shadow: '#0000001a',
      skeleton: '#d4d4d4ff',
      success: '#198100ff',
      successMuted: '#bce0bbff',
      syntaxAdded: '#bce0bb40',
      syntaxAddedMarker: '#525252ff',
      syntaxAttribute: '#584400ff',
      syntaxBackground: '#ffffffff',
      syntaxComment: '#525252ff',
      syntaxConstant: '#733100ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#00458cff',
      syntaxKeyword: '#6b187cff',
      syntaxNumber: '#733100ff',
      syntaxOperator: '#525252ff',
      syntaxProperty: '#005348ff',
      syntaxPunctuation: '#525252ff',
      syntaxRemoved: '#ffc4be40',
      syntaxRemovedMarker: '#525252ff',
      syntaxString: '#0b5615ff',
      syntaxTag: '#8a0011ff',
      syntaxType: '#6b187cff',
      syntaxVariable: '#111111ff',
      textAccent: '#1b1b1bff',
      textBlue: '#003978ff',
      textCyan: '#004351ff',
      textDisabled: '#919191ff',
      textError: '#c0262cff',
      textGray: '#1b1b1bff',
      textGreen: '#00490bff',
      textInfo: '#0067ceff',
      textOrange: '#622700ff',
      textPink: '#70003fff',
      textPrimary: '#000000ff',
      textPurple: '#5c0e6cff',
      textRed: '#76000cff',
      textSecondary: '#474747ff',
      textSuccess: '#2f7d33ff',
      textTeal: '#00463dff',
      textWarning: '#836700ff',
      textYellow: '#4b3900ff',
      tintHover: '#000000ff',
      track: '#ccd3dbff',
      warning: '#ffce2fff',
      warningMuted: '#fae19eff',
    },
    focus: {
      outlineColor: '#1b1b1bff',
      outlineOffset: 3,
      outlineWidth: 2,
    },
    font: {
      body: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      code: {
        leading: 1.4286,
        size: 14,
        weight: 400,
      },
      display1: {
        leading: 1.2381,
        size: 42,
        weight: 400,
      },
      display2: {
        leading: 1.2571,
        size: 35,
        weight: 400,
      },
      display3: {
        leading: 1.3793,
        size: 29,
        weight: 400,
      },
      family: {
        body: [
          'Figtree',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        code: [
          'ui-monospace',
          'SF Mono',
          'Monaco',
          'Consolas',
          'Liberation Mono',
          'Courier New',
          'monospace',
        ],
        heading: [
          'Figtree',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
      },
      heading1: {
        leading: 1.3333,
        size: 24,
        weight: 600,
      },
      heading2: {
        leading: 1.4,
        size: 20,
        weight: 600,
      },
      heading3: {
        leading: 1.4118,
        size: 17,
        weight: 700,
      },
      heading4: {
        leading: 1.4286,
        size: 14,
        weight: 700,
      },
      heading5: {
        leading: 1.6667,
        size: 12,
        weight: 600,
      },
      heading6: {
        leading: 1.6,
        size: 10,
        weight: 600,
      },
      label: {
        leading: 1.4286,
        size: 14,
        weight: 500,
      },
      large: {
        leading: 1.4118,
        size: 17,
        weight: 600,
      },
      size: {
        base: 14,
        lg: 17,
        s2xl: 24,
        s2xs: 8,
        s3xl: 29,
        s3xs: 7,
        s4xl: 35,
        s4xs: 6,
        s5xl: 42,
        sm: 12,
        xl: 20,
        xs: 10,
      },
      supporting: {
        leading: 1.6667,
        size: 12,
        weight: 400,
      },
      weight: {
        bold: 700,
        medium: 500,
        normal: 400,
        semibold: 600,
      },
    },
    motion: {
      easeStandard: [0.24, 1, 0.4, 1],
      exit: 125,
      fast: 125,
      fastMax: 165,
      fastMin: 95,
      medium: 300,
      mediumMax: 400,
      mediumMin: 225,
      slow: 700,
      slowMax: 935,
      slowMin: 525,
    },
    radius: {
      chat: 28,
      container: 12,
      element: 10,
      full: 9999,
      inner: 6,
      none: 0,
      page: 28,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#0000001a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#00000026',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
        {
          blurRadius: 0,
          color: '#00000000',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 1,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#de47454d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#0074e24d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#0074e280',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#2f7d334d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#f8d36a4d',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#0000000d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#0000001a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 0,
          color: '#00000000',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 1,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#0000000d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#0000001a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 0,
          color: '#00000000',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 1,
        },
      ],
    },
    size: {
      borderWidth: 1,
      elementLg: 36,
      elementMd: 32,
      elementSm: 28,
    },
    space: {
      s0: 0,
      s0_5: 2,
      s1: 4,
      s10: 40,
      s11: 44,
      s12: 48,
      s1_5: 6,
      s2: 8,
      s3: 12,
      s4: 16,
      s5: 20,
      s6: 24,
      s7: 28,
      s8: 32,
      s9: 36,
    },
  },
  local: {
    dark: {
      '--astryx-theme-neutral-color-status-fill-accent': '#6d9cfeff',
    },
    light: {
      '--astryx-theme-neutral-color-status-fill-accent': '#0074e2ff',
    },
  },
  name: 'neutral',
  onDark: {
    color: {
      accent: '#ffffffff',
      iconPrimary: '#ffffffff',
      textPrimary: '#ffffffff',
    },
  },
  onLight: {
    color: {
      accent: '#111111ff',
      iconPrimary: '#111111ff',
      textPrimary: '#111111ff',
    },
  },
};
