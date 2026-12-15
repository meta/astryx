// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies of the repository's doc app).
// Theme: butter from @astryxdesign/theme-butter.
import type {ThemeDefinition} from './Tokens';

export const butterTheme: ThemeDefinition = {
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
            leading: 1.2727,
            size: 44,
          },
          display3: {
            leading: 1.2222,
            size: 36,
          },
          heading1: {
            leading: 1.3793,
            size: 29,
          },
          heading2: {
            leading: 1.3333,
            size: 24,
          },
          heading3: {
            leading: 1.4,
            size: 20,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.5385,
            size: 13,
          },
          heading6: {
            leading: 1.4545,
            size: 11,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4,
            size: 20,
          },
          size: {
            base: 16,
            lg: 20,
            s2xl: 29,
            s2xs: 9,
            s3xl: 36,
            s3xs: 7,
            s4xl: 44,
            s4xs: 6,
            sm: 13,
            xl: 24,
            xs: 11,
          },
          supporting: {
            leading: 1.5385,
            size: 13,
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
            leading: 1.2727,
            size: 44,
          },
          display3: {
            leading: 1.2222,
            size: 36,
          },
          heading1: {
            leading: 1.3793,
            size: 29,
          },
          heading2: {
            leading: 1.3333,
            size: 24,
          },
          heading3: {
            leading: 1.4,
            size: 20,
          },
          heading4: {
            leading: 1.5,
            size: 16,
          },
          heading5: {
            leading: 1.5385,
            size: 13,
          },
          heading6: {
            leading: 1.4545,
            size: 11,
          },
          label: {
            leading: 1.5,
            size: 16,
          },
          large: {
            leading: 1.4,
            size: 20,
          },
          size: {
            base: 16,
            lg: 20,
            s2xl: 29,
            s2xs: 9,
            s3xl: 36,
            s3xs: 7,
            s4xl: 44,
            s4xs: 6,
            sm: 13,
            xl: 24,
            xs: 11,
          },
          supporting: {
            leading: 1.5385,
            size: 13,
          },
        },
      },
      when: {
        pointer: 'coarse',
        widthBelow: 1024,
      },
    },
  ],
  componentReport: {
    approximations: [
      {
        note: 'height → minHeight: a fixed height would clip words grown with the text-size setting (no caps)',
        property: 'height',
        rule: 'base',
        target: 'badge',
        value: '30px',
      },
    ],
    equivalent: [
      {
        property: 'fontFamily',
        rule: 'level:1',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'level:1',
        target: 'heading',
        value: 'var(--text-heading-1-size)',
      },
      {
        property: 'fontWeight',
        rule: 'level:1',
        target: 'heading',
        value: 'var(--text-heading-1-weight)',
      },
      {
        property: 'lineHeight',
        rule: 'level:1',
        target: 'heading',
        value: 'var(--text-heading-1-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'level:2',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'level:2',
        target: 'heading',
        value: 'var(--text-heading-2-size)',
      },
      {
        property: 'fontWeight',
        rule: 'level:2',
        target: 'heading',
        value: 'var(--text-heading-2-weight)',
      },
      {
        property: 'lineHeight',
        rule: 'level:2',
        target: 'heading',
        value: 'var(--text-heading-2-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'level:3',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'level:3',
        target: 'heading',
        value: 'var(--text-heading-3-size)',
      },
      {
        property: 'fontWeight',
        rule: 'level:3',
        target: 'heading',
        value: 'var(--text-heading-3-weight)',
      },
      {
        property: 'lineHeight',
        rule: 'level:3',
        target: 'heading',
        value: 'var(--text-heading-3-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'level:4',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'level:4',
        target: 'heading',
        value: 'var(--text-heading-4-size)',
      },
      {
        property: 'fontWeight',
        rule: 'level:4',
        target: 'heading',
        value: 'var(--text-heading-4-weight)',
      },
      {
        property: 'lineHeight',
        rule: 'level:4',
        target: 'heading',
        value: 'var(--text-heading-4-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'level:5',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'level:5',
        target: 'heading',
        value: 'var(--text-heading-5-size)',
      },
      {
        property: 'fontWeight',
        rule: 'level:5',
        target: 'heading',
        value: 'var(--text-heading-5-weight)',
      },
      {
        property: 'lineHeight',
        rule: 'level:5',
        target: 'heading',
        value: 'var(--text-heading-5-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'level:6',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'level:6',
        target: 'heading',
        value: 'var(--text-heading-6-size)',
      },
      {
        property: 'fontWeight',
        rule: 'level:6',
        target: 'heading',
        value: 'var(--text-heading-6-weight)',
      },
      {
        property: 'lineHeight',
        rule: 'level:6',
        target: 'heading',
        value: 'var(--text-heading-6-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:display-1',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'type:display-1',
        target: 'heading',
        value: 'var(--text-display-1-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:display-1',
        target: 'heading',
        value: 'var(--text-display-1-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:display-2',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'type:display-2',
        target: 'heading',
        value: 'var(--text-display-2-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:display-2',
        target: 'heading',
        value: 'var(--text-display-2-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:display-3',
        target: 'heading',
        value: 'var(--font-family-heading)',
      },
      {
        property: 'fontSize',
        rule: 'type:display-3',
        target: 'heading',
        value: 'var(--text-display-3-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:display-3',
        target: 'heading',
        value: 'var(--text-display-3-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:body',
        target: 'text',
        value: 'var(--font-family-body)',
      },
      {
        property: 'fontSize',
        rule: 'type:body',
        target: 'text',
        value: 'var(--text-body-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:body',
        target: 'text',
        value: 'var(--text-body-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:large',
        target: 'text',
        value: 'var(--font-family-body)',
      },
      {
        property: 'fontSize',
        rule: 'type:large',
        target: 'text',
        value: 'var(--text-large-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:large',
        target: 'text',
        value: 'var(--text-large-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:label',
        target: 'text',
        value: 'var(--font-family-body)',
      },
      {
        property: 'fontSize',
        rule: 'type:label',
        target: 'text',
        value: 'var(--text-label-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:label',
        target: 'text',
        value: 'var(--text-label-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:code',
        target: 'text',
        value: 'var(--font-family-code)',
      },
      {
        property: 'fontSize',
        rule: 'type:code',
        target: 'text',
        value: 'var(--text-code-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:code',
        target: 'text',
        value: 'var(--text-code-leading)',
      },
      {
        property: 'fontFamily',
        rule: 'type:supporting',
        target: 'text',
        value: 'var(--font-family-body)',
      },
      {
        property: 'fontSize',
        rule: 'type:supporting',
        target: 'text',
        value: 'var(--text-supporting-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:supporting',
        target: 'text',
        value: 'var(--text-supporting-leading)',
      },
      {
        property: 'fontSize',
        rule: 'type:display-1',
        target: 'text',
        value: 'var(--text-display-1-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:display-1',
        target: 'text',
        value: 'var(--text-display-1-leading)',
      },
      {
        property: 'fontSize',
        rule: 'type:display-2',
        target: 'text',
        value: 'var(--text-display-2-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:display-2',
        target: 'text',
        value: 'var(--text-display-2-leading)',
      },
      {
        property: 'fontSize',
        rule: 'type:display-3',
        target: 'text',
        value: 'var(--text-display-3-size)',
      },
      {
        property: 'lineHeight',
        rule: 'type:display-3',
        target: 'text',
        value: 'var(--text-display-3-leading)',
      },
    ],
    literals: [
      {
        property: 'color',
        rule: 'base',
        target: 'top-nav-heading',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: '--color-text-primary',
        rule: 'base',
        target: 'top-nav-heading',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'base',
        target: 'top-nav-item',
        value: {
          dark: '#fdee8ccc',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'selected',
        target: 'top-nav-item',
        value: {
          dark: '#fdee8cff',
          light: '#194ce8ff',
        },
      },
      {
        property: 'borderColor',
        rule: 'variant:secondary',
        target: 'button',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'variant:secondary',
        target: 'button',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'variant:ghost',
        target: 'button',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'backgroundColor',
        rule: 'variant:destructive',
        target: 'button',
        value: {
          dark: '#ffb09bff',
          light: '#ffd9cfff',
        },
      },
      {
        property: 'color',
        rule: 'variant:destructive',
        target: 'button',
        value: {
          dark: '#6f1400ff',
          light: '#3b0200ff',
        },
      },
      {
        property: 'backgroundColor',
        rule: 'variant:info',
        target: 'badge',
        value: '#4d82ffff',
      },
      {
        property: 'color',
        rule: 'variant:info',
        target: 'badge',
        value: '#1d1c11ff',
      },
      {
        property: 'backgroundColor',
        rule: 'variant:neutral',
        target: 'badge',
        value: '#fdee8cff',
      },
      {
        property: 'color',
        rule: 'variant:neutral',
        target: 'badge',
        value: '#194ce8ff',
      },
      {
        property: 'backgroundColor',
        rule: 'variant:success',
        target: 'badge',
        value: '#7bbf7aff',
      },
      {
        property: 'color',
        rule: 'variant:success',
        target: 'badge',
        value: '#1d1c11ff',
      },
      {
        property: 'backgroundColor',
        rule: 'variant:warning',
        target: 'badge',
        value: '#dfcf5bff',
      },
      {
        property: 'color',
        rule: 'variant:warning',
        target: 'badge',
        value: '#1d1c11ff',
      },
      {
        property: 'backgroundColor',
        rule: 'variant:error',
        target: 'badge',
        value: '#e56241ff',
      },
      {
        property: 'color',
        rule: 'variant:error',
        target: 'badge',
        value: '#1d1c11ff',
      },
      {
        property: '--color-info-muted',
        rule: 'status:info',
        target: 'banner',
        value: '#4d82ffff',
      },
      {
        property: '--color-on-info-muted',
        rule: 'status:info',
        target: 'banner',
        value: '#1d1c11ff',
      },
      {
        property: '--color-success-muted',
        rule: 'status:success',
        target: 'banner',
        value: '#7bbf7aff',
      },
      {
        property: '--color-on-success-muted',
        rule: 'status:success',
        target: 'banner',
        value: '#1d1c11ff',
      },
      {
        property: '--color-warning-muted',
        rule: 'status:warning',
        target: 'banner',
        value: '#dfcf5bff',
      },
      {
        property: '--color-on-warning-muted',
        rule: 'status:warning',
        target: 'banner',
        value: '#1d1c11ff',
      },
      {
        property: '--color-error-muted',
        rule: 'status:error',
        target: 'banner',
        value: '#e56241ff',
      },
      {
        property: '--color-on-error-muted',
        rule: 'status:error',
        target: 'banner',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:info',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:info',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:success',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:success',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:warning',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:warning',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:error',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:error',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:blue',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:blue',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:cyan',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:cyan',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:gray',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:gray',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:green',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:green',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:orange',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:orange',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:pink',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:pink',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:purple',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:purple',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:red',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:red',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:teal',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:teal',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:yellow',
        target: 'card',
        value: '#1d1c11ff',
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:yellow',
        target: 'card',
        value: '#605f52ff',
      },
      {
        property: '--color-text-primary',
        rule: 'variant:muted',
        target: 'card',
        value: {
          dark: '#f3f2e2ff',
          light: '#1d1c11ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:muted',
        target: 'card',
        value: {
          dark: '#adac9eff',
          light: '#605f52ff',
        },
      },
      {
        property: '--color-text-primary',
        rule: 'variant:default',
        target: 'card',
        value: {
          dark: '#f3f2e2ff',
          light: '#1d1c11ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:default',
        target: 'card',
        value: {
          dark: '#adac9eff',
          light: '#605f52ff',
        },
      },
      {
        property: 'backgroundColor',
        rule: 'base',
        target: 'progress-bar-track',
        value: {
          dark: '#725538ff',
          light: '#e5e3d4ff',
        },
      },
      {
        property: 'backgroundColor',
        rule: 'type:success',
        target: 'field-status',
        value: '#7bbf7aff',
      },
      {
        property: 'color',
        rule: 'type:success',
        target: 'field-status',
        value: '#1d1c11ff',
      },
      {
        property: 'backgroundColor',
        rule: 'type:warning',
        target: 'field-status',
        value: '#dfcf5bff',
      },
      {
        property: 'color',
        rule: 'type:warning',
        target: 'field-status',
        value: '#1d1c11ff',
      },
      {
        property: 'backgroundColor',
        rule: 'type:error',
        target: 'field-status',
        value: '#e56241ff',
      },
      {
        property: 'color',
        rule: 'type:error',
        target: 'field-status',
        value: '#1d1c11ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'text-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'text-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'text-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'text-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'text-input',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'text-input',
        value: '#e56241ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'text-area',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'text-area',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'text-area',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'text-area',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'text-area',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'text-area',
        value: '#e56241ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'number-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'number-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'number-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'number-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'number-input',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'number-input',
        value: '#e56241ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'date-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'date-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'date-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'date-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'date-input',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'date-input',
        value: '#e56241ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'time-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'time-input',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'time-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'time-input',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'time-input',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'time-input',
        value: '#e56241ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'selector',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'selector',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'selector',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'selector',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'selector',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'selector',
        value: '#e56241ff',
      },
      {
        property: 'borderColor',
        rule: 'variant:secondary :not(.astryx-input-group *)',
        target: 'selector',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'variant:secondary :not(.astryx-input-group *)',
        target: 'selector',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'multi-selector',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'multi-selector',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'multi-selector',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'multi-selector',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'multi-selector',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'multi-selector',
        value: '#e56241ff',
      },
      {
        property: 'borderColor',
        rule: 'variant:secondary :not(.astryx-input-group *)',
        target: 'multi-selector',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'variant:secondary :not(.astryx-input-group *)',
        target: 'multi-selector',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'borderColor',
        rule: 'variant:secondary',
        target: 'complex-selector',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: 'color',
        rule: 'variant:secondary',
        target: 'complex-selector',
        value: {
          dark: '#fdee8cff',
          light: '#225bffff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'typeahead',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'typeahead',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'typeahead',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'typeahead',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'typeahead',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'typeahead',
        value: '#e56241ff',
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'tokenizer',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'tokenizer',
        value: {
          dark: '#7bbf7aff',
          light: '#4a984aff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'tokenizer',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'tokenizer',
        value: {
          dark: '#dfcf5bff',
          light: '#958500ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'tokenizer',
        value: '#e56241ff',
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'tokenizer',
        value: '#e56241ff',
      },
    ],
    unsupported: [
      {
        kind: 'unmapped',
        property: ':where(.astryx-chat-composer *) borderRadius',
        reason:
          'selector :where(.astryx-chat-composer *) has no React Native state',
        rule: 'base',
        target: 'chat-send-button',
        value: '16px',
      },
      {
        kind: 'unmapped',
        property:
          ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary',
        reason:
          'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state',
        rule: 'selected',
        target: 'item',
        value: 'light-dark(#4a4732, #605f52)',
      },
      {
        kind: 'unmapped',
        property:
          ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary',
        reason:
          'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state',
        rule: 'selected',
        target: 'item',
        value: 'light-dark(#4a4732, #605f52)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'selected',
        target: 'item',
        value: 'light-dark(#725538, #f0edd4)',
      },
      {
        kind: 'unmapped',
        property:
          ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary',
        reason:
          'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state',
        rule: 'selected',
        target: 'tree-list-item',
        value: 'light-dark(#4a4732, #605f52)',
      },
      {
        kind: 'unmapped',
        property:
          ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary',
        reason:
          'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state',
        rule: 'selected',
        target: 'tree-list-item',
        value: 'light-dark(#4a4732, #605f52)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'selected',
        target: 'tree-list-item',
        value: 'light-dark(#725538, #f0edd4)',
      },
      {
        kind: 'unmapped',
        property:
          ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary',
        reason:
          'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state',
        rule: 'variant:number',
        target: 'citation',
        value: 'light-dark(#4a4732, #605f52)',
      },
      {
        kind: 'unmapped',
        property:
          ':where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) --color-text-secondary',
        reason:
          'selector :where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) *):not(:where(:is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) :is(.astryx-card[data-variant="blue"], .astryx-card[data-variant="cyan"], .astryx-card[data-variant="gray"], .astryx-card[data-variant="green"], .astryx-card[data-variant="orange"], .astryx-card[data-variant="pink"], .astryx-card[data-variant="purple"], .astryx-card[data-variant="red"], .astryx-card[data-variant="teal"], .astryx-card[data-variant="yellow"]) :is(.astryx-card[data-variant="default"], .astryx-card[data-variant="muted"], .astryx-clickable-card[data-variant="default"], .astryx-clickable-card[data-variant="muted"], .astryx-selectable-card[data-variant="default"], .astryx-selectable-card[data-variant="muted"], .astryx-section[data-variant="section"], .astryx-section[data-variant="muted"], .astryx-app-shell[data-variant="surface"], .astryx-app-shell[data-variant="section"], .astryx-app-shell-header[data-variant="surface"], .astryx-app-shell-sidenav[data-variant="surface"], .astryx-layout-panel, .astryx-layout-content, .astryx-code, .astryx-avatar, .astryx-avatar-group-overflow, .astryx-segmented-control-item[data-selected="selected"], .astryx-step-indicator[data-progress="not-started"], .astryx-banner-content, .astryx-input-group-text, .astryx-text-input, .astryx-text-area, .astryx-number-input, .astryx-date-input, .astryx-date-range-input, .astryx-date-time-input-date-segment, .astryx-date-time-input-time-segment, .astryx-time-input, .astryx-file-input, .astryx-typeahead, .astryx-tokenizer, .astryx-selector[data-variant="input"], .astryx-multi-selector[data-variant="input"], .astryx-selector-popup, .astryx-multi-selector-popup, .astryx-dropdown-menu, .astryx-dropdown-menu-radio, .astryx-context-menu, .astryx-popover, .astryx-hover-card, .astryx-dialog, .astryx-drawer, .astryx-bottom-sheet, .astryx-chat-composer-drawer) *)) has no React Native state',
        rule: 'variant:number',
        target: 'citation',
        value: 'light-dark(#4a4732, #605f52)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:number',
        target: 'citation',
        value: 'light-dark(#725538, #f0edd4)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'mode:dropzone',
        target: 'file-input',
        value: 'light-dark(#725538, #f0edd4)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'file-input',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'file-input',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'file-input',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'hover',
        property: ':hover backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'selected',
        target: 'top-nav-item',
        value: 'var(--color-overlay-hover)',
      },
      {
        kind: 'hover',
        property: ':hover backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'button',
        value: 'light-dark(#225bff14, #fdee8c14)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:blue',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:cyan',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:gray',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:green',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:orange',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:pink',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:purple',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:red',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:teal',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:yellow',
        target: 'card',
        value: '#194ce8',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:muted',
        target: 'card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:default',
        target: 'card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:section',
        target: 'section',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:section',
        target: 'section',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:section',
        target: 'section',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:muted',
        target: 'section',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:muted',
        target: 'section',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:muted',
        target: 'section',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'computed',
        property: 'backgroundColor',
        reason: 'a computed colour React Native cannot express',
        rule: 'variant:neutral',
        target: 'progress-bar-fill',
        value: 'light-dark(var(--color-text-secondary), #d6d3b8)',
      },
      {
        kind: 'computed',
        property: 'backgroundColor',
        reason: 'a computed colour React Native cannot express',
        rule: 'variant:disabled',
        target: 'progress-bar-fill',
        value: 'light-dark(var(--color-text-secondary), #d6d3b8)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'text-input',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'text-input',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'text-input',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'text-area',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'text-area',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'text-area',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'number-input',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'number-input',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'number-input',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'date-input',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'date-input',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'date-input',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'time-input',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'time-input',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'time-input',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'hover',
        property:
          ':hover:not([data-disabled], [data-readonly], .astryx-input-group *) backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'selector',
        value: 'light-dark(#225bff14, #fdee8c14)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:input',
        target: 'selector',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:input',
        target: 'selector',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:input',
        target: 'selector',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'hover',
        property:
          ':hover:not([data-disabled], [data-readonly], .astryx-input-group *) backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'multi-selector',
        value: 'light-dark(#225bff14, #fdee8c14)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:input',
        target: 'multi-selector',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:input',
        target: 'multi-selector',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'variant:input',
        target: 'multi-selector',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'hover',
        property:
          ':hover:not(:has(> :is(:disabled, [aria-disabled="true"]))) backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'complex-selector',
        value: 'light-dark(#225bff14, #fdee8c14)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'typeahead',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'typeahead',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'typeahead',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'tokenizer',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'tokenizer',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'tokenizer',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:default',
        target: 'clickable-card',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:default',
        target: 'clickable-card',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:default',
        target: 'clickable-card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:muted',
        target: 'clickable-card',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:muted',
        target: 'clickable-card',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:muted',
        target: 'clickable-card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:default',
        target: 'selectable-card',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:default',
        target: 'selectable-card',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:default',
        target: 'selectable-card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:muted',
        target: 'selectable-card',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:muted',
        target: 'selectable-card',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:muted',
        target: 'selectable-card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:section',
        target: 'app-shell',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:section',
        target: 'app-shell',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:section',
        target: 'app-shell',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell-header',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell-header',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell-header',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell-sidenav',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell-sidenav',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'variant:surface',
        target: 'app-shell-sidenav',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'layout-panel',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'layout-panel',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'layout-panel',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'layout-content',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'layout-content',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'layout-content',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'code',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'code',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'code',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'avatar',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'avatar',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'avatar',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'avatar-group-overflow',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'avatar-group-overflow',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'avatar-group-overflow',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'selected',
        target: 'segmented-control-item',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'selected',
        target: 'segmented-control-item',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'selected',
        target: 'segmented-control-item',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'progress:not-started',
        target: 'step-indicator',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'progress:not-started',
        target: 'step-indicator',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'progress:not-started',
        target: 'step-indicator',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property:
          ':nth-child(even of :not([data-expansion-panel])) --color-text-primary',
        reason:
          'selector :nth-child(even of :not([data-expansion-panel])) has no React Native state',
        rule: 'striped',
        target: 'table-row',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property:
          ':nth-child(even of :not([data-expansion-panel])) --color-text-secondary',
        reason:
          'selector :nth-child(even of :not([data-expansion-panel])) has no React Native state',
        rule: 'striped',
        target: 'table-row',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property:
          ':nth-child(even of :not([data-expansion-panel])) --color-text-accent',
        reason:
          'selector :nth-child(even of :not([data-expansion-panel])) has no React Native state',
        rule: 'striped',
        target: 'table-row',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: ':nth-child(even of :not([data-expansion-panel])) color',
        reason:
          'selector :nth-child(even of :not([data-expansion-panel])) has no React Native state',
        rule: 'striped',
        target: 'table-row',
        value: 'var(--color-text-primary)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'banner-content',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'banner-content',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'banner-content',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'input-group-text',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'input-group-text',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason:
          'no React Native part of this component reads this custom property',
        rule: 'base',
        target: 'input-group-text',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-range-input',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-range-input',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-range-input',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-time-input-date-segment',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-time-input-date-segment',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-time-input-date-segment',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-time-input-time-segment',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-time-input-time-segment',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'date-time-input-time-segment',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'selector-popup',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'selector-popup',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'selector-popup',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'multi-selector-popup',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'multi-selector-popup',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'multi-selector-popup',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dropdown-menu',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dropdown-menu',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dropdown-menu',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dropdown-menu-radio',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dropdown-menu-radio',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dropdown-menu-radio',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'context-menu',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'context-menu',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'context-menu',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'popover',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'popover',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'popover',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'hover-card',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'hover-card',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'hover-card',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dialog',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dialog',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'dialog',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'drawer',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'drawer',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'drawer',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'bottom-sheet',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'bottom-sheet',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'bottom-sheet',
        value: 'light-dark(#225bff, #fdee8c)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-primary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'chat-composer-drawer',
        value: 'light-dark(#1d1c11, #f3f2e2)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-secondary',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'chat-composer-drawer',
        value: 'light-dark(#605f52, #adac9e)',
      },
      {
        kind: 'unmapped',
        property: '--color-text-accent',
        reason: 'no React Native component draws this target',
        rule: 'base',
        target: 'chat-composer-drawer',
        value: 'light-dark(#225bff, #fdee8c)',
      },
    ],
  },
  components: {
    Badge: [
      {
        root: {
          minHeight: 30,
          paddingHorizontal: '$space.s3',
          paddingVertical: 0,
        },
        when: {},
      },
      {
        root: {
          backgroundColor: '#4d82ffff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'info',
        },
      },
      {
        root: {
          backgroundColor: '#fdee8cff',
        },
        text: {
          color: '#194ce8ff',
        },
        when: {
          variant: 'neutral',
        },
      },
      {
        root: {
          backgroundColor: '#7bbf7aff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'success',
        },
      },
      {
        root: {
          backgroundColor: '#dfcf5bff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '#e56241ff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          variant: 'error',
        },
      },
    ],
    Banner: [
      {
        root: {
          backgroundColor: '#4d82ffff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'info',
        },
      },
      {
        root: {
          backgroundColor: '#7bbf7aff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'success',
        },
      },
      {
        root: {
          backgroundColor: '#dfcf5bff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '#e56241ff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    Button: [
      {
        root: {
          paddingHorizontal: '$space.s4',
        },
        when: {},
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          variant: 'secondary',
        },
      },
      {
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          variant: 'ghost',
        },
      },
      {
        root: {
          backgroundColor: {
            dark: '#ffb09bff',
            light: '#ffd9cfff',
          },
        },
        text: {
          color: {
            dark: '#6f1400ff',
            light: '#3b0200ff',
          },
        },
        when: {
          variant: 'destructive',
        },
      },
    ],
    Card: [
      {
        root: {
          borderRadius: '$radius.container',
          padding: '$space.s4',
        },
        when: {},
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'info',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'success',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'warning',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'error',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'blue',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'cyan',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'gray',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'green',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'orange',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'pink',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'purple',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'red',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'teal',
        },
      },
      {
        scope: {
          'color.textPrimary': '#1d1c11ff',
          'color.textSecondary': '#605f52ff',
        },
        when: {
          variant: 'yellow',
        },
      },
      {
        scope: {
          'color.textPrimary': {
            dark: '#f3f2e2ff',
            light: '#1d1c11ff',
          },
          'color.textSecondary': {
            dark: '#adac9eff',
            light: '#605f52ff',
          },
        },
        when: {
          variant: 'muted',
        },
      },
      {
        scope: {
          'color.textPrimary': {
            dark: '#f3f2e2ff',
            light: '#1d1c11ff',
          },
          'color.textSecondary': {
            dark: '#adac9eff',
            light: '#605f52ff',
          },
        },
        when: {
          variant: 'default',
        },
      },
    ],
    ComplexSelector: [
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          variant: 'secondary',
        },
      },
    ],
    DateInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    FieldStatus: [
      {
        root: {
          backgroundColor: '#7bbf7aff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          type: 'success',
        },
      },
      {
        root: {
          backgroundColor: '#dfcf5bff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          type: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '#e56241ff',
        },
        text: {
          color: '#1d1c11ff',
        },
        when: {
          type: 'error',
        },
      },
    ],
    MultiSelector: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          inputGroup: 'false',
          variant: 'secondary',
        },
      },
    ],
    NumberInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    ProgressBarFill: [
      {
        root: {
          backgroundColor: '$color.success',
        },
        when: {
          variant: 'success',
        },
      },
      {
        root: {
          backgroundColor: '$color.warning',
        },
        when: {
          variant: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '$color.error',
        },
        when: {
          variant: 'error',
        },
      },
    ],
    ProgressBarMark: [
      {
        root: {
          backgroundColor: '$color.onSuccess',
        },
        when: {
          placement: 'fill',
          variant: 'success',
        },
      },
      {
        root: {
          backgroundColor: '$color.onWarning',
        },
        when: {
          placement: 'fill',
          variant: 'warning',
        },
      },
      {
        root: {
          backgroundColor: '$color.onError',
        },
        when: {
          placement: 'fill',
          variant: 'error',
        },
      },
    ],
    ProgressBarTrack: [
      {
        root: {
          backgroundColor: {
            dark: '#725538ff',
            light: '#e5e3d4ff',
          },
        },
        when: {},
      },
    ],
    Section: [
      {
        root: {
          padding: '$space.s4',
        },
        when: {},
      },
    ],
    Selector: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {
          inputGroup: 'false',
          variant: 'secondary',
        },
      },
    ],
    Text: [
      {
        text: {
          fontFamily: [
            'Sarina',
            'Brush Script MT',
            'Snell Roundhand',
            'cursive',
          ],
        },
        when: {
          type: 'display-1',
        },
      },
      {
        text: {
          fontFamily: [
            'Sarina',
            'Brush Script MT',
            'Snell Roundhand',
            'cursive',
          ],
        },
        when: {
          type: 'display-2',
        },
      },
      {
        text: {
          fontFamily: [
            'Sarina',
            'Brush Script MT',
            'Snell Roundhand',
            'cursive',
          ],
        },
        when: {
          type: 'display-3',
        },
      },
    ],
    TextArea: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    TextInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    TimeInput: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    Tokenizer: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
    TopNavHeading: [
      {
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#225bffff',
          },
        },
        when: {},
      },
    ],
    TopNavItem: [
      {
        text: {
          color: {
            dark: '#fdee8ccc',
            light: '#225bffff',
          },
        },
        when: {},
      },
      {
        root: {
          backgroundColor: 'transparent',
        },
        text: {
          color: {
            dark: '#fdee8cff',
            light: '#194ce8ff',
          },
        },
        when: {
          selected: 'true',
        },
      },
      {
        root: {
          backgroundColor: '$color.overlayPressed',
        },
        when: {
          pressed: 'true',
          selected: 'true',
        },
      },
    ],
    Typeahead: [
      {
        root: {
          borderColor: '$color.borderControl',
          paddingHorizontal: '$space.s3',
          paddingVertical: '$space.s2',
        },
        when: {},
      },
      {
        icon: {
          color: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        root: {
          borderColor: {
            dark: '#7bbf7aff',
            light: '#4a984aff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        root: {
          borderColor: {
            dark: '#dfcf5bff',
            light: '#958500ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: '#e56241ff',
        },
        root: {
          borderColor: '#e56241ff',
        },
        when: {
          status: 'error',
        },
      },
    ],
  },
  dark: {
    color: {
      accent: '#fdee8cff',
      accentMuted: '#fdee8c40',
      backgroundBlue: '#dbe1ffff',
      backgroundBody: '#261a13ff',
      backgroundCard: '#3a2a1fff',
      backgroundCyan: '#a9eff0ff',
      backgroundErrorInverted: '#e3193bff',
      backgroundGray: '#f0edd4ff',
      backgroundGreen: '#cdedccff',
      backgroundInverted: '#fdfbe4ff',
      backgroundMuted: '#3a2a1fff',
      backgroundOrange: '#ffdcb6ff',
      backgroundPink: '#ffd5fbff',
      backgroundPopover: '#3a2a1fff',
      backgroundPurple: '#f2daffff',
      backgroundRed: '#ffd9cfff',
      backgroundSurface: '#2e2117ff',
      backgroundTeal: '#b0f0d7ff',
      backgroundYellow: '#eedf75ff',
      border: '#f3f2e21a',
      borderBlue: '#bdc5ebff',
      borderControl: '#79786aff',
      borderCyan: '#8dd2d3ff',
      borderEmphasized: '#939184ff',
      borderError: '#ffb09bff',
      borderGray: '#d6d3b8ff',
      borderGreen: '#a8d4a6ff',
      borderInfo: '#81a9ffff',
      borderOrange: '#f2bd81ff',
      borderPink: '#f0b3e8ff',
      borderPurple: '#ddb9f6ff',
      borderRed: '#ffb09bff',
      borderSuccess: '#a8d4a6ff',
      borderTeal: '#94d3bbff',
      borderWarning: '#eedf75ff',
      borderYellow: '#bcae4eff',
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
      error: '#ffc5b5ff',
      errorMuted: '#ffc5b540',
      iconAccent: '#fdee8cff',
      iconBlue: '#203a6cff',
      iconCyan: '#004649ff',
      iconDisabled: '#605f52ff',
      iconError: '#ffb09bff',
      iconGray: '#4a4732ff',
      iconGreen: '#063c0aff',
      iconInfo: '#81a9ffff',
      iconOrange: '#622e00ff',
      iconPink: '#6c0a68ff',
      iconPrimary: '#f3f2e2ff',
      iconPurple: '#52237bff',
      iconRed: '#6f1400ff',
      iconSecondary: '#adac9eff',
      iconSuccess: '#a8d4a6ff',
      iconTeal: '#00482dff',
      iconWarning: '#eedf75ff',
      iconYellow: '#443c00ff',
      info: '#81a9ffff',
      infoMuted: '#dbe1ffff',
      neutral: '#f3f2e21a',
      onAccent: '#1d1c11ff',
      onDark: '#ffffffff',
      onError: '#4c0700ff',
      onErrorMuted: '#ffd9cfff',
      onInfo: '#1d1c11ff',
      onInfoMuted: '#203a6cff',
      onLight: '#1d1c11ff',
      onSuccess: '#013004ff',
      onSuccessMuted: '#a8d4a6ff',
      onWarning: '#2c2600ff',
      onWarningMuted: '#eedf75ff',
      overlay: '#261a13cc',
      overlayHover: '#f3f2e20d',
      overlayPressed: '#f3f2e21a',
      shadow: '#0000004d',
      skeleton: '#49473bff',
      success: '#83bc82ff',
      successMuted: '#83bc8240',
      syntaxAdded: '#83bc8210',
      syntaxAddedMarker: '#adac9eff',
      syntaxAttribute: '#bcae4eff',
      syntaxBackground: '#131107ff',
      syntaxComment: '#adac9eff',
      syntaxConstant: '#f2bd81ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#bdc5ebff',
      syntaxKeyword: '#ddb9f6ff',
      syntaxNumber: '#f2bd81ff',
      syntaxOperator: '#adac9eff',
      syntaxProperty: '#94d3bbff',
      syntaxPunctuation: '#adac9eff',
      syntaxRemoved: '#ffc5b510',
      syntaxRemovedMarker: '#adac9eff',
      syntaxString: '#a8d4a6ff',
      syntaxTag: '#ffb09bff',
      syntaxType: '#ddb9f6ff',
      syntaxVariable: '#adac9eff',
      textAccent: '#fdee8cff',
      textBlue: '#203a6cff',
      textCyan: '#004649ff',
      textDisabled: '#605f52ff',
      textError: '#ffb09bff',
      textGray: '#4a4732ff',
      textGreen: '#063c0aff',
      textInfo: '#81a9ffff',
      textOrange: '#622e00ff',
      textPink: '#6c0a68ff',
      textPrimary: '#f3f2e2ff',
      textPurple: '#52237bff',
      textRed: '#6f1400ff',
      textSecondary: '#adac9eff',
      textSuccess: '#a8d4a6ff',
      textTeal: '#00482dff',
      textWarning: '#eedf75ff',
      textYellow: '#443c00ff',
      tintHover: '#ffffffff',
      track: '#5a5e66ff',
      warning: '#cdbe59ff',
      warningMuted: '#cdbe5940',
    },
    focus: {
      outlineColor: '#fdee8cff',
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
        leading: 1.283,
        size: 53,
        weight: 400,
      },
      display2: {
        leading: 1.2093,
        size: 43,
        weight: 400,
      },
      display3: {
        leading: 1.2941,
        size: 34,
        weight: 400,
      },
      family: {
        body: [
          'Outfit',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        code: ['JetBrains Mono', 'SF Mono', 'Monaco', 'Consolas', 'monospace'],
        heading: [
          'Outfit',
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
        size: 27,
        weight: 600,
      },
      heading2: {
        leading: 1.4545,
        size: 22,
        weight: 600,
      },
      heading3: {
        leading: 1.5556,
        size: 18,
        weight: 700,
      },
      heading4: {
        leading: 1.4286,
        size: 14,
        weight: 700,
      },
      heading5: {
        leading: 1.4545,
        size: 11,
        weight: 600,
      },
      heading6: {
        leading: 1.7778,
        size: 9,
        weight: 600,
      },
      label: {
        leading: 1.4286,
        size: 14,
        weight: 500,
      },
      large: {
        leading: 1.5556,
        size: 18,
        weight: 600,
      },
      size: {
        base: 14,
        lg: 18,
        s2xl: 27,
        s2xs: 7,
        s3xl: 34,
        s3xs: 6,
        s4xl: 43,
        s4xs: 5,
        s5xl: 53,
        sm: 11,
        xl: 22,
        xs: 9,
      },
      supporting: {
        leading: 1.4545,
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
      element: 8,
      full: 9999,
      inner: 6,
      none: 0,
      page: 24,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#1d1c1126',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#821b0030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#79786a30',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#79786a50',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#004a0530',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#51470030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
    },
    size: {
      borderWidth: 1,
      elementLg: 48,
      elementMd: 40,
      elementSm: 32,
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
      accent: '#225bffff',
      accentMuted: '#225bff33',
      backgroundBlue: '#dbe1ffff',
      backgroundBody: '#fdfbe4ff',
      backgroundCard: '#ffffffff',
      backgroundCyan: '#a9eff0ff',
      backgroundErrorInverted: '#aa071eff',
      backgroundGray: '#f0edd4ff',
      backgroundGreen: '#caeec8ff',
      backgroundInverted: '#1d1c11ff',
      backgroundMuted: '#f3f2e2ff',
      backgroundOrange: '#ffdcb6ff',
      backgroundPink: '#ffd5fbff',
      backgroundPopover: '#ffffffff',
      backgroundPurple: '#f2daffff',
      backgroundRed: '#ffd9cfff',
      backgroundSurface: '#ffffffff',
      backgroundTeal: '#b0f0d7ff',
      backgroundYellow: '#f0df72ff',
      border: '#e5e3d4ff',
      borderBlue: '#bdc5ebff',
      borderControl: '#89877aff',
      borderCyan: '#8dd2d3ff',
      borderEmphasized: '#c7c4b2ff',
      borderError: '#6f1400ff',
      borderGray: '#d6d3b8ff',
      borderGreen: '#a2d7a0ff',
      borderInfo: '#225bffff',
      borderOrange: '#f2bd81ff',
      borderPink: '#f0b3e8ff',
      borderPurple: '#ddb9f6ff',
      borderRed: '#ffb09bff',
      borderSuccess: '#004a05ff',
      borderTeal: '#94d3bbff',
      borderWarning: '#443c00ff',
      borderYellow: '#bfae35ff',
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
      error: '#821b00ff',
      errorMuted: '#821b0033',
      iconAccent: '#225bffff',
      iconBlue: '#203a6cff',
      iconCyan: '#004649ff',
      iconDisabled: '#adac9eff',
      iconError: '#6f1400ff',
      iconGray: '#4a4732ff',
      iconGreen: '#004a05ff',
      iconInfo: '#225bffff',
      iconOrange: '#622e00ff',
      iconPink: '#6c0a68ff',
      iconPrimary: '#1d1c11ff',
      iconPurple: '#52237bff',
      iconRed: '#6f1400ff',
      iconSecondary: '#605f52ff',
      iconSuccess: '#004a05ff',
      iconTeal: '#00482dff',
      iconWarning: '#443c00ff',
      iconYellow: '#443c00ff',
      info: '#225bffff',
      infoMuted: '#dbe1ffff',
      neutral: '#1d1c110f',
      onAccent: '#ffffffff',
      onDark: '#ffffffff',
      onError: '#ffece7ff',
      onErrorMuted: '#6f1400ff',
      onInfo: '#ffffffff',
      onInfoMuted: '#203a6cff',
      onLight: '#1d1c11ff',
      onSuccess: '#b6e3b4ff',
      onSuccessMuted: '#004a05ff',
      onWarning: '#fff7c0ff',
      onWarningMuted: '#443c00ff',
      overlay: '#1d1c1180',
      overlayHover: '#1d1c110d',
      overlayPressed: '#1d1c111a',
      shadow: '#1d1c111a',
      skeleton: '#e5e3d4ff',
      success: '#004a05ff',
      successMuted: '#004a0533',
      syntaxAdded: '#004a050d',
      syntaxAddedMarker: '#605f52ff',
      syntaxAttribute: '#443c00ff',
      syntaxBackground: '#fdfbe4ff',
      syntaxComment: '#605f52ff',
      syntaxConstant: '#622e00ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#203a6cff',
      syntaxKeyword: '#52237bff',
      syntaxNumber: '#622e00ff',
      syntaxOperator: '#605f52ff',
      syntaxProperty: '#00482dff',
      syntaxPunctuation: '#605f52ff',
      syntaxRemoved: '#821b000d',
      syntaxRemovedMarker: '#605f52ff',
      syntaxString: '#004a05ff',
      syntaxTag: '#6f1400ff',
      syntaxType: '#52237bff',
      syntaxVariable: '#605f52ff',
      textAccent: '#225bffff',
      textBlue: '#203a6cff',
      textCyan: '#004649ff',
      textDisabled: '#adac9eff',
      textError: '#6f1400ff',
      textGray: '#4a4732ff',
      textGreen: '#004a05ff',
      textInfo: '#225bffff',
      textOrange: '#622e00ff',
      textPink: '#6c0a68ff',
      textPrimary: '#1d1c11ff',
      textPurple: '#52237bff',
      textRed: '#6f1400ff',
      textSecondary: '#605f52ff',
      textSuccess: '#004a05ff',
      textTeal: '#00482dff',
      textWarning: '#443c00ff',
      textYellow: '#443c00ff',
      tintHover: '#000000ff',
      track: '#ccd3dbff',
      warning: '#514700ff',
      warningMuted: '#51470033',
    },
    focus: {
      outlineColor: '#225bffff',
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
        leading: 1.283,
        size: 53,
        weight: 400,
      },
      display2: {
        leading: 1.2093,
        size: 43,
        weight: 400,
      },
      display3: {
        leading: 1.2941,
        size: 34,
        weight: 400,
      },
      family: {
        body: [
          'Outfit',
          '-apple-system',
          'BlinkMacSystemFont',
          'Segoe UI',
          'Roboto',
          'Helvetica',
          'Arial',
          'sans-serif',
        ],
        code: ['JetBrains Mono', 'SF Mono', 'Monaco', 'Consolas', 'monospace'],
        heading: [
          'Outfit',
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
        size: 27,
        weight: 600,
      },
      heading2: {
        leading: 1.4545,
        size: 22,
        weight: 600,
      },
      heading3: {
        leading: 1.5556,
        size: 18,
        weight: 700,
      },
      heading4: {
        leading: 1.4286,
        size: 14,
        weight: 700,
      },
      heading5: {
        leading: 1.4545,
        size: 11,
        weight: 600,
      },
      heading6: {
        leading: 1.7778,
        size: 9,
        weight: 600,
      },
      label: {
        leading: 1.4286,
        size: 14,
        weight: 500,
      },
      large: {
        leading: 1.5556,
        size: 18,
        weight: 600,
      },
      size: {
        base: 14,
        lg: 18,
        s2xl: 27,
        s2xs: 7,
        s3xl: 34,
        s3xs: 6,
        s4xl: 43,
        s4xs: 5,
        s5xl: 53,
        sm: 11,
        xl: 22,
        xs: 9,
      },
      supporting: {
        leading: 1.4545,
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
      element: 8,
      full: 9999,
      inner: 6,
      none: 0,
      page: 24,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#1d1c1126',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#821b0030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#79786a30',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#79786a50',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#004a0530',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#51470030',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#1d1c110d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#1d1c111a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
    },
    size: {
      borderWidth: 1,
      elementLg: 48,
      elementMd: 40,
      elementSm: 32,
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
    dark: {},
    light: {},
  },
  name: 'butter',
  onDark: {
    color: {
      accent: '#ffffffff',
      iconPrimary: '#ffffffff',
      textPrimary: '#ffffffff',
    },
  },
  onLight: {
    color: {
      accent: '#1d1c11ff',
      iconPrimary: '#1d1c11ff',
      textPrimary: '#1d1c11ff',
    },
  },
};
