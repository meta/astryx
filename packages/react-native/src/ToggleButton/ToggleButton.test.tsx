// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ToggleButton. These tests check what the view tree sets (fills, words, icons, press semantics, accessibility
 * properties), not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {selectingPlatform} from '../../test/platform';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  glyphScene,
  iconGlyphs,
  press,
  queryByTestID,
} from '../../test/tree';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {targetAuditRegistry} from '../internal/a11y';
import {SlotSizeContext} from '../internal/size';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ToggleButton} from './ToggleButton';
import {TOGGLE_BUTTON_CONTRACT} from './ToggleButton.contract';
import {examples} from './ToggleButton.examples';
import {resetAccessibleNameWarnings} from '../internal/accessibleNameOverride';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 't'), a: a as Astryx};
}

/** The toggle's icon glyphs (the platform vector view's host instances). */
const images = (root: ReactTestInstance) => iconGlyphs(root);

describe('ToggleButton', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract defaults; pressedChangeAction is web-only (it returns a promise)', () => {
    const core = TOGGLE_BUTTON_CONTRACT.core;
    expect([
      core.size?.default,
      core.elevation?.default,
      core.isDisabled?.default,
      core.isLoading?.default,
      core.isIconOnly?.default,
    ]).toEqual(['md', 'none', false, false, false]);
    expect(TOGGLE_BUTTON_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['pressedChangeAction', 'data-testid']),
    );
    const {root, a} = render(<ToggleButton id="t" label="Mute" />);
    expect(flattenedStyle(root)).toMatchObject({
      backgroundColor: 'transparent',
      minHeight: a.scaled(a.tokens.size.elementMd),
    });
    expect(findByText(root, 'Mute')).toBeTruthy();
  });

  it('press reports the next state; the caller controls isPressed', () => {
    const onPressedChange = jest.fn();
    const {root} = render(
      <ToggleButton id="t" label="Mute" onPressedChange={onPressedChange} />,
    );
    press(root);
    expect(onPressedChange).toHaveBeenLastCalledWith(true);
    const pressed = render(
      <ToggleButton
        id="t"
        label="Mute"
        isPressed
        onPressedChange={onPressedChange}
      />,
    );
    press(pressed.root);
    expect(onPressedChange).toHaveBeenLastCalledWith(false);
  });

  it('pressed: the pressed overlay fill (core `color-overlay-pressed`), semibold words and the pressed icon', () => {
    const {root, a} = render(
      <ToggleButton
        id="t"
        label="Done"
        icon="check"
        pressedIcon="checkDouble"
        isPressed>
        Done
      </ToggleButton>,
    );
    expect(flattenedStyle(root).backgroundColor).toBe(
      a.tokens.color.overlayPressed,
    );
    expect(flattenedStyle(findByText(root, 'Done')).fontWeight).toBe(
      String(a.tokens.font.weight.semibold),
    );
    const unpressedIcon = iconGlyphs(
      render(
        <ToggleButton
          id="t"
          label="Done"
          icon="check"
          pressedIcon="checkDouble">
          Done
        </ToggleButton>,
      ).root,
    )[0]!;
    expect(
      glyphScene(iconGlyphs(root)[0]!).shapes.map(shape => shape.path),
    ).not.toEqual(glyphScene(unpressedIcon).shapes.map(shape => shape.path));
    // Without a pressed icon the icon stays.
    expect(
      glyphScene(
        iconGlyphs(
          render(
            <ToggleButton id="t" label="Done" icon="check" isPressed>
              Done
            </ToggleButton>,
          ).root,
        )[0]!,
      ).shapes.map(shape => shape.path),
    ).toEqual(glyphScene(unpressedIcon).shapes.map(shape => shape.path));
  });

  it('icon-only: an icon and no words (or isIconOnly) is square, named by label, with label as tooltip', () => {
    const {root, a} = render(
      <ToggleButton id="t" label="Favorite" icon="check" />,
    );
    expect(
      root.findAll(node => (node.type as unknown) === 'Text', {deep: true}),
    ).toHaveLength(0);
    expect(flattenedStyle(root)).toMatchObject({
      minWidth: a.scaled(a.tokens.size.elementMd),
      paddingHorizontal: 0,
    });
    expectAccessible(root, {label: 'Favorite'});
    expect(root.props.accessibilityHint).toBeUndefined();
    expect(images(root)).toHaveLength(1);
    const forced = render(
      <ToggleButton
        id="t"
        label="Favorite"
        icon="check"
        isIconOnly
        tooltip="Add to favorites">
        Favorite
      </ToggleButton>,
    );
    expect(
      forced.root.findAll(node => (node.type as unknown) === 'Text', {
        deep: true,
      }),
    ).toHaveLength(0);
    expectAccessible(forced.root, {hint: 'Add to favorites'});
  });

  it('disabled and loading block presses; disabled is drawn by colour, loading shows the ring and announces once', () => {
    const onPressedChange = jest.fn();
    const disabled = render(
      <ToggleButton
        id="t"
        label="Mute"
        isPressed
        isDisabled
        onPressedChange={onPressedChange}
      />,
    );
    press(disabled.root);
    expect(onPressedChange).not.toHaveBeenCalled();
    expect(flattenedStyle(disabled.root)).toMatchObject({
      backgroundColor: disabled.a.tokens.color.backgroundMuted,
    });
    expect(flattenedStyle(findByText(disabled.root, 'Mute')).color).toBe(
      disabled.a.tokens.color.textDisabled,
    );
    expect(flattenedStyle(disabled.root).opacity).toBeUndefined();
    const tree = renderWithTheme(
      <ToggleButton id="t" label="Mute" onPressedChange={onPressedChange} />,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(
          <ToggleButton
            id="t"
            label="Mute"
            isLoading
            onPressedChange={onPressedChange}
          />,
        ),
      ),
    );
    press(findByTestID(tree.root, 't'));
    expect(onPressedChange).not.toHaveBeenCalled();
    expect(fakeAccessibilityInfo.announcements).toEqual(['loading']);
    expectAccessible(findByTestID(tree.root, 't'), {state: {busy: true}});
  });

  it('size: explicit wins, then the slot size, then md', () => {
    const {a} = render(<ToggleButton id="t" label="x" />);
    expect(
      flattenedStyle(render(<ToggleButton id="t" label="x" size="lg" />).root)
        .minHeight,
    ).toBe(a.scaled(a.tokens.size.elementLg));
    const slotted = render(
      <SlotSizeContext.Provider value="sm">
        <ToggleButton id="t" label="x" />
      </SlotSizeContext.Provider>,
    );
    expect(flattenedStyle(slotted.root).minHeight).toBe(
      a.scaled(a.tokens.size.elementSm),
    );
  });

  it('elevation draws a shadow unless a ButtonGroup owns it', () => {
    const {root, a} = render(<ToggleButton id="t" label="x" elevation="low" />);
    expect(flattenedStyle(root).boxShadow).toEqual(a.tokens.shadow.low);
    const grouped = render(
      <ButtonGroup label="g">
        <ToggleButton id="t" label="x" elevation="low" />
      </ButtonGroup>,
    );
    expect(flattenedStyle(grouped.root).boxShadow).toBeUndefined();
  });

  it('in a ButtonGroup: disabled with the group and shared corners squared', () => {
    const onPressedChange = jest.fn();
    const {tree} = render(
      <ButtonGroup label="Formatting" isDisabled>
        <ToggleButton id="t" label="Bold" onPressedChange={onPressedChange} />
        <ToggleButton id="u" label="Italic" />
      </ButtonGroup>,
    );
    press(findByTestID(tree.root, 't'));
    expect(onPressedChange).not.toHaveBeenCalled();
    expectAccessible(findByTestID(tree.root, 't'), {state: {disabled: true}});
    expect(flattenedStyle(findByTestID(tree.root, 't'))).toMatchObject({
      borderTopEndRadius: 0,
      borderBottomEndRadius: 0,
    });
    expect(flattenedStyle(findByTestID(tree.root, 'u'))).toMatchObject({
      borderTopStartRadius: 0,
      borderBottomStartRadius: 0,
    });
  });

  it('tooltip hint and audit registration', () => {
    const before = targetAuditRegistry.size();
    const {tree, root} = render(
      <ToggleButton id="t" label="Mute" tooltip="Mute the call" />,
    );
    expectAccessible(root, {hint: 'Mute the call'});
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the Pressable; isHidden hides it', () => {
    expect(render(<ToggleButton id="t" label="x" />).root.props.nativeID).toBe(
      't',
    );
    const hidden = render(<ToggleButton id="t" label="x" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one togglebutton element named by label with checked state; the icon is decorative', () => {
    const {tree, root} = render(
      <ToggleButton id="t" label="Mute" icon="microphone" isPressed>
        Mute
      </ToggleButton>,
    );
    expectAccessible(root, {
      role: 'togglebutton',
      label: 'Mute',
      state: {checked: true, disabled: false, busy: false},
    });
    expect(images(root)[0]!.props.accessibilityElementsHidden).toBe(true);
    expectSingleFocusable(tree.root);
    expectAccessible(render(<ToggleButton id="t" label="Mute" />).root, {
      state: {checked: false},
    });
  });

  it('iOS: role togglebutton with checked (button trait, "checked/unchecked" value); no value words of its own', () => {
    selectingPlatform('ios', () => {
      const pressed = render(
        <ToggleButton id="t" label="Mute" isPressed />,
      ).root;
      expectAccessible(pressed, {
        role: 'togglebutton',
        label: 'Mute',
        state: {checked: true},
      });
      expect(pressed.props.accessibilityState.selected).toBeUndefined();
      expect(pressed.props.accessibilityValue?.text).toBeUndefined();
    });
  });

  it('Android: never togglebutton (a widget TalkBack calls a switch): a button with selected, "not selected" in the value while unpressed, empty while pressed', () => {
    selectingPlatform('android', () => {
      const pressed = render(
        <ToggleButton id="t" label="Mute" isPressed />,
      ).root;
      expectAccessible(pressed, {
        role: 'button',
        label: 'Mute',
        state: {selected: true, disabled: false, busy: false},
      });
      expect(pressed.props.accessibilityState.checked).toBeUndefined();
      expect(pressed.props.accessibilityValue?.text).toBe('');
      const unpressed = render(<ToggleButton id="t" label="Mute" />).root;
      expectAccessible(unpressed, {
        role: 'button',
        label: 'Mute',
        state: {selected: false},
        value: {text: 'not selected'},
      });
      expect(unpressed.props.accessibilityState.checked).toBeUndefined();
      const disabled = render(
        <ToggleButton id="t" label="Mute" isDisabled />,
      ).root;
      expectAccessible(disabled, {
        role: 'button',
        state: {selected: false, disabled: true},
      });
    });
  });

  it('the unpressed words come from the strings catalog', () => {
    selectingPlatform('android', () => {
      const tree = renderWithTheme(<ToggleButton id="t" label="Mute" />, {
        strings: {notSelected: 'off'},
      });
      expectAccessible(findByTestID(tree.root, 't'), {value: {text: 'off'}});
      act(() => tree.unmount());
    });
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<ToggleButton id="t" label="Mute" isPressed />, root => [
      findByTestID(root, 't'),
      findByText(root, 'Mute'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<ToggleButton id="t" label="x" />);
    });
    expect(queryByTestID(tree!.root, 't')).not.toBeNull();
  });
});

