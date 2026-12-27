// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Toolbar.tsx
 * @input Uses Section, SizeContext, useListFocus, useKeyboardHint, StyleX, spacingVars, sizeVars
 * @output Exports Toolbar component and ToolbarProps
 * @position Core implementation; consumed by index.ts. Owns toolbar focus and
 *   keyboard navigation, excluding nested toolbars and popover contents.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Toolbar/Toolbar.doc.mjs
 * - /packages/core/src/Toolbar/Toolbar.test.tsx
 * - /packages/core/src/Toolbar/index.ts
 * - /apps/storybook/stories/Toolbar.stories.tsx
 * - /packages/cli/assets/templates/blocks/components/Toolbar/ (showcase blocks)
 */

import {useCallback, useState, type ReactNode} from 'react';
import {flushSync} from 'react-dom';
import type {BaseProps} from '../BaseProps';
import type {SectionVariant} from '../Section/Section';
import type {SpacingStep} from '../utils/types';
import type {ElementSize} from '../SizeContext/SizeContext';
import * as stylex from '@stylexjs/stylex';
import {spacingVars, sizeVars} from '../theme/tokens.stylex';
import {mergeProps} from '../utils/mergeProps';
import {SectionFrame} from '../Section/SectionFrame';
import {oneTabStopAmong, useInternalListFocus} from '../hooks/useListFocus';
import {useKeyboardHint} from '../hooks/useKeyboardHint';
import {SizeProvider} from '../SizeContext/SizeContext';
import {edgeCompSlot} from '../Layout/edgeCompensation.stylex';
import {themeProps} from '../utils/themeProps';
import {observeResizeAfterLayout} from '../utils/sharedResizeObserver';
import {useAttachment} from '../hooks/useAttachment';

/**
 * Map SpacingStep values to spacingVars keys.
 */
const spacingStepToVar: Record<SpacingStep, keyof typeof spacingVars> = {
  0: '--spacing-0',
  0.5: '--spacing-0-5',
  1: '--spacing-1',
  1.5: '--spacing-1-5',
  2: '--spacing-2',
  3: '--spacing-3',
  4: '--spacing-4',
  5: '--spacing-5',
  6: '--spacing-6',
  8: '--spacing-8',
  10: '--spacing-10',
};

// A lane that holds an OverflowList as its own child. OverflowList's theme
// class marks the list's visible row.
const HOLDS_OVERFLOW_LIST = ':has(> .astryx-overflow-list)';

const styles = stylex.create({
  // Two-lane layout (no centerContent). A lane keeps its controls on one
  // line, so when the lanes do not fit, the row wraps and the end lane moves
  // to a following line.
  baseFlex: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  // Three-lane layout. The side lanes share the width the center leaves
  // equally, so the center stays at the middle while each fits its half. When
  // the lanes do not fit, the row wraps. The end lane moves to a following
  // line. The center lane moves too when it does not fit beside the start lane.
  baseThreeLane: {
    display: 'flex',
    flexWrap: 'wrap',
    alignItems: 'center',
  },
  // Lanes stay side by side in a vertical toolbar too; only the cross-axis
  // alignment follows the orientation.
  verticalThreeLane: {
    alignItems: 'stretch',
  },
  // Vertical orientation
  vertical: {
    flexDirection: 'column',
    flexWrap: 'nowrap',
    alignItems: 'stretch',
  },
  // Slot containers
  startSlot: {
    display: 'flex',
    alignItems: 'center',
  },
  // The center basis is its minimum width, so the row wraps before its text
  // overlaps a side lane. Alone on a line narrower than its content, the lane
  // shrinks, so a TabList scrolls. The slot does not clip, because clipping
  // cuts off the focus ring and shadow of its outer children.
  centerSlot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    flexGrow: 1000,
    flexShrink: 1,
    flexBasis: 'min-content',
    minWidth: 0,
    maxWidth: 'max-content',
  },
  // The side lanes share the width the center leaves. A lane keeps its
  // controls on one line, so the row wraps first. Only a lane wider than the
  // toolbar wraps its own controls.
  sideLane: {
    flexGrow: 1,
    flexShrink: 1,
    flexWrap: 'wrap',
    // `fit-content` is the lane's full row, capped at the toolbar's width.
    minWidth: stylex.firstThatWorks('fit-content', '-webkit-fit-content'),
  },
  endSlot: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'flex-end',
  },
  // A two-lane lane keeps its controls on one line, capped at the toolbar's
  // width. A lane wider than the toolbar wraps its own controls.
  twoLane: {
    flexWrap: 'wrap',
    minWidth: stylex.firstThatWorks('fit-content', '-webkit-fit-content'),
  },
  // The end lane fills the rest of its line, so its controls stay at the
  // inline end, also on a following line.
  twoLaneEnd: {
    flexGrow: 1,
  },
  // When only startContent is present, let it fill
  startOnly: {
    flex: '1 1 0%',
  },
  // A start lane that holds an OverflowList takes the width the end lane
  // leaves, and its automatic minimum stops counting the list's unfolded
  // items. The list then folds to that width, down to its own floor.
  startFolds: {
    flexGrow: {default: null, [HOLDS_OVERFLOW_LIST]: 1},
    flexBasis: {default: null, [HOLDS_OVERFLOW_LIST]: '0%'},
    minWidth: {default: null, [HOLDS_OVERFLOW_LIST]: 0},
  },
  // A two-lane start lane: `twoLane`, except that a lane holding an
  // OverflowList folds it. Such a lane takes all the free space, because the
  // end lane grows by 1 and this factor dwarfs it, so the end lane stays at
  // its content width. It does not wrap, because a wrapping lane would move
  // the list, at its unfolded width, to a line of its own.
  twoLaneStart: {
    flexWrap: {default: 'wrap', [HOLDS_OVERFLOW_LIST]: 'nowrap'},
    minWidth: {
      default: stylex.firstThatWorks('fit-content', '-webkit-fit-content'),
      [HOLDS_OVERFLOW_LIST]: 0,
    },
    flexGrow: {default: null, [HOLDS_OVERFLOW_LIST]: 1_000_000},
    flexBasis: {default: null, [HOLDS_OVERFLOW_LIST]: '0%'},
  },
  // When only endContent, push to end
  endOnly: {
    marginInlineStart: 'auto',
  },
});

