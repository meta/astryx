// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * CommandPalette. These tests check what the view tree sets (Modal and panel props, results rows, callbacks,
 * announcements requested from React Native), not what VoiceOver or TalkBack read, what a device draws, how many rows a
 * device windows, or how a real keyboard or finger behaves.
 */
import React from 'react';
import {FlatList, Keyboard, ScrollView} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme as renderThemed,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  changeText,
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import type {SearchableItem, SearchSource} from '../internal/searchSource';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {CommandPalette, type CommandPaletteProps} from './CommandPalette';
import {COMMAND_PALETTE_CONTRACT} from './CommandPalette.contract';
import {
  COMMAND_PALETTE_MAX,
  COMMAND_PALETTE_SHEET_FRACTION,
} from './CommandPalette.styles';
import {examples} from './CommandPalette.examples';
import {CommandPaletteFooter} from './CommandPaletteFooter';
import {CommandPaletteInput} from './CommandPaletteInput';
import {groupResults} from './internal/results';
import {
  COMMANDS,
  commandSource,
  MANY_FILES,
  manyFilesSource,
  searchOnlySource,
} from './internal/samples';
import {selectionFill} from '../internal/selection';

const windowDimensions = jest.requireActual<{
  default: () => {
    width: number;
    height: number;
    scale: number;
    fontScale: number;
  };
}>('react-native/Libraries/Utilities/useWindowDimensions');

// Modal trees are unmounted after each test.
const mounted: ReactTestRenderer[] = [];
function renderWithTheme(
  ...args: Parameters<typeof renderThemed>
): ReactTestRenderer {
  const tree = renderThemed(...args);
  mounted.push(tree);
  return tree;
}
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  jest.restoreAllMocks();
});

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function palette(props: Partial<CommandPaletteProps> = {}): React.ReactElement {
  return (
    <CommandPalette
      id="p"
      isOpen
      isInline
      onOpenChange={() => undefined}
      searchSource={commandSource}
      {...props}
    />
  );
}

const field = (tree: ReactTestRenderer) =>
  tree.root.find(node => (node.type as unknown) === 'TextInput');
const headers = (root: ReactTestInstance) =>
  findAllByRole(root, 'header').map(node => String(node.props.children));
const modals = (tree: ReactTestRenderer) =>
  tree.root.findAll(node => (node.type as unknown) === 'Modal');
