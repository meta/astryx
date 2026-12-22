// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ItemLinkRootA11y.stories.tsx
 * @input Item rows whose root is a plain anchor passed through `as`
 * @output Browser fixtures for the focus ring on a link-root row: enabled,
 *   disabled, with an `onClick`, which also renders the row's own button, and
 *   as the direct child of a card that draws a focus-owner ring
 * @position Fixtures for ItemLinkRootFocusRing.a11y.chromium.spec.ts; not a
 *   usage example
 */

import type {ComponentPropsWithRef} from 'react';
import type {Meta, StoryObj} from '@storybook/react';
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Item} from '@astryxdesign/core/Item';
import {Stack} from '@astryxdesign/core/Layout';

/** A plain anchor that draws no focus ring of its own, like most router links. */
function PlainLink({ref, ...props}: ComponentPropsWithRef<'a'>) {
  return <a ref={ref} {...props} />;
}

const meta: Meta = {
  title: 'a11y/Item link root',
  tags: ['no-visual'],
};

export default meta;

export const Rows: StoryObj = {
  render: () => (
    <Stack gap={0}>
      <Item
        as={PlainLink}
        label="Billing"
        description="Invoices and payment methods"
        href="#billing"
      />
      <Item
        as={PlainLink}
        label="Archive"
        description="Not available on this plan"
        href="#archive"
        isDisabled
      />
      <Item
        as={PlainLink}
        label="Reports"
        description="Opens a summary first"
        href="#reports"
        onClick={() => {}}
      />
    </Stack>
  ),
};

/** A focus-owner wrapper directly around a link-root row. */
export const InCard: StoryObj = {
  render: () => (
    <ClickableCard label="Open the account" onClick={() => {}}>
      <Item
        as={PlainLink}
        label="Billing"
        description="Invoices and payment methods"
        href="#billing"
      />
    </ClickableCard>
  ),
};
