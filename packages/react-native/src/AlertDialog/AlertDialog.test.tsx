// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * AlertDialog. These tests check what the view tree sets (Modal props, layout, accessibility properties, callbacks),
 * not what VoiceOver or TalkBack read, what a device draws, or how the system Modal moves focus.
 */
import React from 'react';
import {useWindowDimensions} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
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
import {DIALOG_MAX_WIDTH} from '../Dialog/Dialog.styles';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {AlertDialog, type AlertDialogClassicProps} from './AlertDialog';
import {ALERT_DIALOG_CONTRACT} from './AlertDialog.contract';
import {examples} from './AlertDialog.examples';

jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: jest.fn(() => ({width: 390, height: 844, scale: 3, fontScale: 1})),
}));
const windowMock = useWindowDimensions as unknown as jest.Mock;

const light = neutralTheme.light.color;
const REQUIRED = {
  title: 'Delete item?',
  description: 'Gone for good.',
  actionLabel: 'Delete',
};

function mount(props: Partial<AlertDialogClassicProps> = {}): {
  tree: ReactTestRenderer;
  onOpenChange: jest.Mock;
  onAction: jest.Mock;
} {
  const onOpenChange = jest.fn();
  const onAction = jest.fn();
  const tree = renderWithTheme(
    <AlertDialog
      id="a"
      isOpen
      onOpenChange={onOpenChange}
      onAction={onAction}
      {...REQUIRED}
      {...props}
    />,
  );
  return {tree, onOpenChange, onAction};
}
// The views focus events were sent for, by testID (a host node mock, or a mocked composite view's own props).
const focusedIDs = () =>
  (
    fakeAccessibilityInfo.focused as Array<{
      testID?: string;
      props?: {testID?: string};
    }>
  ).map(view => view.testID ?? view.props?.testID);
const modal = (tree: ReactTestRenderer) =>
  tree.root.find(node => (node.type as unknown) === 'Modal');
const order = (tree: ReactTestRenderer) =>
  tree.root
    .findAll(
      node =>
        typeof node.type === 'string' &&
        ['a-cancel', 'a-action'].includes(node.props.testID),
    )
    .map(node => node.props.testID);

