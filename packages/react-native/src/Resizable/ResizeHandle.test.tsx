// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ResizeHandle and useResizable. These tests check what the view tree sets and how the region answers the responder
 * events the test sends, not what a device drags or what VoiceOver or TalkBack offer.
 */
import React from 'react';
import {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  expectBaseProps,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {targetAuditRegistry} from '../internal/a11y';
import {ResizeHandle} from './ResizeHandle';
import {pillSide} from './internal/pill';
import {resolveDrag} from './internal/drag';
import type {ResizableProps} from './ResizeHandle.contract';
import {RESIZE_HANDLE_CONTRACT} from './ResizeHandle.contract';
import {examples} from './ResizeHandle.examples';
import {
  RESIZE_ADJUST_STEP,
  RESIZE_HANDLE_THICKNESS,
} from './ResizeHandle.styles';
import {useResizable, type UseResizableResult} from './useResizable';

function region(
  overrides: Partial<ResizableProps> = {},
): ResizableProps & {calls: string[]} {
  const calls: string[] = [];
  return {
    calls,
    _size: 200,
    _minSizePx: 50,
    _maxSizePx: 400,
    _onResizeStart: () => calls.push('start'),
    _onResizeMove: delta => calls.push(`move ${delta}`),
    _onResizeEnd: () => calls.push('end'),
    _onResizeCancel: () => calls.push('cancel'),
    ...overrides,
  };
}

const at = (pageX: number, pageY = 0) => ({nativeEvent: {pageX, pageY}});
function drag(
  node: ReactTestInstance,
  from: number,
  to: number,
  finish: 'release' | 'terminate' = 'release',
) {
  act(() => node.props.onResponderGrant(at(from, from)));
  act(() => node.props.onResponderMove(at(to, to)));
  act(() =>
    finish === 'release'
      ? node.props.onResponderRelease(at(to, to))
      : node.props.onResponderTerminate(at(to, to)),
  );
}

let hook: UseResizableResult | undefined;
function Split(props: Parameters<typeof useResizable>[0]) {
  hook = useResizable(props);
  return <ResizeHandle id="x" resizable={hook.props} />;
}

describe('ResizeHandle', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults from the doc; resizable is a required portable record', () => {
    const core = RESIZE_HANDLE_CONTRACT.core;
    expect([
      core.direction?.default,
      core.isReversed?.default,
      core.isDisabled?.default,
      core.hasDivider?.default,
      core.isAlwaysVisible?.default,
      core.pillPlacement?.default,
    ]).toEqual(['horizontal', false, false, false, true, 'auto']);
    expect(core.resizable).toEqual({kind: 'named', required: true});
  });

  it('drag: start, the distance along the axis since the press, end; reversed and RTL flip it; a lost gesture cancels', () => {
    const r = region();
    const {host} = render(<ResizeHandle id="x" resizable={r} />);
    drag(host(), 100, 130);
    expect(r.calls).toEqual(['start', 'move 30', 'end']);
    const reversed = region();
    drag(
      render(<ResizeHandle id="x" resizable={reversed} isReversed />).host(),
      100,
      130,
      'terminate',
    );
    expect(reversed.calls).toEqual(['start', 'move -30', 'cancel']);
    const vertical = region();
    drag(
      render(
        <ResizeHandle id="x" resizable={vertical} direction="vertical" />,
      ).host(),
      10,
      4,
    );
    expect(vertical.calls).toEqual(['start', 'move -6', 'end']);
  });

  it('disabled: no responder, state disabled', () => {
    const {host} = render(
      <ResizeHandle id="x" resizable={region()} isDisabled />,
    );
    expect(host().props.onResponderGrant).toBeUndefined();
    expectAccessible(host(), {state: {disabled: true}});
  });

  it('useResizable: clamps, snaps, collapses below the threshold, restores, and a cancelled drag goes back', () => {
    const options = {
      minSize: 50,
      maxSize: 300,
      collapsible: true,
      collapsedSize: 40,
      snaps: [120],
    };
    expect(resolveDrag(200, 500, options)).toEqual({
      size: 300,
      isCollapsed: false,
    });
    expect(resolveDrag(200, -85, options)).toEqual({
      size: 120,
      isCollapsed: false,
    });
    expect(resolveDrag(200, -170, options)).toEqual({
      size: 0,
      isCollapsed: true,
    });
    expect(resolveDrag(200, -170, {...options, collapsible: false})).toEqual({
      size: 50,
      isCollapsed: false,
    });
    const {host} = render(
      <Split defaultSize={200} collapsible collapsedSize={40} />,
    );
    drag(host(), 0, -30);
    expect(hook!.size).toBe(170);
    drag(host(), 0, -200);
    expect(hook!.isCollapsed).toBe(true);
    expect(host().props.accessibilityValue).toMatchObject({
      now: 50,
      text: 'Collapsed',
    });
    act(() => hook!.expand());
    expect([hook!.size, hook!.isCollapsed]).toEqual([170, false]);
    drag(host(), 0, 60, 'terminate');
    expect(hook!.size).toBe(170);
  });

  it('accessibility: one adjustable element named by label with the size as its value and a touch hint', () => {
    const {tree, host} = render(<ResizeHandle id="x" resizable={region()} />);
    expectAccessible(host(), {
      role: 'adjustable',
      label: 'Resize handle',
      state: {disabled: false},
      value: {min: 50, max: 400, now: 200},
      accessible: true,
    });
    expect(host().props.accessibilityHint).toMatch(/resize/i);
    expectSingleFocusable(tree.root);
    expect(
      render(
        <ResizeHandle
          id="x"
          resizable={region({_maxSizePx: Infinity})}
          label="Resize sidebar"
        />,
      ).host().props.accessibilityValue,
    ).toEqual({min: 50, now: 200});
  });

  it('accessibility actions: increment/decrement move one step; activate collapses or restores a collapsible region', () => {
    const r = region();
    const {host} = render(<ResizeHandle id="x" resizable={r} />);
    expect(
      host().props.accessibilityActions.map(
        (action: {name: string}) => action.name,
      ),
    ).toEqual(['increment', 'decrement']);
    act(() =>
      host().props.onAccessibilityAction({
        nativeEvent: {actionName: 'increment'},
      }),
    );
    act(() =>
      host().props.onAccessibilityAction({
        nativeEvent: {actionName: 'decrement'},
      }),
    );
    expect(r.calls).toEqual([
      'start',
      `move ${RESIZE_ADJUST_STEP}`,
      'end',
      'start',
      `move ${-RESIZE_ADJUST_STEP}`,
      'end',
    ]);
    const onCollapse = jest.fn();
    const collapsible = render(
      <ResizeHandle
        id="x"
        resizable={region({_collapsible: true, _onCollapse: onCollapse})}
      />,
    ).host();
    expect(
      collapsible.props.accessibilityActions.map(
        (action: {name: string}) => action.name,
      ),
    ).toContain('activate');
    act(() =>
      collapsible.props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(onCollapse).toHaveBeenCalledTimes(1);
  });

  it('pill: side follows isReversed and flips when collapsed; hidden at rest only when asked, shown while dragging or a screen reader runs', () => {
    expect([
      pillSide('auto', false, false),
      pillSide('auto', true, false),
      pillSide('auto', false, true),
      pillSide('center', true, true),
    ]).toEqual(['start', 'end', 'end', 'center']);
    const pill = (root: ReactTestInstance) =>
      root.findAll(
        node =>
          typeof node.type === 'string' && node.props.pointerEvents === 'none',
      )[0]!;
    const {tree, host, a} = render(
      <ResizeHandle id="x" resizable={region()} isAlwaysVisible={false} />,
    );
    expect(flattenedStyle(pill(tree.root)).display).toBe('none');
    act(() => host().props.onResponderGrant(at(0)));
    expect(flattenedStyle(pill(tree.root))).toMatchObject({
      backgroundColor: a.tokens.color.borderEmphasized,
    });
    expect(flattenedStyle(pill(tree.root)).display).toBeUndefined();
    act(() => host().props.onResponderRelease(at(0)));
    act(() => fakeAccessibilityInfo.set('screenReader', true));
    expect(flattenedStyle(pill(tree.root)).display).toBeUndefined();
    act(() => fakeAccessibilityInfo.set('screenReader', false));
  });

  it("divider: core's 1 px line through the handle only with hasDivider; children replace pill and divider", () => {
    const {style, a} = render(
      <ResizeHandle id="x" resizable={region()} hasDivider />,
    );
    // Core `horizontal.width: 1` is a literal, not the theme border width (parity fix).
    expect(style()).toMatchObject({
      width: RESIZE_HANDLE_THICKNESS,
      backgroundColor: a.tokens.color.border,
    });
    expect(
      render(<ResizeHandle id="x" resizable={region()} />).style()
        .backgroundColor,
    ).toBeUndefined();
    const custom = render(
      <ResizeHandle id="x" resizable={region()} hasDivider>
        <React.Fragment />
      </ResizeHandle>,
    );
    expect(custom.style().backgroundColor).toBeUndefined();
  });

  it('warns once in development when the region axis disagrees with the handle', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    render(<ResizeHandle resizable={region({_direction: 'vertical'})} />);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('hit floor and audit: registers one press target', () => {
    const before = targetAuditRegistry.size();
    const {tree} = render(<ResizeHandle resizable={region()} />);
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the handle; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <ResizeHandle resizable={region()} {...base}>
        {child}
      </ResizeHandle>
    ));
  });

  it('announces nothing while resizing', () => {
    expectNoAnnouncement(
      <ResizeHandle resizable={region()} />,
      <ResizeHandle resizable={region({_size: 120})} />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <ResizeHandle id="x" resizable={region()} hasDivider />,
      root =>
        root.findAll(
          node =>
            typeof node.type === 'string' &&
            node.props.pointerEvents === 'none',
        ),
    );
    expectRendersWithoutProvider(<ResizeHandle id="x" resizable={region()} />);
  });
});
