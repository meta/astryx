// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearch's sheet presentation (core's PowerSearchBottomSheet, PowerSearch FR10–FR21, DEC-3, DEC-4, DEC-7). These tests check
 * what the view tree sets (the trigger, the sheet's props, its pages, rows, footer, confirmations, names, focus and
 * announcement calls) and what onChange receives; not what VoiceOver or TalkBack read, what a device draws, or how a real
 * sheet moves. The test window (750 × 1334) is compact, so 'adaptive' answers the sheet.
 */
import React from 'react';
import {StyleSheet} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {renderWithTheme, themedElement} from '../../test/render';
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
import {applyEdits} from './internal/draft';
import {
  ISSUE_CONFIG,
  LOCKED_TEAM,
  PRIORITY_NOT_LOW,
  STATUS_OPEN,
  TITLE_CRASH,
  WIDE_CONFIG,
} from './internal/samples';
import {PowerSearch, type PowerSearchProps} from './PowerSearch';
import type {PowerSearchFilter} from './PowerSearch.contract';

const windowDimensions = jest.requireActual<{
  default: () => {
    width: number;
    height: number;
    scale: number;
    fontScale: number;
  };
}>('react-native/Libraries/Utilities/useWindowDimensions');

const mounted: ReactTestRenderer[] = [];
function mount(props: Partial<PowerSearchProps> = {}) {
  const onChange = jest.fn();
  const tree = renderWithTheme(
    <PowerSearch
      id="p"
      config={ISSUE_CONFIG}
      filters={[STATUS_OPEN]}
      onChange={onChange}
      {...props}
    />,
  );
  mounted.push(tree);
  const sheet = () =>
    tree.root
      .findAllByType(BottomSheet)
      .find(node => node.props.id === 'p-sheet') as ReactTestInstance;
  const confirmation = (name: 'discard' | 'clear') =>
    tree.root
      .findAllByType(BottomSheet)
      .find(node => node.props.id === `p-${name}-sheet`) as ReactTestInstance;
  // The confirmation's drawn content (on iOS it draws in the shared sheet window, not under its BottomSheet element).
  const confirmationContent = (name: 'discard' | 'clear') =>
    tree.root.find(
      node =>
        typeof node.type === 'string' &&
        node.props.testID === `p-${name}-sheet`,
    );
  const isOpen = () => sheet().props.isOpen === true;
  const title = () =>
    textContent(
      queryByTestID(tree.root, 'p-step-title') ??
        findByTestID(tree.root, 'p-sheet-title'),
    );
  return {
    tree,
    onChange,
    sheet,
    confirmation,
    confirmationContent,
    isOpen,
    title,
  };
}
const trigger = (tree: ReactTestRenderer) => findByTestID(tree.root, 'p');
const openSheet = (tree: ReactTestRenderer) => press(trigger(tree));
/** Presses the element with this id, or the first button inside it (a ListItem's id lands on its root). */
const tap = (tree: ReactTestRenderer, id: string) => {
  const node = findByTestID(tree.root, id);
  press(
    node.props.accessibilityRole === 'button' ||
      node.props.accessibilityRole === 'radio' ||
      typeof node.props.onPress === 'function'
      ? node
      : (findAllByRole(node, 'button')[0] ?? node),
  );
};
const rowLabels = (tree: ReactTestRenderer) =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.testID === 'string' &&
        /^p-row-\d+$/.test(node.props.testID),
    )
    .map(node => node.props.accessibilityLabel as string);

