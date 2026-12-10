// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tokenizer. These tests check what the view tree sets (tokens, the query field's props, search calls and timing,
 * menu rows, the changes reported, announcement calls), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  changeText,
  findByTestID,
  findByText,
  press,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {Item} from '../Item/Item';
import {LayerProvider} from '../Layer/LayerProvider';
import {Token} from '../Token/Token';
import {Tokenizer, type TokenizerProps} from './Tokenizer';
import {TOKENIZER_CONTRACT, type TokenizerItem} from './Tokenizer.contract';
import {examples} from './Tokenizer.examples';
import type {TokenizerSearchSource} from './TokenizerSearchSource';
import {visibleTokenCount} from './internal/overflow';

type Measure = (
  callback: (x: number, y: number, width: number, height: number) => void,
) => void;

const TEAMS: TokenizerItem[] = [
  {id: '1', label: 'Design'},
  {id: '2', label: 'Engineering'},
  {id: '3', label: 'Marketing'},
  {id: '4', label: 'Research'},
];
const source: TokenizerSearchSource = {
  search: query =>
    TEAMS.filter(team =>
      team.label.toLowerCase().includes(query.toLowerCase()),
    ),
  bootstrap: () => TEAMS.slice(0, 2),
};

function mount(
  props: Partial<TokenizerProps> = {},
  options: {layer?: boolean} = {},
) {
  const onChange = jest.fn();
  const node = (
    <Tokenizer
      id="t"
      label="Teams"
      searchSource={source}
      value={[]}
      onChange={onChange}
      debounceMs={0}
      presentation="popover"
      {...props}
    />
  );
  const tree = renderWithTheme(
    options.layer ? <LayerProvider>{node}</LayerProvider> : node,
  );
  const field = () => findByTestID(tree.root, 't');
  const focus = () => act(() => field().props.onFocus());
  const type = (text: string) => changeText(field(), text);
  const menu = () => queryByTestID(tree.root, 't-menu');
  const rows = () =>
    (menu()?.findAllByType(Item) ?? []).map(item => item.props.label as string);
  /** The host press target of a menu row (B06 Item renders a Pressable with role button). */
  const row = (index: number) =>
    (menu() as ReactTestInstance).findAll(
      candidate =>
        typeof candidate.type === 'string' &&
        candidate.props.accessibilityRole === 'button',
    )[index] as ReactTestInstance;
  return {tree, onChange, field, focus, type, menu, rows, row};
}

