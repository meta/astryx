// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Section.tsx
 * @input Uses SectionFrame, StackItemScrollRegion
 * @output Exports Section component and SectionProps
 * @position Core section container component. A scrollable section renders
 *   its painted surface through StackItemScrollRegion, a client island that
 *   names it while it scrolls; Section itself stays a static render.
 *
 * SYNC: When modified, update these files to stay in sync:
 * - /packages/core/src/Section/Section.doc.mjs (props table, features)
 * - /packages/core/src/Section/index.ts (exports if types change)
 * - /packages/core/src/Section/SectionFrame.tsx (the render)
 * - /apps/storybook/stories/Section.stories.tsx (storybook stories)
 * - /packages/cli/assets/templates/blocks/components/Section/ (showcase blocks)
 */

import type {ReactNode} from 'react';
import type {BaseProps} from '../BaseProps';
import type {SizeValue, SpacingStep} from '../utils/types';
import {StackItemScrollRegion} from '../hooks/StackItemScrollRegion';
import {SectionFrame} from './SectionFrame';
import type {SectionVariantMap} from './index';

/**
 * Visual variant for the section.
 * Extensible via module augmentation of SectionVariantMap.
 */
export type SectionVariant = keyof SectionVariantMap;

export interface SectionProps extends BaseProps<HTMLElement> {
  ref?: React.Ref<HTMLElement>;
  /**
   * Visual variant of the section.
   * - 'section': Surface background color
   * - 'transparent': Fully transparent background
   * - 'muted': Muted background color
   * @default 'section'
   */
  variant?: SectionVariant;

  /**
   * Width of the section.
   * Numbers are treated as pixels, strings are used as-is.
   */
  width?: SizeValue;

  /**
   * Height of the section.
   * Numbers are treated as pixels, strings are used as-is.
   */
  height?: SizeValue;

  /**
   * Maximum width of the section.
   * Numbers are treated as pixels, strings are used as-is.
   */
  maxWidth?: SizeValue;

  /**
   * Minimum height of the section.
   * Numbers are treated as pixels, strings are used as-is.
   */
  minHeight?: SizeValue;

  /**
   * Content to render inside the section.
   * Should typically be Layout child components.
   */
  children?: ReactNode;

  /**
   * Which sides should have divider borders.
   * Use 'start'/'end' for horizontal (respects RTL).
   * @example
   * ```
   * dividers={['top', 'bottom']}
   * ```
   */
  dividers?: ('top' | 'bottom' | 'start' | 'end')[];

  /**
   * Internal padding of the section using the spacing scale.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   * When omitted, each edge takes the theme's per-edge or per-axis section
   * padding, then the nearest ancestor Section's explicit `padding` (not
   * across an overlay or a layout root such as AppShell), then the theme's
   * section padding, then step 4 (16px).
   * @default 4 (16px)
   */
  padding?: SpacingStep;
  /**
   * Inline (horizontal) padding override. When set, overrides only the inline
   * axis padding while preserving block padding from `padding` or the
   * container theme default.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   */
  paddingInline?: SpacingStep;
  /**
   * Inline-start padding override. Logical: the left edge in LTR, the right
   * edge in RTL. Takes precedence over `paddingInline` and `padding` on that
   * edge only; every other edge is left alone.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   */
  paddingInlineStart?: SpacingStep;
  /**
   * Inline-end padding override. Logical: the right edge in LTR, the left
   * edge in RTL. Takes precedence over `paddingInline` and `padding` on that
   * edge only; every other edge is left alone.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   */
  paddingInlineEnd?: SpacingStep;
  /**
   * Block (vertical) padding override. When set, overrides only the block
   * axis padding while preserving inline padding from `padding` or the
   * container theme default.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   */
  paddingBlock?: SpacingStep;
  /**
   * Block-start (top) padding override. Takes precedence over `paddingBlock`
   * and `padding` on that edge only; the block-end edge and both inline edges
   * are left alone.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   */
  paddingBlockStart?: SpacingStep;
  /**
   * Block-end (bottom) padding override. Takes precedence over `paddingBlock`
   * and `padding` on that edge only; the block-start edge and both inline
   * edges are left alone.
   * Accepts numeric spacing steps: 0, 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8, 10.
   */
  paddingBlockEnd?: SpacingStep;

  /**
   * Makes the section scroll its own overflow (`overflow: auto`) — the
   * "this pane scrolls on its own" prop. Like `isScrollable` on
   * `LayoutContent` and `LayoutPanel`, it names the region while it
   * overflows; unlike them, it is also a Tab stop.
   *
   * Applied to the painted surface, so its background and dividers stay put
   * and its padding scrolls with the content. It also applies the flex
   * `min-height: 0` / `min-width: 0` reset, so the section can actually
   * shrink (and therefore scroll) inside a Stack. The caller's `role`,
   * `aria-label` and `aria-labelledby` go to the scrolling surface. While its
   * content overflows, the surface is a Tab stop, so a pane of text still
   * scrolls from the keyboard; with no `role` it is a group named by the
   * caller's `aria-label`, or by a translated "Content".
   *
   * The section still needs a bounded height to scroll against: give it a
   * `height`, or put it in a Stack that has one. Wrapped in a `StackItem`
   * (a plain block box), give it `height="100%"` so it fills the item.
   * @default false
   */
  isScrollable?: boolean;
}

/**
 * A section container with background variants.
 *
 * Applies section-specific appearance based on the variant prop
 * and sets CSS variables for child layout components.
 *
 * @compositionHint Use inside Card to create visually distinct regions.
 * Sections automatically escape parent container padding for edge-to-edge fills.
 *
 * @example
 * ```
 * <Section variant="muted" width={300} height={250}>
 *   <Layout
 *     content={<LayoutContent>Content in muted section</LayoutContent>}
 *   />
 * </Section>
 *
 * // Multi-pane: fixed column + detail column that takes the rest,
 * // each scrolling on its own inside a horizontally scrolling strip.
 * // StackItem sizes each pane; height="100%" bounds the section to it.
 * <HStack height="100%" isScrollable>
 *   <StackItem size="static">
 *     <Section width={240} height="100%" isScrollable dividers={['end']}>
 *       <List>{items}</List>
 *     </Section>
 *   </StackItem>
 *   <StackItem size="fill" minWidth={320}>
 *     <Section height="100%" isScrollable>
 *       <Detail />
 *     </Section>
 *   </StackItem>
 * </HStack>
 * ```
 */
export function Section(props: SectionProps) {
  return <SectionFrame {...props} renderScrollSurface={renderScrollSurface} />;
}

Section.displayName = 'Section';

function renderScrollSurface(
  surfaceProps: Record<string, unknown>,
  children: ReactNode,
) {
  return (
    <StackItemScrollRegion as="div" elementProps={surfaceProps} isTabStop>
      {children}
    </StackItemScrollRegion>
  );
}
