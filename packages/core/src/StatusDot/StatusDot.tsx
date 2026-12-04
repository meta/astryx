// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StatusDot.tsx
 * @input Uses React, StyleX, StatusDotTooltip, the touch hit area styles
 * @output Exports StatusDot component, StatusDotProps, StatusDotVariant types.
 *   A standalone dot with a tooltip is a toggle button that pins it
 * @position Core implementation; consumed by index.ts
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/StatusDot/StatusDot.doc.mjs (props table, features, implementation notes)
 * - /packages/core/src/StatusDot/StatusDot.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/StatusDot/index.ts (exports if types change)
 * - /apps/storybook/stories/StatusDot.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/StatusDot/ (showcase blocks)
 */

import type {ReactNode} from 'react';

import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import type {BaseProps} from '../BaseProps';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {isRenderable, mergeProps} from '../utils';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {themeProps} from '../utils/themeProps';
import {StatusDotTooltip} from './StatusDotTooltip';
import type {StatusDotVariantMap} from './index';

/**
 * Pulse animation keyframes
 */
const pulseKeyframes = stylex.keyframes({
  '0%': {opacity: 1},
  '50%': {opacity: 0.5},
  '100%': {opacity: 1},
});

/** Fixed dot size in px. A user-supplied icon is drawn into this same field. */
const DOT_SIZE = 8;

/**
 * Base styles
 */
const styles = stylex.create({
  base: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: '50%',
    flexShrink: 0,
    width: `${DOT_SIZE}px`,
    height: `${DOT_SIZE}px`,
  },
  pulsing: {
    animationName: pulseKeyframes,
    animationDuration: '2s',
    animationTimingFunction: 'ease-in-out',
    animationIterationCount: 'infinite',
  },
  reducedMotion: {
    '@media (prefers-reduced-motion: reduce)': {
      animationName: 'none',
    },
  },
  // The standalone dot with a tooltip is a button: the touch band's layer
  // and a pointer cursor.
  toggle: {
    position: 'relative',
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
  },
  // A user-supplied icon fills the whole 8px field and paints from
  // `currentColor` (the variant's ink).
  icon: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    lineHeight: 0,
    width: `${DOT_SIZE}px`,
    height: `${DOT_SIZE}px`,
  },
});

/**
 * Variant styles mapping to theme color tokens.
 *
 * Each variant sets both the plate colour and an ink colour: a user-supplied
 * `icon` paints from `currentColor`, so plate and ink can never drift out of
 * contrast (same contract as AvatarStatusDot). A status dot is a mark on the
 * page, so its plate is the status icon role, which holds 3:1 or more against
 * the page and card surfaces; the strong fill does not (the warning fill lands
 * near 1.8:1 on a muted card). The ink is the surface colour, the same pair
 * the other way round, as the neutral dot's is. Accent keeps its own pair.
 */
const variants = stylex.create({
  success: {
    backgroundColor: colorVars['--color-icon-success'],
    color: colorVars['--color-background-surface'],
    // Forced colors replace status fills with Canvas; this boundary keeps the
    // fill's shape visible (architecture:theme-tokens INV11).
    outlineWidth: {default: null, '@media (forced-colors: active)': '1px'},
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    outlineOffset: {default: null, '@media (forced-colors: active)': '-1px'},
  },
  warning: {
    backgroundColor: colorVars['--color-icon-warning'],
    color: colorVars['--color-background-surface'],
    // Forced colors replace status fills with Canvas; this boundary keeps the
    // fill's shape visible (architecture:theme-tokens INV11).
    outlineWidth: {default: null, '@media (forced-colors: active)': '1px'},
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    outlineOffset: {default: null, '@media (forced-colors: active)': '-1px'},
  },
  error: {
    backgroundColor: colorVars['--color-icon-error'],
    color: colorVars['--color-background-surface'],
    // Forced colors replace status fills with Canvas; this boundary keeps the
    // fill's shape visible (architecture:theme-tokens INV11).
    outlineWidth: {default: null, '@media (forced-colors: active)': '1px'},
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    outlineOffset: {default: null, '@media (forced-colors: active)': '-1px'},
  },
  accent: {
    backgroundColor: colorVars['--color-accent'],
    color: colorVars['--color-on-accent'],
  },
  neutral: {
    backgroundColor: colorVars['--color-icon-secondary'],
    color: colorVars['--color-background-surface'],
  },
});

/**
 * Status dot variant type derived from StatusDotVariantMap.
 * Extensible via module augmentation of StatusDotVariantMap.
 */