describe('Tokenizer', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: core defaults; generic items narrowed to {id, label}; the source imported; base props on the text field', () => {
    expect(TOKENIZER_CONTRACT.core.size?.default).toBe('md');
    expect(TOKENIZER_CONTRACT.core.debounceMs?.default).toBe(150);
    expect(TOKENIZER_CONTRACT.core.minQueryLength?.default).toBe(1);
    expect(TOKENIZER_CONTRACT.core.maxMenuItems?.default).toBe(10);
    expect(TOKENIZER_CONTRACT.core.emptySearchText?.default).toBe(
      'No results found',
    );
    expect(TOKENIZER_CONTRACT.core.tokenOverflowBehavior?.default).toBe('none');
    expect(TOKENIZER_CONTRACT.typeOverrides).toEqual([
      'searchSource',
      'value',
      'onChange',
    ]);
    expect(TOKENIZER_CONTRACT.baseTarget).toBe('control');
    expect(TOKENIZER_CONTRACT.webOnly).toEqual(
      expect.arrayContaining([
        'renderToken',
        'renderItem',
        'handleRef',
        'onFocus',
        'onBlur',
      ]),
    );
    // Core main: presentation is a stable prop and 'adaptive' its default; the experimental spelling is gone.
    expect(TOKENIZER_CONTRACT.core.presentation).toEqual({
      kind: 'enum',
      required: false,
      values: ['popover', 'bottom-sheet', 'adaptive'],
      default: 'adaptive',
    });
    expect(TOKENIZER_CONTRACT.core.experimental).toBeUndefined();
  });

  it('draws each selected item as a B08 Token at the field size; the placeholder only while none is selected', () => {
    const {tree, field} = mount({
      value: TEAMS.slice(0, 2),
      size: 'lg',
      placeholder: 'Search…',
    });
    expect(
      tree.root
        .findAllByType(Token)
        .map(token => [token.props.label, token.props.size]),
    ).toEqual([
      ['Design', 'lg'],
      ['Engineering', 'lg'],
    ]);
    expect(field().props.placeholder).toBeUndefined();
    expect(mount({placeholder: 'Search…'}).field().props.placeholder).toBe(
      'Search…',
    );
    expect(mount({hasAutoFocus: true}).field().props.autoFocus).toBe(true);
  });

  it('typing searches after the debounce, reports the query, and offers matches minus the selected items', () => {
    const search = jest.fn(source.search);
    const onChangeQuery = jest.fn();
    const {focus, type, rows} = mount({
      searchSource: {search},
      value: [TEAMS[0] as TokenizerItem],
      debounceMs: 150,
      onChangeQuery,
    });
    focus();
    type('e');
    expect(onChangeQuery).toHaveBeenLastCalledWith('e');
    act(() => jest.advanceTimersByTime(149));
    expect(search).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1));
    expect(search).toHaveBeenCalledTimes(1);
    expect(rows()).toEqual(['Engineering', 'Marketing', 'Research']);
  });

  it('picking a row adds it (change "add"), clears the query, closes the menu and announces it', () => {
    const {onChange, focus, type, rows, row, menu, field} = mount({
      value: [TEAMS[0] as TokenizerItem],
    });
    focus();
    type('eng');
    expect(rows()).toEqual(['Engineering']);
    press(row(0));
    expect(onChange).toHaveBeenCalledWith([TEAMS[0], TEAMS[1]], {
      type: 'add',
      item: TEAMS[1],
    });
    expect(field().props.value).toBe('');
    expect(menu()).toBeNull();
    expect(fakeAccessibilityInfo.announcements).toEqual(['Added Engineering']);
  });

  it('minQueryLength: below it no search runs and the menu stays closed; maxMenuItems limits the rows', () => {
    const search = jest.fn(source.search);
    const short = mount({searchSource: {search}, minQueryLength: 2});
    short.focus();
    short.type('e');
    expect(search).not.toHaveBeenCalled();
    expect(short.menu()).toBeNull();
    const limited = mount({maxMenuItems: 2});
    limited.focus();
    limited.type('e');
    expect(limited.rows()).toEqual(['Design', 'Engineering']);
  });

  it('context.update shows early matches; the returned list is final; an answer for an older query is dropped', async () => {
    let resolveFirst: (rows: TokenizerItem[]) => void = () => undefined;
    const search: TokenizerSearchSource['search'] = (query, context) => {
      if (query === 'd') {
        context.update([TEAMS[0] as TokenizerItem]);
        return new Promise<TokenizerItem[]>(
          resolve => (resolveFirst = resolve),
        );
      }
      return [TEAMS[3] as TokenizerItem];
    };
    const {focus, type, rows} = mount({searchSource: {search}});
    focus();
    type('d');
    expect(rows()).toEqual(['Design']);
    type('re');
    expect(rows()).toEqual(['Research']);
    await act(async () => {
      resolveFirst([TEAMS[2] as TokenizerItem]);
      await Promise.resolve();
    });
    expect(rows()).toEqual(['Research']);
  });

  it('hasCreate offers “Create …” for words nothing matches and reports change "create"', () => {
    const {onChange, focus, type, rows, row} = mount({hasCreate: true});
    focus();
    type('Ops');
    expect(rows()).toEqual(['Create "Ops"']);
    press(row(0));
    expect(onChange).toHaveBeenCalledWith([{id: 'Ops', label: 'Ops'}], {
      type: 'create',
      item: {id: 'Ops', label: 'Ops'},
    });
    const exact = mount({hasCreate: true});
    exact.focus();
    exact.type('design');
    expect(exact.rows()).toEqual(['Design']);
  });

  it('no match: the empty words (default from the doc) are shown and announced; an empty string renders nothing', () => {
    const {focus, type, menu} = mount({});
    focus();
    type('zzz');
    expect(textContent(menu() as ReactTestInstance)).toBe('No results found');
    expect(fakeAccessibilityInfo.announcements).toEqual(['No results found']);
    const silent = mount({emptySearchText: ''});
    silent.focus();
    silent.type('zzz');
    expect(silent.menu()).toBeNull();
  });

  it('hasEntriesOnFocus shows the bootstrap entries on focus before typing; blur closes the menu', () => {
    const {focus, rows, field, menu} = mount({hasEntriesOnFocus: true});
    focus();
    expect(rows()).toEqual(['Design', 'Engineering']);
    act(() => field().props.onBlur());
    expect(menu()).toBeNull();
  });

  it('removing: a token’s remove button and Backspace on an empty query report change "remove" and announce it', () => {
    const {tree, onChange, field} = mount({value: TEAMS.slice(0, 2)});
    act(() =>
      (tree.root.findAllByType(Token)[0] as ReactTestInstance).props.onRemove(),
    );
    expect(onChange).toHaveBeenLastCalledWith([TEAMS[1]], {
      type: 'remove',
      item: TEAMS[0],
    });
    act(() => field().props.onKeyPress({nativeEvent: {key: 'Backspace'}}));
    expect(onChange).toHaveBeenLastCalledWith([TEAMS[0]], {
      type: 'remove',
      item: TEAMS[1],
    });
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Removed Design',
      'Removed Engineering',
    ]);
  });

  it('hasClear: "Clear all" removes every token in one change and announces "All items removed" (core AR7); maxEntries hides the input (no width, not editable) and stops searching', () => {
    const cleared = mount({value: TEAMS.slice(0, 2), hasClear: true});
    const clear = cleared.tree.root.findAll(
      node =>
        node.props.accessibilityLabel === 'Clear all' &&
        typeof node.type === 'string',
    )[0] as ReactTestInstance;
    press(clear);
    expect(cleared.onChange).toHaveBeenLastCalledWith([], {
      type: 'remove',
      item: TEAMS[1],
    });
    expect(fakeAccessibilityInfo.announcements).toEqual(['All items removed']);
    const search = jest.fn(source.search);
    const full = mount({
      value: TEAMS.slice(0, 2),
      maxEntries: 2,
      searchSource: {search},
    });
    expect(full.field().props.editable).toBe(false);
    expect(flattenedStyle(full.field()).width).toBe(0);
    full.focus();
    full.type('r');
    expect(search).not.toHaveBeenCalled();
  });

  it('isDisabled: the field is not editable, tokens have no remove button, nothing opens; the reason is the hint', () => {
    const {tree, field, focus, type, menu} = mount({
      value: TEAMS.slice(0, 1),
      isDisabled: true,
      disabledMessage: 'Owners only',
      hasEntriesOnFocus: true,
    });
    expect(field().props.editable).toBe(false);
    expect(
      (tree.root.findAllByType(Token)[0] as ReactTestInstance).props.onRemove,
    ).toBeUndefined();
    focus();
    type('e');
    expect(menu()).toBeNull();
    expect(field().props.accessibilityHint).toBe('Owners only');
  });

  it('accessibility: the text field is named label + required + error, expanded while the menu is open', () => {
    const {field, focus, type} = mount({
      isRequired: true,
      status: {type: 'error', message: 'Add one'},
      description: 'Who can see it',
    });
    expectAccessible(field(), {
      label: 'Teams, required, Add one, invalid',
      hint: 'Who can see it',
      state: {expanded: false},
      accessible: true,
    });
    focus();
    type('e');
    expect(field().props.accessibilityState).toMatchObject({expanded: true});
  });

  it('tokenOverflowBehavior: unfocused, the tokens keep one line and count the rest; focused, all show', () => {
    expect(visibleTokenCount([40, 40, 40], 200, 4, 30)).toBe(3);
    expect(visibleTokenCount([60, 60, 60, 60], 200, 4, 40)).toBe(2);
    expect(visibleTokenCount([300, 60], 200, 4, 40)).toBe(1);
    expect(visibleTokenCount([60, undefined], 200, 4, 40)).toBeNull();
    const {tree, focus} = mount({
      value: TEAMS,
      tokenOverflowBehavior: 'unfocusedInline',
    });
    const cells = () =>
      tree.root
        .findAllByType(Token)
        .map(token => token.parent?.parent as ReactTestInstance);
    const layout = (node: ReactTestInstance, width: number) =>
      act(() =>
        node.props.onLayout({
          nativeEvent: {layout: {x: 0, y: 0, width, height: 24}},
        }),
      );
    layout(cells()[0]?.parent as ReactTestInstance, 200);
    cells().forEach(cell => layout(cell, 60));
    // Three fit until the "+N" words are measured; then they need room too.
    expect(cells().map(cell => flattenedStyle(cell).display)).toEqual([
      undefined,
      undefined,
      undefined,
      'none',
    ]);
    layout(findByText(tree.root, '1 more'), 40);
    expect(cells().map(cell => flattenedStyle(cell).display)).toEqual([
      undefined,
      undefined,
      'none',
      'none',
    ]);
    expect(findByText(tree.root, '2 more')).toBeTruthy();
    focus();
    expect(cells().map(cell => flattenedStyle(cell).display)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('in a LayerProvider the menu floats in the layer host below the field, at least the field’s width', () => {
    const {tree, focus, type} = mount({menuWidth: 120}, {layer: true});
    const host = findByTestID(tree.root, 'astryx-layer-host');
    (host.parent?.instance ?? host.instance).measureInWindow = (callback =>
      callback(0, 0, 400, 800)) as Measure;
    act(() =>
      host.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 400, height: 800}},
      }),
    );
    const box = findByTestID(tree.root, 't-box');
    (
      (box.instance ? box : box.parent)?.instance as {measureInWindow: Measure}
    ).measureInWindow = callback => callback(16, 100, 300, 40);
    focus();
    type('e');
    const menu = findByTestID(host, 't-menu');
    act(() =>
      menu.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 120}},
      }),
    );
    const style = flattenedStyle(findByTestID(host, 't-menu'));
    expect(style.width).toBe(300);
    expect(style.left).toBe(16);
    expect(style.top as number).toBeGreaterThan(140);
  });

  it('base props: id → testID + nativeID on the text field; isHidden hides the field', () => {
    expect(mount({}).field().props.nativeID).toBe('t');
    const hidden = mount({isHidden: true}).field();
    expect(flattenedStyle(hidden).display).toBe('none');
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Tokenizer
        id="t"
        label="Words"
        searchSource={source}
        value={TEAMS.slice(0, 1)}
        onChange={() => undefined}
      />,
      root => [findByText(root, 'Words'), findByText(root, 'Design')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <Tokenizer
          id="t"
          label="x"
          searchSource={source}
          value={[]}
          onChange={() => undefined}
        />,
      );
    });
    expect(queryByTestID(tree!.root, 't')).toBeTruthy();
  });
});
