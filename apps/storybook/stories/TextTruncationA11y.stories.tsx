// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file TextTruncationA11y.stories.tsx
 * @input Text with `maxLines={2}` holding a two-line link with block padding,
 *   with explicit line breaks so the line count is the same in every engine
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
  paddedLink: {paddingBlock: 6},
});

const meta = {
  title: 'A11y/Text truncation',
  tags: ['no-visual'],
  parameters: {layout: 'fullscreen'},
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Two lines in a two-line clamp. The padded link holds both lines, so its box
 * reaches past the top and the bottom of the clamp box.
 */
export const FitsWithPaddedLink: Story = {
  render: () => (
    <div style={{padding: 24}}>
      <div style={{width: 200}}>
        <Text type="supporting" maxLines={2} data-testid="text">
          <Link href="#phone" xstyle={styles.paddedLink} data-testid="link">
            Phone
            <br />
            number
          </Link>
        </Text>
      </div>
    </div>
  ),
};

/** Four lines in the same clamp, with the same padded link. */
export const OverflowsWithPaddedLink: Story = {
  render: () => (
    <div style={{padding: 24}}>
      <div style={{width: 200}}>
        <Text type="supporting" maxLines={2} data-testid="text">
          <Link href="#phone" xstyle={styles.paddedLink} data-testid="link">
            Phone
            <br />
            number
          </Link>
          <br />
          and a note
          <br />
          past the clamp
        </Text>
      </div>
    </div>
  ),
};
