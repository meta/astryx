// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MoreMenu's and DropdownMenu's own trigger say whether the menu is open and, for an anchored or system menu, give the
 * menu word as the hint (web: aria-expanded with aria-haspopup="menu"); a menu that opens as a dialog gives no menu word.
 * On iOS a closed trigger says "collapsed" (React Native's iOS view says only "expanded"). View-tree facts only: what
 * VoiceOver and TalkBack read is checked on a simulator and an emulator.
 */
import React from 'react';
import {Platform, View} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {renderWithTheme} from '../../test/render';
import {findByTestID, press} from '../../test/tree';
import {MoreMenu} from '../MoreMenu/MoreMenu';
import {DropdownMenu} from './DropdownMenu';

const mounted: ReactTestRenderer[] = [];
const originalOS = Platform.OS;
function setOS(os: 'ios' | 'android'): void {
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  setOS(originalOS as 'ios' | 'android');
});

function mount(node: React.ReactElement): ReactTestRenderer {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
}

interface Spoken {
  expanded: boolean | undefined;
  value: string | undefined;
  hint: string | undefined;
}

function spoken(node: ReactTestInstance): Spoken {
  return {
    expanded: node.props.accessibilityState?.expanded,
    value: node.props.accessibilityValue?.text,
    hint: node.props.accessibilityHint,
  };
}

const ITEMS = [{label: 'Post'}, {label: 'Photo'}];

describe.each(['ios', 'android'] as const)(
  'built-in menu trigger state (%s)',
  os => {
    beforeEach(() => setOS(os));
    const collapsedWords = os === 'ios' ? 'collapsed' : undefined;

    it('MoreMenu and DropdownMenu triggers flip the state and give the menu word by themselves', () => {
      const tree = mount(
        <>
          <MoreMenu id="more" presentation="popover" items={ITEMS} />
          <DropdownMenu
            id="dd"
            presentation="popover"
            button={{label: 'Library'}}
            items={ITEMS}
          />
        </>,
      );
      for (const id of ['more', 'dd']) {
        const trigger = () => findByTestID(tree.root, id);
        expect(spoken(trigger())).toEqual({
          expanded: false,
          value: collapsedWords,
          hint: 'Menu',
        });
        press(trigger());
        expect(spoken(trigger())).toMatchObject({
          expanded: true,
          value: undefined,
        });
        press(trigger());
        expect(spoken(trigger()).expanded).toBe(false);
      }
    });

    it.each([
      [
        'bottom-sheet DropdownMenu',
        () => (
          <DropdownMenu
            id="dialog-trigger"
            presentation="bottom-sheet"
            button={{label: 'Sort'}}
            items={ITEMS}
          />
        ),
      ],
      [
        'bottom-sheet MoreMenu',
        () => (
          <MoreMenu
            id="dialog-trigger"
            presentation="bottom-sheet"
            items={ITEMS}
          />
        ),
      ],
      [
        'popover with a header',
        () => (
          <DropdownMenu
            id="dialog-trigger"
            presentation="popover"
            button={{label: 'Filter'}}
            header={<View />}
            items={ITEMS}
          />
        ),
      ],
    ] as const)(
      'a menu that opens as a dialog gives no menu word, and the state flips open and closed: %s',
      (_name, draw) => {
        const tree = mount(draw());
        const trigger = () => findByTestID(tree.root, 'dialog-trigger');
        expect(spoken(trigger())).toEqual({
          expanded: false,
          value: collapsedWords,
          hint: undefined,
        });
        press(trigger());
        expect(spoken(trigger())).toEqual({
          expanded: true,
          value: undefined,
          hint: undefined,
        });
        press(trigger());
        expect(spoken(trigger())).toEqual({
          expanded: false,
          value: collapsedWords,
          hint: undefined,
        });
      },
    );

    it.each([
      ['header={false}', {header: false}],
      ['footer={false}', {footer: false}],
      ['header=""', {header: ''}],
      ['header={true}', {header: true}],
      ['header={null}', {header: null}],
      ['footer={undefined}', {footer: undefined}],
    ] as const)(
      'a header or footer that draws nothing keeps the menu word (%s)',
      (_name, regions) => {
        const tree = mount(
          <DropdownMenu
            id="anchored"
            presentation="popover"
            button={{label: 'Sort'}}
            items={ITEMS}
            {...regions}
          />,
        );
        expect(spoken(findByTestID(tree.root, 'anchored')).hint).toBe('Menu');
      },
    );
  },
);
