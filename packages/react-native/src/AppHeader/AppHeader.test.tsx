// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader with its content props: the title, an IconButton in `endContent` that presses through, and `startContent`
 * beside the title. The content-prop reading in detail is AppHeader.content.test.tsx.
 */
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press, textContent} from '../../test/tree';
import {IconButton} from '../IconButton/IconButton';
import {
  ChromeScrollProvider,
  createChromeScroll,
} from '../platform/chromeScroll';
import {InsetsProvider} from '../platform/insets';
import {AppHeader} from './AppHeader';

const INSETS = {top: 59, right: 0, bottom: 34, left: 0};

describe('AppHeader', () => {
  it('draws its title, and an end-content button presses through', () => {
    const onSettings = jest.fn();
    const tree = renderWithTheme(
      <InsetsProvider insets={INSETS}>
        <ChromeScrollProvider source={createChromeScroll()}>
          <AppHeader
            id="h"
            title="Library"
            endContent={
              <IconButton
                id="settings"
                icon="settings"
                label="Settings"
                onClick={onSettings}
              />
            }
          />
        </ChromeScrollProvider>
      </InsetsProvider>,
    );
    expect(textContent(tree.root)).toContain('Library');
    press(findByTestID(tree.root, 'settings'));
    expect(onSettings).toHaveBeenCalledTimes(1);
  });

  it('draws start content beside the title', () => {
    const onBack = jest.fn();
    const tree = renderWithTheme(
      <InsetsProvider insets={INSETS}>
        <ChromeScrollProvider source={createChromeScroll()}>
          <AppHeader
            id="h"
            title="Detail"
            titleDisplayMode="inline"
            startContent={
              <IconButton
                id="back"
                icon="chevronLeft"
                label="Back"
                onClick={onBack}
              />
            }
          />
        </ChromeScrollProvider>
      </InsetsProvider>,
    );
    expect(textContent(tree.root)).toContain('Detail');
    press(findByTestID(tree.root, 'back'));
    expect(onBack).toHaveBeenCalledTimes(1);
  });
});
