// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Dialog. These tests check what the view tree sets (Modal props, styles, accessibility properties, callbacks),
 * not what VoiceOver or TalkBack read, what a device draws, or how the system Modal moves focus.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {accessibilityOf} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, queryByTestID} from '../../test/tree';
import {PositionContext, usePosition} from '../internal/composition';
import {useFormInteraction} from '../internal/interaction';
import {SlotSizeContext, useSlotSize} from '../internal/size';
import {useSurroundingText} from '../internal/surroundingText';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {Dialog, type DialogProps} from './Dialog';
import {DIALOG_CONTRACT} from './Dialog.contract';
import {DIALOG_MAX_WIDTH} from './Dialog.styles';
import {examples} from './Dialog.examples';

const light = neutralTheme.light.color;

function mount(
  props: Partial<DialogProps> = {},
  children: React.ReactNode = <Text>Body</Text>,
): {tree: ReactTestRenderer; onOpenChange: jest.Mock} {
  const onOpenChange = jest.fn();
  const tree = renderWithTheme(
    <Dialog id="d" isOpen onOpenChange={onOpenChange} {...props}>
      {children}
    </Dialog>,
  );
  return {tree, onOpenChange};
}

const modal = (tree: ReactTestRenderer) =>
  tree.root.find(node => (node.type as unknown) === 'Modal');
const host = (tree: ReactTestRenderer) => findByTestID(tree.root, 'd-modal');
const scrim = (tree: ReactTestRenderer) =>
  findByTestID(tree.root, 'd-modal-scrim');
const surface = (tree: ReactTestRenderer) => findByTestID(tree.root, 'd');
const tapScrim = (tree: ReactTestRenderer) =>
  act(() => scrim(tree).props.onResponderRelease());

