// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file ChatReasoning.tsx
 * @input Uses React, StyleX, theme tokens
 * @output Exports ChatReasoning component
 * @position Chat component — compact collapsible reasoning/thinking display
 *
 * Renders model reasoning/thinking content as a compact single-line
 * collapsed element. Expanding reveals the full reasoning text.
 *
 * Design: extremely compact by default. One line with ellipsis overflow.
 * Expandable on click.
 */

import {useCallback, useId, useState, type ReactNode} from 'react';
import type {BaseProps} from '@astryxdesign/core';
import * as stylex from '@stylexjs/stylex';
import {
  colorVars,
  spacingVars,
  typeScaleVars,
  typographyVars,
  fontWeightVars,
  durationVars,
  easeVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {mergeProps} from '@astryxdesign/core/utils';
import {themeProps} from '@astryxdesign/core/utils';

// =============================================================================
// Types
// =============================================================================

export interface ChatReasoningProps extends BaseProps<HTMLDivElement> {
  /** Reasoning content. String renders as plain text; ReactNode for Markdown etc. */
  children: ReactNode;
  /** Header label. @default 'Thinking' */
  label?: string;
  /** Duration string shown after label (e.g. "12s"). */
  duration?: string;
  /** Whether reasoning is still streaming. Shows shimmer on label. */
  isStreaming?: boolean;
  /** Controlled expanded state. */
  isExpanded?: boolean;
  /** Default expanded state (uncontrolled). @default false */
  defaultIsExpanded?: boolean;
  /** Callback when expanded state changes. */
  onExpandedChange?: (isExpanded: boolean) => void;
}

// =============================================================================
// Animations
// =============================================================================

const shimmerKeyframes = stylex.keyframes({
  '0%': {backgroundPosition: '200% 0'},
  '100%': {backgroundPosition: '-200% 0'},
});

// =============================================================================
// Styles
// =============================================================================

const styles = stylex.create({
  root: {
    display: 'flex',
    flexDirection: 'column',
    marginBlockStart: spacingVars['--spacing-2'],
  },
  header: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1-5'],
    cursor: {
      default: 'pointer',
      ':is(:disabled,[aria-disabled="true"])': 'default',
    },
    userSelect: 'none',
    minHeight: '24px',
    paddingBlock: spacingVars['--spacing-0-5'],
  },
  icon: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '16px',
    height: '16px',
    color: colorVars['--color-text-secondary'],
  },
  labelRow: {
    display: 'flex',
    alignItems: 'center',
    gap: spacingVars['--spacing-1'],
    minWidth: 0,
    overflow: 'hidden',
  },
  label: {
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    fontFamily: typographyVars['--font-family-body'],
    fontWeight: fontWeightVars['--font-weight-medium'],
    color: colorVars['--color-text-secondary'],
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  duration: {
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-disabled'],
    whiteSpace: 'nowrap',
    flexShrink: 0,
  },
  separator: {
    fontSize: typeScaleVars['--text-supporting-size'],
    color: colorVars['--color-text-disabled'],
    flexShrink: 0,
  },
  preview: {
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-disabled'],
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    minWidth: 0,
  },
  chevron: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    width: '14px',
    height: '14px',
    color: colorVars['--color-text-disabled'],
    transition: `transform ${durationVars['--duration-fast']} ${easeVars['--ease-standard']}`,
  },
  chevronExpanded: {
    transform: 'rotate(180deg)',
  },
  shimmer: {
    backgroundImage: `linear-gradient(90deg, ${colorVars['--color-text-secondary']} 0%, ${colorVars['--color-text-disabled']} 50%, ${colorVars['--color-text-secondary']} 100%)`,
    backgroundSize: '200% 100%',
    backgroundClip: 'text',
    color: 'transparent',
    animationName: shimmerKeyframes,
    animationDuration: '4s',
    animationTimingFunction: 'linear',
    animationIterationCount: 'infinite',
  },
  // A collapse fades the reasoning out where it is, keeping its space, then
  // hides it, so the message after it moves once, at the end. An expand
  // shows the reasoning at once and fades it in. Only opacity animates, so no
  // frame lays out the conversation again. Applied after the first change, so
  // a block that renders expanded does not fade in.
  contentMotion: {
    opacity: {
      default: 1,
      '@starting-style': 0,
    },
    transitionProperty: 'opacity, display',
    transitionBehavior: 'allow-discrete',
    transitionDuration: {
      default: durationVars['--duration-fast'],
      // Under reduced motion a fine pointer gets no transition. A touch
      // screen's fade keeps the exit tokens, within 200 ms.
      '@media (prefers-reduced-motion: reduce) and (not (pointer: coarse))':
        '0s',
      '@media (prefers-reduced-motion: reduce) and (pointer: coarse)': `min(${durationVars['--duration-exit']}, 200ms)`,
    },
    transitionTimingFunction: easeVars['--ease-standard'],
  },
  contentCollapsed: {
    display: 'none',
    opacity: 0,
  },
  contentPadding: {
    paddingBlockStart: spacingVars['--spacing-2'],
    paddingInlineStart: `calc(16px + ${spacingVars['--spacing-1-5']})`,
    fontSize: typeScaleVars['--text-supporting-size'],
    lineHeight: typeScaleVars['--text-supporting-leading'],
    fontFamily: typographyVars['--font-family-body'],
    color: colorVars['--color-text-secondary'],
  },
});

