// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Typeahead. These tests check what the view tree sets (input props, box styles, rows, names, states, announcement
 * calls) and what the callbacks receive, not what VoiceOver or TalkBack read or what a keyboard shows.
 */
import React from 'react';
import {Platform, TextInput as RNTextInput} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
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
import type {InputHandle} from '../contract/base';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {LayerProvider} from '../Layer/LayerProvider';
import {FloatingSurface} from '../Popover/internal/anchored';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {PEOPLE, peopleSource} from './internal/samples';
import {
  createStaticSource,
  type SearchSource,
  type SearchableItem,
} from './Typeahead';
import {Typeahead, type TypeaheadProps} from './Typeahead';
import {TYPEAHEAD_CONTRACT} from './Typeahead.contract';
import {examples} from './Typeahead.examples';

const base: TypeaheadProps = {
  id: 't',
  label: 'Owner',
  searchSource: peopleSource,
  value: null,
  onChange: () => undefined,
  debounceMs: 0,
};
const mounted: ReactTestRenderer[] = [];
function mount(props: Partial<TypeaheadProps> = {}): ReactTestRenderer {
  const tree = renderWithTheme(<Typeahead {...base} {...props} />);
  mounted.push(tree);
  return tree;
}
const input = (tree: ReactTestRenderer) => findByTestID(tree.root, 't');
const focus = (tree: ReactTestRenderer) =>
  act(() => input(tree).props.onFocus({nativeEvent: {}}));
function boxOf(node: ReactTestInstance): ReactTestInstance {
  for (let at = node.parent; at; at = at.parent) {
    if (
      typeof at.type === 'string' &&
      at.props.accessible === false &&
      at.props.focusable === false
    ) {
      return at;
    }
  }
  throw new Error('no control box');
}

