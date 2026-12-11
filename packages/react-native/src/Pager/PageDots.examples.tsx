// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {PageDots, type PageDotsProps} from './PageDots';

export const examples = defineExamples<PageDotsProps>({
  name: 'PageDots',
  catalog: 'library-addition',
  status: 'partial',
  gaps: [
    {
      kind: 'missing',
      text: 'Ported from core Pagination’s dots variant without its previous/next buttons; `variant` and an optional `onChange` are added here.',
    },
    {
      kind: 'missing',
      text: 'A tap moves one page toward the tapped half (UIPageControl’s convention); a tap on a dot does not jump to it, and dragging along the dots (iOS scrubbing) is not built.',
    },
    {
      kind: 'missing',
      text: 'No overflow for many pages: every page draws a dot (core advises dots only up to about ten pages).',
    },
    {
      kind: 'missing',
      text: 'Not the system page control: React Native does not expose UIPageControl, and Android has none.',
    },
  ],
  platforms: ['ios', 'android'],
  grid: ['size', 'variant'],
  examples: [
    {
      id: 'default',
      title: 'Read-only indicator',
      props: {page: 2, totalPages: 5},
      render: props => <PageDots page={2} totalPages={5} {...props} />,
    },
    {
      id: 'interactive',
      title: 'Adjustable: tap a side or swipe up and down with a screen reader',
      props: {page: 1, totalPages: 4, label: 'Onboarding'},
      render: (props, state) => {
        const [page = 1, setPage] = state.useValue('page', props.page ?? 1);
        return (
          <PageDots totalPages={4} {...props} page={page} onChange={setPage} />
        );
      },
    },
  ],
  stories: [
    {id: 'disabled', label: 'Disabled', props: {isDisabled: true}},
    {id: 'last-page', label: 'Last page', props: {page: 5}},
    {
      id: 'interactive-numeric',
      label: 'Adjustable, numeric',
      example: 'interactive',
      props: {variant: 'numeric'},
    },
    {id: 'first-page', label: 'First page', props: {page: 1}},
    {id: 'one-page', label: 'One page', props: {page: 1, totalPages: 1}},
    {id: 'two-pages', label: 'Two pages', props: {page: 2, totalPages: 2}},
    {id: 'no-pages', label: 'Zero pages', props: {page: 1, totalPages: 0}},
    {
      id: 'page-past-end',
      label: 'Page past the last',
      props: {page: 9, totalPages: 5},
    },
    {id: 'page-zero', label: 'Page zero', props: {page: 0, totalPages: 5}},
    {id: 'thirty-pages', label: '30 pages', props: {page: 15, totalPages: 30}},
    {
      id: 'thirty-pages-small',
      label: '30 pages, small',
      props: {page: 15, totalPages: 30, size: 'sm'},
    },
    {
      id: 'numeric-large',
      label: 'Numeric, page 999 of 1,000',
      props: {page: 999, totalPages: 1000, variant: 'numeric'},
    },
    {
      id: 'numeric-one-page',
      label: 'Numeric, one page',
      props: {page: 1, totalPages: 1, variant: 'numeric'},
    },
    {
      id: 'small-disabled',
      label: 'Small, disabled',
      props: {size: 'sm', isDisabled: true},
    },
    {
      id: 'numeric-disabled',
      label: 'Numeric, disabled',
      props: {variant: 'numeric', isDisabled: true},
    },
    {
      id: 'long-label',
      label: 'Long spoken label',
      example: 'interactive',
      props: {
        label:
          'Onboarding steps for setting up your shared workspace and inviting the team',
      },
    },
    {
      id: 'arabic-label',
      label: 'Arabic spoken label',
      example: 'interactive',
      props: {label: 'مرحبا بالعالم'},
    },
  ],
});
