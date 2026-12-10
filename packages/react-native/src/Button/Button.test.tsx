// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Button. These tests check what the view tree sets (styles, props, accessibility properties, callbacks, announcements),
 * not what VoiceOver or TalkBack read, what a device draws or how large the touch target measures on a device.
 */
import React from 'react';
import {Dimensions, Linking, View} from 'react-native';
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
import {
  findByTestID,
  findByText,
  iconTint,
  isIconGlyph,
  press,
} from '../../test/tree';
import {ICON_SIZE_DP} from '../Icon/Icon.styles';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {SlotSizeContext} from '../internal/size';
import {EN_US_STRINGS} from '../i18n/strings';
import {HStack} from '../HStack/HStack';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {VStack} from '../VStack/VStack';
import {Button, type ButtonProps} from './Button';
import {BUTTON_CONTRACT} from './Button.contract';
import {examples} from './Button.examples';
import {ButtonElevationOwnerContext} from './internal/group';
import {resetAccessibleNameWarnings} from '../internal/accessibleNameOverride';
import {
  CompactLabelContext,
  cappedLabelStyle,
  wordFitTextScale,
} from './internal/labelLayout';
import {ButtonGroup} from '../ButtonGroup/ButtonGroup';
import {DockedBar} from '../DockedBar/DockedBar';
import {Toolbar} from '../Toolbar/Toolbar';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderButton(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  const root = findByTestID(tree.root, 'b');
  return {tree, root, style: flattenedStyle(root), a: a as Astryx};
}

// Built at run time so lint's no-script-url rule does not read a literal (as Link's tests do).
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');

const images = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node), {deep: true});
const progressRings = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      node.props.accessibilityRole === 'progressbar' &&
      typeof node.type === 'string',
    {deep: true},
  );
const button = (props: Partial<ButtonProps> = {}) => (
  <Button id="b" label="Save" {...props} />
);