export type StatusDotVariant = keyof StatusDotVariantMap;

export interface StatusDotProps extends BaseProps<HTMLSpanElement> {
  /** Ref forwarded to the root element */
  ref?: React.Ref<HTMLSpanElement>;
  /**
   * The semantic color variant.
   */
  variant: StatusDotVariant;
  /**
   * Accessible label describing the status. Required for a11y — it is the
   * dot's `aria-label`, so the status reaches screen readers without hover.
   */
  label: string;
  /**
   * Whether the dot should pulse to indicate activity.
   * Respects `prefers-reduced-motion`.
   * @default false
   */
  isPulsing?: boolean;
  /**
   * Tooltip text that explains the status. A standalone dot with a tooltip is
   * a button in the tab order: hover and keyboard focus preview the tooltip,
   * and a click, tap, Enter, or Space pins it. Inside a button, link, menu
   * item, or option the dot stays an image. When omitted, no tooltip is
   * rendered.
   */
  tooltip?: string;
  /**
   * Optional icon to render centered inside the dot. Accepts any ReactNode
   * (typically an SVG icon), painted in the dot's `currentColor` ink. Same
   * contract as `AvatarStatusDot`'s `icon`.
   *
   * By default the dot is a colour-only signal; an icon gives the status a
   * non-colour mark, so use a different icon per status — the same icon on
   * every variant leaves the statuses distinguishable by colour alone
   * (WCAG 2.1 SC 1.4.1). Booleans and empty strings are ignored (safe for
   * `cond && <Icon />`).
   *
   * @example
   * ```
   * <StatusDot variant="success" label="Verified" icon={<CheckIcon />} />
   * ```
   */
  icon?: ReactNode;
}

/**
 * A small colored dot indicator for status display (online/offline, severity, etc).
 *
 * Fixed 8px size. By default the dot conveys status by colour only, which is
 * not accessible in isolation (WCAG 2.1 SC 1.4.1) — treat it as a signal the
 * surrounding UI must make accessible: use it as a binary present/absent
 * signal, pair it with a visible label, pass `icon` so the status carries a
 * non-colour mark, or convey the status accessibly elsewhere. See the usage
 * guidance in the component docs.
 *
 * Renders as a non-focusable `<span>` with `role="img"` and
 * `aria-label` for accessibility. With a `tooltip`, a standalone dot is a
 * button in the tab order whose press pins the tooltip; inside a button,
 * link, menu item, or option it stays an image. Styles use Astryx theme
 * tokens via StyleX.
 * Wrap your app in `<Theme>` to apply a theme.
 *
 * @example
 * ```
 * <StatusDot variant="success" label="Online" />
 * <StatusDot variant="error" label="Offline" />
 * <StatusDot variant="success" label="Live" isPulsing />
 * <StatusDot variant="success" label="Online" tooltip="Online" />
 * <StatusDot variant="success" label="Verified" icon={<CheckIcon />} />
 * ```
 */
export function StatusDot({
  variant,
  label,
  isPulsing = false,
  tooltip,
  icon,
  xstyle,
  className,
  style,
  ref,
  ...props
}: StatusDotProps) {
  // Booleans and empty renders don't count (safe for `cond && <Icon />`) —
  // same contract as AvatarStatusDot.
  const showsIcon = isRenderable(icon);
  const iconElement = showsIcon && (
    <span aria-hidden="true" {...stylex.props(styles.icon)}>
      {icon}
    </span>
  );
  const visualStyles = [
    styles.base,
    variants[variant],
    isPulsing && styles.pulsing,
    isPulsing && styles.reducedMotion,
  ];
  const imageProps = {
    ...mergeProps(
      themeProps('status-dot', {variant}),
      stylex.props(...visualStyles, xstyle),
      className,
      style,
    ),
    ...props,
  };

  if (tooltip) {
    const toggleProps = {
      ...mergeProps(
        themeProps('status-dot', {variant}),
        stylex.props(
          ...visualStyles,
          styles.toggle,
          focusOutlineStyles.focusVisible,
          touchHitAreaStyles.layer,
          xstyle,
        ),
        className,
        style,
      ),
      ...props,
    };
    return (
      <StatusDotTooltip
        content={tooltip}
        label={label}
        rootRef={ref}
        imageProps={imageProps}
        toggleProps={toggleProps}>
        {iconElement}
      </StatusDotTooltip>
    );
  }

  return (
    <span ref={ref} role="img" aria-label={label} {...imageProps}>
      {iconElement}
    </span>
  );
}

StatusDot.displayName = 'StatusDot';