describe('PowerSearch — sheet presentation (touch, core main)', () => {
  beforeEach(() => jest.clearAllTimers());
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
    jest.restoreAllMocks();
  });

  it('the bar is one trigger with display-only tokens, named by the label and its visible text; the result count stays outside it', () => {
    const {tree, isOpen} = mount({
      filters: [STATUS_OPEN, PRIORITY_NOT_LOW],
      resultCount: '8 issues',
    });
    expectAccessible(trigger(tree), {
      role: 'button',
      label: 'Search, Status is, Open, Priority is not, Low',
      state: {expanded: false},
    });
    expect(
      findAllByRole(trigger(tree), 'button').filter(
        node => node !== trigger(tree),
      ),
    ).toHaveLength(0);
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(0);
    expect(textContent(trigger(tree))).not.toContain('8 issues');
    // The trigger starts from its tokens' width, so a box that sizes to its content does not collapse them.
    expect(StyleSheet.flatten(trigger(tree).props.style).flexBasis).toBe(
      'auto',
    );
    expect(isOpen()).toBe(false);
    // An empty bar: the placeholder, on one line that ends in an ellipsis.
    const empty = mount({id: 'e', filters: []});
    const placeholder = findByTestID(empty.tree.root, 'e').findAll(
      node => typeof node.type === 'string' && node.props.numberOfLines === 1,
    )[0] as ReactTestInstance;
    expect(placeholder.props.ellipsizeMode).toBe('tail');
  });

  it('Filters: Cancel and Done in the toolbar (HIG R18), Add filter at the top, a row per filter with a trailing remove, Clear all pinned below; no search field', () => {
    const {tree, sheet, isOpen} = mount({
      filters: [STATUS_OPEN, PRIORITY_NOT_LOW],
    });
    openSheet(tree);
    expect(isOpen()).toBe(true);
    expect(sheet().props).toMatchObject({
      label: 'Filters',
      height: 'tall',
      purpose: 'info',
    });
    expect(textContent(findByTestID(tree.root, 'p-cancel'))).toContain(
      'Cancel',
    );
    expect(textContent(findByTestID(tree.root, 'p-done'))).toContain('Done');
    expectAccessible(
      findAllByRole(findByTestID(tree.root, 'p-add-filter'), 'button')[0] ??
        findByTestID(tree.root, 'p-add-filter'),
      {label: 'Add filter'},
    );
    expect(rowLabels(tree)).toEqual(['Status is Open', 'Priority is not Low']);
    expect(textContent(findByTestID(tree.root, 'p-row-0'))).toBe(
      'Status is Open',
    );
    expectAccessible(
      findAllByRole(findByTestID(tree.root, 'p-row-1-remove'), 'button')[0] ??
        findByTestID(tree.root, 'p-row-1-remove'),
      {label: 'Remove Priority filter'},
    );
    expect(textContent(findByTestID(tree.root, 'p-sheet-footer'))).toContain(
      'Clear all',
    );
    expect(queryByTestID(tree.root, 'p-field-search')).toBeNull();
  });

  it('an empty interactive field opens straight on Add filter (Cancel and Done); the fields list under “General” with chevrons', () => {
    const {tree, sheet} = mount({filters: []});
    openSheet(tree);
    expect(sheet().props.label).toBe('Add filter');
    expect(textContent(findByTestID(tree.root, 'p-cancel'))).toContain(
      'Cancel',
    );
    expect(textContent(findByTestID(tree.root, 'p-done'))).toContain('Done');
    expect(textContent(tree.root)).toContain('General');
    expect(
      ['status', 'title', 'priority'].map(
        key => queryByTestID(tree.root, `p-field-${key}`) !== null,
      ),
    ).toEqual([true, true, true]);
    // Fewer than eight fields: no "Search filters" field.
    expect(queryByTestID(tree.root, 'p-field-search')).toBeNull();
  });

  it('eight fields add a “Search filters” field that does not take focus; no match shows the compact empty state', () => {
    const {tree} = mount({config: WIDE_CONFIG, filters: []});
    openSheet(tree);
    const search = findByTestID(tree.root, 'p-field-search');
    expectAccessible(search, {label: 'Search filters'});
    expect(search.props.placeholder).toBe('Search filters…');
    expect(search.props.autoFocus).toBeUndefined();
    changeText(search, 'mile');
    expect(queryByTestID(tree.root, 'p-field-milestone')).not.toBeNull();
    expect(queryByTestID(tree.root, 'p-field-status')).toBeNull();
    changeText(search, 'zzz');
    expect(tree.root.findByType(EmptyState).props).toMatchObject({
      icon: 'search',
      title: 'No filters match your search',
      description: 'Try a different search.',
      isCompact: true,
    });
  });

  it('creating: Add filter → field → value step (Operator radios, then the value, in muted sections); Back steps back; Add filter commits to the draft and returns to Filters', () => {
    const {tree, sheet, onChange, title} = mount();
    openSheet(tree);
    tap(tree, 'p-add-filter');
    expect(title()).toBe('Add filter');
    // A pushed step keeps the sheet's name (Filters) and reads its own title once, as a heading.
    expect(sheet().props.label).toBe('Filters');
    expectAccessible(findByTestID(tree.root, 'p-step-title'), {role: 'header'});
    expect(textContent(findByTestID(tree.root, 'p-back'))).toContain('Back');
    tap(tree, 'p-field-priority');
    // Several operators: the title is the field; an Operator group of "{field} {operator}" radios, the default checked.
    expect(title()).toBe('Priority');
    expectAccessible(findByTestID(tree.root, 'p-operator-is'), {
      role: 'radio',
      label: 'Priority is',
      state: {checked: true},
    });
    expectAccessible(findByTestID(tree.root, 'p-operator-is_not'), {
      role: 'radio',
      label: 'Priority is not',
      state: {checked: false},
    });
    // The group is named "Operator" with no visible heading (core's RadioList hides its label).
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.children === 'Operator',
      ),
    ).toHaveLength(0);
    const confirm = () => findByTestID(tree.root, 'p-confirm');
    expectAccessible(confirm(), {state: {disabled: true}});
    expect(textContent(confirm())).toContain('Add filter');
    tap(tree, 'p-operator-is_not');
    tap(tree, 'p-value-high');
    expectAccessible(findByTestID(tree.root, 'p-value-high'), {
      role: 'radio',
      state: {checked: true},
    });
    // Back returns to Add filter with nothing added.
    tap(tree, 'p-back');
    expect(title()).toBe('Add filter');
    tap(tree, 'p-field-priority');
    tap(tree, 'p-value-medium');
    press(confirm());
    expect(title()).toBe('Filters');
    expect(rowLabels(tree)).toEqual(['Status is Open', 'Priority is Medium']);
    // A value-step commit announces nothing (core); focus says where the person is.
    expect(
      fakeAccessibilityInfo.announcements.filter(words =>
        words.startsWith('Added'),
      ),
    ).toEqual([]);
    expect(onChange).not.toHaveBeenCalled();
    tap(tree, 'p-done');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(
      [
        STATUS_OPEN,
        {
          field: 'priority',
          operator: 'is',
          value: {type: 'enum', value: 'medium'},
        },
      ],
      'add',
      1,
    );
  });

  it('editing: a row opens its value step titled "{field} {operator}" with Apply; a single-operator string field edits in a text field', () => {
    const {tree, onChange, title} = mount({
      filters: [STATUS_OPEN, TITLE_CRASH],
    });
    openSheet(tree);
    tap(tree, 'p-row-1');
    expect(title()).toBe('Title contains');
    expect(queryByTestID(tree.root, 'p-operator-contains')).toBeNull();
    expect(textContent(findByTestID(tree.root, 'p-confirm'))).toContain(
      'Apply',
    );
    // Core's text value: a hidden "Value" label, the "Enter value…" placeholder, and Return commits nothing.
    expect(findByTestID(tree.root, 'p-value').props.placeholder).toBe(
      'Enter value…',
    );
    expect(
      tree.root.findAll(
        node =>
          typeof node.type === 'string' && node.props.children === 'Value',
      ),
    ).toHaveLength(0);
    changeText(findByTestID(tree.root, 'p-value'), 'freeze');
    act(() =>
      findByTestID(tree.root, 'p-value').props.onSubmitEditing?.({
        nativeEvent: {text: 'freeze'},
      }),
    );
    expect(title()).toBe('Title contains');
    tap(tree, 'p-confirm');
    expect(title()).toBe('Filters');
    tap(tree, 'p-done');
    expect(onChange).toHaveBeenCalledWith(
      [
        STATUS_OPEN,
        {
          field: 'title',
          operator: 'contains',
          value: {type: 'string', value: 'freeze'},
        },
      ],
      'edit',
      1,
    );
  });

  it('a row’s trailing remove takes it out of the draft; Done reports each edit in order with its index', () => {
    const {tree, onChange} = mount({
      filters: [STATUS_OPEN, TITLE_CRASH, PRIORITY_NOT_LOW],
    });
    openSheet(tree);
    tap(tree, 'p-row-0-remove');
    expect(rowLabels(tree)).toEqual([
      'Title contains crash on launch after the latest update',
      'Priority is not Low',
    ]);
    tap(tree, 'p-row-1-remove');
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Removed Status is Open',
      'Removed Priority is not Low',
    ]);
    tap(tree, 'p-done');
    expect(onChange.mock.calls).toEqual([
      [[TITLE_CRASH, PRIORITY_NOT_LOW], 'remove', 0],
      [[TITLE_CRASH], 'remove', 1],
    ]);
  });

  it('a changed draft asks before it is discarded (swipe attempt, Cancel, back); Keep editing stays; Discard changes closes with no onChange', () => {
    const {tree, sheet, isOpen, confirmation, confirmationContent, onChange} =
      mount({filters: [STATUS_OPEN, TITLE_CRASH]});
    openSheet(tree);
    tap(tree, 'p-row-0-remove');
    expect(sheet().props.purpose).toBe('form');
    act(() => sheet().props.onDismissAttempt());
    expect(confirmation('discard').props).toMatchObject({
      isOpen: true,
      label: 'Discard changes?',
    });
    expect(textContent(confirmationContent('discard'))).toContain(
      "Your changes to the filters haven't been applied.",
    );
    tap(tree, 'p-discard-cancel');
    expect(isOpen()).toBe(true);
    tap(tree, 'p-cancel');
    expect(confirmation('discard').props.isOpen).toBe(true);
    tap(tree, 'p-discard-action');
    expect(isOpen()).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    // The next open starts from the applied filters.
    openSheet(tree);
    expect(rowLabels(tree)).toHaveLength(2);
  });

  it('a later step’s back, escape or swipe attempt steps back instead of closing (HIG R15: steps are pages inside one sheet)', () => {
    const {tree, sheet, isOpen, title} = mount();
    openSheet(tree);
    tap(tree, 'p-add-filter');
    tap(tree, 'p-field-status');
    expect(sheet().props.purpose).toBe('form');
    act(() => sheet().props.onOpenChange(false));
    expect(title()).toBe('Add filter');
    act(() => sheet().props.onDismissAttempt());
    expect(title()).toBe('Filters');
    expect(isOpen()).toBe(true);
    act(() => sheet().props.onOpenChange(false));
    expect(isOpen()).toBe(false);
  });

  it('Clear all asks (“Clear all filters?”), keeps read-only filters, stays on Filters, and Done reports one removal at the first removed index', () => {
    const {tree, confirmation, confirmationContent, onChange, isOpen} = mount({
      config: WIDE_CONFIG,
      filters: [STATUS_OPEN, LOCKED_TEAM, TITLE_CRASH],
    });
    openSheet(tree);
    // The read-only filter is a plain row: no press, no remove action.
    expect(queryByTestID(tree.root, 'p-row-1-remove')).toBeNull();
    expect(
      findByTestID(tree.root, 'p-row-1').props.accessibilityRole,
    ).toBeUndefined();
    tap(tree, 'p-clear-all');
    expect(confirmation('clear').props).toMatchObject({
      isOpen: true,
      label: 'Clear all filters?',
    });
    expect(textContent(confirmationContent('clear'))).toContain(
      'This removes all editable filters from this search.',
    );
    expect(textContent(findByTestID(tree.root, 'p-clear-action'))).toContain(
      'Clear filters',
    );
    expect(textContent(findByTestID(tree.root, 'p-clear-cancel'))).toContain(
      'Keep filters',
    );
    tap(tree, 'p-clear-action');
    expect(isOpen()).toBe(true);
    expect(rowLabels(tree)).toEqual(['Team contains Platform']);
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Editable filters removed',
    ]);
    // Only the read-only filter is left: no Clear all.
    expect(queryByTestID(tree.root, 'p-clear-all')).toBeNull();
    tap(tree, 'p-done');
    expect(onChange.mock.calls).toEqual([[[LOCKED_TEAM], 'remove', 0]]);
  });

  it('an emptied draft shows the empty state (“No filters”, guidance, a centred Add filter) and keeps Done so the removals apply', () => {
    const {tree, onChange} = mount();
    openSheet(tree);
    tap(tree, 'p-row-0-remove');
    const empty = tree.root.findByType(EmptyState);
    expect(empty.props).toMatchObject({
      icon: 'funnel',
      title: 'No filters',
      description:
        'Add a filter to narrow your results and find what you need faster.',
    });
    expect(textContent(findByTestID(tree.root, 'p-add-filter'))).toContain(
      'Add filter',
    );
    tap(tree, 'p-done');
    expect(onChange).toHaveBeenCalledWith([], 'remove', 0);
  });

  it('read-only: Filters lists plain rows, with no Add filter, no Clear all and no edits', () => {
    const {tree} = mount({isReadOnly: true, filters: [STATUS_OPEN]});
    openSheet(tree);
    expect(queryByTestID(tree.root, 'p-add-filter')).toBeNull();
    expect(queryByTestID(tree.root, 'p-clear-all')).toBeNull();
    expect(queryByTestID(tree.root, 'p-row-0-remove')).toBeNull();
    expect(rowLabels(tree)).toEqual(['Status is Open']);
  });

  it('focus follows the step: a pushed step’s title, Add filter after a creation, the trigger once the sheet has left', () => {
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    const {tree} = mount();
    openSheet(tree);
    act(() => jest.runAllTimers());
    tap(tree, 'p-add-filter');
    expect(focusedIDs()).toContain('p-step-title');
    tap(tree, 'p-field-status');
    tap(tree, 'p-value-closed');
    fakeAccessibilityInfo.focused.length = 0;
    tap(tree, 'p-confirm');
    expect(fakeAccessibilityInfo.focused.length).toBeGreaterThan(0);
    tap(tree, 'p-done');
    act(() => jest.runAllTimers());
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(focusedIDs()).toContain('p');
  });

  it('focus lands on the controls themselves: the nearest row’s remove after a removal, the row after Apply or Back from an edit, Add filter after Keep editing', () => {
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    const {tree} = mount({
      filters: [STATUS_OPEN, TITLE_CRASH, PRIORITY_NOT_LOW],
    });
    openSheet(tree);
    act(() => jest.runAllTimers());
    // Removing the last row: the nearest editable row is the one before it.
    fakeAccessibilityInfo.focused.length = 0;
    tap(tree, 'p-row-2-remove');
    expect(focusedIDs()).toEqual(['p-row-1-remove']);
    // Apply on an edit, then Back from an edit: the row's own button.
    tap(tree, 'p-row-1');
    changeText(findByTestID(tree.root, 'p-value'), 'freeze');
    fakeAccessibilityInfo.focused.length = 0;
    tap(tree, 'p-confirm');
    expect(focusedIDs()).toEqual(['p-row-1']);
    tap(tree, 'p-row-0');
    fakeAccessibilityInfo.focused.length = 0;
    tap(tree, 'p-back');
    expect(focusedIDs()).toEqual(['p-row-0']);
    // Keep editing returns to Add filter.
    tap(tree, 'p-cancel');
    fakeAccessibilityInfo.focused.length = 0;
    press(findByTestID(tree.root, 'p-discard-cancel'));
    expect(focusedIDs()).toContain('p-add-filter');
  });

  it('the result count is announced when it changes in the sheet presentation too (not at mount), as the popover does', () => {
    const onChange = jest.fn();
    const tree = renderWithTheme(
      <PowerSearch
        id="c"
        config={ISSUE_CONFIG}
        filters={[STATUS_OPEN]}
        onChange={onChange}
        resultCount="12 issues"
      />,
    );
    mounted.push(tree);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(
          <PowerSearch
            id="c"
            config={ISSUE_CONFIG}
            filters={[]}
            onChange={onChange}
            resultCount="40 issues"
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['40 issues']);
  });

  it('a long press opens nothing; a disabled trigger never opens and keeps its reason as the hint', () => {
    const {tree, isOpen} = mount();
    act(() => trigger(tree).props.onLongPress?.({nativeEvent: {}}));
    expect(isOpen()).toBe(false);
    const disabled = mount({
      id: 'd',
      isDisabled: true,
      disabledMessage: 'Locked',
    });
    expectAccessible(findByTestID(disabled.tree.root, 'd'), {
      state: {disabled: true},
      hint: 'Locked',
    });
    press(findByTestID(disabled.tree.root, 'd'));
    expect(
      (
        disabled.tree.root
          .findAllByType(BottomSheet)
          .find(node => node.props.id === 'd-sheet') as ReactTestInstance
      ).props.isOpen,
    ).toBe(false);
  });

  it('wide windows and a mouse or trackpad keep the tokenizer bar and its anchored panel (popover)', () => {
    jest
      .spyOn(windowDimensions, 'default')
      .mockReturnValue({width: 1024, height: 1366, scale: 2, fontScale: 1});
    const wide = mount();
    expect(
      wide.tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(1);
    expect(wide.tree.root.findAllByType(BottomSheet)).toHaveLength(0);
    jest.restoreAllMocks();
    const pointer = mount({id: 'm'});
    const host = pointer.tree.root.find(
      node => typeof node.props.onPointerEnter === 'function',
    );
    act(() => host.props.onPointerEnter({nativeEvent: {pointerType: 'mouse'}}));
    expect(
      pointer.tree.root.findAll(node => (node.type as unknown) === 'TextInput'),
    ).toHaveLength(1);
  });
});