const sizeStyles = stylex.create({
  base: {
    minHeight: sizeVars['--size-element-sm'],
  },
});

// Dynamic styles for configurable gap and tab indicator offset
// Edge compensation's marker (edgeCompensation.stylex.ts), restated here:
// StyleX resolves a style's keys within its own file.
const FIRST_EDGE_COMP = ':has(> [data-astryx-edge-comp]:first-child)';
const LAST_EDGE_COMP = ':has(> [data-astryx-edge-comp]:last-child)';

const dynamicStyles = stylex.create({
  gap: (gapValue: string) => ({
    gap: gapValue,
  }),
  // Edge compensation pulls a side lane out by a negative margin, which flex
  // counts toward the lane's share of the row. This basis gives that width
  // back, so the lane's share excludes it and the center stays at the middle.
  sideLaneBasis: (amount: string) => ({
    flexBasis: {
      default: '0px',
      [FIRST_EDGE_COMP]: amount,
      [LAST_EDGE_COMP]: amount,
      [`${FIRST_EDGE_COMP}${LAST_EDGE_COMP}`]: `calc(2 * ${amount})`,
    },
  }),
  tabIndicatorBottom: (offset: string) => ({
    '--_tab-indicator-bottom': offset,
  }),
});

/**
 * Default block padding per toolbar size. Inline padding comes from the
 * parent container (Card, Section, LayoutHeader) via the Section's
 * theme default — the toolbar only controls its vertical tightness.
 */
const defaultBlockPaddingForSize: Record<ElementSize, SpacingStep> = {
  sm: 2,
  md: 2,
  lg: 2,
};

/**
 * Whether a row has wrapped: its lanes no longer share one vertical band.
 */
function lanesHaveWrapped(row: Element): boolean {
  // An empty lane is a box with no height, so it shares every line.
  const boxes = [...row.children]
    .slice(0, 3)
    .map(lane => lane.getBoundingClientRect())
    .filter(box => box.height > 0);
  return (
    boxes.length > 1 &&
    Math.max(...boxes.map(box => box.top)) >=
      Math.min(...boxes.map(box => box.bottom))
  );
}

const blockPaddingVarForSize: Record<ElementSize, string> = {
  sm: spacingVars['--spacing-2'],
  md: spacingVars['--spacing-2'],
  lg: spacingVars['--spacing-2'],
};

/**
 * Edge compensation inset amount per toolbar size.
 * Equals container-inline-padding minus the toolbar's block padding,
 * creating even spacing around edge-compensated items (ghost buttons, tabs).
 */
const edgeCompInsetForSize: Record<ElementSize, string> = {
  sm: `calc(var(--container-padding-inline-start, ${spacingVars['--spacing-4']}) - ${spacingVars['--spacing-2']})`,
  md: `calc(var(--container-padding-inline-start, ${spacingVars['--spacing-4']}) - ${spacingVars['--spacing-2']})`,
  lg: `calc(var(--container-padding-inline-start, ${spacingVars['--spacing-4']}) - ${spacingVars['--spacing-2']})`,
};

export type ToolbarSize = ElementSize;

