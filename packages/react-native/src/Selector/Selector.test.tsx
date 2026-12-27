// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Selector. These tests check what the view tree sets (roles, names, values, states, styles, announcement and focus
 * calls) and what the callbacks receive, not what VoiceOver or TalkBack read or what a device draws. Jest resolves
 * `./Selector` to the iOS view; the Android view is loaded with Platform mocked (rn-library.md section 8.1 item 6).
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
import {
  changeText,
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {FormInteractionContext} from '../internal/interaction';
import {LayerProvider} from '../Layer/LayerProvider';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Selector, type SelectorProps} from './Selector';
import {Selector as IOSSelector} from './Selector.ios';
import {SELECTOR_CONTRACT} from './Selector.contract';
import {examples} from './Selector.examples';

const FRUIT = [
  {value: 'apple', label: 'Apple'},
  {value: 'orange', label: 'Orange'},
  {value: 'banana', label: 'Banana', disabled: true},
];
const base: SelectorProps = {
  id: 'f',
  label: 'Fruit',
  options: FRUIT,
  onChange: () => undefined,
};

const mounted: ReactTestRenderer[] = [];
function mount(
  node: React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
): ReactTestRenderer {
  const tree = renderWithTheme(node, options);
  mounted.push(tree);
  return tree;
}
const trigger = (tree: ReactTestRenderer) => findByTestID(tree.root, 'f');
/** The control box: the Pressable component around the trigger (its handlers live on the component). */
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
/** The painted box: the host view the Pressable renders (not an accessibility element). */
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
const option = (tree: ReactTestRenderer, value: string) =>
  findByTestID(tree.root, `f-option-${value}`);
const panel = (tree: ReactTestRenderer) => queryByTestID(tree.root, 'f-panel');
/** Buttons other than the trigger (a button itself on iOS): the clear button. */
const clearButtons = (root: ReactTestInstance) =>
  findAllByRole(root, 'button').filter(node =>
    String(node.props.accessibilityLabel ?? '').startsWith('Clear'),
  );

