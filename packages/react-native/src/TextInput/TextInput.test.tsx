// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * TextInput. These tests check what the view tree sets (RN TextInput props, box styles, names, hints, announcement
 * calls) and the InputHandle, not what VoiceOver or TalkBack read, what a keyboard shows or what a device draws.
 * Jest resolves `./TextInput` to the iOS view; the Android view is loaded with Platform mocked (section 8.1 item 6).
 */
import React from 'react';
import {View} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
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
import type {InputHandle} from '../contract/base';
import {FormInteractionContext} from '../internal/interaction';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {TextInput} from './TextInput';
import {TextInput as IOSTextInput} from './TextInput.ios';
import {TEXT_INPUT_CONTRACT} from './TextInput.contract';
import {examples} from './TextInput.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderInput(
  node: React.ReactElement,
  options: Parameters<typeof renderWithTheme>[1] = {},
) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
    options,
  );
  const input = findByTestID(tree.root, 't');
  return {tree, input, a: a as Astryx, box: boxOf(input)};
}

/** The Pressable component around the RN TextInput (its handlers live on the component, not the host view). */
function pressableOf(input: ReactTestInstance): ReactTestInstance {
  for (let node = input.parent; node; node = node.parent) {
    if (
      typeof node.type !== 'string' &&
      'onLongPress' in node.props &&
      'hitSlop' in node.props
    ) {
      return node;
    }
  }
  throw new Error('no control box Pressable');
}

/** The control box: the nearest host ancestor with an onPress (the Pressable around the RN TextInput). */
function boxOf(input: ReactTestInstance): ReactTestInstance {
  for (let node = input.parent; node; node = node.parent) {
    if (
      typeof node.type === 'string' &&
      node.props.accessible === false &&
      node.props.focusable === false
    ) {
      return node;
    }
  }
  throw new Error('no control box');
}

const base = {label: 'Name', value: '', onChange: () => undefined};

