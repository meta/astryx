// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file StatusDot.tsx
 * @input Uses React
 * @output Exports StatusDot component, StatusDotProps, StatusDotVariant types
 * @position Core implementation; consumed by index.ts
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/StatusDot/StatusDot.doc.mjs (props table, features, implementation notes)
 * - /packages/core/src/StatusDot/StatusDot.test.tsx (tests for new/changed behavior)
 * - /packages/core/src/StatusDot/index.ts (exports if types change)
 * - /apps/storybook/stories/StatusDot.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/StatusDot/ (showcase blocks)
 */

import type {ReactNode, Ref} from 'react';

import * as stylex from '@stylexjs/stylex';
import {colorVars} from '../theme/tokens.stylex';
import type {BaseProps} from '../BaseProps';
import {Tooltip} from '../Tooltip/Tooltip';
import {useTooltip} from '../Tooltip/tooltipTrigger';
import {TooltipDescribesContext} from '../Tooltip/tooltipPresentInterest';
import {VisuallyHidden} from '../VisuallyHidden/VisuallyHidden';
import {
  useHostOwnsTap,
  useIsInsideInteractiveHost,
} from '../internal/interactiveHost';
import {useMergedRefs} from '../hooks/useMergedRefs';
import {isRenderable, mergeProps} from '../utils';
import {focusOutlineStyles} from '../utils/focusOutline.stylex';
import {themeProps} from '../utils/themeProps';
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
    // Forced colors replace every fill with Canvas. This boundary keeps each
    // dot visible as a shape, whatever its variant.
    outlineWidth: {default: null, '@media (forced-colors: active)': '1px'},
    outlineStyle: {default: null, '@media (forced-colors: active)': 'solid'},
    outlineColor: {
      default: null,
      '@media (forced-colors: active)': 'CanvasText',
    },
    outlineOffset: {default: null, '@media (forced-colors: active)': '-1px'},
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
  // A host slot can take no pointer events, as Button's icon box does. A
  // hosted dot takes them back, so a hover still previews its tooltip; the
  // click still bubbles to the control.
  hosted: {
    pointerEvents: 'auto',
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
  },
  warning: {
    backgroundColor: colorVars['--color-icon-warning'],
    color: colorVars['--color-background-surface'],
  },
  error: {
    backgroundColor: colorVars['--color-icon-error'],
    color: colorVars['--color-background-surface'],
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
 * A theme-added variant that the theme does not paint draws as the neutral
 * dot. The target still reflects the variant. A theme rule for it wins over
 * this paint.
 */
function variantStyle(variant: StatusDotVariant) {
  return Object.hasOwn(variants, variant)
    ? variants[variant]
    : variants.neutral;
}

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
   * Tooltip text that explains the status. When omitted, no tooltip is
   * rendered.
   *
   * A standalone dot with a tooltip is a focus stop: hover, keyboard focus,
   * or a tap shows the tooltip, and a click passes to the container. Inside an
   * Astryx control, such as a Button, Link, tab, menu item, option, or tree
   * item, the dot adds no focus stop, the tooltip shows on hover, and its text
   * joins that control's accessible name. A control named by an `aria-label`
   * or by other text, such as a TreeList row or a Selector trigger, takes no
   * name from its content.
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
 * Renders a `<span>` with `role="img"` and `aria-label`. A standalone dot
 * with a tooltip is also a focus stop that shows the tooltip. Styles use Astryx theme tokens via StyleX.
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
  const isInsideHost = useIsInsideInteractiveHost();
  // Booleans and empty renders don't count (safe for `cond && <Icon />`) —
  // same contract as AvatarStatusDot.
  const showsIcon = isRenderable(icon);
  // A standalone dot with a tooltip is its own focus stop, so a keyboard user
  // reaches the tooltip. It has no action, so a click passes to its container.
  // Inside a control, the control is the only focus stop.
  const isFocusStop = Boolean(tooltip) && !isInsideHost;
  const renderDot = (dotRef?: Ref<HTMLSpanElement>) => (
    <span
      ref={dotRef ?? ref}
      role="img"
      aria-label={label}
      tabIndex={isFocusStop ? 0 : undefined}
      {...mergeProps(
        themeProps('status-dot', {variant}),
        stylex.props(
          styles.base,
          variantStyle(variant),
          isPulsing && styles.pulsing,
          isPulsing && styles.reducedMotion,
          isFocusStop && focusOutlineStyles.focusVisible,
          Boolean(tooltip) && isInsideHost && styles.hosted,
          xstyle,
        ),
        className,
        style,
      )}
      {...props}>
      {showsIcon && (
        <span aria-hidden="true" {...stylex.props(styles.icon)}>
          {icon}
        </span>
      )}
    </span>
  );

  if (!tooltip) {
    return renderDot();
  }
  if (isInsideHost) {
    return (
      <HostedStatusDot
        label={label}
        tooltip={tooltip}
        callerRef={ref}
        renderDot={renderDot}
      />
    );
  }
  return <Tooltip content={tooltip}>{renderDot()}</Tooltip>;
}

/**
 * A dot with a tooltip inside a control or a static slot. The tooltip
 * previews on hover, and on a tap only in a static slot, because focus and a
 * tap belong to a control. Its text joins the name of a
 * control named by its content, so a screen reader hears the status with the
 * control.
 */
function HostedStatusDot({
  label,
  tooltip,
  callerRef,
  renderDot,
}: {
  label: string;
  tooltip: string;
  callerRef: Ref<HTMLSpanElement> | undefined;
  renderDot: (dotRef: Ref<HTMLSpanElement>) => ReactNode;
}) {
  // Inside a control, a tap belongs to the control. In a static slot, a tap
  // still opens the tooltip, as for a standalone dot.
  const ownsTap = useHostOwnsTap();
  const hoverTooltip = useTooltip({
    placement: 'above',
    focusTrigger: 'never',
    ...(ownsTap ? {touchTrigger: 'none' as const} : {}),
  });
  const dotRef = useMergedRefs(callerRef, hoverTooltip.ref);
  return (
    <>
      {renderDot(dotRef)}
      {tooltip !== label && <VisuallyHidden>{tooltip}</VisuallyHidden>}
      {/* The text is already in the control's name, so it is not also a
          description. */}
      <TooltipDescribesContext value={false}>
        {hoverTooltip.renderTooltip(tooltip)}
      </TooltipDescribesContext>
    </>
  );
}

StatusDot.displayName = 'StatusDot';