describe('Dialog', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: defaults, width/padding web-only (DECISIONS A4), the onOpenChange override (A5)', () => {
    const core = DIALOG_CONTRACT.core;
    expect([
      core.variant?.default,
      core.purpose?.default,
      core.isInline?.default,
    ]).toEqual(['standard', 'info', false]);
    expect([
      core.isOpen?.required,
      core.onOpenChange?.required,
      core.children?.required,
    ]).toEqual([true, true, true]);
    expect(DIALOG_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['width', 'padding', 'maxHeight', 'position']),
    );
    expect(DIALOG_CONTRACT.typeOverrides).toEqual(['onOpenChange']);
    expect(DIALOG_CONTRACT.baseTarget).toBe('container');
  });

  it('closed: the Modal is not visible and nothing is drawn', () => {
    const {tree} = mount({isOpen: false});
    expect(queryByTestID(tree.root, 'd')).toBeNull();
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'Modal'),
    ).toHaveLength(0);
  });

  it('open: a transparent system Modal under the bars, a scrim in color.overlay and a centred dialog surface', () => {
    const {tree} = mount();
    expect(modal(tree).props).toMatchObject({
      visible: true,
      transparent: true,
      animationType: 'fade',
      statusBarTranslucent: true,
      navigationBarTranslucent: true,
    });
    expect(flattenedStyle(scrim(tree))).toMatchObject({
      position: 'absolute',
      backgroundColor: light.overlay,
    });
    expect(scrim(tree).props).toMatchObject({
      accessible: false,
      importantForAccessibility: 'no',
    });
    expect(surface(tree).props).toMatchObject({
      role: 'dialog',
      accessibilityViewIsModal: true,
      nativeID: 'd',
    });
    expect(flattenedStyle(surface(tree))).toMatchObject({
      width: '100%',
      maxWidth: DIALOG_MAX_WIDTH,
      backgroundColor: light.backgroundSurface,
    });
    // core Dialog `styles.dialog`: no border, shadow.high (web parity).
    expect(flattenedStyle(surface(tree)).borderWidth).toBeUndefined();
    expect(flattenedStyle(surface(tree)).boxShadow).toEqual(
      neutralTheme.light.shadow.high,
    );
    expect(typeof flattenedStyle(surface(tree)).maxHeight).toBe('number');
  });

  it('purpose info: the scrim, Android back and the VoiceOver escape gesture each close with false', () => {
    const {tree, onOpenChange} = mount();
    tapScrim(tree);
    act(() => modal(tree).props.onRequestClose());
    act(() => host(tree).props.onAccessibilityEscape());
    expect(onOpenChange.mock.calls).toEqual([[false], [false], [false]]);
  });

  it('purpose form: the scrim closes until an input marks an edit; back still closes; reopening resets', () => {
    let mark: () => void = () => undefined;
    function Field() {
      mark = useFormInteraction().markInteracted;
      return null;
    }
    const onOpenChange = jest.fn();
    const element = (isOpen: boolean) =>
      themedElement(
        <Dialog
          id="d"
          isOpen={isOpen}
          onOpenChange={onOpenChange}
          purpose="form">
          <Field />
        </Dialog>,
      );
    let tree!: ReactTestRenderer;
    act(() => {
      tree = renderer.create(element(true));
    });
    tapScrim(tree);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    act(() => mark());
    tapScrim(tree);
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    act(() => modal(tree).props.onRequestClose());
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    act(() => tree.update(element(false)));
    act(() => tree.update(element(true)));
    tapScrim(tree);
    expect(onOpenChange).toHaveBeenCalledTimes(3);
  });

  it('purpose required: nothing implicit closes it; Android back is consumed', () => {
    const {tree, onOpenChange} = mount({purpose: 'required'});
    tapScrim(tree);
    act(() => modal(tree).props.onRequestClose());
    expect(host(tree).props.onAccessibilityEscape).toBeUndefined();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('fullscreen: fills the window and slides; fades under Reduce Motion', () => {
    const {tree} = mount({variant: 'fullscreen'});
    expect(modal(tree).props.animationType).toBe('slide');
    expect(flattenedStyle(surface(tree))).toMatchObject({
      flex: 1,
      backgroundColor: light.backgroundSurface,
    });
    expect(flattenedStyle(surface(tree)).borderRadius).toBeUndefined();
    fakeAccessibilityInfo.set('reduceMotion', true);
    expect(modal(tree).props.animationType).toBe('fade');
  });

  it('isInline: the surface in place, role group, no Modal; nothing when closed', () => {
    const {tree} = mount({isInline: true});
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'Modal'),
    ).toHaveLength(0);
    expect(surface(tree).props.role).toBe('group');
    const closed = mount({isInline: true, isOpen: false});
    expect(closed.tree.toJSON()).toBeNull();
  });

  it('isInline: never wider than its parent, so its words wrap there; the surface keeps the dialog’s max width', () => {
    const {tree} = mount(
      {isInline: true},
      <Text testID="words">
        Are you sure you want to proceed? This action can be undone later from
        settings.
      </Text>,
    );
    // The frame (the base target) stretches across its parent and is capped at the parent's width (rounds 1–2).
    const frame = flattenedStyle(surface(tree));
    expect(frame).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: '100%',
      minWidth: 0,
      flexShrink: 1,
    });
    expect(frame.width).toBeUndefined();
    // The painted surface sits inside the frame: it fills the frame up to core's default width and may shrink.
    const painted = surface(tree).findAll(
      node =>
        node !== surface(tree) &&
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor === light.backgroundSurface,
    );
    expect(painted.length).toBeGreaterThan(0);
    const paint = flattenedStyle(painted[0]!);
    expect(paint).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: DIALOG_MAX_WIDTH,
      minWidth: 0,
      backgroundColor: light.backgroundSurface,
    });
    // core `inlineWrapper`: shadow.high and no border (web parity).
    expect(paint.boxShadow).toEqual(neutralTheme.light.shadow.high);
    expect(paint.borderWidth).toBeUndefined();
    expect(paint.width).toBeUndefined();
    // No box between the frame and the words holds a fixed width, and the words are not limited to a line count.
    let node: ReactTestInstance | null = findByTestID(tree.root, 'words');
    while (node !== null && node !== surface(tree)) {
      if (typeof node.type === 'string') {
        expect(typeof flattenedStyle(node).width === 'number').toBe(false);
      }
      node = node.parent;
    }
    expect(
      findByTestID(tree.root, 'words').props.numberOfLines,
    ).toBeUndefined();
  });

  it('isInline: the body scrolls and bounces only when its content overflows, so a page swipe on it passes through', () => {
    const {tree} = mount({isInline: true});
    const body = () =>
      tree.root.find(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onContentSizeChange === 'function',
      );
    // Before both sizes are measured nothing is captured; no vertical bounce at any time.
    expect(body().props).toMatchObject({
      scrollEnabled: false,
      alwaysBounceVertical: false,
    });
    act(() =>
      body().props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 120}},
      }),
    );
    act(() => body().props.onContentSizeChange(300, 120));
    expect(body().props.scrollEnabled).toBe(false);
    act(() => body().props.onContentSizeChange(300, 400));
    expect(body().props).toMatchObject({
      scrollEnabled: true,
      alwaysBounceVertical: false,
    });
    act(() => body().props.onContentSizeChange(300, 90));
    expect(body().props.scrollEnabled).toBe(false);
    // A modal dialog owns its window and keeps the plain ScrollView.
    const modalBody = mount({}).tree.root.find(
      node =>
        (node.type as unknown) === 'ScrollView' ||
        (typeof node.type !== 'string' &&
          'contentContainerStyle' in node.props),
    );
    expect(modalBody.props.scrollEnabled).toBeUndefined();
    expect(modalBody.props.onContentSizeChange).toBeUndefined();
  });

  it('content starts with body text defaults and leaves the owner’s slot size and position behind', () => {
    let seen: {color?: unknown; size?: string; position?: unknown} = {};
    function Probe() {
      seen = {
        color: useSurroundingText().color,
        size: useSlotSize(undefined, 'md'),
        position: usePosition(),
      };
      return null;
    }
    renderWithTheme(
      <PositionContext.Provider value={{index: 1, count: 3}}>
        <SlotSizeContext.Provider value="lg">
          <Dialog isOpen isInline onOpenChange={() => undefined}>
            <Probe />
          </Dialog>
        </SlotSizeContext.Provider>
      </PositionContext.Provider>,
    );
    expect(seen).toEqual({
      color: light.textPrimary,
      size: 'md',
      position: null,
    });
  });

  it('base props on the container: id → testID + nativeID; isHidden hides it', () => {
    const {tree} = mount({isHidden: true});
    expect(surface(tree).props.nativeID).toBe('d');
    expect(flattenedStyle(surface(tree)).display).toBe('none');
    expect(accessibilityOf(surface(tree))).toBeTruthy();
    expect(surface(tree).props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing on open or close', () => {
    const {tree} = mount({isOpen: false});
    act(() =>
      tree.update(
        themedElement(
          <Dialog id="d" isOpen onOpenChange={() => undefined}>
            <Text>Body</Text>
          </Dialog>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    // maxWidth is core's default width (400), the same under every theme by design (DECISIONS A4).
    expectTwoThemes(
      <Dialog id="d" isOpen onOpenChange={() => undefined}>
        <Text>Body</Text>
      </Dialog>,
      root => [findByTestID(root, 'd'), findByTestID(root, 'd-modal-scrim')],
      {allowEqual: ['maxWidth', 'maxHeight']},
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(
        <Dialog id="d" isOpen onOpenChange={() => undefined}>
          <Text>Body</Text>
        </Dialog>,
      );
    });
    expect(findByTestID(bare.root, 'd')).toBeTruthy();
  });
});