describe('CommandPalette', () => {
  it('renders every example and state under both modes and themes, with no console output', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; renderItem, width and maxHeight are web-only', () => {
    const core = COMMAND_PALETTE_CONTRACT.core;
    expect(core.label?.default).toBe('Command palette');
    expect(core.emptySearchText?.default).toBe('No results');
    expect(core.emptyBootstrapText?.default).toBe('Type to search');
    expect(core.isInline?.default).toBe(false);
    expect(core.searchSource).toMatchObject({kind: 'named', required: true});
    expect(COMMAND_PALETTE_CONTRACT.webOnly).toEqual([
      'renderItem',
      'width',
      'maxHeight',
    ]);
    expect(COMMAND_PALETTE_CONTRACT.typeOverrides).toEqual(['searchSource']);
  });

  it('groups results by auxiliaryData.group in first-appearance order, ungrouped items as a run with no heading', () => {
    const items: SearchableItem[] = [
      {id: 'a', label: 'A', auxiliaryData: {group: 'One'}},
      {id: 'b', label: 'B'},
      {id: 'c', label: 'C', auxiliaryData: {group: 'Two'}},
      {id: 'd', label: 'D', auxiliaryData: {group: 'One'}},
    ];
    const {rows, ordered} = groupResults(items);
    expect(
      rows.map(row =>
        row.kind === 'heading' ? `# ${row.label}` : row.item.id,
      ),
    ).toEqual(['# One', 'a', 'd', 'b', '# Two', 'c']);
    expect(ordered.map(item => item.id)).toEqual(['a', 'd', 'b', 'c']);
  });

  it('opening shows the bootstrap results under their group headings, the first one highlighted; nothing is announced', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {palette()}
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expect(headers(tree.root)).toEqual([
      'Navigation',
      'Actions',
      'Preferences',
    ]);
    expect(findAllByRole(tree.root, 'button')).toHaveLength(COMMANDS.length);
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-item-home')).backgroundColor,
    ).toBe(a!.tokens.color.overlayHover);
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-item-settings'))
        .backgroundColor,
    ).toBeUndefined();
    expect(findByText(tree.root, 'Your projects at a glance')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('typing searches, announces the count once, and an empty search shows and announces the empty words', () => {
    const tree = renderWithTheme(palette());
    changeText(field(tree), 'open');
    expect(findAllByRole(tree.root, 'button')).toHaveLength(1);
    expect(fakeAccessibilityInfo.announcements).toEqual(['1 result']);
    changeText(field(tree), 'o');
    expect(fakeAccessibilityInfo.announcements).toEqual([
      '1 result',
      '4 results',
    ]);
    changeText(field(tree), 'zz');
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
    const empty = findByText(tree.root, 'No results');
    expect(empty).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual([
      '1 result',
      '4 results',
      'No results',
    ]);
    // While no results exist the list is plain content and the field is not expanded (core).
    expect(findByTestID(tree.root, 'p-list').props.role).toBeUndefined();
    expect(field(tree).props.accessibilityState).toMatchObject({
      expanded: false,
    });
  });

  it('a tap reports onValueChange(id) and closes; Enter selects the highlighted (first) result', () => {
    const onValueChange = jest.fn();
    const onOpenChange = jest.fn();
    const tree = renderWithTheme(palette({onValueChange, onOpenChange}));
    press(findByTestID(tree.root, 'p-item-invite'));
    expect(onValueChange).toHaveBeenLastCalledWith('invite');
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    changeText(field(tree), 'toggle');
    act(() => field(tree).props.onSubmitEditing());
    expect(onValueChange).toHaveBeenLastCalledWith('theme');
    expect(onOpenChange).toHaveBeenCalledTimes(2);
  });

  it('a hovering pointer moves the highlight, which Enter then selects', () => {
    const onValueChange = jest.fn();
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {palette({onValueChange})}
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const pressable = tree.root.find(
      node =>
        node.props.testID === 'p-item-profile' &&
        typeof node.props.onHoverIn === 'function',
    );
    act(() => pressable.props.onHoverIn());
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-item-profile')).backgroundColor,
    ).toBe(a!.tokens.color.overlayHover);
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-item-home')).backgroundColor,
    ).toBeUndefined();
    act(() => field(tree).props.onSubmitEditing());
    expect(onValueChange).toHaveBeenCalledWith('profile');
  });

  it('picker mode: the item matching value is selected', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {palette({value: 'settings'})}
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expectAccessible(findByTestID(tree.root, 'p-item-settings'), {
      role: 'button',
      state: {selected: true},
    });
    expectAccessible(findByTestID(tree.root, 'p-item-profile'), {
      state: {selected: false},
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'p-item-settings'))
        .backgroundColor,
    ).toBe(selectionFill(a!));
  });

  it('promise answers: update() rows first, the final list after, and an older answer is discarded; busy while pending', async () => {
    let resolveFirst: (items: ReadonlyArray<SearchableItem>) => void = () =>
      undefined;
    let resolveSecond: (items: ReadonlyArray<SearchableItem>) => void = () =>
      undefined;
    const source: SearchSource = {
      search: (query, context) => {
        context.update(COMMANDS.slice(0, 1));
        return new Promise(resolve => {
          if (query === 'a') {
            resolveFirst = resolve;
          } else {
            resolveSecond = resolve;
          }
        });
      },
    };
    const tree = renderWithTheme(palette({searchSource: source}));
    expect(findByText(tree.root, 'Type to search')).toBeTruthy();
    changeText(field(tree), 'a');
    expect(findAllByRole(tree.root, 'button')).toHaveLength(1);
    expect(field(tree).props.accessibilityState).toMatchObject({busy: true});
    changeText(field(tree), 'ab');
    await act(async () => resolveFirst(COMMANDS));
    expect(findAllByRole(tree.root, 'button')).toHaveLength(1);
    await act(async () => resolveSecond(COMMANDS.slice(0, 2)));
    expect(findAllByRole(tree.root, 'button')).toHaveLength(2);
    expect(field(tree).props.accessibilityState).toMatchObject({busy: false});
    expect(fakeAccessibilityInfo.announcements).toEqual(['2 results']);
  });

  it('no bootstrap: the empty bootstrap words show until the person types (custom words)', () => {
    const tree = renderWithTheme(
      palette({
        searchSource: searchOnlySource,
        emptyBootstrapText: 'Type a command',
        emptySearchText: 'Nothing found',
      }),
    );
    expect(findByText(tree.root, 'Type a command')).toBeTruthy();
    changeText(field(tree), 'qq');
    expect(findByText(tree.root, 'Nothing found')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['Nothing found']);
  });

  it('reopening starts from an empty query; closed inline draws nothing', () => {
    const tree = renderWithTheme(palette());
    changeText(field(tree), 'open');
    act(() => tree.update(themedElement(palette({isOpen: false}))));
    expect(tree.toJSON()).toBeNull();
    act(() => tree.update(themedElement(palette({isOpen: true}))));
    expect(field(tree).props.value).toBe('');
    expect(findAllByRole(tree.root, 'button')).toHaveLength(COMMANDS.length);
  });

  it('slots: a custom input and footer replace the defaults; the default footer draws nothing on touch', () => {
    const tree = renderWithTheme(
      palette({
        input: <CommandPaletteInput id="custom" label="Search actions" />,
        footer: (
          <CommandPaletteFooter id="foot">Tap a command</CommandPaletteFooter>
        ),
      }),
    );
    expectAccessible(findByTestID(tree.root, 'custom'), {
      role: 'combobox',
      label: 'Search actions',
    });
    expect(findByTestID(tree.root, 'foot')).toBeTruthy();
    const plain = renderWithTheme(palette());
    expect(
      plain.root.findAll(node =>
        String(node.props.accessibilityLabel ?? '').includes('to navigate'),
      ),
    ).toHaveLength(0);
  });

  it('inline: no Modal and no autofocus; the panel is the inline surface', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {palette()}
        <Probe onValue={value => (a = value)} />
      </>,
    );
    expect(modals(tree)).toHaveLength(0);
    expect(field(tree).props.autoFocus).toBe(false);
    expect(flattenedStyle(findByTestID(tree.root, 'p'))).toMatchObject({
      backgroundColor: a!.tokens.color.backgroundSurface,
      maxWidth: COMMAND_PALETTE_MAX.width,
      maxHeight: COMMAND_PALETTE_MAX.height,
    });
  });

  it('phone (Jest’s 750 × 1334 window is compact): a bottom sheet in a Modal, named, autofocused, 92 % tall', () => {
    const tree = renderWithTheme(palette({isInline: false}));
    expect(modals(tree)).toHaveLength(1);
    const panel = findByTestID(tree.root, 'p');
    expectAccessible(panel, {role: 'dialog', label: 'Command palette'});
    expect(panel.props.accessibilityViewIsModal).toBe(true);
    expect(flattenedStyle(panel).height).toBe(
      Math.min(1334, 1334 * COMMAND_PALETTE_SHEET_FRACTION),
    );
    expect(queryByTestID(tree.root, 'p-handle')).not.toBeNull();
    expect(field(tree).props.autoFocus).toBe(true);
  });

  it('modal results window with FlatList even when the palette is opened from inside a page ScrollView', () => {
    const ScrollContext = (
      ScrollView as unknown as {
        Context: React.Context<{horizontal: boolean} | null>;
      }
    ).Context;
    const tree = renderWithTheme(
      <ScrollContext.Provider value={{horizontal: false}}>
        <CommandPalette
          id="p"
          isOpen
          onOpenChange={() => undefined}
          searchSource={manyFilesSource}
        />
      </ScrollContext.Provider>,
    );
    const list = tree.root.findByType(FlatList);
    expect(list.props.data.length).toBe(MANY_FILES.length + 2);
    expect(findAllByRole(tree.root, 'button').length).toBeLessThan(50);
  });

  it('dismissal: scrim tap, Android back and the VoiceOver escape gesture ask to close', () => {
    const onOpenChange = jest.fn();
    const tree = renderWithTheme(palette({isInline: false, onOpenChange}));
    act(() =>
      findByTestID(tree.root, 'p-modal-scrim').props.onResponderRelease(),
    );
    act(() => modals(tree)[0]!.props.onRequestClose());
    act(() => findByTestID(tree.root, 'p-modal').props.onAccessibilityEscape());
    expect(onOpenChange.mock.calls).toEqual([[false], [false], [false]]);
  });

  it('the sheet shows a Close button while a screen reader runs (the swipe and the scrim cannot be aimed)', async () => {
    const onOpenChange = jest.fn();
    expect(
      queryByTestID(
        renderWithTheme(palette({isInline: false})).root,
        'p-close',
      ),
    ).toBeNull();
    fakeAccessibilityInfo.set('screenReader', true);
    const tree = renderWithTheme(palette({isInline: false, onOpenChange}));
    await act(async () => undefined);
    const close = findByTestID(tree.root, 'p-close');
    expectAccessible(close, {role: 'button', label: 'Close'});
    press(close);
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('the sheet rises above the on-screen keyboard and shrinks to fit', () => {
    // The Jest preset mocks Keyboard, so its listeners are captured and called directly.
    const listeners = new Map<string, (event: unknown) => void>();
    jest.spyOn(Keyboard, 'addListener').mockImplementation(((
      event: string,
      listener: (event: unknown) => void,
    ) => {
      listeners.set(event, listener);
      return {remove: () => listeners.delete(event)};
    }) as unknown as typeof Keyboard.addListener);
    const tree = renderWithTheme(palette({isInline: false}));
    act(() =>
      listeners.get('keyboardDidShow')?.({
        endCoordinates: {height: 400, screenX: 0, screenY: 934, width: 750},
      }),
    );
    const content = tree.root.find(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).justifyContent === 'flex-end',
    );
    expect(flattenedStyle(content).paddingBottom).toBe(400);
    expect(flattenedStyle(findByTestID(tree.root, 'p')).height).toBe(
      1334 - 400,
    );
    act(() => listeners.get('keyboardDidHide')?.({}));
    expect(flattenedStyle(findByTestID(tree.root, 'p')).height).toBe(
      1334 * COMMAND_PALETTE_SHEET_FRACTION,
    );
  });

  it('a wide window gets the centred dialog surface, capped at core’s 640 × 480', () => {
    jest
      .spyOn(windowDimensions, 'default')
      .mockReturnValue({width: 1024, height: 1366, scale: 2, fontScale: 1});
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        {palette({isInline: false, label: 'Go to'})}
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const panel = findByTestID(tree.root, 'p');
    expectAccessible(panel, {role: 'dialog', label: 'Go to'});
    expect(queryByTestID(tree.root, 'p-handle')).toBeNull();
    expect(flattenedStyle(panel)).toMatchObject({
      maxWidth: COMMAND_PALETTE_MAX.width,
      maxHeight: COMMAND_PALETTE_MAX.height,
      borderRadius: a!.tokens.radius.container,
    });
  });

  it('base props: id → testID + nativeID on the panel; isHidden hides it and opens no Modal', () => {
    expect(
      findByTestID(renderWithTheme(palette()).root, 'p').props.nativeID,
    ).toBe('p');
    const tree = renderWithTheme(palette({isInline: false, isHidden: true}));
    expect(modals(tree)).toHaveLength(0);
    const panel = findByTestID(tree.root, 'p');
    expect(flattenedStyle(panel).display).toBe('none');
    expect(panel.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // maxWidth/maxHeight are core's width/maxHeight defaults (640 × 480), the same under every theme.
    expectTwoThemes(
      palette(),
      root => [findByTestID(root, 'p'), findByTestID(root, 'p-item-home')],
      {allowEqual: ['maxWidth', 'maxHeight']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(palette({isInline: false}));
    });
    mounted.push(tree!);
    expect(findByTestID(tree!.root, 'p')).toBeTruthy();
  });
});