describe('PowerSearch sheet — Done replays the draft onto the latest filters (core FR15b)', () => {
  const PRIORITY_HIGH: PowerSearchFilter = {
    field: 'priority',
    operator: 'is',
    value: {type: 'enum', value: 'high'},
  };

  it('a filter the parent added while the sheet was open survives; an edit whose target the parent removed is skipped', () => {
    const latest = [STATUS_OPEN, LOCKED_TEAM];
    const calls = applyEdits(latest, [
      {type: 'add', filter: PRIORITY_HIGH},
      {
        type: 'edit',
        from: TITLE_CRASH,
        to: {...TITLE_CRASH, value: {type: 'string', value: 'x'}},
      },
      {type: 'remove', filter: STATUS_OPEN},
    ]);
    expect(calls).toEqual([
      {
        filters: [STATUS_OPEN, LOCKED_TEAM, PRIORITY_HIGH],
        changeType: 'add',
        index: 2,
      },
      {filters: [LOCKED_TEAM, PRIORITY_HIGH], changeType: 'remove', index: 0},
    ]);
  });

  it('Clear all keeps read-only filters and reports the first removed index; with nothing to remove it reports nothing', () => {
    expect(
      applyEdits(
        [LOCKED_TEAM, STATUS_OPEN, TITLE_CRASH],
        [{type: 'clear', removed: [STATUS_OPEN, TITLE_CRASH]}],
      ),
    ).toEqual([{filters: [LOCKED_TEAM], changeType: 'remove', index: 1}]);
    expect(
      applyEdits([LOCKED_TEAM], [{type: 'clear', removed: [STATUS_OPEN]}]),
    ).toEqual([]);
    // A filter the parent added while the sheet was open survives Clear all (core FR15b): only the cleared filters go,
    // reported at the smallest index removed.
    expect(
      applyEdits(
        [PRIORITY_NOT_LOW, STATUS_OPEN, TITLE_CRASH],
        [{type: 'clear', removed: [STATUS_OPEN, TITLE_CRASH]}],
      ),
    ).toEqual([{filters: [PRIORITY_NOT_LOW], changeType: 'remove', index: 1}]);
  });
});
