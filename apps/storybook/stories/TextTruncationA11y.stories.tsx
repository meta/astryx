// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TextTruncationA11y.stories.tsx
 * @input Text with `maxLines={2}` holding a link with block padding, in a
 *   narrow column
 * @output Browser fixtures for Text FR4: text that fits its clamp exactly,
 *   with a padded inline link, is not measured as truncated; text that runs
 *   past the clamp is
 * @position Read by TextTruncationPadding.a11y.browser.spec.ts; `no-visual`,
 *   so the stable visual plan never captures these fixtures
 */

import type {Meta, StoryObj} from '@storybook/react';
import * as stylex from '@stylexjs/stylex';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';

const styles = stylex.create({
  paddedLink: {paddingBlock: 4},
});

const meta = {
  title: 'A11y/Text truncation',
  tags: ['no-visual'],
  parameters: {layout: 'fullscreen'},
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Two lines in a two-line clamp, one of them holding a padded link. */
export const FitsWithPaddedLink: Story = {
  render: () => (
    <div style={{padding: 24, width: 88}}>
      <Text type="supporting" maxLines={2} data-testid="text">
        1{' '}
        <Link href="#phone" xstyle={styles.paddedLink}>
          Phone number
        </Link>
      </Text>
    </div>
  ),
};

/** More lines than the clamp holds, with the same padded link. */
export const OverflowsWithPaddedLink: Story = {
  render: () => (
    <div style={{padding: 24, width: 88}}>
      <Text type="supporting" maxLines={2} data-testid="text">
        1{' '}
        <Link href="#phone" xstyle={styles.paddedLink}>
          Phone number
        </Link>{' '}
        and a longer note that runs past two lines
      </Text>
    </div>
  ),
};
