// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * IconButton. These tests check what the view tree sets (styles, props, accessibility properties, callbacks), not
 * what VoiceOver or TalkBack read, what a device draws or how large the touch target measures on a device. The
 * shared press engine is covered in depth by Button.test.tsx.
 */
import React from 'react';
import {Linking} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {finger, pressHostOf} from '../../test/responder';
import {findByTestID, isIconGlyph, press, queryByTestID} from '../../test/tree';
import {Icon} from '../Icon/Icon';
import {isPressControlled} from '../platform/pressController';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {SlotSizeContext} from '../internal/size';
import {EN_US_STRINGS} from '../i18n/strings';
import {HStack} from '../HStack/HStack';
import {Toolbar} from '../Toolbar/Toolbar';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {IconButton, type IconButtonProps} from './IconButton';
import {
  ICON_BUTTON_XL_GLYPH_DP,
  ICON_BUTTON_XL_SCALE,
} from './IconButton.styles';
import {ICON_BUTTON_CONTRACT} from './IconButton.contract';
import {examples} from './IconButton.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderIconButton(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const root = findByTestID(tree.root, 'ib');
  return {tree, root, style: flattenedStyle(root), a: a as Astryx};
}

const images = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node), {deep: true});
const iconButton = (props: Partial<IconButtonProps> = {}) => (
  <IconButton id="ib" label="Close" icon="close" {...props} />
);