describe('accessibilityLabel and accessibilityHint (React Native names)', () => {
  beforeEach(() => resetAccessibleNameWarnings());
  afterEach(() => jest.restoreAllMocks());

  it('replace the spoken name and the tooltip hint; a name without the visible words warns in development', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    const tree = renderWithTheme(
      <ToggleButton
        id="t"
        label="Bold"
        accessibilityLabel="Bold text"
        accessibilityHint="Applies to the selection"
        isPressed={false}
        onPressedChange={() => undefined}>
        Bold
      </ToggleButton>,
    );
    const control = findByTestID(tree.root, 't');
    expect(control.props.accessibilityLabel).toBe('Bold text');
    expect(control.props.accessibilityHint).toBe('Applies to the selection');
    expect(warn).not.toHaveBeenCalled();
    renderWithTheme(
      <ToggleButton
        id="u"
        label="Bold"
        accessibilityLabel="Heavier"
        isPressed={false}
        onPressedChange={() => undefined}>
        Bold
      </ToggleButton>,
    );
    expect(warn).toHaveBeenCalledTimes(1);
    // An icon-only toggle shows no words: any name is fine.
    renderWithTheme(
      <ToggleButton
        id="v"
        label="Like"
        icon="heart"
        accessibilityLabel="Favourite"
        isPressed={false}
        onPressedChange={() => undefined}
      />,
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
