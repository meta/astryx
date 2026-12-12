// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteFooter. These tests check what the view tree sets (the touch form, the drawn hints and their names),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, findByText} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CommandPaletteFooter} from './CommandPaletteFooter';
import {COMMAND_PALETTE_FOOTER_CONTRACT} from './CommandPaletteFooter.contract';
import {examples} from './CommandPaletteFooter.examples';
import {useHasHardwareKeyboard} from './internal/hardwareKeyboard';

jest.mock('./internal/hardwareKeyboard', () => ({
  useHasHardwareKeyboard: jest.fn(() => false),
}));
const keyboard = useHasHardwareKeyboard as jest.MockedFunction<
  typeof useHasHardwareKeyboard
>;

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

describe('CommandPaletteFooter', () => {
  beforeEach(() => keyboard.mockReturnValue(false));

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children optional; xstyle web-only', () => {
    expect(COMMAND_PALETTE_FOOTER_CONTRACT.core.children).toMatchObject({
      kind: 'content',
      required: false,
    });
    expect(COMMAND_PALETTE_FOOTER_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('touch form: with no hardware keyboard the default hints draw nothing; caller content always shows', () => {
    expect(
      renderWithTheme(<CommandPaletteFooter id="f" />).toJSON(),
    ).toBeNull();
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <CommandPaletteFooter id="f">6 commands</CommandPaletteFooter>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const root = findByTestID(tree.root, 'f');
    expect(flattenedStyle(root)).toMatchObject({
      borderTopWidth: a!.tokens.size.borderWidth,
      borderTopColor: a!.border(),
      paddingHorizontal: a!.tokens.space.s4,
    });
    expect(flattenedStyle(findByText(tree.root, '6 commands')).color).toBe(
      a!.tokens.color.textSecondary,
    );
  });

  it('with a hardware keyboard reported, draws core’s three hints, each one element named by its keys and words', () => {
    keyboard.mockReturnValue(true);
    const tree = renderWithTheme(<CommandPaletteFooter id="f" />);
    const hints = findAllByRole(tree.root, 'text').filter(
      node =>
        node.props.accessible === true &&
        String(node.props.accessibilityLabel).includes('to '),
    );
    expect(hints.map(node => node.props.accessibilityLabel)).toEqual([
      'Up Arrow, Down Arrow, to navigate',
      'Return, to select',
      'Escape, to close',
    ]);
    expectAccessible(hints[0]!, {accessible: true});
    expect(findByText(tree.root, 'to select')).toBeTruthy();
  });

  it('hint words come from the strings catalog', () => {
    keyboard.mockReturnValue(true);
    const tree = renderWithTheme(<CommandPaletteFooter id="f" />, {
      strings: {commandPaletteSelect: 'auswählen'},
    });
    expect(findByText(tree.root, 'auswählen')).toBeTruthy();
  });

  it('base props: id → testID + nativeID on the footer; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(<CommandPaletteFooter id="f">x</CommandPaletteFooter>)
          .root,
        'f',
      ).props.nativeID,
    ).toBe('f');
    const hidden = findByTestID(
      renderWithTheme(
        <CommandPaletteFooter id="f" isHidden>
          x
        </CommandPaletteFooter>,
      ).root,
      'f',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <CommandPaletteFooter>a</CommandPaletteFooter>,
    );
    act(() =>
      tree.update(
        themedElement(<CommandPaletteFooter>b</CommandPaletteFooter>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <CommandPaletteFooter id="f">x</CommandPaletteFooter>,
      root => [findByTestID(root, 'f'), findByText(root, 'x')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <CommandPaletteFooter id="f">x</CommandPaletteFooter>,
      );
    });
    expect(findByTestID(tree!.root, 'f')).toBeTruthy();
  });
});