describe('IconButton', () => {
  it('renders every example and state under both modes and themes', () => {
    // default (6), toolbar, variants-and-sizes, floating, toggle (3), custom glyph, transport (2), link, engagement counts (2).
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: a secondary md square with the icon and no visible words', () => {
    expect(ICON_BUTTON_CONTRACT.core.variant?.default).toBe('secondary');
    const {tree, root, style, a} = renderIconButton(iconButton());
    const side = a.scaled(a.tokens.size.elementMd);
    expect(style).toMatchObject({
      minWidth: side,
      minHeight: side,
      paddingHorizontal: 0,
      backgroundColor: a.tokens.color.neutral,
    });
    expect(images(root)).toHaveLength(1);
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'Text', {
        deep: true,
      }),
    ).toHaveLength(0);
  });

  it('contract: size sets the square and the icon slot (sm/md → sm, lg → md); an owner slot size applies', () => {
    const {a} = renderIconButton(iconButton());
    for (const size of ['sm', 'md', 'lg'] as const) {
      const key = `element${size[0]!.toUpperCase()}${size[1]}` as 'elementSm';
      const rendered = renderIconButton(iconButton({size}));
      expect(rendered.style.minWidth).toBe(a.scaled(a.tokens.size[key]));
      expect(flattenedStyle(images(rendered.root)[0]!).width).toBe(
        size === 'lg' ? ICON_SIZE_DP.md : ICON_SIZE_DP.sm,
      );
    }
    expect(
      renderIconButton(
        <SlotSizeContext.Provider value="sm">
          {iconButton()}
        </SlotSizeContext.Provider>,
      ).style.minWidth,
    ).toBe(a.scaled(a.tokens.size.elementSm));
  });

  it('press, disabled, loading, interruptible, href', () => {
    for (const [props, calls] of [
      [{}, 1],
      [{isDisabled: true}, 0],
      [{isLoading: true}, 0],
      [{isLoading: true, isInterruptible: true}, 1],
    ] as const) {
      const onClick = jest.fn();
      press(renderIconButton(iconButton({...props, onClick})).root);
      expect(onClick).toHaveBeenCalledTimes(calls);
    }
    const openURL = jest.fn();
    const link = renderIconButton(
      <LinkContext.Provider value={{openURL}}>
        {iconButton({href: 'https://example.com'})}
      </LinkContext.Provider>,
    );
    expectAccessible(link.root, {role: 'link'});
    press(link.root);
    expect(openURL).toHaveBeenCalledWith('https://example.com');
  });

  it('href safety: a script href never reaches any opener, with or without a LinkProvider; the button is no link', () => {
    const scriptURL = ['javascript', 'alert(1)'].join(':');
    const openURL = jest.fn();
    const provided = renderIconButton(
      <LinkContext.Provider value={{openURL}}>
        {iconButton({href: scriptURL})}
      </LinkContext.Provider>,
    );
    expectAccessible(provided.root, {role: 'button'});
    press(provided.root);
    expect(openURL).not.toHaveBeenCalled();
    const linking = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    press(renderIconButton(iconButton({href: scriptURL})).root);
    expect(linking).not.toHaveBeenCalled();
    linking.mockRestore();
  });

  it("loading: the ring takes the icon's place; busy; announced once after mount", () => {
    const loading = renderIconButton(iconButton({isLoading: true}));
    expect(images(loading.root)).toHaveLength(0);
    expectAccessible(loading.root, {state: {busy: true}});
    const tree = renderWithTheme(iconButton());
    act(() => tree.update(themedElement(iconButton({isLoading: true}))));
    expect(fakeAccessibilityInfo.announcements).toEqual([
      EN_US_STRINGS.loading,
    ]);
  });

  it('width: square by default; fill takes the row', () => {
    expect(
      renderIconButton(<HStack>{iconButton({width: 'fill'})}</HStack>).style,
    ).toMatchObject({flexGrow: 1});
    expect(
      renderIconButton(<HStack>{iconButton()}</HStack>).style.flexGrow,
    ).toBeUndefined();
  });

  it('keeps its square in a row (HStack, Toolbar): the row placement never cancels the minimum width', () => {
    const alone = renderIconButton(iconButton());
    const side = alone.a.scaled(alone.a.tokens.size.elementMd);
    expect(alone.style.minWidth).toBe(side);
    expect(
      renderIconButton(<HStack>{iconButton()}</HStack>).style.minWidth,
    ).toBe(side);
    expect(
      renderIconButton(<Toolbar label="Actions" centerContent={iconButton()} />)
        .style.minWidth,
    ).toBe(side);
  });

  it('elevation draws the shadow tokens', () => {
    const {style, a} = renderIconButton(iconButton({elevation: 'high'}));
    expect(style.boxShadow).toEqual(a.tokens.shadow.high);
  });

  it('accessibility: one button named by its label; the icon is decorative; the tooltip is the hint unless it repeats the label', () => {
    const {tree, root} = renderIconButton(
      iconButton({tooltip: 'Close the panel'}),
    );
    expectAccessible(root, {
      role: 'button',
      label: 'Close',
      hint: 'Close the panel',
    });
    expect(focusableNodes(tree.root)).toEqual([root]);
    expect(images(root)[0]!.props.accessibilityElementsHidden).toBe(true);
    expect(
      renderIconButton(iconButton({tooltip: 'Close'})).root.props
        .accessibilityHint,
    ).toBeUndefined();
  });

  it('target: registers with the audit while mounted', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(iconButton());
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID; isHidden hides it', () => {
    expect(renderIconButton(iconButton()).root.props.nativeID).toBe('ib');
    const hidden = renderIconButton(iconButton({isHidden: true}));
    expect(hidden.style.display).toBe('none');
    expect(hidden.root.props.accessibilityElementsHidden).toBe(true);
  });

  describe('gap wave 3 (library additions)', () => {
    it('contract: size gains xl after core’s three; icon and pressedIcon take an element; the toggle props are listed as divergences', () => {
      expect(ICON_BUTTON_CONTRACT.core.size?.values).toEqual([
        'sm',
        'md',
        'lg',
        'xl',
      ]);
      expect(ICON_BUTTON_CONTRACT.divergesFromUpstream).toEqual(
        expect.arrayContaining([
          'icon',
          'size',
          'isPressed',
          'onPressedChange',
          'pressedIcon',
        ]),
      );
      expect(ICON_BUTTON_CONTRACT.core.pressedIcon?.kind).toBe('icon');
    });

    it('custom glyph: an element in the icon slot is drawn as given, at the slot size, and stays decorative', () => {
      const {root} = renderIconButton(
        iconButton({icon: <Icon icon="location" color="accent" />}),
      );
      const glyph = images(root)[0]!;
      expect(flattenedStyle(glyph).width).toBe(ICON_SIZE_DP.sm);
      expect(glyph.props.accessibilityElementsHidden).toBe(true);
      const sized = renderIconButton(
        iconButton({size: 'lg', icon: <Icon icon="location" size="lg" />}),
      );
      expect(flattenedStyle(images(sized.root)[0]!).width).toBe(
        ICON_SIZE_DP.lg,
      );
    });

    it('xl: a square elementLg × 4/3 holding a 32 dp glyph, both text-scaled; lg’s ink; never taken from an owner slot', () => {
      const {style, root, a} = renderIconButton(
        iconButton({size: 'xl', variant: 'ghost', icon: 'play'}),
      );
      expect(style.minWidth).toBe(
        a.scaled(Math.round(a.tokens.size.elementLg * ICON_BUTTON_XL_SCALE)),
      );
      expect(flattenedStyle(images(root)[0]!).width).toBe(
        a.scaled(ICON_BUTTON_XL_GLYPH_DP),
      );
      const large = renderWithTheme(iconButton({size: 'xl', icon: 'play'}), {
        textScale: 2,
      });
      expect(
        flattenedStyle(findByTestID(large.root, 'ib')).minWidth,
      ).toBeGreaterThan(style.minWidth as number);
    });

    it('toggle: isPressed makes a toggle button; the press calls onPressedChange with the next state, then onClick', () => {
      const calls: string[] = [];
      const {root} = renderIconButton(
        iconButton({
          label: 'Like',
          icon: 'heart',
          isPressed: false,
          onPressedChange: next => calls.push(`change:${next}`),
          onClick: () => calls.push('click'),
        }),
      );
      press(root);
      expect(calls).toEqual(['change:true', 'click']);
      const pressed = renderIconButton(
        iconButton({
          label: 'Like',
          icon: 'heart',
          isPressed: true,
          onPressedChange: next => calls.push(`change:${next}`),
        }),
      );
      press(pressed.root);
      expect(calls).toEqual(['change:true', 'click', 'change:false']);
      const state = pressed.root.props.accessibilityState;
      expect(state.checked === true || state.selected === true).toBe(true);
      expect(['togglebutton', 'button']).toContain(
        pressed.root.props.accessibilityRole,
      );
      // A plain IconButton is no toggle: neither checked nor selected.
      const plain =
        renderIconButton(iconButton()).root.props.accessibilityState;
      expect([plain.checked, plain.selected]).toEqual([undefined, undefined]);
    });

    it('toggle: a toggle is never a link, even with an href', () => {
      const openURL = jest.fn();
      const link = renderIconButton(
        <LinkContext.Provider value={{openURL}}>
          {iconButton({href: 'https://example.com', isPressed: false})}
        </LinkContext.Provider>,
      );
      expect(link.root.props.accessibilityRole).not.toBe('link');
      press(link.root);
      expect(openURL).not.toHaveBeenCalled();
    });

    it('toggle look: ToggleButton’s pressed fill on secondary and on a ghost toggle without a pressed icon; a ghost with a pressed icon keeps no fill and draws that icon', () => {
      const {a} = renderIconButton(iconButton());
      const fill = (props: Partial<IconButtonProps>) =>
        renderIconButton(iconButton(props)).style.backgroundColor;
      expect(fill({isPressed: true})).toBe(a.tokens.color.overlayPressed);
      expect(fill({isPressed: false})).toBe(a.tokens.color.neutral);
      expect(fill({variant: 'ghost', isPressed: true})).toBe(
        a.tokens.color.overlayPressed,
      );
      expect(
        fill({variant: 'ghost', isPressed: true, pressedIcon: 'check'}),
      ).toBe('transparent');
      expect(fill({variant: 'primary', isPressed: true})).toBe(
        a.tokens.color.accent,
      );
      expect(fill({isPressed: true, isDisabled: true})).toBe(
        a.tokens.color.backgroundMuted,
      );
      const pressedGlyph = renderIconButton(
        iconButton({
          variant: 'ghost',
          icon: 'heart',
          isPressed: true,
          pressedIcon: <Icon id="filled" icon="check" color="error" />,
        }),
      );
      expect(queryByTestID(pressedGlyph.root, 'filled')).not.toBeNull();
      const restingGlyph = renderIconButton(
        iconButton({
          variant: 'ghost',
          icon: 'heart',
          isPressed: false,
          pressedIcon: <Icon id="filled" icon="check" color="error" />,
        }),
      );
      expect(queryByTestID(restingGlyph.root, 'filled')).toBeNull();
    });

    it('press controller: a still tap toggles; travel past the slop does not; disabled never does', () => {
      jest.useFakeTimers();
      try {
        const onPressedChange = jest.fn();
        const tree = renderWithTheme(
          iconButton({
            label: 'Like',
            icon: 'heart',
            isPressed: false,
            onPressedChange,
          }),
        );
        const host = () => pressHostOf(findByTestID(tree.root, 'ib'));
        expect(isPressControlled(host().props.onTouchStart)).toBe(true);
        finger(host(), 10, 10).release();
        expect(onPressedChange).toHaveBeenCalledTimes(1);
        finger(host(), 10, 10).move(10, 60).release();
        expect(onPressedChange).toHaveBeenCalledTimes(1);
        const off = jest.fn();
        const disabled = renderWithTheme(
          <IconButton
            id="off"
            label="Like"
            icon="heart"
            isPressed={false}
            isDisabled
            onPressedChange={off}
          />,
        );
        act(() => press(pressHostOf(findByTestID(disabled.root, 'off'))));
        expect(off).not.toHaveBeenCalled();
      } finally {
        jest.clearAllTimers();
      }
    });
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(iconButton({variant: 'primary'}), root => [
      findByTestID(root, 'ib'),
      images(findByTestID(root, 'ib'))[0]!,
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(iconButton());
    });
    expect(queryByTestID(tree!.root, 'ib')).not.toBeNull();
  });

  describe('count (library addition, gap wave 4)', () => {
    const words = (root: ReactTestInstance) =>
      root
        .findAll(node => (node.type as unknown) === 'Text')
        .map(node => node.props.children);

    it('draws the formatted count beside the glyph, in the label type with tabular figures, inside one press target', () => {
      const {root, style, a} = renderIconButton(
        iconButton({
          label: 'Like',
          icon: 'heart',
          variant: 'ghost',
          count: 1234,
        }),
      );
      const host = pressHostOf(root);
      expect(words(host)).toEqual(['1,234']);
      const count = host.findAll(node => (node.type as unknown) === 'Text')[0]!;
      expect(flattenedStyle(count)).toMatchObject({
        fontSize: a.tokens.font.label.size,
        fontVariant: ['tabular-nums'],
      });
      // A pill as tall as the square, at least as wide.
      expect(style.minHeight).toBe(a.scaled(a.tokens.size.elementMd));
      expect(style.minWidth).toBe(a.scaled(a.tokens.size.elementMd));
      expect(style.paddingHorizontal).toBe(a.tokens.space.s1);
    });

    it('is read after the label as one element (“Like, 12”); countLabel replaces the drawn and spoken words', () => {
      const {root} = renderIconButton(
        iconButton({label: 'Like', icon: 'heart', count: 12}),
      );
      expectAccessible(pressHostOf(root), {role: 'button', label: 'Like, 12'});
      const compact = renderIconButton(
        iconButton({
          label: 'Repost',
          icon: 'repeat',
          count: 1250,
          countLabel: '1.2K',
        }),
      );
      expect(pressHostOf(compact.root).props.accessibilityLabel).toBe(
        'Repost, 1.2K',
      );
      expect(words(pressHostOf(compact.root))).toEqual(['1.2K']);
    });

    it('gap gap-art-iconbutton-a11y-hint: isCountVisible={false} keeps the count spoken but not drawn (the square stays); hint is the spoken result', () => {
      const {root, style, a} = renderIconButton(
        iconButton({
          label: 'Comments',
          icon: 'comment',
          count: 2,
          isCountVisible: false,
          hint: 'Opens the comments',
        }),
      );
      const host = pressHostOf(root);
      expect(words(host)).toEqual([]);
      expect(host.props.accessibilityLabel).toBe('Comments, 2');
      expect(host.props.accessibilityHint).toBe('Opens the comments');
      expect(style.paddingHorizontal).toBe(0);
      expect(style.minWidth).toBe(a.scaled(a.tokens.size.elementMd));
      // Without a hint, the tooltip still gives one when it says more than the label.
      const tooltip = renderIconButton(
        iconButton({
          label: 'Comments',
          icon: 'comment',
          tooltip: 'Show comments',
        }),
      );
      expect(pressHostOf(tooltip.root).props.accessibilityHint).toBe(
        'Show comments',
      );
    });

    it('zero or no count draws none and keeps the square', () => {
      for (const props of [{count: 0}, {}]) {
        const {root, style, a} = renderIconButton(
          iconButton({label: 'Share', icon: 'send', ...props}),
        );
        expect(words(pressHostOf(root))).toEqual([]);
        expect(pressHostOf(root).props.accessibilityLabel).toBe('Share');
        expect(style.paddingHorizontal).toBe(0);
        expect(style.minWidth).toBe(a.scaled(a.tokens.size.elementMd));
      }
    });

    it('a counted toggle keeps its toggle state and the press controller decides activation', () => {
      const onPressedChange = jest.fn();
      const {root} = renderIconButton(
        iconButton({
          label: 'Like',
          icon: 'heart',
          variant: 'ghost',
          count: 12,
          isPressed: false,
          onPressedChange,
        }),
      );
      const host = () => pressHostOf(findByTestID(root, 'ib'));
      expect(isPressControlled(host().props.onTouchStart)).toBe(true);
      finger(host(), 10, 10).move(40, 10).release();
      expect(onPressedChange).not.toHaveBeenCalled();
      finger(host(), 10, 10).release();
      expect(onPressedChange).toHaveBeenCalledWith(true);
      expect(host().props.accessibilityLabel).toBe('Like, 12');
    });
  });
});

describe('accessibilityLabel and accessibilityHint (React Native names)', () => {
  it('IconButton: replace the label as the spoken name and win over `hint`', () => {
    const tree = renderWithTheme(
      <IconButton
        id="i"
        label="Close"
        icon="close"
        hint="Closes"
        accessibilityLabel="Close the editor"
        accessibilityHint="Discards your draft"
      />,
    );
    const control = findByTestID(tree.root, 'i');
    expect(control.props.accessibilityLabel).toBe('Close the editor');
    expect(control.props.accessibilityHint).toBe('Discards your draft');
    expect(
      findByTestID(
        renderWithTheme(
          <IconButton id="j" label="Close" icon="close" hint="Closes" />,
        ).root,
        'j',
      ).props.accessibilityHint,
    ).toBe('Closes');
  });
});