describe('Button', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: secondary, md, flat by default — theme fill, label words, element height', () => {
    expect(BUTTON_CONTRACT.core.variant?.default).toBe('secondary');
    expect(BUTTON_CONTRACT.core.size?.default).toBe('md');
    const {tree, style, a} = renderButton(button());
    expect(style).toMatchObject({
      backgroundColor: a.tokens.color.neutral,
      minHeight: a.scaled(a.tokens.size.elementMd),
      borderRadius: a.tokens.radius.element,
    });
    expect(style.boxShadow).toBeUndefined();
    expect(style.opacity).toBeUndefined();
    const label = findByText(tree.root, 'Save');
    expect(flattenedStyle(label)).toMatchObject({
      color: a.tokens.color.textPrimary,
    });
    // The label wraps when the width is limited (UIKit and SwiftUI buttons do, at every text size), centred.
    expect(label.props.numberOfLines).toBeUndefined();
    expect(flattenedStyle(label).textAlign).toBe('center');
  });

  it('label lines: a long label wraps in a narrow column; a compact place (Toolbar, DockedBar, ButtonGroup) keeps one line', () => {
    const long = 'Open original document in a new window';
    const free = renderWithTheme(
      <View style={{width: 200}}>
        <Button id="free" label={long} />
      </View>,
    );
    expect(findByText(free.root, long).props.numberOfLines).toBeUndefined();
    for (const element of [
      <Toolbar
        key="t"
        label="Actions"
        startContent={<Button id="c" label={long} />}
      />,
      <DockedBar key="d" label="Player">
        <Button id="c" label={long} />
      </DockedBar>,
      <ButtonGroup key="g" label="Group">
        <Button id="c" label={long} />
        <Button id="c2" label="Two" />
      </ButtonGroup>,
    ]) {
      const tree = renderWithTheme(element);
      const label = findByText(tree.root, long);
      expect([
        element.key,
        label.props.numberOfLines,
        label.props.ellipsizeMode,
      ]).toEqual([element.key, 1, 'tail']);
    }
  });

  it('label lines: a compact place can cap how far the label grows with the text size (font scaling stays on)', () => {
    const style = {fontSize: 15, lineHeight: 20};
    expect(cappedLabelStyle(style, 1.5, 2)).toBeNull();
    expect(cappedLabelStyle(style, 2, 2)).toBeNull();
    expect(cappedLabelStyle(style, 3.1, undefined)).toBeNull();
    const capped = cappedLabelStyle(style, 3.1, 2)!;
    // React Native multiplies by the window's fontScale: the drawn size is the base × the cap.
    expect(capped.fontSize! * 3.1).toBeCloseTo(15 * 2);
    expect(capped.lineHeight! * 3.1).toBeCloseTo(20 * 2);
    // In a compact place with a cap under the window's text size, the label takes the capped type and no Dynamic Type ramp.
    const fontScale = Dimensions.get('window').fontScale;
    const tree = renderWithTheme(
      <CompactLabelContext.Provider value={{maxTextScale: fontScale / 2}}>
        <Button id="c" label="Cancel" />
      </CompactLabelContext.Provider>,
    );
    const label = findByText(tree.root, 'Cancel');
    expect(label.props.numberOfLines).toBe(1);
    expect(label.props.dynamicTypeRamp).toBeUndefined();
    const base = renderWithTheme(<Button id="b" label="Cancel" />);
    expect(flattenedStyle(label).fontSize).toBeCloseTo(
      (flattenedStyle(findByText(base.root, 'Cancel')).fontSize as number) / 2,
    );
  });

  it('label lines: a wrapping label the platform broke inside a word steps its type down until the word fits, never below the default size', () => {
    // AX5 ("Direction / s" in a 232 pt-wide button): the label shrinks a step per layout while a word breaks.
    expect(wordFitTextScale(3.1)).toBeCloseTo(2.79);
    expect(wordFitTextScale(1.05)).toBe(1);
    expect(wordFitTextScale(1)).toBeNull();
    const fontScale = Dimensions.get('window').fontScale;
    expect(fontScale).toBeGreaterThan(1); // React Native's Jest window: a large text size
    const tree = renderWithTheme(
      <Button id="d" label="Directions" variant="primary" />,
    );
    const words = () => findByText(tree.root, 'Directions');
    const base = flattenedStyle(words()).fontSize as number;
    const layout = (lines: string[]) =>
      act(() =>
        words().props.onTextLayout({
          nativeEvent: {
            lines: lines.map(text => ({text, x: 0, y: 0, width: 0, height: 0})),
          },
        }),
      );
    layout(['Directions']);
    expect(flattenedStyle(words()).fontSize).toBe(base);
    layout(['Direction', 's']);
    expect(
      (flattenedStyle(words()).fontSize as number) * fontScale,
    ).toBeCloseTo(base * fontScale * 0.9);
    expect(words().props.dynamicTypeRamp).toBeUndefined();
    for (let step = 0; step < 20; step += 1) layout(['Direction', 's']);
    expect(
      (flattenedStyle(words()).fontSize as number) * fontScale,
    ).toBeCloseTo(base); // the default size, no further
    // A compact place keeps its one truncated line: no word fit.
    const bar = renderWithTheme(
      <CompactLabelContext.Provider value={{}}>
        <Button id="c" label="Directions" />
      </CompactLabelContext.Provider>,
    );
    expect(
      findByText(bar.root, 'Directions').props.onTextLayout,
    ).toBeUndefined();
  });

  it('contract: each variant and the disabled colours (no opacity)', () => {
    const {a} = renderButton(button());
    const c = a.tokens.color;
    const expected = {
      primary: [c.accent, c.onAccent],
      secondary: [c.neutral, c.textPrimary],
      ghost: ['transparent', c.textPrimary],
      destructive: [c.errorMuted, c.onErrorMuted],
    } as const; // Neutral's theme component override (DECISIONS I13): destructive words in on-error-muted
    for (const [variant, [fill, words]] of Object.entries(expected)) {
      const rendered = renderButton(
        button({variant: variant as keyof typeof expected}),
      );
      expect(rendered.style.backgroundColor).toBe(fill);
      expect(flattenedStyle(findByText(rendered.tree.root, 'Save')).color).toBe(
        words,
      );
    }
    const disabled = renderButton(
      button({variant: 'primary', isDisabled: true}),
    );
    expect(disabled.style.backgroundColor).toBe(c.backgroundMuted);
    expect(disabled.style.opacity).toBeUndefined();
    expect(flattenedStyle(findByText(disabled.tree.root, 'Save')).color).toBe(
      c.textDisabled,
    );
  });

  it('web parity: core tokens with no theme override — solid destructive, medium label weight, one padding and gap', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Button id="d" label="Delete" variant="destructive" size="sm" />
        <Button id="l" label="Big" size="lg" />
        <Probe onValue={value => (a = value)} />
      </>,
      {theme: 'coreDefaults'},
    );
    const t = (a as Astryx).tokens;
    const destructive = flattenedStyle(findByTestID(tree.root, 'd'));
    expect(destructive).toMatchObject({
      backgroundColor: t.color.error,
      paddingHorizontal: t.space.s3,
      gap: t.space.s2,
    });
    expect(flattenedStyle(findByText(tree.root, 'Delete'))).toMatchObject({
      color: t.color.onError,
      fontWeight: String(t.font.weight.medium),
    });
    expect(flattenedStyle(findByTestID(tree.root, 'l'))).toMatchObject({
      paddingHorizontal: t.space.s3,
      gap: t.space.s2,
    });
  });

  it('contract: size — explicit wins, then the owner slot size, then md; the icon slot is sm (sm/md) or md (lg)', () => {
    const {a} = renderButton(button());
    for (const size of ['sm', 'md', 'lg'] as const) {
      const key = `element${size[0]!.toUpperCase()}${size[1]}` as 'elementSm';
      const rendered = renderButton(button({size, icon: 'check'}));
      expect(rendered.style.minHeight).toBe(a.scaled(a.tokens.size[key]));
      expect(flattenedStyle(images(rendered.root)[0]!).width).toBe(
        size === 'lg' ? ICON_SIZE_DP.md : ICON_SIZE_DP.sm,
      );
    }
    expect(
      renderButton(
        <SlotSizeContext.Provider value="lg">
          {button()}
        </SlotSizeContext.Provider>,
      ).style.minHeight,
    ).toBe(a.scaled(a.tokens.size.elementLg));
    expect(
      renderButton(
        <SlotSizeContext.Provider value="lg">
          {button({size: 'sm'})}
        </SlotSizeContext.Provider>,
      ).style.minHeight,
    ).toBe(a.scaled(a.tokens.size.elementSm));
  });

  it('contract: the icon leads, decorative, in the label colour', () => {
    const {root, a} = renderButton(
      button({variant: 'primary', icon: 'upload'}),
    );
    const [icon] = images(root);
    expect(iconTint(icon!)).toBe(wireColor(a.tokens.color.onAccent));
    expect(icon!.props.accessibilityElementsHidden).toBe(true);
  });

  it('press: calls onClick; a disabled or loading button swallows the press; interruptible loading does not', () => {
    for (const [props, calls] of [
      [{}, 1],
      [{isDisabled: true}, 0],
      [{isLoading: true}, 0],
      [{isLoading: true, isInterruptible: true}, 1],
    ] as const) {
      const onClick = jest.fn();
      press(renderButton(button({...props, onClick})).root);
      expect(onClick).toHaveBeenCalledTimes(calls);
    }
  });

  it('href: announced as a link, presses onClick then opens through the app opener; a disabled link stays a button', () => {
    const openURL = jest.fn();
    const onClick = jest.fn(() => expect(openURL).not.toHaveBeenCalled());
    const {root} = renderButton(
      <LinkContext.Provider value={{openURL}}>
        {button({href: 'https://example.com', onClick})}
      </LinkContext.Provider>,
    );
    expectAccessible(root, {role: 'link'});
    press(root);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(openURL).toHaveBeenCalledWith('https://example.com');
    const disabledOpen = jest.fn();
    const disabled = renderButton(
      <LinkContext.Provider value={{openURL: disabledOpen}}>
        {button({href: 'https://example.com', isDisabled: true})}
      </LinkContext.Provider>,
    );
    expectAccessible(disabled.root, {role: 'button', state: {disabled: true}});
    press(disabled.root);
    expect(disabledOpen).not.toHaveBeenCalled();
  });

  it('href safety: a script href never reaches any opener, with or without a LinkProvider; the button is no link', () => {
    for (const href of [
      SCRIPT_URL,
      ['vbscript', 'msgbox(1)'].join(':'),
      'data:text/html,<b>x</b>',
    ]) {
      const openURL = jest.fn();
      const onClick = jest.fn();
      const provided = renderButton(
        <LinkContext.Provider value={{openURL}}>
          {button({href, onClick})}
        </LinkContext.Provider>,
      );
      expectAccessible(provided.root, {role: 'button'});
      press(provided.root);
      expect(onClick).toHaveBeenCalledTimes(1);
      expect(openURL).not.toHaveBeenCalled();
      const linking = jest
        .spyOn(Linking, 'openURL')
        .mockResolvedValue(undefined);
      press(renderButton(button({href})).root);
      expect(linking).not.toHaveBeenCalled();
      linking.mockRestore();
    }
  });

  it('loading: busy and still focusable; the ring replaces the icon, or covers the label without changing its width', () => {
    const plain = renderButton(button({isLoading: true}));
    expectAccessible(plain.root, {
      role: 'button',
      state: {busy: true, disabled: true},
    });
    expect(focusableNodes(plain.tree.root)).toEqual([plain.root]);
    expect(progressRings(plain.root)).toHaveLength(1);
    expect(flattenedStyle(findByText(plain.tree.root, 'Save')).color).toBe(
      'transparent',
    );
    const withIcon = renderButton(button({isLoading: true, icon: 'upload'}));
    expect(images(withIcon.root)).toHaveLength(0);
    expect(progressRings(withIcon.root)).toHaveLength(1);
    expect(
      flattenedStyle(findByText(withIcon.tree.root, 'Save')).color,
    ).not.toBe('transparent');
    expectAccessible(
      renderButton(button({isLoading: true, isInterruptible: true})).root,
      {state: {busy: true, disabled: false}},
    );
  });

  it('announcements: "loading" once when loading starts after mount; never at mount or on the same state', () => {
    const tree = renderWithTheme(button({isLoading: true}));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() => tree.update(themedElement(button({isLoading: false}))));
    act(() => tree.update(themedElement(button({isLoading: true}))));
    act(() => tree.update(themedElement(button({isLoading: true}))));
    expect(fakeAccessibilityInfo.announcements).toEqual([
      EN_US_STRINGS.loading,
    ]);
  });

  it('tooltip: the hint unless it repeats the label; a disabled button keeps the long press', () => {
    expectAccessible(renderButton(button({tooltip: 'Saves a draft'})).root, {
      hint: 'Saves a draft',
    });
    expect(
      renderButton(button({tooltip: 'Save'})).root.props.accessibilityHint,
    ).toBeUndefined();
    const disabled = renderWithTheme(
      button({tooltip: 'Saves a draft', isDisabled: true}),
    );
    const pressable = disabled.root.find(
      node =>
        typeof node.props.onLongPress === 'function' &&
        typeof node.type !== 'string',
    );
    expect(pressable.props.disabled).not.toBe(true);
    expectAccessible(findByTestID(disabled.root, 'b'), {
      state: {disabled: true},
    });
    const plainDisabled = renderWithTheme(button({isDisabled: true}));
    expect(
      plainDisabled.root.find(
        node => node.props.disabled === true && typeof node.type !== 'string',
      ),
    ).toBeTruthy();
  });

  it('width: content shrinks in a row and hugs its content in a stretching column; fill takes the line', () => {
    const inRow = (props: Partial<ButtonProps>) =>
      renderButton(<HStack>{button(props)}</HStack>).style;
    const inColumn = (props: Partial<ButtonProps>, hAlign?: 'center') =>
      renderButton(
        <VStack {...(hAlign ? {hAlign} : null)}>{button(props)}</VStack>,
      ).style;
    expect(inRow({})).toMatchObject({flexShrink: 1, minWidth: 0});
    expect(inRow({width: 'fill'})).toMatchObject({flexGrow: 1});
    expect(inColumn({})).toMatchObject({
      alignSelf: 'flex-start',
      maxWidth: '100%',
    });
    expect(inColumn({width: 'content'}, 'center').alignSelf).toBeUndefined();
    expect(inColumn({width: 'fill'})).toMatchObject({alignSelf: 'stretch'});
    expect(renderButton(button()).style).toMatchObject({
      alignSelf: 'flex-start',
    });
  });

  it('elevation: none by default; low/med/high draw the shadow tokens; ignored where a group owns elevation', () => {
    const {a} = renderButton(button());
    for (const level of ['low', 'med', 'high'] as const)
      expect(renderButton(button({elevation: level})).style.boxShadow).toEqual(
        a.tokens.shadow[level],
      );
    expect(
      renderButton(
        <ButtonElevationOwnerContext.Provider value>
          {button({elevation: 'high'})}
        </ButtonElevationOwnerContext.Provider>,
      ).style.boxShadow,
    ).toBeUndefined();
  });

  it('keyboard focus draws the theme focus ring (error colour on destructive)', () => {
    const focusOf = (props: Partial<ButtonProps>) => {
      const rendered = renderButton(button(props));
      const pressable = rendered.tree.root.find(
        node =>
          typeof node.props.onFocus === 'function' &&
          typeof node.type !== 'string',
      );
      act(() => pressable.props.onFocus());
      return {
        style: flattenedStyle(findByTestID(rendered.tree.root, 'b')),
        a: rendered.a,
      };
    };
    const {style, a} = focusOf({});
    expect(style).toMatchObject({
      outlineWidth: a.tokens.focus.outlineWidth,
      outlineColor: a.tokens.focus.outlineColor,
      outlineOffset: a.tokens.focus.outlineOffset,
    });
    expect(focusOf({variant: 'destructive'}).style.outlineColor).toBe(
      a.tokens.color.error,
    ); // core: the ring takes `color-error`
    expect(renderButton(button()).style.outlineWidth).toBeUndefined();
  });

  it('target: registers with the audit while mounted', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(button());
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the Pressable; isHidden hides it', () => {
    expect(renderButton(button()).root.props.nativeID).toBe('b');
    const hidden = renderButton(button({isHidden: true}));
    expect(hidden.style.display).toBe('none');
    expect(hidden.root.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one button element named by the full label; disabled state', () => {
    const {tree, root} = renderButton(
      button({label: 'Send invitations to all 12 reviewers', icon: 'upload'}),
    );
    expectAccessible(root, {
      role: 'button',
      label: 'Send invitations to all 12 reviewers',
      state: {disabled: false, busy: false},
    });
    expect(focusableNodes(tree.root)).toEqual([root]);
    expectAccessible(renderButton(button({isDisabled: true})).root, {
      state: {disabled: true},
    });
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(button({variant: 'primary'}), root => [
      findByTestID(root, 'b'),
      findByText(root, 'Save'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(button());
    });
    expect(findByTestID(tree!.root, 'b')).toBeTruthy();
  });
});