describe('AlertDialog', () => {
  beforeEach(() =>
    windowMock.mockReturnValue({
      width: 390,
      height: 844,
      scale: 3,
      fontScale: 1,
    }),
  );

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: Cancel and destructive by default; overrides declared (A5); width web-only', () => {
    const core = ALERT_DIALOG_CONTRACT.core;
    expect([
      core.cancelLabel?.default,
      core.actionVariant?.default,
      core.isInline?.default,
    ]).toEqual(['Cancel', 'destructive', false]);
    expect(core.actionVariant?.values).toEqual([
      'primary',
      'secondary',
      'ghost',
      'destructive',
    ]);
    expect(ALERT_DIALOG_CONTRACT.typeOverrides).toEqual([
      'onOpenChange',
      'onAction',
      'actionVariant',
    ]);
    expect(ALERT_DIALOG_CONTRACT.webOnly).toEqual(['width']);
  });

  it('open: a Modal with an alertdialog surface, title as a header, description, both actions', () => {
    const {tree} = mount();
    expect(modal(tree).props).toMatchObject({
      visible: true,
      transparent: true,
      animationType: 'fade',
    });
    expect(findByTestID(tree.root, 'a').props).toMatchObject({
      role: 'alertdialog',
      accessibilityViewIsModal: true,
    });
    expectAccessible(findByText(tree.root, 'Delete item?'), {role: 'header'});
    expect(flattenedStyle(findByText(tree.root, 'Gone for good.')).color).toBe(
      light.textSecondary,
    );
    expectAccessible(findByTestID(tree.root, 'a-cancel'), {
      role: 'button',
      label: 'Cancel',
    });
    expectAccessible(findByTestID(tree.root, 'a-action'), {
      role: 'button',
      label: 'Delete',
    });
  });

  it('the action calls onAction only (no auto-close); Cancel calls onOpenChange(false)', () => {
    const {tree, onOpenChange, onAction} = mount();
    press(findByTestID(tree.root, 'a-action'));
    expect(onAction).toHaveBeenCalledTimes(1);
    expect(onOpenChange).not.toHaveBeenCalled();
    press(findByTestID(tree.root, 'a-cancel'));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('dismissal: never by the scrim; Android back and the escape gesture cancel', () => {
    const {tree, onOpenChange} = mount();
    act(() =>
      findByTestID(tree.root, 'a-modal-scrim').props.onResponderRelease(),
    );
    expect(onOpenChange).not.toHaveBeenCalled();
    act(() => modal(tree).props.onRequestClose());
    act(() => findByTestID(tree.root, 'a-modal').props.onAccessibilityEscape());
    expect(onOpenChange.mock.calls).toEqual([[false], [false]]);
  });

  it('layout: at 640 dp and below the action sits above Cancel, both filling; wider, a row [Cancel, action]', () => {
    const narrow = mount();
    expect(order(narrow.tree)).toEqual(['a-action', 'a-cancel']);
    expect(
      flattenedStyle(findByTestID(narrow.tree.root, 'a-action')).alignSelf,
    ).toBe('stretch');
    windowMock.mockReturnValue({
      width: 800,
      height: 600,
      scale: 2,
      fontScale: 1,
    });
    const wide = mount();
    expect(order(wide.tree)).toEqual(['a-cancel', 'a-action']);
  });

  it('isActionLoading: the action is busy; actionVariant reaches the action button', () => {
    const {tree} = mount({isActionLoading: true, actionVariant: 'primary'});
    expectAccessible(findByTestID(tree.root, 'a-action'), {
      state: {busy: true},
    });
    expect(
      flattenedStyle(findByTestID(tree.root, 'a-action')).backgroundColor,
    ).toBe(light.accent);
  });

  it('Cancel takes initial screen-reader focus when the modal opens (a focus event for its view); not inline', async () => {
    const nodeMock = {
      createNodeMock: (element: React.ReactElement<{testID?: string}>) => ({
        testID: element.props.testID,
      }),
    };
    const props = {onOpenChange: () => {}, onAction: () => {}, ...REQUIRED};
    // Earlier tests leave open dialogs mounted; drop their pending focus tasks so only this tree's count.
    jest.clearAllTimers();
    let tree!: ReactTestRenderer;
    await act(async () => {
      tree = renderer.create(
        themedElement(<AlertDialog id="a" isOpen={false} {...props} />),
        nodeMock,
      );
    });
    expect(focusedIDs()).toEqual([]);
    await act(async () => {
      tree.update(themedElement(<AlertDialog id="a" isOpen {...props} />));
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(focusedIDs()).toEqual(['a-cancel']);
    act(() => tree.unmount());
    fakeAccessibilityInfo.focused.length = 0;
    await act(async () => {
      tree = renderer.create(
        themedElement(<AlertDialog id="a" isOpen isInline {...props} />),
        nodeMock,
      );
    });
    act(() => {
      jest.runOnlyPendingTimers();
    });
    expect(focusedIDs()).toEqual([]);
    act(() => tree.unmount());
  });

  it('cancelLabel replaces the default words', () => {
    const {tree} = mount({cancelLabel: 'Keep item'});
    expectAccessible(findByTestID(tree.root, 'a-cancel'), {label: 'Keep item'});
  });

  it('isInline: in place, role group, no Modal; nothing when closed', () => {
    const {tree} = mount({isInline: true});
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'Modal'),
    ).toHaveLength(0);
    expect(findByTestID(tree.root, 'a').props.role).toBe('group');
    // Dialog's inline frame: never wider than its parent; the painted surface inside keeps the dialog's max width.
    expect(flattenedStyle(findByTestID(tree.root, 'a'))).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: '100%',
      minWidth: 0,
      flexShrink: 1,
    });
    const painted = findByTestID(tree.root, 'a').findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor ===
          neutralTheme.light.color.backgroundSurface,
    );
    expect(flattenedStyle(painted[0]!)).toMatchObject({
      alignSelf: 'stretch',
      maxWidth: DIALOG_MAX_WIDTH,
      minWidth: 0,
    });
    // Inline in a page, its body scrolls only when the content overflows (Dialog's rule); it never bounces.
    const body = tree.root.find(
      node =>
        typeof node.type !== 'string' &&
        typeof node.props.onContentSizeChange === 'function',
    );
    expect(body.props).toMatchObject({
      scrollEnabled: false,
      alwaysBounceVertical: false,
    });
    act(() =>
      body.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 300, height: 100}},
      }),
    );
    act(() => body.props.onContentSizeChange(300, 260));
    expect(
      tree.root.find(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onContentSizeChange === 'function',
      ).props.scrollEnabled,
    ).toBe(true);
    expect(mount({isInline: true, isOpen: false}).tree.toJSON()).toBeNull();
    expect(queryByTestID(mount({isOpen: false}).tree.root, 'a')).toBeNull();
  });

  it('base props on the container; announces nothing', () => {
    const {tree} = mount({isHidden: true});
    expect(findByTestID(tree.root, 'a').props.nativeID).toBe('a');
    expect(flattenedStyle(findByTestID(tree.root, 'a')).display).toBe('none');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(
      <AlertDialog
        id="a"
        isOpen
        onOpenChange={() => undefined}
        onAction={() => undefined}
        {...REQUIRED}
      />,
      root => [findByTestID(root, 'a'), findByText(root, 'Gone for good.')],
      {allowEqual: ['maxWidth', 'maxHeight']},
    );
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(
        <AlertDialog
          id="a"
          isOpen
          onOpenChange={() => undefined}
          onAction={() => undefined}
          {...REQUIRED}
        />,
      );
    });
    expect(findByTestID(bare.root, 'a')).toBeTruthy();
  });
});
