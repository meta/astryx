// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AppHeader under its old name: `Header`, `Header.ForNavigation` and the old type and contract names stay exported from
 * the package root for one minor, marked deprecated, and they are the same component, so a screen that still uses them
 * draws exactly what AppHeader draws.
 */
import fs from 'fs';
import path from 'path';
import React from 'react';
import {renderWithTheme} from '../../test/render';
import {exportListNames, parseSource} from '../../test/sourceAst';
import {createChromeScroll} from '../platform/chromeScroll';
import {
  APP_HEADER_CONTRACT,
  AppHeader,
  AppHeaderForNavigation,
  HEADER_CONTRACT,
  Header,
  HeaderForNavigation,
  type AppHeaderProps,
  type HeaderProps,
} from '../index';

describe('AppHeader: the old Header names', () => {
  it('Header and Header.ForNavigation are AppHeader and AppHeader.ForNavigation', () => {
    expect(Header).toBe(AppHeader);
    expect(Header.ForNavigation).toBe(AppHeader.ForNavigation);
    expect(HeaderForNavigation).toBe(AppHeaderForNavigation);
    expect(AppHeader.ForNavigation).toBe(AppHeaderForNavigation);
    expect(HEADER_CONTRACT).toBe(APP_HEADER_CONTRACT);
    expect(APP_HEADER_CONTRACT.name).toBe('AppHeader');
    expect(AppHeader.astryxPart).toBe('AppHeader');
  });

  it('the old name draws the same tree as the new one', () => {
    const props: AppHeaderProps = {
      title: 'Library',
      titleDisplayMode: 'large',
      placement: 'inline',
      id: 'h',
      scrollSource: createChromeScroll(),
    };
    const old: HeaderProps = props;
    const now = JSON.stringify(
      renderWithTheme(<AppHeader {...props} />).toJSON(),
    );
    const before = JSON.stringify(
      renderWithTheme(<Header {...old} />).toJSON(),
    );
    expect(before).toBe(now);
    expect(now).toContain('"Library"');
  });

  it('the package root marks every old name deprecated, naming its new name and its removal release', () => {
    const root = exportListNames(
      parseSource(
        'index.ts',
        fs.readFileSync(path.join(__dirname, '..', 'index.ts'), 'utf8'),
      ),
    );
    for (const [old, now] of [
      ['Header', 'AppHeader'],
      ['HeaderForNavigation', 'AppHeaderForNavigation'],
      ['HeaderProps', 'AppHeaderProps'],
      ['HeaderCoreProps', 'AppHeaderCoreProps'],
      ['HeaderForNavigationProps', 'AppHeaderForNavigationProps'],
      ['HEADER_CONTRACT', 'APP_HEADER_CONTRACT'],
    ] as const) {
      // The doc comment written right before the old name in the root's export list.
      const doc = new RegExp(
        `^@deprecated Renamed \`${now}\`[^*]*Removed in 0\\.8\\.0\\.$`,
      );
      const marked = root.some(
        entry =>
          entry.name === old &&
          entry.docs.at(-1) !== undefined &&
          doc.test(entry.docs.at(-1)!),
      );
      expect([old, marked]).toEqual([old, true]);
    }
  });
});
