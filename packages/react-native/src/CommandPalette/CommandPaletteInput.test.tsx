// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPaletteInput. These tests check what the view tree sets (the RN TextInput's props, the box, the palette wiring
 * through its context), not what VoiceOver or TalkBack read or what a device's keyboard does.
 */
import React from 'react';
import {TextInput as RNTextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {changeText, findByTestID, findByText} from '../../test/tree';
import type {InputHandle} from '../contract/base';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CommandPaletteInput} from './CommandPaletteInput';
import {COMMAND_PALETTE_INPUT_CONTRACT} from './CommandPaletteInput.contract';
import {COMMAND_PALETTE_SPINNER_DELAY_MS} from './CommandPaletteInput.styles';
import {examples} from './CommandPaletteInput.examples';
import {
  CommandPaletteContext,
  type CommandPaletteContextValue,
} from './internal/context';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function palette(
  overrides: Partial<CommandPaletteContextValue> = {},
): CommandPaletteContextValue {
  return {
    query: '',
    setQuery: jest.fn(),
    highlighted: null,
    setHighlighted: jest.fn(),
    selectedValue: undefined,
    select: jest.fn(),
    submit: jest.fn(),
    isInline: false,
    isPending: false,
    hasResults: true,
    ...overrides,
  };
}

const spinners = (root: renderer.ReactTestInstance) =>
  root.findAll(
    node =>
      (node.type as unknown) === 'ActivityIndicator' ||
      node.props.accessibilityRole === 'progressbar',
    {deep: true},
  );