describe('Typeahead', () => {
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; base on the control; InputHandle', () => {
    expect(TYPEAHEAD_CONTRACT.baseTarget).toBe('control');
    expect(TYPEAHEAD_CONTRACT.core.hasClear?.default).toBe(true);
    expect(TYPEAHEAD_CONTRACT.core.statusVariant?.default).toBe('attached');
    expect(TYPEAHEAD_CONTRACT.core.emptySearchText?.default).toBe(
      'No results found',
    );
    expect(TYPEAHEAD_CONTRACT.typeOverrides).toEqual([
      'searchSource',
      'value',
      'onChange',
    ]);
  });

  it('the input is the field element: name from the label (required), hint from the description; visible label hidden', () => {
    const tree = mount({isRequired: true, description: 'Who answers'});
    expectAccessible(input(tree), {
      label: 'Owner, required',
      hint: 'Who answers',
      state: {expanded: false, disabled: false},
    });
    expect(
      findByText(tree.root, 'Owner').props.accessibilityElementsHidden,
    ).toBe(true);
    expectSingleFocusable(renderWithTheme(<Typeahead {...base} />).root);
  });

  it('in a modal bottom sheet the results float in the sheet’s own layer, over the sheet (not behind it in the app’s)', () => {
    const tree = renderWithTheme(
      <LayerProvider>
        <BottomSheet
          id="s"
          isOpen
          onOpenChange={() => undefined}
          label="Assign owner">
          <Typeahead {...base} hasEntriesOnFocus />
        </BottomSheet>
      </LayerProvider>,
    );
    mounted.push(tree);
    // The anchor (the field's outer view) reports where it is in the window, as on a device.
    let anchor: ReactTestInstance | null = input(tree).parent;
    while (
      anchor &&
      !(
        typeof anchor.type === 'string' &&
        anchor.props.collapsable === false &&
        typeof anchor.props.onLayout === 'function'
      )
    ) {
      anchor = anchor.parent;
    }
    (
      anchor!.parent!.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measureInWindow = cb => cb(16, 500, 360, 44);
    focus(tree);
    act(() =>
      anchor!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 44}},
      }),
    );
    const row = findByTestID(tree.root, 't-option-ada');
    const ancestors = (node: ReactTestInstance) => {
      const out: ReactTestInstance[] = [];
      for (let at = node.parent; at; at = at.parent) {
        out.push(at);
      }
      return out;
    };
    // Two layer hosts: the app's, and the one the sheet's window hosts (deeper: inside the app's provider).
    const layerHosts = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        node.props.testID === 'astryx-layer-host',
    );
    expect(layerHosts).toHaveLength(2);
    const [appHost, sheetHost] = [...layerHosts].sort(
      (x, y) => ancestors(x).length - ancestors(y).length,
    );
    const nearest = ancestors(row).find(
      node =>
        typeof node.type === 'string' &&
        node.props.testID === 'astryx-layer-host',
    );
    expect(nearest).toBe(sheetHost);
    expect(nearest).not.toBe(appHost);
    // The sheet's own provider holds the sheet's window, so its layer draws over the sheet.
    const sheetProviderRoot = ancestors(sheetHost!).find(
      node => typeof node.type === 'string',
    );
    expect(ancestors(findByTestID(tree.root, 's-modal'))).toContain(
      sheetProviderRoot,
    );
  });

  it('in a sheet that is still sliding in, the field is measured again once the entrance settles (results land under it)', () => {
    const tree = renderWithTheme(
      <LayerProvider>
        <BottomSheet
          id="s"
          isOpen
          onOpenChange={() => undefined}
          label="Assign owner">
          <Typeahead {...base} hasEntriesOnFocus />
        </BottomSheet>
      </LayerProvider>,
    );
    mounted.push(tree);
    let anchor: ReactTestInstance | null = input(tree).parent;
    while (
      anchor &&
      !(
        typeof anchor.type === 'string' &&
        anchor.props.collapsable === false &&
        typeof anchor.props.onLayout === 'function'
      )
    ) {
      anchor = anchor.parent;
    }
    // While the sheet slides up the field is still far down the window (the device read 1353.9 dp mid-entrance).
    let y = 1353.9;
    (
      anchor!.parent!.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measureInWindow = cb => cb(16, y, 360, 44);
    focus(tree);
    act(() =>
      anchor!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 44}},
      }),
    );
    const placedY = () =>
      tree.root
        .findAll(node => node.type === FloatingSurface)
        .map(node => (node.props as {anchor: {y: number}}).anchor.y);
    expect(placedY()).toEqual([1353.9]);
    // The entrance ends with the field at its resting place: no layout event of its own (only a transform moved it).
    y = 500;
    act(() => jest.runAllTimers());
    expect(placedY()).toEqual([500]);
  });

  it('with its results open in a modal sheet, the dismiss shield leaves the field uncovered (a tap on it reaches the field, so its keyboard comes up)', () => {
    const tree = renderWithTheme(
      <LayerProvider>
        <BottomSheet
          id="s"
          isOpen
          onOpenChange={() => undefined}
          label="Assign owner">
          <Typeahead {...base} hasEntriesOnFocus />
        </BottomSheet>
      </LayerProvider>,
    );
    mounted.push(tree);
    act(() => jest.runAllTimers());
    let anchor: ReactTestInstance | null = input(tree).parent;
    while (
      anchor &&
      !(
        typeof anchor.type === 'string' &&
        anchor.props.collapsable === false &&
        typeof anchor.props.onLayout === 'function'
      )
    ) {
      anchor = anchor.parent;
    }
    (
      anchor!.parent!.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measureInWindow = cb => cb(16, 500, 360, 44);
    focus(tree);
    act(() =>
      anchor!.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 44}},
      }),
    );
    expect(findByTestID(tree.root, 't-option-ada')).toBeTruthy();
    // The shield in the sheet's own layer comes in pieces around the field (window rect 16,500 360x44): nothing covers it.
    const pieces = [0, 1, 2, 3].map(
      index =>
        flattenedStyle(
          findByTestID(tree.root, `astryx-layer-dismiss-shield-${index}`),
        ) as {top: number; height?: number; left: number; width?: number},
    );
    const [above, below, start, end] = pieces;
    expect(below!.top - above!.height!).toBe(44);
    expect(end!.left - start!.width!).toBe(360);
    expect(start!.height).toBe(44);
  });

  it('Android: a field focused on mount inside a modal sheet that is still sliding in asks for its keyboard again once the entrance ends', () => {
    const original = Platform.OS;
    Object.defineProperty(Platform, 'OS', {
      value: 'android',
      configurable: true,
    });
    try {
      const tree = renderWithTheme(
        <LayerProvider>
          <BottomSheet
            id="s"
            isOpen
            onOpenChange={() => undefined}
            label="Assign owner">
            <Typeahead {...base} hasAutoFocus />
          </BottomSheet>
        </LayerProvider>,
      );
      mounted.push(tree);
      const field = tree.root.findByType(RNTextInput);
      // The field still takes focus as it mounts; its keyboard, asked for then, never came up (API 36).
      expect(field.props.autoFocus).toBe(true);
      const focusCall = jest
        .spyOn(field.instance as {focus: () => void}, 'focus')
        .mockImplementation(() => undefined);
      act(() => jest.runAllTimers());
      expect(focusCall).toHaveBeenCalledTimes(1);
      // Later settles (a stop, the keyboard lift) do not focus it again.
      act(() => jest.runAllTimers());
      expect(focusCall).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('outside a sheet, and on iOS, hasAutoFocus stays the field’s own autoFocus', () => {
    const tree = mount({hasAutoFocus: true});
    expect(tree.root.findByType(RNTextInput).props.autoFocus).toBe(true);
  });

  it('a selected item shows as the input text; editing clears the selection and searches; picking reports the item', () => {
    const onChange = jest.fn();
    const tree = mount({value: PEOPLE[0] ?? null, onChange});
    expect(input(tree).props.value).toBe('Ada Lovelace');
    focus(tree);
    changeText(input(tree), 'Gra');
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(input(tree).props.value).toBe('Gra');
    press(findByTestID(tree.root, 't-option-grace'));
    expect(onChange).toHaveBeenLastCalledWith(PEOPLE[2]);
  });

  it('clear: shown with text when enabled, reports null and empties the query; hasClear={false} hides it', () => {
    const onChange = jest.fn();
    const tree = mount({value: PEOPLE[1] ?? null, onChange});
    const clear = findAllByRole(tree.root, 'button');
    expect(clear).toHaveLength(1);
    expectAccessible(clear[0]!, {label: 'Clear, Owner'});
    press(clear[0]!);
    expect(onChange).toHaveBeenCalledWith(null);
    expect(
      findAllByRole(
        mount({id: 'n', value: PEOPLE[1] ?? null, hasClear: false}).root,
        'button',
      ),
    ).toHaveLength(0);
    expect(findAllByRole(mount({id: 'e'}).root, 'button')).toHaveLength(0);
  });

  it('disabled keeps the field focusable and announced disabled, blocks entry and opening, the reason as hint', () => {
    const tree = mount({
      isDisabled: true,
      disabledMessage: 'Set by admin',
      hasEntriesOnFocus: true,
      value: PEOPLE[0] ?? null,
    });
    expect(input(tree).props.editable).toBe(false);
    expect(input(tree).props.accessible).toBe(true);
    expectAccessible(input(tree), {
      state: {disabled: true},
      hint: 'Set by admin',
    });
    focus(tree);
    expect(queryByTestID(tree.root, 't-panel')).toBeNull();
    expect(findAllByRole(tree.root, 'button')).toHaveLength(0);
    expect(flattenedStyle(boxOf(input(tree))).backgroundColor).toBe(
      neutralTheme.light.color.backgroundMuted,
    );
  });

  it('status: error border and "invalid" in the name; the message is announced once when it appears', () => {
    const tree = renderWithTheme(<Typeahead {...base} />);
    mounted.push(tree);
    act(() =>
      tree.update(
        themedElement(
          <Typeahead
            {...base}
            status={{type: 'error', message: 'Pick an owner'}}
          />,
        ),
      ),
    );
    expectAccessible(input(tree), {label: 'Owner, Pick an owner, invalid'});
    expect(flattenedStyle(boxOf(input(tree))).borderColor).toBe(
      neutralTheme.light.color.borderError,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Pick an owner']);
  });

  it('search results announce the count; the field focus ring follows the input', () => {
    const tree = mount();
    focus(tree);
    expect(flattenedStyle(boxOf(input(tree))).borderColor).toBe(
      neutralTheme.light.color.accent,
    );
    changeText(input(tree), 'Ma');
    expect(fakeAccessibilityInfo.announcements).toEqual(['1 result']);
  });

  it('ref: the InputHandle only', () => {
    const ref = React.createRef<InputHandle>();
    act(() => {
      mounted.push(
        renderer.create(themedElement(<Typeahead {...base} ref={ref} />)),
      );
    });
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides the input and the field', () => {
    expect(input(mount()).props.nativeID).toBe('t');
    const hidden = mount({id: 'h', isHidden: true});
    expect(flattenedStyle(findByTestID(hidden.root, 'h')).display).toBe('none');
    expect(
      hidden.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).display === 'none',
      ).length,
    ).toBe(2);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Typeahead {...base} value={PEOPLE[0] ?? null} />, root => [
      findByTestID(root, 't'),
      boxOf(findByTestID(root, 't')),
    ]);
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Typeahead {...base} />);
    });
    mounted.push(tree!);
    expect(queryByTestID(tree!.root, 't')).toBeTruthy();
  });
});