// =============================================================================
// Icons
// =============================================================================

function ThinkingIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
      <circle
        cx="7"
        cy="7"
        r="5.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeDasharray="3 2"
      />
      <circle cx="5.5" cy="7" r="0.75" fill="currentColor" />
      <circle cx="8.5" cy="7" r="0.75" fill="currentColor" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
      <path
        d="M3 4.5L6 7.5L9 4.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

// =============================================================================
// Component
// =============================================================================

/**
 * Compact collapsible display for model reasoning/thinking content.
 *
 * Renders as a single line: icon + label + duration + ellipsized preview.
 * Expands to show full reasoning on click.
 *
 * @example
 * ```
 * <ChatMessage sender="assistant">
 *   <ChatReasoning duration="12s">
 *     Let me work through the constraints on adjacent fields...
 *   </ChatReasoning>
 *   <Markdown>{response}</Markdown>
 * </ChatMessage>
 * ```
 */
export function ChatReasoning(props: ChatReasoningProps) {
  const {
    children,
    label = 'Thinking',
    duration,
    isStreaming = false,
    isExpanded: controlledExpanded,
    defaultIsExpanded = false,
    onExpandedChange,
    xstyle,
    className,
    style,
    ...rest
  } = props;

  const [internalExpanded, setInternalExpanded] = useState(defaultIsExpanded);
  const isControlled = controlledExpanded !== undefined;
  const isExpanded = isControlled ? controlledExpanded : internalExpanded;
  // Derived during render, so an owner-set `isExpanded` counts as a change
  // too.
  const [shownExpanded, setShownExpanded] = useState(isExpanded);
  const [hasChangedExpanded, setHasChangedExpanded] = useState(false);
  if (shownExpanded !== isExpanded) {
    setShownExpanded(isExpanded);
    setHasChangedExpanded(true);
  }
  const contentId = useId();

  const toggle = useCallback(() => {
    const next = !isExpanded;
    if (!isControlled) {
      setInternalExpanded(next);
    }
    onExpandedChange?.(next);
  }, [isExpanded, isControlled, onExpandedChange]);

  const previewText = typeof children === 'string' ? children : null;

  return (
    <div
      {...mergeProps(
        themeProps('chat-reasoning', {
          expanded: isExpanded ? 'expanded' : null,
          streaming: isStreaming ? 'streaming' : null,
        }),
        stylex.props(styles.root, xstyle),
        className,
        style,
      )}
      {...rest}>
      <div
        role="button"
        tabIndex={0}
        aria-expanded={isExpanded}
        aria-controls={contentId}
        onClick={toggle}
        onKeyDown={e => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            toggle();
          }
        }}
        {...stylex.props(styles.header)}>
        <span {...stylex.props(styles.icon)}>
          <ThinkingIcon />
        </span>
        <div {...stylex.props(styles.labelRow)}>
          <span {...stylex.props(styles.label, isStreaming && styles.shimmer)}>
            {label}
          </span>
          {duration != null && !isStreaming && (
            <>
              <span {...stylex.props(styles.separator)}>·</span>
              <span {...stylex.props(styles.duration)}>{duration}</span>
            </>
          )}
          {!isExpanded && previewText && !isStreaming && (
            <>
              <span {...stylex.props(styles.separator)}>—</span>
              <span {...stylex.props(styles.preview)}>{previewText}</span>
            </>
          )}
        </div>
        <span
          {...stylex.props(
            styles.chevron,
            isExpanded && styles.chevronExpanded,
          )}>
          <ChevronDownIcon />
        </span>
      </div>

      <div
        id={contentId}
        // `inert` removes the fading content from AT and the tab order while
        // it stays rendered for the fade.
        inert={!isExpanded}
        {...stylex.props(
          hasChangedExpanded && styles.contentMotion,
          !isExpanded && styles.contentCollapsed,
        )}>
        <div {...stylex.props(styles.contentPadding)}>{children}</div>
      </div>
    </div>
  );
}

ChatReasoning.displayName = 'ChatReasoning';
