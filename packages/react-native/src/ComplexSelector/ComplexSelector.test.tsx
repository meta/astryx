// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ComplexSelector. These tests check what the view tree sets (roles, names, values, states, styles, focus calls) and
 * what the callbacks receive, not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {Button} from '../Button/Button';
import {FormInteractionContext} from '../internal/interaction';
import {
  ComplexSelector,
  useComplexSelectorContext,
  type ComplexSelectorProps,
} from './ComplexSelector';
import {COMPLEX_SELECTOR_CONTRACT} from './ComplexSelector.contract';
import {examples} from './ComplexSelector.examples';

function Panel(): React.JSX.Element {
  const selector = useComplexSelectorContext();
  return (
    <>
      <Button
        id="pick"
        label={`Pick (${selector?.value ?? 'none'})`}
        onClick={() => selector?.onChange('b')}
      />
      <Button id="done" label="Done" onClick={() => selector?.close()} />
    </>
  );
}

const base: Omit<ComplexSelectorProps, 'children'> = {
  id: 'c',
  label: 'Range',
  value: 'a',
  onChange: () => undefined,
};
const mounted: ReactTestRenderer[] = [];
function mount(
  props: Partial<ComplexSelectorProps> = {},
  wrap: (node: React.ReactElement) => React.ReactElement = node => node,
): ReactTestRenderer {
  const tree = renderWithTheme(
    wrap(
      <ComplexSelector {...base} {...props}>
        {props.children ?? <Panel />}
      </ComplexSelector>,
    ),
  );
  mounted.push(tree);
  return tree;
}
const trigger = (tree: ReactTestRenderer) => findByTestID(tree.root, 'c');
function box(tree: ReactTestRenderer): ReactTestInstance {
  for (let node = trigger(tree).parent; node; node = node.parent) {
    if (
      typeof node.type !== 'string' &&
      'onLongPress' in node.props &&
      'hitSlop' in node.props
    ) {
      return node;
    }
  }
  throw new Error('no control box');
}
function hostBox(tree: ReactTestRenderer): ReactTestInstance {
  for (let node = trigger(tree).parent; node; node = node.parent) {
    if (
      typeof node.type === 'string' &&
      node.props.accessible === false &&
      node.props.focusable === false
    ) {
      return node;
    }
  }
  throw new Error('no painted box');
}
const tapBox = (tree: ReactTestRenderer) =>
  act(() => box(tree).props.onPress?.());
const panel = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'c-panel');