export interface ToolbarProps extends BaseProps<HTMLDivElement> {
  /** Ref forwarded to the root Section element */
  ref?: React.Ref<HTMLDivElement>;
  /**
   * Content aligned to the start (left in LTR).
   */
  startContent?: ReactNode;
  /**
   * Content centered between start and end.
   * When provided, switches to the three-lane layout: the center sits at the
   * toolbar's middle while each side lane fits in half of the width it leaves,
   * and the row wraps when the lanes do not fit.
   */
  centerContent?: ReactNode;
  /**
   * Content aligned to the end (right in LTR).
   */
  endContent?: ReactNode;
  /**
   * Accessible label for the toolbar.
   * Applied as aria-label on the inner toolbar element.
   */
  label: string;
  /**
   * Size of the toolbar. Coordinates with Button, TextInput, TabList, and Selector —
   * children inherit this size as their default via SizeContext.
   *
   * - `'sm'`: Compact — fits sm buttons/inputs (28px elements)
   * - `'md'`: Standard — fits md buttons/inputs (32px elements)
   * - `'lg'`: Spacious — fits lg buttons/inputs (36px elements)
   * @default 'md'
   */
  size?: ToolbarSize;
  /**
   * Gap between items within each slot, using the spacing scale.
   * @default 1
   */
  gap?: SpacingStep;
  /**
   * Orientation of the toolbar for keyboard navigation.
   * Controls which arrow keys navigate between items.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical';
  /**
   * Visual variant passed through to Section.
   * @default 'transparent'
   */
  variant?: SectionVariant;

  /**
   * Which sides should have divider borders.
   * Passed through to Section.
   * @example
   * ```
   * dividers={['bottom']}
   * ```
   */
  dividers?: ('top' | 'bottom' | 'start' | 'end')[];
}

// `a[href]` catches a Button rendered with `href`.
const TOOLBAR_ITEMS = 'button, input, a[href], [tabindex]';
const TOOLBAR_BOUNDARY = '[role="toolbar"], [popover]';
const toolbarTabStop = oneTabStopAmong(TOOLBAR_ITEMS, TOOLBAR_BOUNDARY, {
  keepsDisabledStop: true,
});

/**
 * General-purpose toolbar with start, center, and end content slots.
 *
 * Built on Section, provides a flex layout with roving tabindex
 * keyboard navigation via useListFocus. Cascades `size` to child components
 * (Button, TextInput, TabList, Selector) via SizeContext, and applies
 * edge compensation so ghost buttons align flush at container edges.
 *
 * @example
 * ```
 * <Toolbar label="Actions" size="sm"
 *   startContent={<Button label="Cut" variant="ghost" />}
 *   endContent={<Button label="Settings" variant="ghost" />}
 * />
 * ```
 */