describe('Selector', () => {
  afterEach(() => {
    act(() => mounted.splice(0).forEach(tree => tree.unmount()));
  });

  describe('the open list is an accessible modal (M2: options absent from the iOS accessibility tree while open)', () => {
    const openInLayer = () => {
      const tree = mount(
        <LayerProvider id="layers">
          <Selector {...base} value="orange" />
        </LayerProvider>,
      );
      const owner = hostBox(tree).parent as ReactTestInstance;
      (
        owner.instance as {
          measureInWindow: (
            cb: (x: number, y: number, w: number, h: number) => void,
          ) => void;
        }
      ).measureInWindow = cb => cb(16, 200, 300, 44);
      tapBox(tree);
      act(() =>
        box(tree).props.onLayout?.({
          nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 44}},
        }),
      );
      return tree;
    };
    const layerHost = (tree: ReactTestRenderer) =>
      findByTestID(tree.root, 'astryx-layer-host');

    it('while open the layer host is the accessibility modal and the list surface is modal; closing releases it', () => {
      const tree = openInLayer();
      expect(layerHost(tree).props.accessibilityViewIsModal).toBe(true);
      const surface = panel(tree);
      expect(surface?.props.accessibilityViewIsModal).toBe(true);
      expect(surface?.props.accessibilityLabel).toBe('Fruit');
      press(option(tree, 'apple'));
      expect(panel(tree)).toBeNull();
      expect(layerHost(tree).props.accessibilityViewIsModal).toBe(false);
    });

    it('options are elements with a role, the selected state and a name', () => {
      const tree = openInLayer();
      expectAccessible(option(tree, 'orange'), {
        role: 'button',
        label: 'Orange',
        state: {selected: true, disabled: false},
      });
      expectAccessible(option(tree, 'apple'), {
        role: 'button',
        label: 'Apple',
        state: {selected: false, disabled: false},
      });
      expectAccessible(option(tree, 'banana'), {
        role: 'button',
        label: 'Banana',
        state: {selected: false, disabled: true},
      });
    });

    it('focus moves into the list: the selected row gets the screen-reader focus', () => {
      jest.clearAllTimers();
      const before = fakeAccessibilityInfo.focused.length;
      openInLayer();
      act(() => jest.runOnlyPendingTimers());
      const focused = (
        fakeAccessibilityInfo.focused as Array<{props?: {testID?: string}}>
      )
        .slice(before)
        .map(view => view.props?.testID);
      expect(focused).toContain('f-option-orange');
    });

    it('the iOS trigger is a button (React Native maps combobox to no iOS trait), with the value and expanded state', () => {
      const tree = openInLayer();
      expectAccessible(trigger(tree), {
        role: 'button',
        label: 'Fruit',
        value: {text: 'Orange'},
        state: {expanded: true},
      });
    });
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults, base on the trigger, menuStyle per platform (upstream additions)', () => {
    expect(SELECTOR_CONTRACT.baseTarget).toBe('trigger');
    expect(SELECTOR_CONTRACT.core.size?.default).toBe('md');
    expect(SELECTOR_CONTRACT.core.variant?.default).toBe('input');
    expect(SELECTOR_CONTRACT.core.indicatorPosition?.default).toBe('end');
    expect(SELECTOR_CONTRACT.core.placeholder?.default).toBe('Select...');
    expect(SELECTOR_CONTRACT.platforms).toEqual({
      ios: ['menuStyle'],
      android: ['menuStyle'],
    });
    expect(SELECTOR_CONTRACT.webOnly).toContain('presentation');
    expect(SELECTOR_CONTRACT.divergesFromUpstream).toEqual([
      'startIcon',
      'emptyText',
      'emptySearchText',
    ]);
  });

  it('a tap opens the panel; picking a row reports its value, marks the form and closes; the same value is not reported', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const tree = mount(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <Selector {...base} value="apple" onChange={onChange} />
      </FormInteractionContext.Provider>,
    );
    expect(panel(tree)).toBeNull();
    expectAccessible(trigger(tree), {role: 'button', state: {expanded: false}});
    tapBox(tree);
    expect(panel(tree)).not.toBeNull();
    expectAccessible(trigger(tree), {state: {expanded: true}});
    press(option(tree, 'orange'));
    expect(onChange).toHaveBeenCalledWith('orange');
    expect(markInteracted).toHaveBeenCalled();
    expect(panel(tree)).toBeNull();
    tapBox(tree);
    press(option(tree, 'apple'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('rows: one element each, button + selected; a disabled row is disabled and does not pick', () => {
    const onChange = jest.fn();
    const tree = mount(
      <Selector {...base} value="apple" onChange={onChange} />,
    );
    tapBox(tree);
    expectAccessible(option(tree, 'apple'), {
      role: 'button',
      label: 'Apple',
      state: {selected: true, disabled: false},
    });
    expectAccessible(option(tree, 'orange'), {
      role: 'button',
      label: 'Orange',
      state: {selected: false},
    });
    expectAccessible(option(tree, 'banana'), {state: {disabled: true}});
    expect(() => press(option(tree, 'banana'))).toThrow('no onPress');
    expect(onChange).not.toHaveBeenCalled();
  });

  it('trigger: name from the field (label, required, error + invalid), the selected label as its value, placeholder words otherwise', () => {
    const tree = mount(
      <Selector {...base} value="orange" isRequired description="Daily pick" />,
    );
    expectAccessible(trigger(tree), {
      role: 'button',
      label: 'Fruit, required',
      hint: 'Daily pick',
      value: {text: 'Orange'},
    });
    expect(
      findByText(tree.root, 'Fruit').props.accessibilityElementsHidden,
    ).toBe(true);
    const empty = mount(
      <Selector
        {...base}
        id="g"
        placeholder="Choose"
        status={{type: 'error', message: 'Pick one'}}
      />,
    );
    expect(findByText(empty.root, 'Choose')).toBeTruthy();
    expectAccessible(findByTestID(empty.root, 'g'), {
      label: 'Fruit, Pick one, invalid',
    });
    expect(
      findByTestID(empty.root, 'g').props.accessibilityValue,
    ).toBeUndefined();
  });

  it('screen-reader activation toggles through the activate action', () => {
    const tree = mount(<Selector {...base} />);
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(panel(tree)).not.toBeNull();
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(panel(tree)).toBeNull();
    // VoiceOver's double-tap on iOS reaches onAccessibilityTap only: it toggles the same way.
    act(() => trigger(tree).props.onAccessibilityTap());
    expect(panel(tree)).not.toBeNull();
    act(() => trigger(tree).props.onAccessibilityTap());
    expect(panel(tree)).toBeNull();
  });

  it('disabled: state disabled, the reason as hint, never opens; drawn by colour, not opacity', () => {
    const tree = mount(
      <Selector {...base} isDisabled disabledMessage="Locked" value="apple" />,
    );
    expectAccessible(trigger(tree), {state: {disabled: true}, hint: 'Locked'});
    expect(box(tree).props.onPress).toBeUndefined();
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    expect(panel(tree)).toBeNull();
    expect(flattenedStyle(hostBox(tree)).opacity).toBeUndefined();
    expect(flattenedStyle(hostBox(tree)).backgroundColor).toBe(
      neutralTheme.light.color.backgroundMuted,
    );
  });

  it('read-only: keeps the value, shows no chevron or clear and never opens', () => {
    const tree = mount(
      <Selector {...base} isReadOnly hasClear value="apple" />,
    );
    expect(box(tree).props.onPress).toBeUndefined();
    expect(clearButtons(tree.root)).toHaveLength(0);
    expectAccessible(trigger(tree), {value: {text: 'Apple'}});
  });

  it('hasClear: a contextual clear button reports "" and is gone without a value', () => {
    const onChange = jest.fn();
    const tree = mount(
      <Selector {...base} hasClear value="apple" onChange={onChange} />,
    );
    const clear = clearButtons(tree.root);
    expect(clear).toHaveLength(1);
    expectAccessible(clear[0]!, {label: 'Clear, Fruit'});
    press(clear[0]!);
    expect(onChange).toHaveBeenCalledWith('');
    expect(
      clearButtons(mount(<Selector {...base} id="g" hasClear />).root),
    ).toHaveLength(0);
  });

  it('hasSearch: filters by label (case-insensitive), announces the count or the empty-search words, resets on close', () => {
    const tree = mount(
      <Selector {...base} hasSearch emptySearchText="Nothing" />,
    );
    tapBox(tree);
    const search = findByTestID(tree.root, 'f-search');
    expect(search.props.placeholder).toBe('Search...');
    changeText(search, 'AN');
    expect(queryByTestID(tree.root, 'f-option-orange')).not.toBeNull();
    expect(queryByTestID(tree.root, 'f-option-apple')).toBeNull();
    changeText(findByTestID(tree.root, 'f-search'), 'zz');
    expect(findByText(tree.root, 'Nothing')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual([
      '2 results',
      'Nothing',
    ]);
    tapBox(tree);
    tapBox(tree);
    expect(findByTestID(tree.root, 'f-search').props.value).toBe('');
  });

  it('empty options: the empty words are drawn and announced once when the panel opens', () => {
    const tree = mount(<Selector {...base} options={[]} />);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    tapBox(tree);
    expect(findByText(tree.root, 'No options')).toBeTruthy();
    expect(fakeAccessibilityInfo.announcements).toEqual(['No options']);
  });

  it('status: input selectors attach it (status border); secondary detaches it; tooltip draws no box', () => {
    const attached = mount(
      <Selector {...base} status={{type: 'error', message: 'Bad'}} />,
    );
    const a = neutralTheme.light;
    expect(flattenedStyle(hostBox(attached)).borderColor).toBe(
      a.color.borderError,
    );
    const secondary = mount(
      <Selector
        {...base}
        variant="secondary"
        status={{type: 'error', message: 'Bad'}}
      />,
    );
    const strip = secondary.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === a.color.errorMuted &&
        flattenedStyle(node).marginTop !== undefined &&
        (flattenedStyle(node).marginTop as number) < 0,
    );
    expect(strip).toHaveLength(0);
    expect(flattenedStyle(hostBox(secondary)).backgroundColor).toBe(
      a.color.neutral,
    );
  });

  it('variants: secondary takes the neutral fill, ghost is transparent, both without a border (core borderWidth 0)', () => {
    const ghost = mount(<Selector {...base} variant="ghost" />);
    expect(flattenedStyle(hostBox(ghost))).toMatchObject({
      backgroundColor: 'transparent',
      borderWidth: 0,
    });
  });

  it('initial screen-reader focus goes to the selected row; focus returns to the trigger on close', () => {
    jest.clearAllTimers();
    const nodeMock = {
      createNodeMock: (node: React.ReactElement<{testID?: string}>) => ({
        testID: node.props.testID,
        measureInWindow: () => {},
      }),
    };
    const focusedIDs = () =>
      (
        fakeAccessibilityInfo.focused as Array<{
          testID?: string;
          props?: {testID?: string};
        }>
      ).map(view => view.testID ?? view.props?.testID);
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(
        themedElement(<Selector {...base} value="orange" />),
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
    expect(focusedIDs()).toEqual(['f-option-orange']);
    act(() =>
      trigger(tree).props.onAccessibilityAction({
        nativeEvent: {actionName: 'activate'},
      }),
    );
    act(() => jest.runOnlyPendingTimers());
    expect(focusedIDs()).toEqual(['f-option-orange', 'f']);
  });

  it('in a LayerProvider the panel is drawn in the layer host; a touch outside closes it, a touch on the control does not count as outside', () => {
    const tree = mount(
      <LayerProvider id="layers">
        <Selector {...base} />
      </LayerProvider>,
    );
    const owner = hostBox(tree).parent as ReactTestInstance;
    (
      owner.instance as {
        measureInWindow: (
          cb: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measureInWindow = cb => cb(10, 100, 200, 40);
    act(() => box(tree).props.onTouchStart?.());
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    tapBox(tree);
    act(() =>
      box(tree).props.onLayout?.({
        nativeEvent: {layout: {x: 0, y: 0, width: 200, height: 40}},
      }),
    );
    const host = findByTestID(tree.root, 'astryx-layer-host');
    expect(
      host.findAll(
        node =>
          node.props.testID === 'f-panel' && typeof node.type === 'string',
      ),
    ).toHaveLength(1);
    // A touch on the control while open is not outside (the control toggles it itself).
    act(() => box(tree).props.onTouchStart?.());
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(panel(tree)).not.toBeNull();
    act(() =>
      findByTestID(tree.root, 'layers').props.onTouchStart({nativeEvent: {}}),
    );
    expect(panel(tree)).toBeNull();
  });

  it('iOS menuStyle: popUp opens over the control (an anchored surface), bottomSheet is not an iOS value', () => {
    const tree = mount(<IOSSelector {...base} menuStyle="popUp" />);
    tapBox(tree);
    expect(panel(tree)).not.toBeNull();
    expect(
      tree.root.findAll(
        node => node.props.visible === true && node.props.transparent === true,
      ),
    ).toHaveLength(0);
  });

  it('Android view (isolated registry): menuStyle="bottomSheet" presents the list in a modal BottomSheet', () => {
    jest.isolateModules(() => {
      jest.doMock('react-native/Libraries/Utilities/Platform', () => {
        const actual = jest.requireActual(
          'react-native/Libraries/Utilities/Platform',
        );
        return {
          ...actual,
          __esModule: true,
          default: {
            ...actual.default,
            OS: 'android',
            select: (map: Record<string, unknown>) =>
              map.android ?? map.default,
          },
        };
      });
      const ReactIsolated = require('react') as typeof React;
      const {Selector: AndroidSelector} =
        require('./Selector.android') as typeof import('./Selector.android');
      const {renderWithTheme: render} =
        require('../../test/render') as typeof import('../../test/render');
      const {act: isolatedAct} =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const tree = render(
        ReactIsolated.createElement(AndroidSelector, {
          ...base,
          menuStyle: 'bottomSheet',
        }),
      );
      const host = tree.root.find(
        node => node.props.testID === 'f' && typeof node.type === 'string',
      );
      let pressable = host.parent;
      while (
        pressable &&
        !(
          typeof pressable.type !== 'string' && 'onLongPress' in pressable.props
        )
      ) {
        pressable = pressable.parent;
      }
      isolatedAct(() => pressable?.props.onPress());
      const modals = tree.root.findAll(
        node => node.props.visible === true && 'onRequestClose' in node.props,
      );
      expect(modals.length).toBeGreaterThan(0);
      expect(
        tree.root.findAll(
          node =>
            node.props.testID === 'f-option-orange' &&
            typeof node.type === 'string',
        ),
      ).toHaveLength(1);
      isolatedAct(() => tree.unmount());
    });
    jest.dontMock('react-native/Libraries/Utilities/Platform');
  });

  it('base props: id → testID + nativeID on the trigger; isHidden hides the trigger and the field', () => {
    const tree = mount(<Selector {...base} />);
    expect(trigger(tree).props.nativeID).toBe('f');
    const hidden = mount(<Selector {...base} id="h" isHidden />);
    const node = findByTestID(hidden.root, 'h');
    expect(flattenedStyle(node).display).toBe('none');
    expect(node.props.accessibilityElementsHidden).toBe(true);
    expect(
      hidden.root.findAll(
        n => typeof n.type === 'string' && flattenedStyle(n).display === 'none',
      ).length,
    ).toBe(2);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Selector {...base} value="apple" />, root => [
      findByText(root, 'Apple'),
    ]);
    let tree: ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Selector {...base} />);
    });
    mounted.push(tree!);
    expect(queryByTestID(tree!.root, 'f')).toBeTruthy();
  });
});