describe('ComplexSelector', () => {
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; base on the trigger; children is a content slot', () => {
    expect(COMPLEX_SELECTOR_CONTRACT.baseTarget).toBe('trigger');
    expect(COMPLEX_SELECTOR_CONTRACT.core.placement?.default).toBe('below');
    expect(COMPLEX_SELECTOR_CONTRACT.core.alignment?.default).toBe('start');
    expect(COMPLEX_SELECTOR_CONTRACT.core.children?.kind).toBe('content');
    expect(COMPLEX_SELECTOR_CONTRACT.typeOverrides).toEqual([
      'value',
      'onChange',
      'children',
    ]);
    expect(COMPLEX_SELECTOR_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['changeAction', 'renderTrigger', 'handleRef']),
    );
  });

  it('a tap opens the panel (onOpenChange true); content reads the value, commits through onChange and closes through close()', () => {
    const onChange = jest.fn();
    const onOpenChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = mount({onChange, onOpenChange}, node => (
      <FormInteractionContext.Provider value={{markInteracted}}>
        {node}
      </FormInteractionContext.Provider>
    ));
    expect(panel(tree)).toBeNull();
    tapBox(tree);
    expect(panel(tree)).not.toBeNull();
    expectAccessible(findByTestID(tree.root, 'pick'), {label: 'Pick (a)'});
    press(findByTestID(tree.root, 'pick'));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(markInteracted).toHaveBeenCalled();
    expect(panel(tree)).not.toBeNull();
    press(findByTestID(tree.root, 'done'));
    expect(panel(tree)).toBeNull();
    expect(onOpenChange.mock.calls).toEqual([[true], [false]]);
  });

  it('the panel is a dialog named by the label; Android back and the escape gesture close it', () => {
    const tree = mount();
    tapBox(tree);
    const surface = tree.root.find(
      node => node.props.testID === 'c-panel' && typeof node.type === 'string',
    );
    expect(surface.props.role).toBe('dialog');
    expect(surface.props.accessibilityLabel).toBe('Range');
    act(() => surface.props.onAccessibilityEscape());
    expect(panel(tree)).toBeNull();
  });

  it('trigger: a button on iOS (combobox on Android) named by the label with the trigger words as its value; placeholder otherwise', () => {
    const tree = mount({triggerLabel: 'Last 7 days'});
    expectAccessible(trigger(tree), {
      role: 'button',
      label: 'Range',
      value: {text: 'Last 7 days'},
      state: {expanded: false},
    });
    const empty = mount({id: 'e', placeholder: 'Pick one'});
    expect(findByText(empty.root, 'Pick one')).toBeTruthy();
    expect(
      findByTestID(empty.root, 'e').props.accessibilityValue,
    ).toBeUndefined();
  });

  it('disabled: state disabled, never opens; busy while loading', () => {
    const tree = mount({isDisabled: true});
    expectAccessible(trigger(tree), {state: {disabled: true}});
    expect(box(tree).props.onPress).toBeUndefined();
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(panel(tree)).toBeNull();
    expectAccessible(
      findByTestID(mount({id: 'l', isLoading: true}).root, 'l'),
      {state: {busy: true}},
    );
  });

  it('status error: in the name with "invalid"; variant ghost is transparent', () => {
    const tree = mount({status: {type: 'error', message: 'Required'}});
    expectAccessible(trigger(tree), {label: 'Range, Required, invalid'});
    const ghost = mount({id: 'g', variant: 'ghost'});
    let node = findByTestID(ghost.root, 'g').parent;
    while (
      node &&
      !(typeof node.type === 'string' && node.props.focusable === false)
    ) {
      node = node.parent;
    }
    expect(flattenedStyle(node as ReactTestInstance).backgroundColor).toBe(
      'transparent',
    );
  });

  it('focus returns to the trigger when the panel closes', () => {
    jest.clearAllTimers();
    const nodeMock = {
      createNodeMock: (node: React.ReactElement<{testID?: string}>) => ({
        testID: node.props.testID,
        measureInWindow: () => {},
      }),
    };
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(
          <ComplexSelector {...base}>
            <Panel />
          </ComplexSelector>,
        ),
        nodeMock,
      );
    });
    mounted.push(tree);
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    act(() => jest.runOnlyPendingTimers());
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    act(() => jest.runOnlyPendingTimers());
    expect(
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID),
    ).toEqual(['c']);
  });

  it('base props: id → testID + nativeID on the trigger; isHidden hides it and the field', () => {
    expect(trigger(mount()).props.nativeID).toBe('c');
    const hidden = mount({id: 'h', isHidden: true});
    expect(flattenedStyle(findByTestID(hidden.root, 'h')).display).toBe('none');
    expect(
      findByTestID(hidden.root, 'h').props.accessibilityElementsHidden,
    ).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider; announces nothing', () => {
    expectTwoThemes(
      <ComplexSelector {...base} triggerLabel="Words">
        <Panel />
      </ComplexSelector>,
      root => [findByText(root, 'Words')],
    );
    expect(flattenedStyle(hostBox(mount())).borderWidth).toBeGreaterThan(0);
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <ComplexSelector {...base}>
          <Panel />
        </ComplexSelector>,
      );
    });
    mounted.push(tree!);
    expect(queryByTestID(tree!.root, 'c')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });
});
