// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ButtonIconClickTarget.interaction.browser.spec.ts
 * @input The built "Icon only" and "Icon with text" Button stories
 * @output Browser proofs that a press on a Button's icon targets the Button's
 *   own content, never the glyph, which a theme can replace on a state change
 * @position Browser layer of Button's icon box
 */

import {expect, test, type Page} from '@astryxdesign/a11y-spec/playwright';
import {openStory, withStorybook} from '@astryxdesign/interaction-harness';

const storybook = withStorybook(test);

/** The element a pointer at the center of the button's glyph hits. */
async function hitAtGlyph(page: Page, name: string) {
  const button = page
    .locator('#storybook-root')
    .getByRole('button', {name, exact: true})
    .first();
  return button.evaluate(element => {
    const glyph = element.querySelector('svg');
    if (glyph == null) {
      return null;
    }
    const box = glyph.getBoundingClientRect();
    const hit = document.elementFromPoint(
      box.left + box.width / 2,
      box.top + box.height / 2,
    );
    return {
      inButton: hit != null && element.contains(hit),
      inGlyph: hit != null && hit.closest('svg') != null,
    };
  });
}

for (const [story, name] of [
  ['core-button--icon-only', 'Settings'],
  ['core-button--icon-with-text', 'Settings'],
] as const) {
  test(`a press on the icon targets the Button, not the glyph (${story})`, async ({
    page,
  }) => {
    await openStory(page, storybook(), story);
    expect(await hitAtGlyph(page, name)).toEqual({
      inButton: true,
      inGlyph: false,
    });
  });
}