describe('TextInput', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: doc defaults; touch-keyboard props are ios/android platform props; base props on the control', () => {
    expect(TEXT_INPUT_CONTRACT.core.type?.default).toBe('text');
    expect(TEXT_INPUT_CONTRACT.core.size?.default).toBe('md');
    expect(TEXT_INPUT_CONTRACT.core.statusVariant?.default).toBe('attached');
    expect(TEXT_INPUT_CONTRACT.baseTarget).toBe('control');
    expect(TEXT_INPUT_CONTRACT.platforms.ios).toEqual([
      'enterKeyHint',
      'inputMode',
      'autoCapitalize',
      'hasAutoCorrect',
      'hasSpellCheck',
    ]);
    expect(TEXT_INPUT_CONTRACT.platforms.android).toEqual(
      TEXT_INPUT_CONTRACT.platforms.ios,
    );
  });

  it('typing calls onChange with the text and marks the form interacted', () => {
    const onChange = jest.fn();
    const markInteracted = jest.fn();
    const {input} = renderInput(
      <FormInteractionContext.Provider value={{markInteracted}}>
        <TextInput id="t" label="Name" value="" onChange={onChange} />
      </FormInteractionContext.Provider>,
    );
    changeText(input, 'Ada');
    expect(onChange).toHaveBeenCalledWith('Ada');
    expect(markInteracted).toHaveBeenCalled();
    expect(input.props.value).toBe('');
  });

  it('type: password hides the characters; email asks for the email keyboard without capitals or correction', () => {
    const password = renderInput(
      <TextInput id="t" {...base} type="password" />,
    ).input;
    expect(password.props.secureTextEntry).toBe(true);
    const email = renderInput(
      <TextInput id="t" {...base} type="email" />,
    ).input;
    expect(email.props.keyboardType).toBe('email-address');
    expect(email.props.autoCapitalize).toBe('none');
    expect(email.props.autoCorrect).toBe(false);
    const text = renderInput(<TextInput id="t" {...base} />).input;
    expect(text.props.secureTextEntry).toBe(false);
    expect(text.props.keyboardType).toBe('default');
  });

  it('iOS view: the touch-keyboard props reach the RN field', () => {
    const {input} = renderInput(
      <IOSTextInput
        id="t"
        {...base}
        enterKeyHint="search"
        inputMode="numeric"
        autoCapitalize="words"
        hasAutoCorrect={false}
        hasSpellCheck={false}
      />,
    );
    expect(input.props).toMatchObject({
      enterKeyHint: 'search',
      inputMode: 'numeric',
      autoCapitalize: 'words',
      autoCorrect: false,
      spellCheck: false,
    });
  });

  it('Android view: the same props reach the RN field (Platform mocked, isolated registry)', () => {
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
      const {TextInput: AndroidTextInput} =
        require('./TextInput.android') as typeof import('./TextInput.android');
      const {renderWithTheme: render} =
        require('../../test/render') as typeof import('../../test/render');
      const {act: isolatedAct} =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const tree = render(
        ReactIsolated.createElement(AndroidTextInput, {
          id: 't',
          label: 'Code',
          value: '',
          onChange: () => undefined,
          enterKeyHint: 'done',
          inputMode: 'decimal',
          hasSpellCheck: true,
        }),
      );
      const input = tree.root.find(
        node => node.props.testID === 't' && typeof node.type === 'string',
      );
      expect(input.props).toMatchObject({
        enterKeyHint: 'done',
        inputMode: 'decimal',
        spellCheck: true,
      });
      isolatedAct(() => tree.unmount());
    });
    jest.dontMock('react-native/Libraries/Utilities/Platform');
  });

  it('placeholder colour stands further from a filled or plain box than textDisabled did, in every fixture theme and mode', () => {
    // Token arithmetic only (WCAG relative luminance of the generated hex colours), not a measurement of a rendered field.
    // '#rrggbbaa'; a translucent fill (core default's muted) is composited over the opaque body colour first.
    const channels = (hex: string) =>
      [1, 3, 5, 7].map(i => parseInt(hex.slice(i, i + 2) || 'ff', 16) / 255);
    const over = (top: string, under: string) => {
      const [r, g, b, alpha] = channels(top);
      const base = channels(under);
      return [r!, g!, b!].map((v, i) => v * alpha! + base[i]! * (1 - alpha!));
    };
    const luminance = (rgb: number[]) => {
      const [r, g, b] = rgb.map(v =>
        v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4,
      );
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    const ratio = (x: number[], y: number[]) => {
      const [hi, lo] = [luminance(x), luminance(y)].sort((m, n) => n - m);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    for (const theme of ['neutral', 'y2k', 'coreDefaults'] as const) {
      for (const mode of ['light', 'dark'] as const) {
        const {tree, a} = renderInput(
          <TextInput id="t" {...base} placeholder="Search" />,
          {theme, mode},
        );
        const color = String(
          flattenedStyle(findByText(tree.root, 'Search')).color,
        );
        expect(color).toBe(a.tokens.color.textSecondary);
        const body = String(a.tokens.color.backgroundBody);
        for (const fill of [
          a.tokens.color.backgroundMuted,
          a.tokens.color.backgroundBody,
        ].map(c => over(String(c), body))) {
          expect(ratio(over(color, body), fill)).toBeGreaterThan(
            ratio(over(String(a.tokens.color.textDisabled), body), fill),
          );
        }
      }
    }
  });

  it('isDisabled: not editable, disabled state, dimmed by colour (never opacity), reason as hint and long press', () => {
    const {input, box, a} = renderInput(
      <TextInput
        id="t"
        {...base}
        value="Ada"
        isDisabled
        disabledMessage="Managed by IT"
      />,
    );
    expect(input.props.editable).toBe(false);
    expectAccessible(input, {state: {disabled: true}, hint: 'Managed by IT'});
    expect(flattenedStyle(input).color).toBe(a.tokens.color.textDisabled);
    expect(flattenedStyle(box).backgroundColor).toBe(
      a.tokens.color.backgroundMuted,
    );
    expect(flattenedStyle(box).opacity).toBeUndefined();
    expect(typeof pressableOf(input).props.onLongPress).toBe('function');
    expect(
      renderInput(<TextInput id="t" {...base} />).input.props.accessibilityHint,
    ).toBeUndefined();
    changeText(input, 'x');
  });

  it('isReadOnly: not editable but not dimmed and not disabled', () => {
    const {input, box, a} = renderInput(
      <TextInput id="t" {...base} value="Ada" isReadOnly />,
    );
    expect(input.props.editable).toBe(false);
    expect(input.props.accessibilityState.disabled).toBe(false);
    expect(flattenedStyle(input).color).toBe(a.tokens.color.textPrimary);
    // Core draws a read-only field exactly like a resting one: the surface fill and the emphasized border.
    expect(flattenedStyle(box).backgroundColor).toBe(
      a.tokens.color.backgroundSurface,
    );
    expect(flattenedStyle(box).borderColor).toBe(
      a.tokens.color.borderEmphasized,
    );
  });

  it('size: the box is core element height grown with text (sm/md/lg)', () => {
    for (const size of ['sm', 'md', 'lg'] as const) {
      const {box, a} = renderInput(<TextInput id="t" {...base} size={size} />, {
        textScale: 1.5,
      });
      const token = {
        sm: a.tokens.size.elementSm,
        md: a.tokens.size.elementMd,
        lg: a.tokens.size.elementLg,
      }[size];
      expect(flattenedStyle(box).minHeight).toBe(a.scaled(token));
    }
  });

  it('status: coloured border and icon; error adds the message and "invalid" to the name', () => {
    const {input, box, a, tree} = renderInput(
      <TextInput
        id="t"
        {...base}
        status={{type: 'error', message: 'Too short'}}
      />,
    );
    expect(flattenedStyle(box).borderColor).toBe(a.tokens.color.borderError);
    expectAccessible(input, {label: 'Name, Too short, invalid'});
    expect(findByText(tree.root, 'Too short')).toBeTruthy();
    const warning = renderInput(
      <TextInput
        id="t"
        {...base}
        description="Legal name"
        status={{type: 'warning', message: 'Add a family name'}}
      />,
    );
    expect(flattenedStyle(warning.box).borderColor).toBe(
      warning.a.tokens.color.borderWarning,
    );
    expectAccessible(warning.input, {
      label: 'Name',
      hint: 'Legal name, Add a family name',
    });
  });

  it('statusVariant: attached slides under the box (status fill strip), detached floats below, tooltip draws no box', () => {
    const attached = renderInput(
      <TextInput id="t" {...base} status={{type: 'error', message: 'Bad'}} />,
    );
    const fills = attached.tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).backgroundColor ===
          attached.a.tokens.color.errorMuted,
    );
    expect(fills.length).toBe(2);
    expect(flattenedStyle(fills[0]!).marginTop).toBe(
      -attached.a.scaled(attached.a.tokens.size.elementMd) / 2,
    );
    const tooltip = renderInput(
      <TextInput
        id="t"
        {...base}
        status={{type: 'error', message: 'Bad'}}
        statusVariant="tooltip"
      />,
    );
    expect(
      tooltip.tree.root.findAll(
        node =>
          typeof node.type === 'string' &&
          flattenedStyle(node).backgroundColor ===
            tooltip.a.tokens.color.errorMuted,
      ),
    ).toHaveLength(0);
    expectAccessible(tooltip.input, {label: 'Name, Bad, invalid'});
  });

  it('hasClear: shown with a value when editable; clears to "" and keeps focus', () => {
    const onChange = jest.fn();
    const ref = React.createRef<InputHandle>();
    const {tree} = renderInput(
      <TextInput
        id="t"
        ref={ref}
        label="Search"
        value="abc"
        onChange={onChange}
        hasClear
      />,
    );
    const clear = findAllByRole(tree.root, 'button');
    expect(clear).toHaveLength(1);
    expectAccessible(clear[0]!, {label: 'Clear, Search', hint: 'Clear'});
    press(clear[0]!);
    expect(onChange).toHaveBeenCalledWith('');
    expect(
      findAllByRole(
        renderInput(
          <TextInput id="t" label="x" value="" onChange={onChange} hasClear />,
        ).tree.root,
        'button',
      ),
    ).toHaveLength(0);
    expect(
      findAllByRole(
        renderInput(
          <TextInput
            id="t"
            label="x"
            value="a"
            onChange={onChange}
            hasClear
            isReadOnly
          />,
        ).tree.root,
        'button',
      ),
    ).toHaveLength(0);
  });

  it('onEnter fires on submit; hasAutoFocus asks the field to focus; a focused box draws the focus ring', () => {
    const onEnter = jest.fn();
    const {input, tree, a} = renderInput(
      <TextInput id="t" {...base} onEnter={onEnter} hasAutoFocus />,
    );
    act(() => input.props.onSubmitEditing({nativeEvent: {text: ''}}));
    expect(onEnter).toHaveBeenCalledWith();
    expect(input.props.autoFocus).toBe(true);
    act(() => input.props.onFocus({nativeEvent: {}}));
    const box = boxOf(findByTestID(tree.root, 't'));
    expect(flattenedStyle(box).outlineColor).toBe(a.tokens.focus.outlineColor);
    expect(flattenedStyle(box).borderColor).toBe(a.tokens.color.accent);
  });

  it('onFocus and onBlur (library additions) follow the field’s focus, from any source, with no event argument', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const {input} = renderInput(
      <TextInput id="t" {...base} onFocus={onFocus} onBlur={onBlur} />,
    );
    // A screen reader's activation or a hardware keyboard focuses the field with no touch first.
    act(() => input.props.onFocus({nativeEvent: {}}));
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onFocus).toHaveBeenCalledWith();
    expect(onBlur).not.toHaveBeenCalled();
    act(() => input.props.onBlur({nativeEvent: {}}));
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledWith();
    // A touch in the box, then focus: the same callback.
    act(() => pressableOf(input).props.onTouchStart({nativeEvent: {}}));
    act(() => input.props.onFocus({nativeEvent: {}}));
    expect(onFocus).toHaveBeenCalledTimes(2);
    expect(TEXT_INPUT_CONTRACT.core.onFocus).toEqual({
      kind: 'fn',
      required: false,
    });
    expect(TEXT_INPUT_CONTRACT.divergesFromUpstream).toEqual(
      expect.arrayContaining(['onFocus', 'onBlur']),
    );
  });

  it('the iOS view takes onFocus too (core props are shared)', () => {
    const onFocus = jest.fn();
    const tree = renderWithTheme(
      <IOSTextInput
        id="t"
        label="x"
        value=""
        onChange={() => undefined}
        onFocus={onFocus}
      />,
    );
    act(() => findByTestID(tree.root, 't').props.onFocus({nativeEvent: {}}));
    expect(onFocus).toHaveBeenCalledTimes(1);
  });

  it('a focus that follows a touch in the box draws the accent border without the focus ring; the next non-touch focus draws it', () => {
    const {input, tree, a} = renderInput(<TextInput id="t" {...base} />);
    const box = () => boxOf(findByTestID(tree.root, 't'));
    act(() => pressableOf(input).props.onTouchStart({nativeEvent: {}}));
    act(() => input.props.onFocus({nativeEvent: {}}));
    expect(flattenedStyle(box()).borderColor).toBe(a.tokens.color.accent);
    expect(flattenedStyle(box()).outlineColor).toBeUndefined();
    expect(flattenedStyle(box()).outlineWidth).toBeUndefined();
    // A touch while focused (moving the caret, the clear button) does not mark the next focus as a touch.
    act(() => pressableOf(input).props.onTouchStart({nativeEvent: {}}));
    act(() => input.props.onBlur({nativeEvent: {}}));
    expect(flattenedStyle(box()).borderColor).not.toBe(a.tokens.color.accent);
    act(() => input.props.onFocus({nativeEvent: {}}));
    expect(flattenedStyle(box()).outlineColor).toBe(
      a.tokens.focus.outlineColor,
    );
  });

  it('placeholder: drawn as body Text over the empty input (hidden from screen readers); the native placeholder stays, transparent', () => {
    const {input, tree, a} = renderInput(
      <TextInput id="t" {...base} placeholder="Search names" />,
    );
    expect(input.props.placeholder).toBe('Search names');
    expect(input.props.placeholderTextColor).toBe('transparent');
    const drawn = findByText(tree.root, 'Search names');
    // Core inputs' `::placeholder` colour, `--color-text-secondary` (round-2 review: textDisabled vanished on Y2K's fill).
    expect(flattenedStyle(drawn)).toMatchObject({
      fontSize: a.tokens.font.body.size,
      color: a.tokens.color.textSecondary,
    });
    let layer: ReactTestInstance | null = drawn.parent;
    while (layer && layer.props.accessibilityElementsHidden !== true) {
      layer = layer.parent;
    }
    expect(layer?.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(flattenedStyle(layer!).pointerEvents).toBe('none');
    // With a value the drawn placeholder leaves (it no longer sizes the box).
    const filled = renderInput(
      <TextInput id="t" {...base} value="Ada" placeholder="Search names" />,
    );
    expect(() => findByText(filled.tree.root, 'Search names')).toThrow();
  });

  /** The nearest host View above a node (the RN TextInput's own composite wrappers are skipped). */
  function hostParent(node: ReactTestInstance): ReactTestInstance {
    for (let p = node.parent; p; p = p.parent) {
      if ((p.type as unknown) === 'View') {
        return p;
      }
    }
    throw new Error('no host View above the node');
  }

  /** Every host Text in the control box (the drawn placeholder and the first-line sizer). */
  function textsIn(box: ReactTestInstance): ReactTestInstance[] {
    return box.findAll(node => (node.type as unknown) === 'Text');
  }

  it('placeholder is never cut: at AX5 in a narrow field (the Showcase Maps "Search Maps" beside an Avatar) it wraps in the flow and the box grows to it', () => {
    const AX5 = 3.1;
    const long = 'Search Maps for places, addresses and saved guides';
    const {input, tree, box, a} = renderInput(
      <View style={{width: 120, flexDirection: 'row'}}>
        <View style={{flex: 1}}>
          <TextInput id="t" {...base} placeholder={long} isLabelHidden />
        </View>
      </View>,
      {textScale: AX5},
    );
    const drawn = findByText(tree.root, long);
    // No line limit, no ellipsis: every word is drawn, at the text size (AX5 grows the body type).
    expect(drawn.props.numberOfLines).toBeUndefined();
    expect(drawn.props.ellipsizeMode).toBeUndefined();
    expect(flattenedStyle(drawn).fontSize).toBeGreaterThan(
      a.tokens.font.body.size * 2,
    );
    // The placeholder lies in the slot's flow (nothing absolute between it and the box) and the box has only a minimum
    // height, so the box grows to hold every line.
    for (
      let node: ReactTestInstance | null = drawn.parent;
      node && node !== box;
      node = node.parent
    ) {
      const style = flattenedStyle(node);
      expect(style.position).not.toBe('absolute');
      expect(style.height).toBeUndefined();
      expect(style.maxHeight).toBeUndefined();
      expect(style.overflow).not.toBe('hidden');
    }
    expect(flattenedStyle(box).height).toBeUndefined();
    expect(flattenedStyle(input).position).toBe('absolute');
  });

  it("typed input sits on the placeholder's FIRST line when the placeholder wrapped (AX5 Maps search: the caret was mid-box)", () => {
    const AX5 = 3.1;
    const {input, tree} = renderInput(
      <View style={{width: 120}}>
        <TextInput id="t" {...base} placeholder="Search Maps" isLabelHidden />
      </View>,
      {textScale: AX5},
    );
    const drawn = findByText(tree.root, 'Search Maps');
    // The input fills its line box (centring its one line there) and that box lies at the TOP of the placeholder, one
    // line high: it has no bottom edge pinned to the wrapped block, and a one-line sizer at the placeholder's style.
    expect(flattenedStyle(input)).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      textAlignVertical: 'center',
    });
    const line = hostParent(input);
    expect(flattenedStyle(line)).toMatchObject({
      position: 'absolute',
      top: 0,
      start: 0,
      end: 0,
    });
    expect(flattenedStyle(line).bottom).toBeUndefined();
    expect(flattenedStyle(line).height).toBeUndefined();
    const sizer = textsIn(line);
    expect(sizer).toHaveLength(1);
    expect(sizer[0]!.props.numberOfLines).toBe(1);
    expect(flattenedStyle(sizer[0]!)).toMatchObject({
      fontSize: flattenedStyle(drawn).fontSize,
      lineHeight: flattenedStyle(drawn).lineHeight,
      opacity: 0,
    });
    // The line box and the drawn placeholder share one parent: the line box's top is the placeholder's first line top.
    expect(hostParent(hostParent(drawn))).toBe(hostParent(line));
    // Android: the same tree (the line box at the top, the input centred in it with centre gravity).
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
      const {TextInput: AndroidTextInput} =
        require('./TextInput.android') as typeof import('./TextInput.android');
      const {renderWithTheme: render, flattenedStyle: flat} =
        require('../../test/render') as typeof import('../../test/render');
      const {act: isolatedAct} =
        require('react-test-renderer') as typeof import('react-test-renderer');
      const androidTree = render(
        ReactIsolated.createElement(AndroidTextInput, {
          id: 't',
          label: 'Search',
          value: '',
          onChange: () => undefined,
          placeholder: 'Search Maps',
          isLabelHidden: true,
        }),
        {textScale: AX5},
      );
      const androidInput = androidTree.root.find(
        node => node.props.testID === 't' && typeof node.type === 'string',
      );
      const hostParentOf = (node: ReactTestInstance) => {
        for (let p = node.parent; p; p = p.parent) {
          if ((p.type as unknown) === 'View') {
            return p;
          }
        }
        throw new Error('no host View');
      };
      expect(flat(androidInput)).toMatchObject({
        position: 'absolute',
        top: 0,
        bottom: 0,
        textAlignVertical: 'center',
      });
      expect(flat(hostParentOf(androidInput))).toMatchObject({
        position: 'absolute',
        top: 0,
      });
      expect(flat(hostParentOf(androidInput)).bottom).toBeUndefined();
      isolatedAct(() => androidTree.unmount());
    });
    jest.dontMock('react-native/Libraries/Utilities/Platform');
  });

  it('with a value, a hidden placeholder never sizes the field: AX5 + a field narrowed to ~20 pt (Cancel taking the row) holds one line', () => {
    const AX5 = 3.1;
    const node = (value: string, width: number) => (
      <View style={{width}}>
        <TextInput
          id="t"
          {...base}
          value={value}
          placeholder="Search Maps"
          isLabelHidden
        />
      </View>
    );
    const {tree, input} = renderInput(node('', 211), {textScale: AX5});
    const depth = (n: ReactTestInstance) => {
      let d = 0;
      for (let p = n.parent; p; p = p.parent) {
        d += 1;
      }
      return d;
    };
    const emptyDepth = depth(input);
    act(() =>
      tree.update(themedElement(<>{node('Ca', 20)}</>, {textScale: AX5})),
    );
    const typed = findByTestID(tree.root, 't');
    const box = boxOf(typed);
    // The placeholder is gone from the tree: nothing that wraps with the width is left to grow the box.
    expect(() => findByText(tree.root, 'Search Maps')).toThrow();
    // What is left is the one-line sizer, in the flow, so the box is exactly one line at any width.
    const texts = textsIn(box);
    expect(texts).toHaveLength(1);
    expect(texts[0]!.props.numberOfLines).toBe(1);
    expect(flattenedStyle(texts[0]!).opacity).toBe(0);
    expect(flattenedStyle(hostParent(typed)).position).toBeUndefined();
    // The input keeps its place in the tree (same depth, same line box), so typing never remounts it (focus stays).
    expect(depth(typed)).toBe(emptyDepth);
    expect(flattenedStyle(typed)).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
    });
  });

  it('placeholder at the default size: unchanged (element height, one body line, the input centred on that line); with no placeholder the input stays in the flow', () => {
    const {tree, box, a, input} = renderInput(
      <TextInput id="t" {...base} placeholder="Search" />,
    );
    expect(flattenedStyle(box).minHeight).toBe(
      a.scaled(a.tokens.size.elementMd),
    );
    const drawn = findByText(tree.root, 'Search');
    expect(flattenedStyle(drawn).fontSize).toBe(a.tokens.font.body.size);
    // One line: the line box is the placeholder's whole height, so the input's line is centred where it always was.
    expect(flattenedStyle(input)).toMatchObject({
      position: 'absolute',
      top: 0,
      bottom: 0,
      textAlignVertical: 'center',
    });
    expect(flattenedStyle(textsIn(hostParent(input))[0]!).lineHeight).toBe(
      flattenedStyle(drawn).lineHeight,
    );
    // With a value the box holds the same one body line (the sizer's line height = the placeholder's).
    const filled = renderInput(
      <TextInput id="t" {...base} value="Ada" placeholder="Search" />,
    );
    expect(flattenedStyle(filled.box).minHeight).toBe(
      a.scaled(a.tokens.size.elementMd),
    );
    expect(flattenedStyle(textsIn(filled.box)[0]!).lineHeight).toBe(
      flattenedStyle(drawn).lineHeight,
    );
    const plain = renderInput(<TextInput id="t" {...base} />);
    expect(flattenedStyle(plain.input).position).toBeUndefined();
    expect(textsIn(plain.box)).toHaveLength(0);
    expect(flattenedStyle(plain.box).minHeight).toBe(
      a.scaled(a.tokens.size.elementMd),
    );
  });

  it('ref: the InputHandle (focus, blur, isFocused) and nothing else', () => {
    const ref = React.createRef<InputHandle>();
    renderInput(<TextInput id="t" ref={ref} {...base} />);
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
    expect(ref.current!.isFocused()).toBe(false);
    act(() => {
      ref.current!.focus();
      ref.current!.blur();
    });
  });

  it('isLoading: busy state and a decorative spinner', () => {
    const {input} = renderInput(<TextInput id="t" {...base} isLoading />);
    expectAccessible(input, {state: {busy: true}});
  });

  it('base props: id → testID + nativeID on the RN TextInput; isHidden hides the control and the field', () => {
    const {input} = renderInput(<TextInput id="t" {...base} />);
    expect(input.props.nativeID).toBe('t');
    const hidden = renderInput(<TextInput id="t" {...base} isHidden />);
    expect(flattenedStyle(hidden.input).display).toBe('none');
    expect(hidden.input.props.accessibilityElementsHidden).toBe(true);
    const roots = hidden.tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        flattenedStyle(node).display === 'none',
    );
    expect(roots.length).toBe(2);
  });

  it('accessibility: one element named by label + required; the visible label and description are not read twice', () => {
    const {tree, input} = renderInput(
      <TextInput id="t" {...base} isRequired description="As on your ID" />,
    );
    expectAccessible(input, {label: 'Name, required', hint: 'As on your ID'});
    expect(
      findByText(tree.root, 'Name').props.accessibilityElementsHidden,
    ).toBe(true);
    expect(
      findByText(tree.root, 'As on your ID').props.accessibilityElementsHidden,
    ).toBe(true);
    expect(
      findByText(tree.root, 'required').props.accessibilityElementsHidden,
    ).toBe(true);
    expectSingleFocusable(renderWithTheme(<TextInput id="t" {...base} />).root);
  });

  it('announces a status message once when it appears, not at mount and not for the same words', () => {
    const tree = renderWithTheme(
      <TextInput
        {...base}
        status={{type: 'error', message: 'Present at load'}}
      />,
    );
    act(() => tree.update(themedElement(<TextInput {...base} />)));
    act(() =>
      tree.update(
        themedElement(
          <TextInput
            {...base}
            status={{type: 'error', message: 'Too short'}}
          />,
        ),
      ),
    );
    act(() =>
      tree.update(
        themedElement(
          <TextInput
            {...base}
            value="a"
            status={{type: 'error', message: 'Too short'}}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual(['Too short']);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<TextInput id="t" {...base} value="Words" />, root => [
      findByTestID(root, 't'),
      boxOf(findByTestID(root, 't')),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<TextInput id="t" {...base} />);
    });
    expect(queryByTestID(tree!.root, 't')).toBeTruthy();
  });
});