describe('accessibilityLabel and accessibilityHint (React Native names)', () => {
  beforeEach(() => resetAccessibleNameWarnings());
  afterEach(() => jest.restoreAllMocks());

  it('replace the composed name and the tooltip hint for screen readers; the visible label is unchanged', () => {
    const {tree} = renderButton(
      button({
        label: 'Approve',
        accessibilityLabel: "Approve Ana's request",
        accessibilityHint: 'Gives Ana edit access',
        tooltip: 'Approve the request',
      }),
    );
    const control = findByTestID(tree.root, 'b');
    expect(control.props.accessibilityLabel).toBe("Approve Ana's request");
    expect(control.props.accessibilityHint).toBe('Gives Ana edit access');
    expect(findByText(tree.root, 'Approve')).toBeDefined();
    // Without them: the label is the name.
    expect(
      findByTestID(renderButton(button({label: 'Approve'})).tree.root, 'b')
        .props.accessibilityLabel,
    ).toBe('Approve');
  });

  it('warns in development when the name leaves out the visible words (Voice Control matches what people see)', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderButton(
      button({label: 'Approve', accessibilityLabel: "Approve Ana's request"}),
    );
    expect(warn).not.toHaveBeenCalled();
    renderButton(
      button({label: 'Approve', accessibilityLabel: 'Grant access'}),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toContain('Label in Name');
    renderButton(
      button({label: 'Approve', accessibilityLabel: 'Grant access'}),
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
