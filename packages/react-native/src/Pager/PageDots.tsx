// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PageDots — deprecated, not part of the SDK: Carousel draws these dots under its row with `hasPageDots`.
 * @input page, totalPages, onChange, size, isDisabled, label, variant; id/isHidden
 * @output the page indicator Carousel draws with hasPageDots
 * @position under a Pager or Carousel, over media in a story or onboarding flow
 * RN/system control: none fits — UIPageControl is not exposed by React Native and Android has no page control; Views
 *   with a `Pressable` row as the press surface when it takes input.
 * Composition: the props pass through unchanged; the inspector lists it as PageDots.
 */
import React from 'react';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {PageDotsView} from '../Carousel/internal/pageDots';
import type {RNBaseProps} from '../contract/base';
import type {PageDotsCoreProps} from './PageDots.contract';

/** @deprecated PageDots is not part of the SDK (Carousel's hasPageDots draws the dots). Removed in 0.2.0. */
export type PageDotsProps = PageDotsCoreProps & RNBaseProps;

/**
 * @deprecated Not part of the SDK: a Carousel shows its page dots with `hasPageDots`; an app that places dots of its own
 * keeps a copy of this component. Removed in 0.2.0.
 */
export function PageDots(props: PageDotsProps): React.JSX.Element {
  const {...base} = props;
  useInspectable('PageDots', base, base.variant, base.size);
  return <PageDotsView inspectName="PageDots" {...base} />;
}
