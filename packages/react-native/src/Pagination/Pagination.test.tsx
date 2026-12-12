// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Pagination. These tests check what the view tree sets (controls, names, states, readouts, reported pages), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {TextInput} from 'react-native';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {flattenedStyle} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByText, press} from '../../test/tree';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {targetAuditRegistry} from '../internal/a11y';
import {NumberInput} from '../NumberInput/NumberInput';
import {Selector} from '../Selector/Selector';
import {Pagination} from './Pagination';
import {PAGINATION_CONTRACT} from './Pagination.contract';
import {examples} from './Pagination.examples';
import {
  coercePageSize,
  coerceStep,
  itemRange,
  pageCount,
  pageItems,
  strideTargets,
} from './internal/pages';

const names = (root: ReactTestInstance) =>
  findAllByRole(root, 'button').map(
    node => node.props.accessibilityLabel as string,
  );
const ellipses = (root: ReactTestInstance) =>
  root.findAll(
    node => typeof node.type === 'string' && node.props.children === '…',
  );
const button = (root: ReactTestInstance, name: string) =>
  findAllByRole(root, 'button').find(
    node => node.props.accessibilityLabel === name,
  )!;

describe('Pagination', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; changeAction web-only', () => {
    const core = PAGINATION_CONTRACT.core;
    expect([
      core.pageSize?.default,
      core.variant?.default,
      core.step?.default,
      core.siblingCount?.default,
      core.size?.default,
      core.isDisabled?.default,
      core.label?.default,
    ]).toEqual([10, 'pages', 1, 1, 'md', false, 'Pagination']);
    expect(PAGINATION_CONTRACT.webOnly).toEqual([
      'changeAction',
      'getPageHref',
      'as',
      'xstyle',
    ]);
  });

  it('arithmetic: page size and step coercion, count precedence, stride clamp, item range', () => {
    expect([
      coercePageSize(undefined),
      coercePageSize(Number.NaN),
      coercePageSize(0),
      coercePageSize(24.6),
    ]).toEqual([10, 10, 1, 25]);
    expect([
      coerceStep(undefined),
      coerceStep(0),
      coerceStep(2.5),
      coerceStep(3),
    ]).toEqual([1, 1, 1, 3]);
    expect([
      pageCount(95, 3, 10),
      pageCount(undefined, 7, 10),
      pageCount(undefined, undefined, 10),
      pageCount(0, undefined, 10),
    ]).toEqual([10, 7, undefined, 1]);
    expect(strideTargets(3, 5, 10)).toEqual({prev: 1, next: 8});
    expect(strideTargets(8, 5, 10)).toEqual({prev: 3, next: 10});
    expect(strideTargets(2, 1, undefined)).toEqual({prev: 1, next: 3});
    expect(itemRange(3, 25, 60)).toEqual({start: 51, end: 60});
    expect(itemRange(2, 10, undefined)).toEqual({start: 11, end: 20});
  });

  it('pageItems: first, last, siblings and ellipses at one length', () => {
    expect(pageItems(1, 5, 1)).toEqual([1, 2, 3, 4, 5]);
    expect(pageItems(1, 10, 1)).toEqual([1, 2, 3, 4, 5, 'ellipsis-end', 10]);
    expect(pageItems(5, 10, 1)).toEqual([
      1,
      'ellipsis-start',
      4,
      5,
      6,
      'ellipsis-end',
      10,
    ]);
    expect(pageItems(10, 10, 1)).toEqual([1, 'ellipsis-start', 6, 7, 8, 9, 10]);
    expect(pageItems(15, 30, 2)).toEqual([
      1,
      'ellipsis-start',
      13,
      14,
      15,
      16,
      17,
      'ellipsis-end',
      30,
    ]);
  });

  it('pages: numbered buttons named "Page n" with the current page selected; presses report pages', () => {
    const onChange = jest.fn();
    const {tree} = render(
      <Pagination page={5} onChange={onChange} totalItems={100} />,
    );
    expect(names(tree.root)).toEqual([
      'Previous',
      'Page 1',
      'Page 4',
      'Page 5, current page',
      'Page 6',
      'Page 10',
      'Next',
    ]);
    expectAccessible(button(tree.root, 'Page 5, current page'), {
      role: 'button',
      state: {selected: true, disabled: false},
    });
    expect(ellipses(tree.root)).toHaveLength(2);
    press(button(tree.root, 'Page 6'));
    press(button(tree.root, 'Previous'));
    press(button(tree.root, 'Next'));
    press(button(tree.root, 'Page 5, current page'));
    expect(onChange.mock.calls).toEqual([[6], [4], [6]]);
  });

  it('VA-7: a numbered row that wraps in its width folds — no siblings, then the compact readout — and unfolds with more room', () => {
    const {tree, a} = render(
      <Pagination id="p" page={5} onChange={jest.fn()} totalItems={100} />,
    );
    const layout = (id: string, width: number, height: number) =>
      act(() =>
        tree.root
          .find(
            node => node.props.testID === id && typeof node.type === 'string',
          )
          .props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width, height}}}),
      );
    const row = a.scaled(a.tokens.size.elementMd);
    layout('p', 294, row * 2);
    // One line: nothing folds.
    layout('p-controls', 294, row);
    expect(names(tree.root)).toEqual([
      'Previous',
      'Page 1',
      'Page 4',
      'Page 5, current page',
      'Page 6',
      'Page 10',
      'Next',
    ]);
    // Wrapped onto a second line: the siblings go first…
    layout('p-controls', 294, row * 2 + a.tokens.space.s1);
    expect(names(tree.root)).toEqual([
      'Previous',
      'Page 1',
      'Page 5, current page',
      'Page 10',
      'Next',
    ]);
    // …then, still wrapping, the row becomes core's compact readout.
    layout('p-controls', 260, row * 2 + a.tokens.space.s1);
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    expect(findByText(tree.root, 'Page 5 of 10')).toBeTruthy();
    // A narrower root (the folded row shrink-wrapped) does not unfold it; more room than it wrapped at does.
    layout('p', 200, row);
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    layout('p', 400, row);
    expect(names(tree.root)).toEqual([
      'Previous',
      'Page 1',
      'Page 4',
      'Page 5, current page',
      'Page 6',
      'Page 10',
      'Next',
    ]);
  });

  it('VA-7: the input variant drops its first/last buttons, then its visible noun, then shows the compact readout as its row keeps wrapping (A3 #39)', () => {
    const {tree, a} = render(
      <Pagination
        id="p"
        variant="input"
        page={7}
        onChange={jest.fn()}
        totalPages={40}
      />,
    );
    const layout = (id: string, width: number, height: number) =>
      act(() =>
        tree.root
          .find(
            node => node.props.testID === id && typeof node.type === 'string',
          )
          .props.onLayout({nativeEvent: {layout: {x: 0, y: 0, width, height}}}),
      );
    const row = a.scaled(a.tokens.size.elementMd);
    layout('p', 294, row);
    expect(names(tree.root)).toEqual([
      'First page',
      'Previous',
      'Next',
      'Last page',
    ]);
    layout('p-controls', 294, row * 2);
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    expect(findByText(tree.root, 'Page')).toBeTruthy();
    // Still wrapping (large text: "‹ Page [7] / 40" over a lone "›"): the visible noun goes; the box keeps it as its name.
    layout('p-controls', 294, row * 2);
    expect(
      tree.root.findAll(
        node => typeof node.type === 'string' && node.props.children === 'Page',
      ),
    ).toHaveLength(0);
    expect(tree.root.findByType(NumberInput).props).toMatchObject({
      label: 'Page',
      isLabelHidden: true,
      value: 7,
    });
    expect(findByText(tree.root, '/ 40')).toBeTruthy();
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    // Still wrapping: core's compact readout, so no control is ever left alone on a second line.
    layout('p-controls', 200, row * 2);
    expect(tree.root.findAllByType(NumberInput)).toHaveLength(0);
    expect(findByText(tree.root, 'Page 7 of 40')).toBeTruthy();
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    // It folds no further, however narrow; more room than it wrapped at brings the whole row back.
    layout('p-controls', 150, row * 2);
    expect(findByText(tree.root, 'Page 7 of 40')).toBeTruthy();
    layout('p', 400, row);
    expect(names(tree.root)).toEqual([
      'First page',
      'Previous',
      'Next',
      'Last page',
    ]);
    expect(findByText(tree.root, 'Page')).toBeTruthy();
  });

  it('VA-7: each fold remounts the controls row, so a row still wrapping at the same size folds again (A3 #39)', () => {
    // A view whose frame does not change sends no new layout event: on a phone at large text the first fold left the
    // numbered row wrapping at the same width and height ("‹ 1 2 3 …" / "10 ›") and nothing folded it further.
    const {tree, a} = render(
      <Pagination id="p" page={1} onChange={jest.fn()} totalPages={10} />,
    );
    const controls = () =>
      tree.root.find(
        node =>
          node.props.testID === 'p-controls' && typeof node.type === 'string',
      );
    const row = a.scaled(a.tokens.size.elementMd);
    const wrapped = {
      nativeEvent: {
        layout: {x: 0, y: 0, width: 294, height: row * 2 + a.tokens.space.s1},
      },
    };
    act(() =>
      controls().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 294, height: row}},
      }),
    );
    const first = controls();
    act(() => first.props.onLayout(wrapped));
    // A new row (a fresh mount reports its layout) with no siblings…
    expect(controls()).not.toBe(first);
    expect(names(tree.root)).toEqual([
      'Previous',
      'Page 1, current page',
      'Page 2',
      'Page 3',
      'Page 10',
      'Next',
    ]);
    // …whose own first layout, the same wrapped size, folds it to the compact readout.
    act(() => controls().props.onLayout(wrapped));
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    expect(findByText(tree.root, 'Page 1 of 10')).toBeTruthy();
  });

  it('VA-7: a compact row with first/last drops them when it wraps (large text), as the input variant does', () => {
    const {tree, a} = render(
      <Pagination
        id="p"
        variant="compact"
        hasFirstLast
        page={3}
        onChange={jest.fn()}
        totalPages={12}
      />,
    );
    const controls = () =>
      tree.root.find(
        node =>
          node.props.testID === 'p-controls' && typeof node.type === 'string',
      );
    const row = a.scaled(a.tokens.size.elementMd);
    act(() =>
      controls().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 294, height: row}},
      }),
    );
    expect(names(tree.root)).toEqual([
      'First page',
      'Previous',
      'Next',
      'Last page',
    ]);
    act(() =>
      controls().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 294, height: row * 2}},
      }),
    );
    expect(names(tree.root)).toEqual(['Previous', 'Next']);
    expect(findByText(tree.root, 'Page 3 of 12')).toBeTruthy();
    // Without first/last a compact row has nothing to drop.
    const plain = render(
      <Pagination
        id="q"
        variant="compact"
        page={3}
        onChange={jest.fn()}
        totalPages={12}
      />,
    );
    const plainControls = plain.tree.root.find(
      node =>
        node.props.testID === 'q-controls' && typeof node.type === 'string',
    );
    act(() =>
      plainControls.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: row * 2}},
      }),
    );
    expect(
      plain.tree.root.find(
        node =>
          node.props.testID === 'q-controls' && typeof node.type === 'string',
      ),
    ).toBe(plainControls);
  });

  it('previous is disabled on the first page and next on the last; isDisabled disables every control', () => {
    const first = render(
      <Pagination page={1} onChange={jest.fn()} totalPages={3} />,
    );
    expectAccessible(button(first.tree.root, 'Previous'), {
      state: {disabled: true},
    });
    expectAccessible(button(first.tree.root, 'Next'), {
      state: {disabled: false},
    });
    const last = render(
      <Pagination page={3} onChange={jest.fn()} totalPages={3} />,
    );
    expectAccessible(button(last.tree.root, 'Next'), {state: {disabled: true}});
    const onChange = jest.fn();
    const disabled = render(
      <Pagination page={2} onChange={onChange} totalPages={3} isDisabled />,
    );
    findAllByRole(disabled.tree.root, 'button').forEach(node =>
      expect(node.props.accessibilityState.disabled).toBe(true),
    );
    press(button(disabled.tree.root, 'Next'));
    expect(onChange).not.toHaveBeenCalled();
  });

  it('step > 1: the buttons say the stride and clamp to the range', () => {
    const onChange = jest.fn();
    const {tree} = render(
      <Pagination
        page={8}
        onChange={onChange}
        totalPages={10}
        step={5}
        variant="none"
      />,
    );
    expect(names(tree.root)).toEqual(['Back 5 pages', 'Forward 5 pages']);
    press(button(tree.root, 'Forward 5 pages'));
    press(button(tree.root, 'Back 5 pages'));
    expect(onChange.mock.calls).toEqual([[10], [3]]);
  });

  it('count, compact and cursor readouts use locale numbers', () => {
    expect(
      findByText(
        render(
          <Pagination
            page={2}
            onChange={jest.fn()}
            totalItems={1248}
            pageSize={25}
            variant="count"
          />,
        ).tree.root,
        '26–50 of 1,248',
      ),
    ).toBeTruthy();
    expect(
      findByText(
        render(
          <Pagination
            page={2}
            onChange={jest.fn()}
            hasMore
            pageSize={25}
            variant="count"
          />,
        ).tree.root,
        '26–50',
      ),
    ).toBeTruthy();
    expect(
      findByText(
        render(
          <Pagination
            page={3}
            onChange={jest.fn()}
            totalPages={12}
            variant="compact"
          />,
        ).tree.root,
        'Page 3 of 12',
      ),
    ).toBeTruthy();
    const cursor = render(
      <Pagination
        page={3}
        onChange={jest.fn()}
        hasMore
        variant="compact"
        hasFirstLast
      />,
    );
    expect(findByText(cursor.tree.root, 'Page 3')).toBeTruthy();
    expect(names(cursor.tree.root)).toEqual(['Previous', 'Next']);
    expectAccessible(
      button(
        render(
          <Pagination
            page={3}
            onChange={jest.fn()}
            hasMore={false}
            variant="compact"
          />,
        ).tree.root,
        'Next',
      ),
      {state: {disabled: true}},
    );
  });

  it('first/last: shown for compact only when asked, for input unless turned off', () => {
    expect(
      names(
        render(
          <Pagination
            page={3}
            onChange={jest.fn()}
            totalPages={12}
            variant="compact"
          />,
        ).tree.root,
      ),
    ).toEqual(['Previous', 'Next']);
    const compact = render(
      <Pagination
        page={3}
        onChange={jest.fn()}
        totalPages={12}
        variant="compact"
        hasFirstLast
      />,
    );
    expect(names(compact.tree.root)).toEqual([
      'First page',
      'Previous',
      'Next',
      'Last page',
    ]);
    expect(
      names(
        render(
          <Pagination
            page={3}
            onChange={jest.fn()}
            totalPages={12}
            variant="input"
          />,
        ).tree.root,
      ),
    ).toEqual(['First page', 'Previous', 'Next', 'Last page']);
    expect(
      names(
        render(
          <Pagination
            page={3}
            onChange={jest.fn()}
            totalPages={12}
            variant="input"
            hasFirstLast={false}
          />,
        ).tree.root,
      ),
    ).toEqual(['Previous', 'Next']);
    expect(
      names(
        render(
          <Pagination
            page={3}
            onChange={jest.fn()}
            totalPages={12}
            variant="pages"
            hasFirstLast
          />,
        ).tree.root,
      ),
    ).not.toContain('First page');
  });

  it('dots: one dot per page, the current one selected and in the accent colour', () => {
    const onChange = jest.fn();
    const {tree, a} = render(
      <Pagination page={2} onChange={onChange} totalPages={4} variant="dots" />,
    );
    expect(names(tree.root)).toEqual([
      'Previous',
      'Page 1',
      'Page 2, current page',
      'Page 3',
      'Page 4',
      'Next',
    ]);
    const dot = button(tree.root, 'Page 2, current page').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === a.tokens.color.accent,
    );
    expect(dot).toHaveLength(1);
    press(button(tree.root, 'Page 4'));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('input: the NumberInput box commits a clamped page on blur and restores anything else; disabled without a total', () => {
    const onChange = jest.fn();
    const {tree} = render(
      <Pagination
        page={3}
        onChange={onChange}
        totalPages={12}
        variant="input"
        pageLabel="Row"
      />,
    );
    expect(tree.root.findAllByType(NumberInput)).toHaveLength(1);
    const box = () => tree.root.findByType(TextInput);
    expectAccessible(findAllByRole(tree.root, 'adjustable')[0]!, {
      role: 'adjustable',
      label: 'Row',
    });
    expect(findByText(tree.root, '/ 12')).toBeTruthy();
    act(() => box().props.onFocus());
    act(() => box().props.onChangeText('40'));
    act(() => box().props.onBlur());
    expect(onChange).toHaveBeenLastCalledWith(12);
    act(() => box().props.onFocus());
    act(() => box().props.onChangeText('abc'));
    act(() => box().props.onBlur());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(box().props.value).toBe('3');
    expect(
      render(
        <Pagination page={3} onChange={jest.fn()} hasMore variant="input" />,
      ).tree.root.findByType(TextInput).props.editable,
    ).toBe(false);
  });

  it('page sizes: a Selector; a new size is reported and the page resets to 1; the same size or a clear reports nothing', () => {
    const onChange = jest.fn();
    const onPageSizeChange = jest.fn();
    const {tree} = render(
      <Pagination
        page={4}
        onChange={onChange}
        totalItems={200}
        pageSize={20}
        pageSizeOptions={[10, 20, 50]}
        onPageSizeChange={onPageSizeChange}
        variant="count"
      />,
    );
    const selector = tree.root.findByType(Selector);
    expect(
      selector.props.options.map((option: {label: string}) => option.label),
    ).toEqual(['10', '20', '50']);
    expect([
      selector.props.value,
      selector.props.label,
      selector.props.isLabelHidden,
    ]).toEqual(['20', 'Items per page', true]);
    act(() => selector.props.onChange('20'));
    act(() => selector.props.onChange(''));
    expect(onPageSizeChange).not.toHaveBeenCalled();
    act(() => selector.props.onChange('50'));
    expect(onPageSizeChange).toHaveBeenCalledWith(50);
    expect(onChange).toHaveBeenCalledWith(1);
  });

  it('accessibility: the region name is read first; controls are separate buttons; the ellipsis is hidden', () => {
    const {tree} = render(
      <Pagination
        page={5}
        onChange={jest.fn()}
        totalItems={100}
        label="Results pages"
      />,
    );
    expect(findByText(tree.root, 'Results pages')).toBeTruthy();
    ellipses(tree.root).forEach(node =>
      expect(node.props.accessibilityElementsHidden).toBe(true),
    );
  });

  it('hit floor and audit: every control registers a press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(
      <Pagination page={1} onChange={jest.fn()} totalPages={3} />,
    );
    expect(targetAuditRegistry.size()).toBe(before + 5);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it without unmounting', () => {
    // The region name (label) is the kept words expectBaseProps looks for.
    expectBaseProps(base => (
      <Pagination
        page={1}
        onChange={jest.fn()}
        totalPages={2}
        label="Kept"
        {...base}
      />
    ));
  });

  it('announces nothing when the page changes', () => {
    expectNoAnnouncement(
      <Pagination page={1} onChange={jest.fn()} totalPages={3} />,
      <Pagination page={2} onChange={jest.fn()} totalPages={3} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Pagination page={2} onChange={jest.fn()} totalPages={3} />,
      root => [button(root, 'Page 2, current page')],
    );
    expectRendersWithoutProvider(
      <Pagination id="x" page={2} onChange={jest.fn()} totalPages={3} />,
    );
  });

  it('glyph-only controls are square, as core’s icon-only Button (A3 #40); page numbers keep their padding', () => {
    for (const size of ['sm', 'md'] as const) {
      const {tree, a} = render(
        <Pagination
          variant="input"
          page={7}
          onChange={jest.fn()}
          totalPages={40}
          size={size}
        />,
      );
      const side = a.scaled(
        size === 'sm' ? a.tokens.size.elementSm : a.tokens.size.elementMd,
      );
      for (const name of ['First page', 'Previous', 'Next', 'Last page']) {
        expect(flattenedStyle(button(tree.root, name))).toMatchObject({
          paddingHorizontal: 0,
          minWidth: side,
          height: side,
        });
      }
    }
    const pages = render(
      <Pagination page={5} onChange={jest.fn()} totalItems={100} />,
    );
    expect(
      flattenedStyle(button(pages.tree.root, 'Page 4')).paddingHorizontal,
    ).toBe(pages.a.tokens.space.s3);
  });

  it('web parity: page buttons are core’s ghost Buttons (current on neutral, medium words); dots neutral; gaps from core', () => {
    const {tree, a} = render(
      <Pagination page={5} onChange={jest.fn()} totalItems={100} />,
    );
    const current = button(tree.root, 'Page 5, current page');
    expect(flattenedStyle(current)).toMatchObject({
      backgroundColor: a.tokens.color.neutral,
      paddingHorizontal: a.tokens.space.s3,
    });
    expect(flattenedStyle(findByText(current, '5'))).toMatchObject({
      color: a.tokens.color.textPrimary,
      fontWeight: String(a.tokens.font.weight.medium),
      fontSize: a.tokens.font.label.size,
    });
    const find = (
      root: ReactTestInstance,
      match: (style: Record<string, unknown>) => boolean,
    ) =>
      root.findAll(
        node => typeof node.type === 'string' && match(flattenedStyle(node)),
      );
    expect(
      find(
        tree.root,
        style => style.gap === a.tokens.space.s4 && style.flexWrap === 'wrap',
      ),
    ).not.toHaveLength(0);
    const dots = render(
      <Pagination
        variant="dots"
        page={1}
        onChange={jest.fn()}
        totalPages={3}
        size="sm"
      />,
    );
    expect(
      find(
        dots.tree.root,
        style =>
          style.backgroundColor === dots.a.tokens.color.neutral &&
          style.width === dots.a.tokens.space.s1_5,
      ),
    ).toHaveLength(2);
  });
});
