// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Tokenizer's sheet presentation (core's TokenizerBottomSheet, Tokenizer FR16–FR27, DEC-3, DEC-4). These tests check what the
 * view tree sets (the field, the sheet's props, its header, rows, footer, confirmations, names, focus and announcement
 * calls) and what onChange receives; not what VoiceOver or TalkBack read, what a device draws, or how a real sheet
 * moves. The test window (750 × 1334) is compact, so 'adaptive' answers the sheet.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {StyleSheet, Text} from 'react-native';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme} from '../../test/render';
import {
  changeText,
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {BottomSheet} from '../BottomSheet/BottomSheet';
import {EmptyState} from '../EmptyState/EmptyState';
import {Spinner} from '../Spinner/Spinner';
import {Token} from '../Token/Token';
import {useBlurOnListDrag} from '../internal/searchSheet';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {Tokenizer, type TokenizerProps} from './Tokenizer';
import type {TokenizerItem} from './Tokenizer.contract';
import type {TokenizerSearchSource} from './TokenizerSearchSource';

const windowDimensions = jest.requireActual<{
  default: () => {
    width: number;
    height: number;
    scale: number;
    fontScale: number;
  };
}>('react-native/Libraries/Utilities/useWindowDimensions');

const TEAMS: TokenizerItem[] = [
  {id: '1', label: 'Design'},
  {id: '2', label: 'Engineering'},
  {id: '3', label: 'Marketing'},
  {id: '4', label: 'Research'},
];
const DESIGN = TEAMS[0] as TokenizerItem;
const ENGINEERING = TEAMS[1] as TokenizerItem;
const MARKETING = TEAMS[2] as TokenizerItem;
const source: TokenizerSearchSource = {
  search: query =>
    TEAMS.filter(team =>
      team.label.toLowerCase().includes(query.toLowerCase()),
    ),
  bootstrap: () => TEAMS.slice(0, 3),
};

const mounted: ReactTestRenderer[] = [];
function mount(props: Partial<TokenizerProps> = {}) {
  const onChange = jest.fn();
  const tree = renderWithTheme(
    <Tokenizer
      id="t"
      label="Teams"
      searchSource={source}
      value={[]}
      onChange={onChange}
      debounceMs={0}
      {...props}
    />,
  );
  mounted.push(tree);
  const trigger = () => findByTestID(tree.root, 't');
  const sheet = () =>
    tree.root
      .findAllByType(BottomSheet)
      .find(node => node.props.id === 't-sheet') as ReactTestInstance;
  const confirmation = (name: 'discard' | 'clear') =>
    tree.root
      .findAllByType(BottomSheet)
      .find(node => node.props.id === `t-${name}-sheet`) as ReactTestInstance;
  // The confirmation's drawn content (on iOS it draws in the shared sheet window, not under its BottomSheet element).
  const confirmationContent = (name: 'discard' | 'clear') =>
    tree.root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.testID === `t-${name}-sheet`,
    );
  const isOpen = () => sheet().props.isOpen === true;
  const open = () => press(trigger());
  const option = (id: string) => findByTestID(tree.root, `t-option-${id}`);
  const optionIDs = () =>
    tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          typeof node.props.testID === 'string' &&
          node.props.testID.startsWith('t-option-'),
      )
      .map(node => (node.props.testID as string).slice('t-option-'.length));
  const search = () => findByTestID(tree.root, 't-search');
  const save = () => press(findByTestID(tree.root, 't-save'));
  return {
    tree,
    onChange,
    trigger,
    sheet,
    confirmation,
    confirmationContent,
    isOpen,
    open,
    option,
    optionIDs,
    search,
    save,
  };
}