describe('CommandPaletteInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: placeholder "Search…" and hasAutoFocus true by default; the InputHandle is forwarded', () => {
    expect(COMMAND_PALETTE_INPUT_CONTRACT.core.placeholder?.default).toBe(
      'Search…',
    );
    expect(COMMAND_PALETTE_INPUT_CONTRACT.core.hasAutoFocus?.default).toBe(
      true,
    );
    expect(COMMAND_PALETTE_INPUT_CONTRACT.webOnly).toEqual(['xstyle']);
  });

  it('standalone: a search field named “Search commands” (never the placeholder) that keeps its own words', () => {
    const tree = renderWithTheme(<CommandPaletteInput id="q" />);
    const field = findByTestID(tree.root, 'q');
    expect(field.type).toBe('TextInput');
    expectAccessible(field, {
      role: 'search',
      label: 'Search commands',
      accessible: true,
    });
    expect(field.props.placeholder).toBe('Search…');
    expect(field.props.autoFocus).toBe(true);
    changeText(field, 'set');
    expect(findByTestID(tree.root, 'q').props.value).toBe('set');
    expectSingleFocusable(tree.root);
  });

  it('controlled: value is shown and each edit reports onValueChange(words)', () => {
    const onValueChange = jest.fn();
    const tree = renderWithTheme(
      <CommandPaletteInput
        id="q"
        value="abc"
        onValueChange={onValueChange}
        label="Search files"
        placeholder="Find…"
        hasAutoFocus={false}
      />,
    );
    const field = findByTestID(tree.root, 'q');
    expect(field.props.value).toBe('abc');
    expect(field.props.autoFocus).toBe(false);
    expectAccessible(field, {label: 'Search files'});
    changeText(field, 'abcd');
    expect(onValueChange).toHaveBeenCalledWith('abcd');
    expect(findByTestID(tree.root, 'q').props.value).toBe('abc');
  });

  it('draws B07’s box: decorative search glyph first, the field, then endContent words', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <CommandPaletteInput id="q" endContent="⌘K" />
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const box = findByTestID(tree.root, 'q').parent;
    expect(box).toBeTruthy();
    const glyph = tree.root.findAll(
      node =>
        (node.type as unknown) === 'View' &&
        node.props.accessibilityElementsHidden === true,
      {deep: true},
    )[0];
    expect(glyph).toBeTruthy();
    expect(flattenedStyle(findByText(tree.root, '⌘K')).color).toBe(
      a!.tokens.color.textSecondary,
    );
    expect(flattenedStyle(findByTestID(tree.root, 'q')).color).toBe(
      a!.tokens.color.textPrimary,
    );
  });

  it('inside a palette: a combobox (expanded/busy) reading and writing the palette query; Enter submits', () => {
    const value = palette({query: 'op', isPending: true});
    const tree = renderWithTheme(
      <CommandPaletteContext.Provider value={value}>
        <CommandPaletteInput id="q" />
      </CommandPaletteContext.Provider>,
    );
    const field = findByTestID(tree.root, 'q');
    expectAccessible(field, {
      role: 'combobox',
      label: 'Search commands',
      state: {expanded: true, busy: true},
    });
    expect(field.props.value).toBe('op');
    changeText(field, 'ope');
    expect(value.setQuery).toHaveBeenCalledWith('ope');
    act(() => field.props.onSubmitEditing());
    expect(value.submit).toHaveBeenCalledTimes(1);
    expect(field.props.submitBehavior).toBe('submit');
  });

  it('inside a palette: a given value wins and edits are not written to the palette', () => {
    const value = palette({query: 'ignored'});
    const onValueChange = jest.fn();
    const tree = renderWithTheme(
      <CommandPaletteContext.Provider value={value}>
        <CommandPaletteInput
          id="q"
          value="mine"
          onValueChange={onValueChange}
        />
      </CommandPaletteContext.Provider>,
    );
    changeText(findByTestID(tree.root, 'q'), 'mine!');
    expect(onValueChange).toHaveBeenCalledWith('mine!');
    expect(value.setQuery).not.toHaveBeenCalled();
    expect(findByTestID(tree.root, 'q').props.value).toBe('mine');
  });

  it('an inline palette never autofocuses the field', () => {
    const tree = renderWithTheme(
      <CommandPaletteContext.Provider value={palette({isInline: true})}>
        <CommandPaletteInput id="q" />
      </CommandPaletteContext.Provider>,
    );
    expect(findByTestID(tree.root, 'q').props.autoFocus).toBe(false);
  });

  it('the pending spinner appears only after the delay and goes at once when the search settles', () => {
    const element = (isPending: boolean) => (
      <CommandPaletteContext.Provider value={palette({isPending})}>
        <CommandPaletteInput id="q" />
      </CommandPaletteContext.Provider>
    );
    const tree = renderWithTheme(element(true));
    expect(spinners(tree.root)).toHaveLength(0);
    act(() => jest.advanceTimersByTime(COMMAND_PALETTE_SPINNER_DELAY_MS));
    expect(spinners(tree.root).length).toBeGreaterThan(0);
    act(() => tree.update(themedElement(element(false))));
    expect(spinners(tree.root)).toHaveLength(0);
  });

  it('forwards an InputHandle on the RN TextInput', () => {
    const ref = React.createRef<InputHandle>();
    const tree = renderWithTheme(<CommandPaletteInput id="q" ref={ref} />);
    expect(Object.keys(ref.current ?? {}).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
    expect(tree.root.findAllByType(RNTextInput)).toHaveLength(1);
  });

  it('base props: id → testID + nativeID on the field; isHidden hides it', () => {
    expect(
      findByTestID(renderWithTheme(<CommandPaletteInput id="q" />).root, 'q')
        .props.nativeID,
    ).toBe('q');
    const hidden = findByTestID(
      renderWithTheme(<CommandPaletteInput id="q" isHidden />).root,
      'q',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<CommandPaletteInput value="a" />);
    act(() => tree.update(themedElement(<CommandPaletteInput value="ab" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; the label word comes from the catalog; renders with no provider', () => {
    expectTwoThemes(<CommandPaletteInput id="q" />, root => [
      findByTestID(root, 'q'),
      findByTestID(root, 'q').parent!,
    ]);
    expectAccessible(
      findByTestID(
        renderWithTheme(<CommandPaletteInput id="q" />, {
          strings: {searchCommands: 'Befehle suchen'},
        }).root,
        'q',
      ),
      {label: 'Befehle suchen'},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<CommandPaletteInput id="q" />);
    });
    expect(findByTestID(tree!.root, 'q')).toBeTruthy();
  });
});
