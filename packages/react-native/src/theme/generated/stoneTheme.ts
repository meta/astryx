// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's theme data (scripts/theme/themes.config.mjs names the themes).
// Source: @astryxdesign/core 0.7.25, @astryxdesign/theme-neutral 0.7.25, @astryxdesign/theme-stone 0.7.25, @astryxdesign/theme-matcha 0.7.25, @astryxdesign/theme-gothic 0.7.25, @astryxdesign/theme-chocolate 0.7.25, @astryxdesign/theme-butter 0.7.25, @astryxdesign/theme-y2k 0.7.25 (build-time devDependencies of the repository's doc app).
// Theme: stone from @astryxdesign/theme-stone.
import type {ThemeDefinition} from './Tokens';

export const stoneTheme: ThemeDefinition = {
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
    approximations: [],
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
        property: 'fontFamily',
        rule: 'type:display-1',
        target: 'text',
        value: 'var(--font-family-heading)',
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
        property: 'fontFamily',
        rule: 'type:display-2',
        target: 'text',
        value: 'var(--font-family-heading)',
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
        property: 'fontFamily',
        rule: 'type:display-3',
        target: 'text',
        value: 'var(--font-family-heading)',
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
        property: 'backgroundColor',
        rule: 'variant:accent',
        target: 'progress-bar-fill',
        value: {
          dark: '#b6c8e1ff',
          light: '#516074ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'text-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'text-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'text-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'text-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'text-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'text-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'text-area',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'text-area',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'text-area',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'text-area',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'text-area',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'text-area',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'number-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'number-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'number-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'number-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'number-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'number-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'date-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'date-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'date-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'date-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'date-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'date-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'time-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'time-input',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'time-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'time-input',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'time-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'time-input',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'selector',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'selector',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'selector',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'selector',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'selector',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'selector',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'multi-selector',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'multi-selector',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'multi-selector',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'multi-selector',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'multi-selector',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'multi-selector',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'typeahead',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'typeahead',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'typeahead',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'typeahead',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'typeahead',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'typeahead',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-border-success',
        rule: 'status:success',
        target: 'tokenizer',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-icon-success',
        rule: 'status:success',
        target: 'tokenizer',
        value: {
          dark: '#90ba8aff',
          light: '#609757ff',
        },
      },
      {
        property: '--color-border-warning',
        rule: 'status:warning',
        target: 'tokenizer',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-icon-warning',
        rule: 'status:warning',
        target: 'tokenizer',
        value: {
          dark: '#c2af6eff',
          light: '#a08c36ff',
        },
      },
      {
        property: '--color-border-error',
        rule: 'status:error',
        target: 'tokenizer',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-icon-error',
        rule: 'status:error',
        target: 'tokenizer',
        value: {
          dark: '#c6a29cff',
          light: '#a98984ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:muted',
        target: 'card',
        value: {
          dark: '#c6c6cfff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:blue',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:cyan',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:gray',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:green',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:orange',
        target: 'card',
        value: {
          dark: '#e2e2e8ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:pink',
        target: 'card',
        value: {
          dark: '#e2e2e8ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:purple',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:red',
        target: 'card',
        value: {
          dark: '#e2e2e8ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:teal',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
      {
        property: '--color-text-secondary',
        rule: 'variant:yellow',
        target: 'card',
        value: {
          dark: '#f0f0f9ff',
          light: '#525259ff',
        },
      },
    ],
    unsupported: [
      {
        kind: 'hover',
        property: ':hover backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'button',
        value: 'var(--color-neutral)',
      },
      {
        kind: 'computed',
        property: 'backgroundColor',
        reason: 'a computed colour React Native cannot express',
        rule: 'variant:neutral',
        target: 'progress-bar-fill',
        value: 'light-dark(var(--color-text-secondary), #c6c6cf)',
      },
      {
        kind: 'computed',
        property: 'backgroundColor',
        reason: 'a computed colour React Native cannot express',
        rule: 'variant:disabled',
        target: 'progress-bar-fill',
        value: 'light-dark(var(--color-text-secondary), #c6c6cf)',
      },
      {
        kind: 'computed',
        property: 'backgroundColor',
        reason: 'a computed colour React Native cannot express',
        rule: 'placement:fill+variant:accent',
        target: 'progress-bar-mark',
        value: 'light-dark(#ffffff, var(--color-on-light))',
      },
      {
        kind: 'hover',
        property:
          ':hover:not([data-disabled], [data-readonly], .astryx-input-group *) backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'selector',
        value: 'var(--color-neutral)',
      },
      {
        kind: 'hover',
        property:
          ':hover:not([data-disabled], [data-readonly], .astryx-input-group *) backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'multi-selector',
        value: 'var(--color-neutral)',
      },
      {
        kind: 'hover',
        property:
          ':hover:not(:has(> :is(:disabled, [aria-disabled="true"]))) backgroundColor',
        reason:
          "hover-only: a touch screen has no pointer hover (the press feedback stays the library's)",
        rule: 'variant:secondary',
        target: 'complex-selector',
        value: 'var(--color-neutral)',
      },
    ],
  },
  components: {
    Badge: [
      {
        root: {
          backgroundColor: '$color.backgroundBlue',
        },
        text: {
          color: '$color.textBlue',
        },
        when: {
          variant: 'info',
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
          variant: 'neutral',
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
          variant: 'success',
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
          variant: 'warning',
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
          variant: 'error',
        },
      },
    ],
    Banner: [
      {
        root: {
          backgroundColor: '$color.backgroundBlue',
        },
        text: {
          color: '$color.textBlue',
        },
        when: {
          status: 'info',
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
          status: 'success',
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
          status: 'warning',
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
          status: 'error',
        },
      },
    ],
    Button: [
      {
        root: {
          borderRadius: '$radius.full',
        },
        when: {},
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: '$color.borderEmphasized',
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        when: {
          variant: 'secondary',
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
            dark: '#c6c6cfff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'muted',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'blue',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'cyan',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'gray',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'green',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#e2e2e8ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'orange',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#e2e2e8ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'pink',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'purple',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#e2e2e8ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'red',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'teal',
        },
      },
      {
        scope: {
          'color.textSecondary': {
            dark: '#f0f0f9ff',
            light: '#525259ff',
          },
        },
        when: {
          variant: 'yellow',
        },
      },
    ],
    ComplexSelector: [
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: '$color.borderEmphasized',
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        when: {
          variant: 'secondary',
        },
      },
    ],
    DateInput: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
    FieldStatus: [
      {
        root: {
          backgroundColor: '$color.backgroundGreen',
        },
        text: {
          color: '$color.textGreen',
        },
        when: {
          type: 'success',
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
          type: 'warning',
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
          type: 'error',
        },
      },
    ],
    MultiSelector: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: '$color.borderEmphasized',
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        when: {
          inputGroup: 'false',
          variant: 'secondary',
        },
      },
    ],
    NumberInput: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
    ProgressBarFill: [
      {
        root: {
          backgroundColor: {
            dark: '#b6c8e1ff',
            light: '#516074ff',
          },
        },
        when: {
          variant: 'accent',
        },
      },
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
          backgroundColor: '$color.skeleton',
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
    Selector: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
      {
        root: {
          backgroundColor: 'transparent',
          borderColor: '$color.borderEmphasized',
          borderStyle: 'solid',
          borderWidth: 1.5,
        },
        when: {
          inputGroup: 'false',
          variant: 'secondary',
        },
      },
    ],
    Switch: [
      {
        track: {
          backgroundColor: '$color.skeleton',
        },
        when: {},
      },
    ],
    TextArea: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
    TextInput: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
    TimeInput: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
    Tokenizer: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
    Typeahead: [
      {
        icon: {
          color: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        root: {
          borderColor: {
            dark: '#90ba8aff',
            light: '#609757ff',
          },
        },
        when: {
          status: 'success',
        },
      },
      {
        icon: {
          color: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c2af6eff',
            light: '#a08c36ff',
          },
        },
        when: {
          status: 'warning',
        },
      },
      {
        icon: {
          color: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        root: {
          borderColor: {
            dark: '#c6a29cff',
            light: '#a98984ff',
          },
        },
        when: {
          status: 'error',
        },
      },
    ],
  },
  dark: {
    color: {
      accent: '#f0f0f9ff',
      accentMuted: '#f0f0f920',
      backgroundBlue: '#445469ff',
      backgroundBody: '#101018ff',
      backgroundCard: '#25252aff',
      backgroundCyan: '#345761ff',
      backgroundErrorInverted: '#e3193bff',
      backgroundGray: '#525159ff',
      backgroundGreen: '#3e5d38ff',
      backgroundInverted: '#f0f0f9ff',
      backgroundMuted: '#3a3a42ff',
      backgroundOrange: '#684c34ff',
      backgroundPink: '#624a59ff',
      backgroundPopover: '#302f36ff',
      backgroundPurple: '#574e64ff',
      backgroundRed: '#684a45ff',
      backgroundSurface: '#1b1b21ff',
      backgroundTeal: '#3a5b50ff',
      backgroundYellow: '#615620ff',
      border: '#f0f0f91a',
      borderBlue: '#2c3c52ff',
      borderControl: '#77777cff',
      borderCyan: '#234048ff',
      borderEmphasized: '#5e5e64ff',
      borderError: '#f7dbd7ff',
      borderGray: '#3a3a42ff',
      borderGreen: '#2f412cff',
      borderInfo: '#d5e4f8ff',
      borderOrange: '#4e3522ff',
      borderPink: '#4b3242ff',
      borderPurple: '#3f374cff',
      borderRed: '#50332eff',
      borderSuccess: '#d5e9d2ff',
      borderTeal: '#274239ff',
      borderWarning: '#f1e1b9ff',
      borderYellow: '#433b1bff',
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
      error: '#e0bdb8ff',
      errorMuted: '#e0bdb8ff',
      iconAccent: '#f0f0f9ff',
      iconBlue: '#d5e4f8ff',
      iconCyan: '#cfe8eeff',
      iconDisabled: '#5e5e64ff',
      iconError: '#f7dbd7ff',
      iconGray: '#e2e2e8ff',
      iconGreen: '#d5e9d2ff',
      iconInfo: '#d5e4f8ff',
      iconOrange: '#ffdcbbff',
      iconPink: '#f2dbe8ff',
      iconPrimary: '#f0f0f9ff',
      iconPurple: '#e6def3ff',
      iconRed: '#f7dbd7ff',
      iconSecondary: '#9d9ea5ff',
      iconSuccess: '#d5e9d2ff',
      iconTeal: '#d6e7e1ff',
      iconWarning: '#f1e1b9ff',
      iconYellow: '#f1e1b9ff',
      info: '#9aadc7ff',
      infoMuted: '#2c3c52ff',
      neutral: '#f0f0f91a',
      onAccent: '#25252aff',
      onDark: '#ffffffff',
      onError: '#1b1b21ff',
      onErrorMuted: '#50332eff',
      onInfo: '#25252aff',
      onInfoMuted: '#d5e4f8ff',
      onLight: '#25252aff',
      onSuccess: '#1b1b21ff',
      onSuccessMuted: '#2f412cff',
      onWarning: '#1b1b21ff',
      onWarningMuted: '#433b1bff',
      overlay: '#25252acc',
      overlayHover: '#f0f0f90d',
      overlayPressed: '#f0f0f91a',
      shadow: '#0000004d',
      skeleton: '#5e5e64ff',
      success: '#b3d0afff',
      successMuted: '#b3d0afff',
      syntaxAdded: '#b3d0af33',
      syntaxAddedMarker: '#d5e9d2ff',
      syntaxAttribute: '#c2af6eff',
      syntaxBackground: '#101018ff',
      syntaxComment: '#ababb3ff',
      syntaxConstant: '#c9a382ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#9aadc7ff',
      syntaxKeyword: '#b0a5c0ff',
      syntaxNumber: '#c9a382ff',
      syntaxOperator: '#ababb3ff',
      syntaxProperty: '#94b3a9ff',
      syntaxPunctuation: '#ababb3ff',
      syntaxRemoved: '#e0bdb833',
      syntaxRemovedMarker: '#f7dbd7ff',
      syntaxString: '#90ba8aff',
      syntaxTag: '#c6a29cff',
      syntaxType: '#b0a5c0ff',
      syntaxVariable: '#ababb3ff',
      textAccent: '#f0f0f9ff',
      textBlue: '#d5e4f8ff',
      textCyan: '#cfe8eeff',
      textDisabled: '#5e5e64ff',
      textError: '#f7dbd7ff',
      textGray: '#e2e2e8ff',
      textGreen: '#d5e9d2ff',
      textInfo: '#d5e4f8ff',
      textOrange: '#ffdcbbff',
      textPink: '#f2dbe8ff',
      textPrimary: '#f0f0f9ff',
      textPurple: '#e6def3ff',
      textRed: '#f7dbd7ff',
      textSecondary: '#ababb3ff',
      textSuccess: '#d5e9d2ff',
      textTeal: '#d6e7e1ff',
      textWarning: '#f1e1b9ff',
      textYellow: '#f1e1b9ff',
      tintHover: '#ffffffff',
      track: '#5a5e66ff',
      warning: '#d9c794ff',
      warningMuted: '#d9c794ff',
    },
    focus: {
      outlineColor: '#f0f0f9ff',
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
          'Figtree',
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
          'Montserrat',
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
      inner: 4,
      none: 0,
      page: 24,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#25252a1a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#25252a26',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#84848930',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#25252a30',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#25252a50',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#84848930',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#84848930',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#25252a0d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#25252a1a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#25252a0d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#25252a1a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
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
      accent: '#25252aff',
      accentMuted: '#25252a14',
      backgroundBlue: '#d3e4fcff',
      backgroundBody: '#f0f0f7ff',
      backgroundCard: '#ffffffff',
      backgroundCyan: '#cbe9f0ff',
      backgroundErrorInverted: '#aa071eff',
      backgroundGray: '#e2e2e8ff',
      backgroundGreen: '#d2eccfff',
      backgroundInverted: '#25252aff',
      backgroundMuted: '#e2e2e8ff',
      backgroundOrange: '#ffdcbbff',
      backgroundPink: '#f5d9eaff',
      backgroundPopover: '#ffffffff',
      backgroundPurple: '#e7def5ff',
      backgroundRed: '#fbdad4ff',
      backgroundSurface: '#ffffffff',
      backgroundTeal: '#d4e8e1ff',
      backgroundYellow: '#f4e1b7ff',
      border: '#e2e2e8ff',
      borderBlue: '#c2d6f1ff',
      borderControl: '#848489ff',
      borderCyan: '#badbe4ff',
      borderEmphasized: '#848489ff',
      borderError: '#603c37ff',
      borderGray: '#d4d3ddff',
      borderGreen: '#bfdfbbff',
      borderInfo: '#344861ff',
      borderOrange: '#f2cdaaff',
      borderPink: '#e9cadcff',
      borderPurple: '#d9cfeaff',
      borderRed: '#f0cac4ff',
      borderSuccess: '#354f31ff',
      borderTeal: '#c3dbd2ff',
      borderWarning: '#524818ff',
      borderYellow: '#e7d3a4ff',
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
      error: '#603c37ff',
      errorMuted: '#fbdad4ff',
      iconAccent: '#25252aff',
      iconBlue: '#344861ff',
      iconCyan: '#264d57ff',
      iconDisabled: '#d4d3ddff',
      iconError: '#603c37ff',
      iconGray: '#46464eff',
      iconGreen: '#354f31ff',
      iconInfo: '#344861ff',
      iconOrange: '#5e3f27ff',
      iconPink: '#5a3c4fff',
      iconPrimary: '#25252aff',
      iconPurple: '#4c405bff',
      iconRed: '#603c37ff',
      iconSecondary: '#848489ff',
      iconSuccess: '#354f31ff',
      iconTeal: '#2c4f44ff',
      iconWarning: '#524818ff',
      iconYellow: '#524818ff',
      info: '#516074ff',
      infoMuted: '#d3e4fcff',
      neutral: '#25252a0f',
      onAccent: '#ffffffff',
      onDark: '#ffffffff',
      onError: '#ffffffff',
      onErrorMuted: '#603c37ff',
      onInfo: '#ffffffff',
      onInfoMuted: '#344861ff',
      onLight: '#25252aff',
      onSuccess: '#ffffffff',
      onSuccessMuted: '#354f31ff',
      onWarning: '#ffffffff',
      onWarningMuted: '#524818ff',
      overlay: '#25252a80',
      overlayHover: '#25252a0d',
      overlayPressed: '#25252a1a',
      shadow: '#25252a1a',
      skeleton: '#d4d3ddff',
      success: '#354f31ff',
      successMuted: '#d2eccfff',
      syntaxAdded: '#d2eccf40',
      syntaxAddedMarker: '#354f31ff',
      syntaxAttribute: '#736419ff',
      syntaxBackground: '#f0f0f7ff',
      syntaxComment: '#5f5f64ff',
      syntaxConstant: '#745752ff',
      syntaxDiffHeader: '#00000000',
      syntaxFunction: '#516074ff',
      syntaxKeyword: '#635a70ff',
      syntaxNumber: '#745752ff',
      syntaxOperator: '#5f5f64ff',
      syntaxProperty: '#40675cff',
      syntaxPunctuation: '#5f5f64ff',
      syntaxRemoved: '#fbdad440',
      syntaxRemovedMarker: '#603c37ff',
      syntaxString: '#40675cff',
      syntaxTag: '#745752ff',
      syntaxType: '#635a70ff',
      syntaxVariable: '#5f5f64ff',
      textAccent: '#25252aff',
      textBlue: '#344861ff',
      textCyan: '#264d57ff',
      textDisabled: '#d4d3ddff',
      textError: '#603c37ff',
      textGray: '#46464eff',
      textGreen: '#354f31ff',
      textInfo: '#344861ff',
      textOrange: '#5e3f27ff',
      textPink: '#5a3c4fff',
      textPrimary: '#25252aff',
      textPurple: '#4c405bff',
      textRed: '#603c37ff',
      textSecondary: '#5f5f64ff',
      textSuccess: '#354f31ff',
      textTeal: '#2c4f44ff',
      textWarning: '#524818ff',
      textYellow: '#524818ff',
      tintHover: '#000000ff',
      track: '#ccd3dbff',
      warning: '#524818ff',
      warningMuted: '#f4e1b7ff',
    },
    focus: {
      outlineColor: '#25252aff',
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
          'Figtree',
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
          'Montserrat',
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
      inner: 4,
      none: 0,
      page: 24,
    },
    shadow: {
      high: [
        {
          blurRadius: 6,
          color: '#25252a1a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
        {
          blurRadius: 24,
          color: '#25252a26',
          offsetX: 0,
          offsetY: 12,
          spreadDistance: 0,
        },
      ],
      insetError: [
        {
          blurRadius: 0,
          color: '#84848930',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetHover: [
        {
          blurRadius: 0,
          color: '#25252a30',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSelected: [
        {
          blurRadius: 0,
          color: '#25252a50',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetSuccess: [
        {
          blurRadius: 0,
          color: '#84848930',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      insetWarning: [
        {
          blurRadius: 0,
          color: '#84848930',
          inset: true,
          offsetX: 0,
          offsetY: 0,
          spreadDistance: 2,
        },
      ],
      low: [
        {
          blurRadius: 4,
          color: '#25252a0d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 8,
          color: '#25252a1a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
        },
      ],
      med: [
        {
          blurRadius: 4,
          color: '#25252a0d',
          offsetX: 0,
          offsetY: 2,
          spreadDistance: 0,
        },
        {
          blurRadius: 12,
          color: '#25252a1a',
          offsetX: 0,
          offsetY: 4,
          spreadDistance: 0,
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
    dark: {},
    light: {},
  },
  name: 'stone',
  onDark: {
    color: {
      accent: '#ffffffff',
      iconPrimary: '#ffffffff',
      textPrimary: '#ffffffff',
    },
  },
  onLight: {
    color: {
      accent: '#25252aff',
      iconPrimary: '#25252aff',
      textPrimary: '#25252aff',
    },
  },
};