describe('Tokenizer — sheet presentation (touch, core main)', () => {
  beforeEach(() => jest.clearAllTimers());
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    jest.restoreAllMocks();
  });

  it('the field keeps the inline box: a trigger named by the label, described by the count and tokens, display-only tokens that wrap', () => {
    const {tree, trigger, isOpen} = mount({value: TEAMS, isRequired: true});
    expectAccessible(trigger(), {
      role: 'button',
      label: 'Teams, required',
      state: {disabled: false, expanded: false},
    });
    // QA-11: the selection is the field's value, read right after its name (not a trailing hint).
    expect(trigger().props.accessibilityValue).toEqual({
      text: '4 selected, Design, Engineering, Marketing, Research',
    });
    expect(trigger().props.accessibilityHint).toBeUndefined();
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(0);
    expect(isOpen()).toBe(false);
    // Every token shows (they wrap; no "+N more"), none has a remove button.
    expect(
      trigger()
        .findAllByType(Token)
        .map(token => token.props.label),
    ).toEqual(['Design', 'Engineering', 'Marketing', 'Research']);
    expect(
      trigger()
        .findAllByType(Token)
        .every(token => token.props.onRemove === undefined),
    ).toBe(true);
    expect(textContent(trigger())).not.toContain('more');
    // The trigger starts from its tokens' width, so a box that sizes to its content does not collapse them.
    expect(
      StyleSheet.flatten(
        findByTestID(mounted[mounted.length - 1]!.root, 't').props.style,
      ).flexBasis,
    ).toBe('auto');
  });

  it('endContent renders at the field’s end, outside the trigger, and its own press does not open the sheet', () => {
    const onPress = jest.fn();
    const {tree, trigger, isOpen} = mount({
      value: [DESIGN],
      endContent: (
        <Text testID="count" onPress={onPress}>
          1/5
        </Text>
      ),
    });
    const count = findByTestID(tree.root, 'count');
    expect(trigger().findAll(node => node === count)).toHaveLength(0);
    act(() => count.props.onPress());
    expect(onPress).toHaveBeenCalled();
    expect(isOpen()).toBe(false);
  });

  it('a tap opens one tall sheet: Cancel and Save in its toolbar (HIG R18), a bordered search field that does not take focus, Clear all pinned in its footer', () => {
    const {tree, open, sheet, isOpen, trigger, search} = mount({
      value: [DESIGN],
    });
    open();
    expect(isOpen()).toBe(true);
    expect(sheet().props).toMatchObject({
      label: 'Teams',
      height: 'tall',
      purpose: 'info',
    });
    expect(sheet().props.snapPoints).toBeUndefined();
    expectAccessible(trigger(), {state: {expanded: true}});
    expect(search().props.autoFocus).toBeUndefined();
    expectAccessible(search(), {label: 'Search Teams'});
    expect(search().props.placeholder).toBe('Search…');
    // Return picks nothing (core's sheet search has no Enter action); it only lowers the keyboard.
    expect(search().props.onSubmitEditing).toBeUndefined();
    expect(search().props.submitBehavior).toBe('blurAndSubmit');
    expect(textContent(findByTestID(tree.root, 't-cancel'))).toContain(
      'Cancel',
    );
    expect(textContent(findByTestID(tree.root, 't-save'))).toContain('Save');
    // Header and footer are BottomSheet's pinned slots, so they stay while the rows scroll and while the person searches.
    expect(
      findByTestID(tree.root, 't-sheet-header').findAll(
        node => node === search(),
      ),
    ).toHaveLength(1);
    const footer = findByTestID(tree.root, 't-sheet-footer');
    expect(textContent(footer)).toContain('Clear all');
    changeText(search(), 'eng');
    expect(textContent(findByTestID(tree.root, 't-sheet-footer'))).toContain(
      'Clear all',
    );
  });

  it('rows are checkboxes that edit the draft; their order is fixed while open; onChange waits for Save, which reports one change', () => {
    const {open, option, optionIDs, isOpen, onChange, save} = mount({
      value: [MARKETING],
    });
    open();
    // Selected at open lead, then the bootstrap results.
    expect(optionIDs()).toEqual(['3', '1', '2']);
    expectAccessible(option('3'), {role: 'checkbox', state: {checked: true}});
    // A row is at least the platform's press-target floor (R8), not a fixed 44.
    expect(StyleSheet.flatten(option('3').props.style).minHeight).toBe(
      MIN_TOUCH_TARGET,
    );
    press(option('1'));
    press(option('3'));
    expect(optionIDs()).toEqual(['3', '1', '2']);
    expectAccessible(option('1'), {state: {checked: true}});
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Added Design',
      'Removed Marketing',
    ]);
    expect(isOpen()).toBe(true);
    expect(onChange).not.toHaveBeenCalled();
    save();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([DESIGN], {
      type: 'remove',
      item: MARKETING,
    });
    expect(isOpen()).toBe(false);
  });

  it('Save on an unchanged draft closes without onChange', () => {
    const {open, option, isOpen, onChange, save} = mount();
    open();
    press(option('2'));
    press(option('2'));
    save();
    expect(onChange).not.toHaveBeenCalled();
    expect(isOpen()).toBe(false);
  });

  it('a changed draft asks before it is discarded: a swipe attempt, Cancel or back opens “Discard changes?”; Keep editing stays; Discard changes closes with no onChange', () => {
    const {
      tree,
      open,
      option,
      isOpen,
      sheet,
      confirmation,
      confirmationContent,
      onChange,
    } = mount({value: [DESIGN]});
    open();
    expect(sheet().props.purpose).toBe('info');
    press(option('2'));
    // The changed sheet resists the swipe and reports the attempt (HIG R16); the attempt asks.
    expect(sheet().props.purpose).toBe('form');
    act(() => sheet().props.onDismissAttempt());
    expect(confirmation('discard').props).toMatchObject({
      isOpen: true,
      label: 'Discard changes?',
      height: 'hug',
    });
    expect(textContent(confirmationContent('discard'))).toContain(
      "Your changes to Teams haven't been saved.",
    );
    // The title is the confirmation sheet's own name; its visible heading is not read a second time.
    const heading = confirmationContent('discard').find(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityRole === 'header' &&
        textContent(node) === 'Discard changes?',
    );
    expect(heading).toBeTruthy();
    expect(
      confirmationContent('discard').find(
        node =>
          node.props.importantForAccessibility === 'no-hide-descendants' &&
          node.findAll(child => child === heading).length > 0,
      ),
    ).toBeTruthy();
    press(findByTestID(tree.root, 't-discard-cancel'));
    expect(confirmation('discard').props.isOpen).toBe(false);
    expect(isOpen()).toBe(true);
    press(findByTestID(tree.root, 't-cancel'));
    expect(confirmation('discard').props.isOpen).toBe(true);
    press(findByTestID(tree.root, 't-discard-cancel'));
    act(() => sheet().props.onOpenChange(false));
    expect(confirmation('discard').props.isOpen).toBe(true);
    press(findByTestID(tree.root, 't-discard-action'));
    expect(isOpen()).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('a clean sheet closes at once on Cancel, a swipe or a scrim tap, and a close the person makes clears the query', () => {
    const onChangeQuery = jest.fn();
    const {tree, open, sheet, isOpen, search} = mount({onChangeQuery});
    open();
    changeText(search(), 'eng');
    act(() => sheet().props.onOpenChange(false));
    expect(isOpen()).toBe(false);
    expect(onChangeQuery).toHaveBeenLastCalledWith('');
    open();
    expect(search().props.value).toBe('');
    press(findByTestID(tree.root, 't-cancel'));
    expect(isOpen()).toBe(false);
  });

  it('Clear all: unavailable with its reason while nothing is selected; otherwise it asks, empties the draft, announces “All items removed”, and Save reports the removal', () => {
    const {tree, open, confirmation, confirmationContent, onChange, save} =
      mount({value: [DESIGN, ENGINEERING]});
    open();
    press(findByTestID(tree.root, 't-clear-all'));
    expect(confirmation('clear').props).toMatchObject({
      isOpen: true,
      label: 'Clear all selected items?',
    });
    expect(textContent(confirmationContent('clear'))).toContain(
      'This removes all selected items from Teams.',
    );
    expect(textContent(findByTestID(tree.root, 't-clear-action'))).toContain(
      'Clear selection',
    );
    press(findByTestID(tree.root, 't-clear-action'));
    expect(confirmation('clear').props.isOpen).toBe(false);
    expect(fakeAccessibilityInfo.announcements).toEqual(['All items removed']);
    // Focus stays on Clear all itself (core FR24), not on a wrapper around it.
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    expect(focusedIDs()).toContain('t-clear-all');
    const clearAll = findByTestID(tree.root, 't-clear-all');
    expectAccessible(clearAll, {
      state: {disabled: true},
      hint: 'Nothing selected',
    });
    press(clearAll);
    expect(confirmation('clear').props.isOpen).toBe(false);
    save();
    expect(onChange).toHaveBeenCalledWith([], {
      type: 'remove',
      item: ENGINEERING,
    });
  });

  it('maxEntries applies to the draft: unchecked rows are unavailable at the limit; over it, Save waits and says why', () => {
    const {open, option, onChange, tree} = mount({
      value: [DESIGN, ENGINEERING],
      maxEntries: 2,
    });
    open();
    expectAccessible(option('3'), {state: {disabled: true, checked: false}});
    // Unavailable, still a focusable element, and it ignores activation (core's aria-disabled row).
    expect(option('3').props.accessible).toBe(true);
    expect(() => press(option('3'))).toThrow('no onPress');
    expectAccessible(option('1'), {state: {disabled: false, checked: true}});
    act(() => mounted.splice(0).forEach(rendered => rendered.unmount()));
    const over = mount({value: TEAMS.slice(0, 3), maxEntries: 2});
    over.open();
    const saveButton = findByTestID(over.tree.root, 't-save');
    expectAccessible(saveButton, {
      state: {disabled: true},
      hint: 'Select up to 2 items',
    });
    press(saveButton);
    expect(over.isOpen()).toBe(true);
    press(over.option('1'));
    expectAccessible(findByTestID(over.tree.root, 't-save'), {
      state: {disabled: false},
    });
    expect(onChange).not.toHaveBeenCalled();
    expect(tree).toBeTruthy();
  });

  it('hasCreate: an unmatched query offers Create "…" with a trailing Add (spoken “Add …”); it adds to the draft, clears the query, and Save reports a create', () => {
    const onChangeQuery = jest.fn();
    const {tree, open, search, save, onChange} = mount({
      hasCreate: true,
      onChangeQuery,
    });
    open();
    changeText(search(), 'ops');
    expect(onChangeQuery).toHaveBeenLastCalledWith('ops');
    expect(textContent(tree.root)).toContain('Create "ops"');
    const add = tree.root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.accessibilityLabel === 'Add ops',
    );
    expectAccessible(add, {role: 'button'});
    press(findByTestID(tree.root, 't-create'));
    expect(search().props.value).toBe('');
    expect(fakeAccessibilityInfo.announcements).toContain('Added ops');
    save();
    expect(onChange).toHaveBeenCalledWith([{id: 'ops', label: 'ops'}], {
      type: 'create',
      item: {id: 'ops', label: 'ops'},
    });
  });

  it('no results: the compact empty state (search icon, the emptySearchText title, “Try a different search.”) is announced; an empty query with nothing to list shows nothing', () => {
    const {tree, open, search} = mount();
    open();
    changeText(search(), 'zzz');
    const empty = tree.root.findByType(EmptyState);
    expect(empty.props).toMatchObject({
      icon: 'search',
      title: 'No results found',
      description: 'Try a different search.',
      isCompact: true,
    });
    // Core's EmptyState reads its title and its description.
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'No results found, Try a different search.',
    ]);
    act(() => mounted.splice(0).forEach(rendered => rendered.unmount()));
    const searchOnly = mount({
      searchSource: {search: source.search, bootstrap: () => []},
    });
    searchOnly.open();
    expect(searchOnly.tree.root.findAllByType(EmptyState)).toHaveLength(0);
    expect(searchOnly.optionIDs()).toEqual([]);
  });

  it('a pending search shows named busy feedback, announced once a frame later, and marks the list busy; below minQueryLength nothing is searched and no empty state shows', async () => {
    let resolve: (rows: TokenizerItem[]) => void = () => undefined;
    const slow: TokenizerSearchSource = {
      search: () => new Promise(done => (resolve = done)),
      bootstrap: () => [],
    };
    const {tree, open, search} = mount({searchSource: slow});
    open();
    changeText(search(), 'de');
    // A ring named by the library's loading words, with no visible caption (core: an unlabelled ring).
    expect(tree.root.findByType(Spinner).props.label).toBeUndefined();
    expect(
      findByTestID(tree.root, 't-list').props.accessibilityState,
    ).toMatchObject({busy: true});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.announcements).toEqual(['Loading']);
    await act(async () => resolve([DESIGN]));
    expect(tree.root.findAllByType(Spinner)).toHaveLength(0);
    expect(findByTestID(tree.root, 't-option-1')).toBeTruthy();
    const searchFn = jest.fn(source.search);
    const min = mount({
      id: 'm',
      searchSource: {search: searchFn, bootstrap: () => TEAMS.slice(0, 3)},
      minQueryLength: 3,
    });
    press(findByTestID(min.tree.root, 'm'));
    changeText(findByTestID(min.tree.root, 'm-search'), 'de');
    expect(searchFn).not.toHaveBeenCalled();
    expect(min.tree.root.findAllByType(EmptyState)).toHaveLength(0);
  });

  it('the inline combobox’s props have no surface in the sheet: one development warning names them and presentation="popover"', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    mount({hasClear: true, menuWidth: 300});
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]?.[0]).toContain(
      '`hasClear`, `menuWidth` have no surface in the bottom-sheet presentation',
    );
    expect(warn.mock.calls[0]?.[0]).toContain('presentation="popover"');
  });

  it('a long press opens nothing; a disabled trigger never opens; a field that turns disabled closes its sheet and keeps the query', () => {
    const onChangeQuery = jest.fn();
    const {trigger, isOpen, tree, search} = mount({onChangeQuery});
    act(() => trigger().props.onLongPress?.({nativeEvent: {}}));
    expect(isOpen()).toBe(false);
    press(trigger());
    changeText(search(), 'eng');
    act(() =>
      tree.update(
        <Tokenizer
          id="t"
          label="Teams"
          searchSource={source}
          value={[]}
          onChange={() => undefined}
          debounceMs={0}
          onChangeQuery={onChangeQuery}
          isDisabled
        />,
      ),
    );
    expect(onChangeQuery).toHaveBeenLastCalledWith('eng');
    const disabled = mount({
      id: 'd',
      isDisabled: true,
      disabledMessage: 'Locked',
    });
    const dTrigger = findByTestID(disabled.tree.root, 'd');
    expectAccessible(dTrigger, {state: {disabled: true}, hint: 'Locked'});
    press(dTrigger);
    expect(
      (disabled.tree.root.findAllByType(BottomSheet)[0] as ReactTestInstance)
        .props.isOpen,
    ).toBe(false);
    expect(queryByTestID(disabled.tree.root, 'd-search')).toBeNull();
  });

  it('wide windows and a mouse or trackpad keep the inline field and its anchored menu (popover)', () => {
    jest
      .spyOn(windowDimensions, 'default')
      .mockReturnValue({width: 1024, height: 1366, scale: 2, fontScale: 1});
    const wide = mount();
    expect(
      wide.tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(1);
    expect(wide.tree.root.findAllByType(BottomSheet)).toHaveLength(0);
    jest.restoreAllMocks();
    const pointer = mount({id: 'p'});
    expect(pointer.tree.root.findAllByType(BottomSheet).length).toBeGreaterThan(
      0,
    );
    const host = pointer.tree.root.find(
      node => typeof node.props.onPointerEnter === 'function',
    );
    act(() => host.props.onPointerEnter({nativeEvent: {pointerType: 'mouse'}}));
    expect(
      pointer.tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(1);
    const sheetOnly = mount({id: 's', presentation: 'bottom-sheet'});
    const sheetHost = sheetOnly.tree.root.find(
      node => typeof node.props.onPointerEnter === 'function',
    );
    act(() =>
      sheetHost.props.onPointerEnter({nativeEvent: {pointerType: 'mouse'}}),
    );
    expect(
      sheetOnly.tree.root.findAll(
        node => (node.type as unknown) === 'TextInput',
      ),
    ).toHaveLength(0);
  });

  it('a one-finger drag of 8 pt on the results blurs a focused search field; a shorter move or a second finger does not (core FR18)', () => {
    const input = {isFocused: jest.fn(() => true), blur: jest.fn()};
    let handlers: ReturnType<typeof useBlurOnListDrag> | null = null;
    function Probe(): null {
      handlers = useBlurOnListDrag(() => [input as never]);
      return null;
    }
    mounted.push(renderWithTheme(<Probe />));
    const touch = (pageY: number, count = 1) =>
      ({
        nativeEvent: {pageY, touches: Array.from({length: count}, () => ({}))},
      }) as never;
    act(() => handlers!.onTouchStart(touch(100)));
    act(() => handlers!.onTouchMove(touch(105)));
    expect(input.blur).not.toHaveBeenCalled();
    act(() => handlers!.onTouchMove(touch(100, 2)));
    act(() => handlers!.onTouchMove(touch(120)));
    expect(input.blur).not.toHaveBeenCalled();
    act(() => handlers!.onTouchStart(touch(100)));
    act(() => handlers!.onTouchMove(touch(109)));
    expect(input.blur).toHaveBeenCalledTimes(1);
  });

  it('a source that answers at once never shows or announces the busy row, on open or while typing (core FR20)', () => {
    const {tree, open, search} = mount();
    open();
    expect(tree.root.findAllByType(Spinner)).toHaveLength(0);
    changeText(search(), 'e');
    expect(tree.root.findAllByType(Spinner)).toHaveLength(0);
    act(() => jest.runOnlyPendingTimers());
    expect(fakeAccessibilityInfo.announcements).not.toContain('Loading');
  });

  it('while the next search is pending, the previous search’s rows stay listed under the busy row', async () => {
    const pending: Array<(rows: TokenizerItem[]) => void> = [];
    const slow: TokenizerSearchSource = {
      search: () => new Promise(done => pending.push(done)),
    };
    const {tree, open, search, optionIDs} = mount({searchSource: slow});
    open();
    changeText(search(), 'e');
    await act(async () => pending[0]?.([DESIGN, ENGINEERING, MARKETING]));
    expect(optionIDs()).toEqual(['1', '2', '3']);
    changeText(search(), 'en');
    expect(tree.root.findAllByType(Spinner)).toHaveLength(1);
    expect(optionIDs()).toEqual(['1', '2', '3']);
    await act(async () => pending[1]?.([ENGINEERING]));
    expect(tree.root.findAllByType(Spinner)).toHaveLength(0);
    expect(optionIDs()).toEqual(['2']);
  });

  it('a search’s count is announced once: a confirmation opening and closing over the sheet does not say it again', () => {
    const {tree, open, search} = mount({value: [DESIGN]});
    open();
    changeText(search(), 'eng');
    expect(fakeAccessibilityInfo.announcements).toEqual(['1 result']);
    press(findByTestID(tree.root, 't-clear-all'));
    press(findByTestID(tree.root, 't-clear-cancel'));
    expect(fakeAccessibilityInfo.announcements).toEqual(['1 result']);
  });

  it('focus returns to the trigger once the sheet has left', () => {
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    const {tree, open} = mount();
    open();
    act(() => jest.runAllTimers());
    press(findByTestID(tree.root, 't-cancel'));
    act(() => jest.runAllTimers());
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(focusedIDs()).toContain('t');
    expect(findAllByRole(tree.root, 'checkbox')).toHaveLength(0);
  });
});