describe('createStaticSource and the exported source types (gap gap-art-typeahead-types)', () => {
  it('search keeps labels holding every word (case- and accent-insensitive); bootstrap gives the whole list', () => {
    const people: ReadonlyArray<SearchableItem> = [
      {id: '1', label: 'Zoë Martín'},
      {id: '2', label: 'Ada Lovelace'},
      {id: '3', label: 'Martin Luther'},
    ];
    const source: SearchSource = createStaticSource(people);
    const search = (query: string) =>
      (
        source.search(query, {
          update: () => undefined,
        }) as ReadonlyArray<SearchableItem>
      ).map(item => item.id);
    expect(search('martin')).toEqual(['1', '3']);
    expect(search('ZOE mart')).toEqual(['1']);
    expect(search('  ')).toEqual(['1', '2', '3']);
    expect(source.bootstrap?.()).toBe(people);
  });

  it('keywords (core option) are searched alongside the label', () => {
    const commands: ReadonlyArray<SearchableItem & {aliases: string[]}> = [
      {id: 'prefs', label: 'Settings', aliases: ['preferences', 'options']},
      {id: 'home', label: 'Home', aliases: []},
    ];
    const source = createStaticSource(commands, {
      keywords: item => item.aliases,
    });
    const search = (query: string) =>
      (
        source.search(query, {
          update: () => undefined,
        }) as ReadonlyArray<SearchableItem>
      ).map(item => item.id);
    expect(search('pref')).toEqual(['prefs']);
    expect(search('settings')).toEqual(['prefs']);
    expect(search('home')).toEqual(['home']);
    expect(search('zzz')).toEqual([]);
  });
});