export function Toolbar({
  startContent,
  centerContent,
  endContent,
  label,
  size = 'md',
  gap = 1,
  orientation = 'horizontal',
  variant = 'transparent',
  dividers,
  xstyle,
  className,
  style,
  ref,
  onKeyDown: onKeyDownProp,
  onFocus: onFocusProp,
  onBlur: onBlurProp,
  role: _role,
  'aria-label': _ariaLabel,
  'aria-orientation': _ariaOrientation,
  ...props
}: ToolbarProps) {
  const hasCenterContent = centerContent != null;
  const hasStartContent = startContent != null;
  const hasEndContent = endContent != null;
  const hasBottomDivider = dividers?.includes('bottom') ?? false;

  const gapVar = spacingVars[spacingStepToVar[gap]] as string;

  const {listRef, handleKeyDown, handleFocus} =
    useInternalListFocus<HTMLDivElement>({
      itemSelector: TOOLBAR_ITEMS,
      boundarySelector: TOOLBAR_BOUNDARY,
      orientation,
      hasRovingTabIndex: true,
      hasCaretGuard: true,
      // A disabled control stays in the arrow order. A keyboard user can
      // reach it, hear that it is disabled, and read the reason in its
      // tooltip. The control stays inert.
      reachesDisabledItems: true,
      // A read-only toolbar of disabled controls stays one Tab stop.
      tabStopOrder: toolbarTabStop,
    });

  // A bottom divider drops a tab's indicator onto its rail through the block
  // padding. That is right only while the lanes share one line, so a wrapped
  // row keeps the indicator on its tab. The row reports a wrap after layout,
  // in a resize observation, so mounting the toolbar reads no lane box. The
  // observation comes before paint, and its update renders at once, so the
  // first frame already shows a wrapped row's indicator on its tab.
  const canWrap =
    hasCenterContent ||
    (hasStartContent && hasEndContent && orientation !== 'vertical');
  const watchesWrap = canWrap && hasBottomDivider;
  const [isWrapped, setIsWrapped] = useState(false);
  useAttachment(
    listRef,
    row => {
      if (!watchesWrap) {
        return () => {};
      }
      const measure = () => setIsWrapped(lanesHaveWrapped(row));
      const stop = observeResizeAfterLayout(row, () => {
        // eslint-disable-next-line @eslint-react/dom-no-flush-sync -- the indicator must move before the frame paints
        flushSync(measure);
      });
      if (stop == null) {
        measure();
        return () => {};
      }
      return stop;
    },
    watchesWrap,
  );
  const dropsIndicatorOnRail = hasBottomDivider && !(watchesWrap && isWrapped);

  const {
    hintElement,
    onKeyDown: onHintKeyDown,
    onFocus: onHintFocus,
    onBlur: onHintBlur,
  } = useKeyboardHint({orientation});

  const handleToolbarKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      onKeyDownProp?.(e);
      if (e.defaultPrevented) {
        return;
      }
      onHintKeyDown(e);
      handleKeyDown(e);
    },
    [onKeyDownProp, onHintKeyDown, handleKeyDown],
  );

  const handleToolbarFocus = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      onFocusProp?.(e);
      if (e.defaultPrevented) {
        return;
      }
      onHintFocus(e);
      handleFocus(e);
    },
    [onFocusProp, onHintFocus, handleFocus],
  );

  const handleToolbarBlur = useCallback(
    (e: React.FocusEvent<HTMLDivElement>) => {
      onBlurProp?.(e);
      if (e.defaultPrevented) {
        return;
      }
      onHintBlur(e);
    },
    [onBlurProp, onHintBlur],
  );

  return (
    <SizeProvider value={size}>
      <SectionFrame
        ref={ref}
        variant={variant}
        paddingBlock={defaultBlockPaddingForSize[size]}
        dividers={dividers}
        xstyle={xstyle}
        className={className}
        style={style}>
        <div
          ref={listRef}
          role="toolbar"
          aria-label={label}
          aria-orientation={orientation}
          onKeyDown={handleToolbarKeyDown}
          onFocus={handleToolbarFocus}
          onBlur={handleToolbarBlur}
          {...mergeProps(
            themeProps('toolbar', {size}),
            stylex.props(
              hasCenterContent ? styles.baseThreeLane : styles.baseFlex,
              orientation === 'vertical' &&
                (hasCenterContent ? styles.verticalThreeLane : styles.vertical),
              sizeStyles.base,
              dynamicStyles.gap(gapVar),
              // Only drop the tab indicator through the toolbar's block padding
              // onto the rail when a bottom divider is actually present.
              // Without a divider, leave `--_tab-indicator-bottom` unset so a
              // nested TabList's indicator keeps its own default (hugging the
              // tab) instead of floating down into the toolbar's padding.
              dropsIndicatorOnRail &&
                dynamicStyles.tabIndicatorBottom(
                  `calc(-1 * (${blockPaddingVarForSize[size]} + 1px))`,
                ),
            ),
          )}
          {...props}>
          {hasCenterContent ? (
            // Three-slot layout
            <>
              <div
                {...stylex.props(
                  styles.startSlot,
                  styles.sideLane,
                  dynamicStyles.sideLaneBasis(edgeCompInsetForSize[size]),
                  edgeCompSlot.inset(edgeCompInsetForSize[size]),
                  dynamicStyles.gap(gapVar),
                )}>
                {startContent}
              </div>
              <div
                {...stylex.props(styles.centerSlot, dynamicStyles.gap(gapVar))}>
                {centerContent}
              </div>
              <div
                {...stylex.props(
                  styles.endSlot,
                  styles.sideLane,
                  dynamicStyles.sideLaneBasis(edgeCompInsetForSize[size]),
                  edgeCompSlot.inset(edgeCompInsetForSize[size]),
                  dynamicStyles.gap(gapVar),
                )}>
                {endContent}
              </div>
            </>
          ) : (
            // Two-slot flex layout
            <>
              {hasStartContent && (
                <div
                  {...stylex.props(
                    styles.startSlot,
                    !hasEndContent && styles.startOnly,
                    hasEndContent && orientation !== 'vertical'
                      ? styles.twoLaneStart
                      : orientation === 'horizontal' && styles.startFolds,
                    edgeCompSlot.inset(edgeCompInsetForSize[size]),
                    dynamicStyles.gap(gapVar),
                  )}>
                  {startContent}
                </div>
              )}
              {hasEndContent && (
                <div
                  {...stylex.props(
                    styles.endSlot,
                    hasStartContent &&
                      orientation !== 'vertical' && [
                        styles.twoLane,
                        styles.twoLaneEnd,
                      ],
                    !hasStartContent && styles.endOnly,
                    edgeCompSlot.inset(edgeCompInsetForSize[size]),
                    dynamicStyles.gap(gapVar),
                  )}>
                  {endContent}
                </div>
              )}
            </>
          )}
          {hintElement}
        </div>
      </SectionFrame>
    </SizeProvider>
  );
}

Toolbar.displayName = 'Toolbar';
