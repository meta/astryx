// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * ChatComposerCapsule. These tests check what the view tree sets (the one row, the radius as it grows, the leading
 * accessory, the touch target, slots and send wiring), not what VoiceOver or TalkBack read or what a device draws. The
 * render-equality matrix pins the part to the host tree (flattened styles) `ChatComposer layout="capsule"` drew
 * (test/chatComposerCapsuleLayout.tsx keeps that version).
 */
import React from 'react';
import {
  Platform,
  StyleSheet,
  Text,
  TextInput,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type renderer from 'react-test-renderer';
import {act} from 'react-test-renderer';
import {
  MergedChatComposer,
  type MergedChatComposerProps,
} from '../../test/chatComposerCapsuleLayout';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {
  changeText,
  findAllByRole,
  findByTestID,
  iconGlyphs,
  press,
} from '../../test/tree';
import {
  mockPlatform,
  scriptAccessibilitySettings,
} from '../../platform/src/testing/index';
import type {InputHandle} from '../contract/base';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {IconButton} from '../IconButton/IconButton';
import {GLASS_FIT_GLYPH_RATIO} from '../IconButton/internal/glass';
import {Token} from '../Token/Token';
import {textAreaRowsHeight} from '../TextArea/TextArea.styles';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {ChatComposer} from './ChatComposer';
import {
  ChatComposerCapsule,
  type ChatComposerCapsuleProps,
} from './ChatComposerCapsule';
import {CHAT_COMPOSER_CONTRACT} from './ChatComposer.contract';
import {CHAT_COMPOSER_CAPSULE_CONTRACT} from './ChatComposerCapsule.contract';
import {examples} from './ChatComposerCapsule.examples';
import {ChatComposerDrawer} from './ChatComposerDrawer';
import {ChatDictationButton} from './ChatDictationButton';
import {ChatSendButton} from './ChatSendButton';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}
// The capsule's one row on a phone under Neutral's iOS layer (Jest's default platform): the md field (36 pt) plus
// space.s1 above and below; 40 pt (Messages' field) with core's 32 pt controls.
const ROW = 44;
const field = (root: renderer.ReactTestInstance) => root.findByType(TextInput);
const sendButton = (root: renderer.ReactTestInstance) =>
  findAllByRole(root, 'button').find(n =>
    ['Send', 'Stop'].includes(n.props.accessibilityLabel),
  )!;
const plus = (
  <Text
    testID="plus"
    accessibilityRole="button"
    accessibilityLabel="Add attachment"
    accessibilityHint="Opens photos and files to attach">
    +
  </Text>
);
const theme = () => {
  let a: Astryx | undefined;
  renderWithTheme(<Probe onValue={v => (a = v)} />);
  return a!;
};
/** A host tree as drawn: every style flattened (array nesting and falsy entries draw nothing), functions dropped. */
const drawn = (json: unknown): string =>
  JSON.stringify(json, (key, value: unknown) =>
    key === 'style' ? StyleSheet.flatten(value as StyleProp<ViewStyle>) : value,
  );
/** The merged-capsule comparison without the input's row metrics: the iOS capsule's Messages lines (lineHeight, the inset
 * and first-line box filling the row, maxHeight) are the second deliberate difference, tested on their own below. */
const withoutInputRows = (json: string): string =>
  JSON.stringify(JSON.parse(json), (_key, value: unknown) => {
    const node = value as {
      type?: unknown;
      props?: {style?: Record<string, unknown>};
    } | null;
    if (
      node === null ||
      typeof node !== 'object' ||
      node.type !== 'TextInput' ||
      node.props?.style === undefined
    ) {
      return value;
    }
    const style = {...node.props.style};
    for (const key of [
      'lineHeight',
      'paddingVertical',
      'maxHeight',
      'minHeight',
      'height',
    ]) {
      delete style[key];
    }
    return {...node, props: {...node.props, style}};
  });
const layoutBody = (body: renderer.ReactTestInstance, height: number) =>
  act(() =>
    body.props.onLayout({
      nativeEvent: {layout: {x: 0, y: 0, width: 300, height}},
    }),
  );
const isInside = (
  node: renderer.ReactTestInstance,
  ancestor: renderer.ReactTestInstance,
) => {
  for (
    let current: renderer.ReactTestInstance | null = node;
    current;
    current = current.parent
  ) {
    if (current === ancestor) {
      return true;
    }
  }
  return false;
};

describe('ChatComposerCapsule', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: every ChatComposer prop with the same kind, default and requirement; no layout prop', () => {
    expect(CHAT_COMPOSER_CAPSULE_CONTRACT.core).toEqual(
      CHAT_COMPOSER_CONTRACT.core,
    );
    expect(CHAT_COMPOSER_CAPSULE_CONTRACT.core).not.toHaveProperty('layout');
    expect(CHAT_COMPOSER_CAPSULE_CONTRACT.baseTarget).toBe(
      CHAT_COMPOSER_CONTRACT.baseTarget,
    );
    expect(CHAT_COMPOSER_CAPSULE_CONTRACT.webOnly).toEqual([]);
  });

  // Deliberate differences from the merged drawing (from visual QA), each with its own test below: a flat
  // capsule keeps its hairline while focused (no focus outline), the leading accessory sits 12 pt before the field (not 8)
  // and a glass IconButton there draws at the row's height; a flat capsule's edge in light is `a.border()`, not the dark
  // `borderEmphasized` ring (Messages draws none). The matrix covers everything else (nothing is focused, no leading
  // accessory; a light flat case compares with that one edge colour mapped back).
  describe('draws exactly what ChatComposer layout="capsule" drew', () => {
    const drawer = (
      <ChatComposerDrawer count={2} label="Attachments">
        <Token label="design-spec.pdf" onRemove={() => undefined} />
        <Token label="screenshot.png" onRemove={() => undefined} />
      </ChatComposerDrawer>
    );
    const cases: Array<
      [
        string,
        Partial<ChatComposerCapsuleProps>,
        {textScale?: number; mode?: 'light' | 'dark'; height?: number}?,
      ]
    > = [
      ['default', {}],
      ['placeholder', {placeholder: 'Message'}],
      ['draft', {value: 'Hi there', onChange: () => undefined}],
      [
        'many lines, grown to 80 pt',
        {
          value: 'Agenda:\n1. Launch date\n2. Open bugs',
          onChange: () => undefined,
        },
        {height: 80},
      ],
      ['flat', {elevation: 'none'}],
      ['flat, grown', {elevation: 'none'}, {height: 72}],
      ['compact', {density: 'compact'}],
      ['spacious', {density: 'spacious'}],
      ['disabled', {isDisabled: true}],
      ['stop', {isStopShown: true, onStop: () => undefined}],
      [
        'error below',
        {
          status: {
            type: 'error',
            message: 'The message could not be sent. Try again.',
          },
        },
      ],
      [
        'warning above',
        {
          status: {type: 'warning', message: 'Slow network'},
          statusPosition: 'top',
        },
      ],
      ['hidden', {isHidden: true}],
      [
        'drawer, header, footer and send actions',
        {
          drawer,
          headerActions: <Text>h</Text>,
          headerContext: <Text>ctx</Text>,
          footerActions: <Text>f</Text>,
          sendActions: (
            <ChatDictationButton isHiddenWhenUnsupported={false} size="sm" />
          ),
        },
      ],
      [
        'custom send button',
        {
          sendButton: (
            <ChatSendButton size="sm" accessibilityHint="Sends your message" />
          ),
        },
      ],
      ['large text', {}, {textScale: 2}],
      ['dark', {elevation: 'none'}, {mode: 'dark'}],
    ];
    it.each(cases)('%s', (_label, props, options = {}) => {
      const {height, ...render} = options;
      const draw = (element: React.JSX.Element) => {
        const tree = renderWithTheme(element, render);
        if (height !== undefined) {
          layoutBody(findByTestID(tree.root, 'c'), height);
        }
        return drawn(tree.toJSON());
      };
      const merged = draw(
        <MergedChatComposer
          id="c"
          onSubmit={() => undefined}
          {...(props as Partial<MergedChatComposerProps>)}
          layout="capsule"
        />,
      );
      let composed = draw(
        <ChatComposerCapsule id="c" onSubmit={() => undefined} {...props} />,
      );
      if (props.elevation === 'none' && render.mode !== 'dark') {
        // The one deliberate difference (its own test below): the light flat edge.
        const a = theme();
        const edge = `"borderColor":${JSON.stringify(a.border())}`;
        expect(composed).toContain(edge);
        composed = composed
          .split(edge)
          .join(
            `"borderColor":${JSON.stringify(a.tokens.color.borderEmphasized)}`,
          );
      }
      expect(withoutInputRows(composed)).toBe(withoutInputRows(merged));
    });

    it('and ChatComposer still draws what the merged stacked default drew', () => {
      for (const props of [
        {},
        {leadingAccessory: plus},
        {
          elevation: 'none' as const,
          density: 'compact' as const,
          leadingAccessory: plus,
        },
      ]) {
        const merged = drawn(
          renderWithTheme(
            <MergedChatComposer id="c" onSubmit={() => undefined} {...props} />,
          ).toJSON(),
        );
        expect(
          drawn(
            renderWithTheme(
              <ChatComposer id="c" onSubmit={() => undefined} {...props} />,
            ).toJSON(),
          ),
        ).toBe(merged);
      }
    });
  });

  it('focus draws no outline and no raise: both elevations look as at rest (Messages changes nothing); the stacked body still does', () => {
    const a = theme();
    const raised = renderWithTheme(
      <ChatComposerCapsule id="c" onSubmit={() => undefined} />,
    );
    const low = flattenedStyle(findByTestID(raised.root, 'c'));
    expect(low.boxShadow).toEqual(a.tokens.shadow.low);
    act(() => field(raised.root).props.onFocus());
    expect(flattenedStyle(findByTestID(raised.root, 'c'))).toEqual(low);
    const tree = renderWithTheme(
      <ChatComposerCapsule
        id="c"
        elevation="none"
        onSubmit={() => undefined}
      />,
    );
    const rest = flattenedStyle(findByTestID(tree.root, 'c'));
    expect(rest).toMatchObject({
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
    });
    act(() => field(tree.root).props.onFocus());
    expect(flattenedStyle(findByTestID(tree.root, 'c'))).toEqual(rest);
    act(() => field(tree.root).props.onBlur());
    expect(flattenedStyle(findByTestID(tree.root, 'c'))).toEqual(rest);
    const stacked = renderWithTheme(
      <ChatComposer id="c" elevation="none" onSubmit={() => undefined} />,
    );
    act(() => field(stacked.root).props.onFocus());
    expect(flattenedStyle(findByTestID(stacked.root, 'c')).borderColor).toBe(
      a.tokens.color.accent,
    );
  });

  it('flat edge (elevation none): a.border() in light (no dark ring; Messages draws none), borderEmphasized in dark and under Increase Contrast; the stacked body keeps borderEmphasized', () => {
    const edge = (
      element: React.JSX.Element,
      mode: 'light' | 'dark' = 'light',
    ) =>
      flattenedStyle(findByTestID(renderWithTheme(element, {mode}).root, 'c'));
    const capsule = (
      <ChatComposerCapsule id="c" elevation="none" onSubmit={() => undefined} />
    );
    const stacked = (
      <ChatComposer id="c" elevation="none" onSubmit={() => undefined} />
    );
    const light = theme();
    expect(light.border()).toBe(light.tokens.color.border);
    expect(edge(capsule)).toMatchObject({
      borderWidth: light.tokens.size.borderWidth,
      borderColor: light.tokens.color.border,
    });
    expect(light.tokens.color.border).not.toBe(
      light.tokens.color.borderEmphasized,
    );
    let dark: Astryx | undefined;
    renderWithTheme(<Probe onValue={v => (dark = v)} />, {mode: 'dark'});
    expect(edge(capsule, 'dark')).toMatchObject({
      borderWidth: dark!.tokens.size.borderWidth,
      borderColor: dark!.tokens.color.borderEmphasized,
    });
    expect(edge(stacked)).toMatchObject({
      borderColor: light.tokens.color.borderEmphasized,
    });
    expect(edge(stacked, 'dark')).toMatchObject({
      borderColor: dark!.tokens.color.borderEmphasized,
    });
    const platform = mockPlatform({accessibilitySettings: 'current'});
    try {
      act(() => scriptAccessibilitySettings({isIncreaseContrast: true}));
      expect(edge(capsule)).toMatchObject({
        borderColor: light.tokens.color.borderEmphasized,
      });
      act(() => scriptAccessibilitySettings({isIncreaseContrast: false}));
    } finally {
      platform.restore();
    }
  });

  it('a glass IconButton as leadingAccessory draws at the row height, centred on it, with hitSlop keeping the touch target', () => {
    const glassPlus = (id: string) => (
      <IconButton
        id={id}
        icon="plus"
        label="Add attachment"
        accessibilityHint="Opens photos and files to attach"
        surface="glass"
        variant="secondary"
        onClick={() => undefined}
      />
    );
    const button = (root: renderer.ReactTestInstance, id: string) =>
      findByTestID(root, id);
    // Outside the composer the glass circle is at least the touch target.
    const alone = renderWithTheme(glassPlus('alone'));
    expect(
      Number(flattenedStyle(button(alone.root, 'alone')).width),
    ).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
    const element = themedElement(
      <ChatComposerCapsule
        id="c"
        leadingAccessory={glassPlus('plus')}
        onSubmit={() => undefined}
      />,
    );
    const tree = renderWithTheme(
      <ChatComposerCapsule
        id="c"
        leadingAccessory={glassPlus('plus')}
        onSubmit={() => undefined}
      />,
    );
    const style = flattenedStyle(button(tree.root, 'plus'));
    expect(style).toMatchObject({
      width: ROW,
      height: ROW,
      borderRadius: ROW / 2,
    });
    let wrapper = button(tree.root, 'plus').parent!;
    while (
      typeof wrapper.type !== 'string' ||
      flattenedStyle(wrapper).height === undefined
    ) {
      wrapper = wrapper.parent!;
    }
    expect(flattenedStyle(wrapper)).toMatchObject({
      height: ROW,
      justifyContent: 'center',
      alignItems: 'center',
    });
    expect(button(tree.root, 'plus').props).toMatchObject({
      accessibilityLabel: 'Add attachment',
      accessibilityHint: 'Opens photos and files to attach',
    });
    // useHitSlop measures after layout: give the circle its laid-out frame, render again, and the slop reaches the target.
    let view: renderer.ReactTestInstance | null = button(tree.root, 'plus');
    while (
      view &&
      !(
        view.instance &&
        typeof (view.instance as {measure?: unknown}).measure === 'function'
      )
    ) {
      view = view.parent;
    }
    expect(view).not.toBeNull();
    (
      view!.instance as {
        measure: (
          callback: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measure = callback => callback(0, 0, ROW, ROW);
    act(() => tree.update(element));
    // A 44 pt circle already meets the iOS touch target (no slop then).
    const slop = (button(tree.root, 'plus').props.hitSlop as
      | {top: number; bottom: number; left: number; right: number}
      | undefined) ?? {top: 0, bottom: 0, left: 0, right: 0};
    expect(ROW + slop.top + slop.bottom).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET,
    );
    expect(ROW + slop.left + slop.right).toBeGreaterThanOrEqual(
      MIN_TOUCH_TARGET,
    );
    expect(slop.top).toBe(slop.bottom);
    // Larger text: the row outgrows the circle, which keeps its own size.
    const big = renderWithTheme(
      <ChatComposerCapsule
        leadingAccessory={glassPlus('plus')}
        onSubmit={() => undefined}
      />,
      {textScale: 2},
    );
    expect(
      Number(flattenedStyle(button(big.root, 'plus')).width),
    ).toBeGreaterThanOrEqual(MIN_TOUCH_TARGET);
  });

  it('a glass IconButton in the leading accessory draws its glyph at round(0.575 × the fitted circle) on iOS; unchanged elsewhere and on Android', () => {
    const glassPlus = (id: string) => (
      <IconButton
        id={id}
        icon="plus"
        label="Add attachment"
        accessibilityHint="Opens photos and files to attach"
        surface="glass"
        variant="secondary"
        onClick={() => undefined}
      />
    );
    const glyphSide = (root: renderer.ReactTestInstance, id: string) => {
      const glyphs = iconGlyphs(findByTestID(root, id));
      expect(glyphs).toHaveLength(1);
      return Number(flattenedStyle(glyphs[0]!).width);
    };
    const circle = (root: renderer.ReactTestInstance, id: string) =>
      Number(flattenedStyle(findByTestID(root, id)).width);
    const original = Platform.OS;
    try {
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      const tree = renderWithTheme(
        <ChatComposerCapsule
          leadingAccessory={glassPlus('plus')}
          onSubmit={() => undefined}
        />,
      );
      expect(circle(tree.root, 'plus')).toBe(ROW);
      expect(glyphSide(tree.root, 'plus')).toBe(
        Math.round(GLASS_FIT_GLYPH_RATIO * ROW),
      );
      expect(glyphSide(tree.root, 'plus')).toBe(25);
      // Outside the slot: the md frame (20 pt).
      const aloneIos = renderWithTheme(glassPlus('alone'));
      expect(glyphSide(aloneIos.root, 'alone')).toBe(20);
      // Larger text: the circle grows up to its own glass side (44 pt: already reached in a 44 pt row) and the glyph with it.
      const big = renderWithTheme(
        <ChatComposerCapsule
          leadingAccessory={glassPlus('plus')}
          onSubmit={() => undefined}
        />,
        {textScale: 2},
      );
      const bigCircle = circle(big.root, 'plus');
      expect(bigCircle).toBeGreaterThanOrEqual(ROW);
      expect(glyphSide(big.root, 'plus')).toBe(
        Math.round(GLASS_FIT_GLYPH_RATIO * bigCircle),
      );
      expect(glyphSide(big.root, 'plus')).toBeGreaterThanOrEqual(25);
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      const inSlot = renderWithTheme(
        <ChatComposerCapsule
          leadingAccessory={glassPlus('plus')}
          onSubmit={() => undefined}
        />,
      );
      const alone = renderWithTheme(glassPlus('alone'));
      expect(glyphSide(inSlot.root, 'plus')).toBe(
        glyphSide(alone.root, 'alone'),
      );
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });

  it('one row (40 pt with 32 pt controls; 44 pt in the iOS layer) at the default text size: input and sm send inside the body, a full capsule', () => {
    const a = theme();
    const tree = renderWithTheme(
      <ChatComposerCapsule id="c" onSubmit={() => undefined} />,
    );
    const body = findByTestID(tree.root, 'c');
    expect(flattenedStyle(body).borderRadius).toBe(a.tokens.radius.full);
    expect(isInside(field(tree.root), body)).toBe(true);
    expect(isInside(sendButton(tree.root), body)).toBe(true);
    expect(flattenedStyle(sendButton(tree.root))).toMatchObject({
      width: a.tokens.size.elementSm,
      height: a.tokens.size.elementSm,
    });
    const row = field(tree.root).parent!;
    let rowStyle: Record<string, unknown> = {};
    for (
      let node: renderer.ReactTestInstance | null = row;
      node && node !== body;
      node = node.parent
    ) {
      if (
        typeof node.type === 'string' &&
        flattenedStyle(node).minHeight !== undefined &&
        flattenedStyle(node).flexDirection === 'row' &&
        flattenedStyle(node).alignItems === 'flex-end'
      ) {
        rowStyle = flattenedStyle(node);
      }
    }
    expect(rowStyle.minHeight).toBe(ROW);
    // Text 16 pt in from the field's edge (the row's 8 + the grouped box's 8); the circle as far from the end as from the top.
    expect(rowStyle.paddingStart).toBe(a.tokens.space.s2);
    expect(rowStyle.paddingEnd).toBe((ROW - a.tokens.size.elementSm) / 2);
  });

  it('grows with the text size (Dynamic Type / font scale)', () => {
    const big = renderWithTheme(
      <ChatComposerCapsule
        leadingAccessory={plus}
        onSubmit={() => undefined}
      />,
      {textScale: 2},
    );
    const leading = findByTestID(big.root, 'plus').parent!;
    let height = 0;
    for (
      let node: renderer.ReactTestInstance | null = leading;
      node;
      node = node.parent
    ) {
      if (
        typeof node.type === 'string' &&
        typeof flattenedStyle(node).height === 'number'
      ) {
        height = flattenedStyle(node).height as number;
        break;
      }
    }
    expect(height).toBeGreaterThan(ROW);
  });

  it('multiline: past one row the full capsule becomes a rounded rectangle with the one-row radius, and back', () => {
    const a = theme();
    const tree = renderWithTheme(
      <ChatComposerCapsule id="c" onSubmit={() => undefined} />,
    );
    const body = () => findByTestID(tree.root, 'c');
    layoutBody(body(), ROW);
    expect(flattenedStyle(body()).borderRadius).toBe(a.tokens.radius.full);
    layoutBody(body(), ROW * 2);
    expect(flattenedStyle(body()).borderRadius).toBe(ROW / 2);
    layoutBody(body(), ROW);
    expect(flattenedStyle(body()).borderRadius).toBe(a.tokens.radius.full);
  });

  describe('iOS: grows 20 pt per added line, as iOS 26.2 Messages (the body line grew 24)', () => {
    // A row's height for n text lines, from the drawn styles: the row's padding, the grouped box's padding, the input's
    // inset and n lines (what UIKit lays out for n lines of a multi-line TextInput with that lineHeight).
    const metrics = (tree: renderer.ReactTestRenderer) => {
      const input = field(tree.root);
      const style = flattenedStyle(input);
      let box = 0;
      let row = 0;
      for (
        let node: renderer.ReactTestInstance | null = input.parent;
        node;
        node = node.parent
      ) {
        if (typeof node.type !== 'string') {
          continue;
        }
        const f = flattenedStyle(node);
        if (
          box === 0 &&
          f.alignItems === 'flex-start' &&
          typeof f.paddingVertical === 'number'
        ) {
          box = f.paddingVertical;
        }
        if (
          row === 0 &&
          f.flexDirection === 'row' &&
          f.alignItems === 'flex-end' &&
          typeof f.minHeight === 'number'
        ) {
          row = f.paddingVertical as number;
        }
      }
      const line = style.lineHeight as number;
      const inset = (style.paddingVertical as number | undefined) ?? 0;
      const rowFor = (lines: number) =>
        Math.max(style.minHeight as number, lines * line + 2 * inset) +
        2 * box +
        2 * row;
      return {style, line, rowFor};
    };
    const original = Platform.OS;
    afterEach(() =>
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      }),
    );

    it('1 → 2 → 3 → 4 lines: one row, then 20 pt per line at the default text size (Messages: 40, 60, 80, 100)', () => {
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      const {style, line, rowFor} = metrics(
        renderWithTheme(<ChatComposerCapsule onSubmit={() => undefined} />),
      );
      expect(line).toBe(20);
      expect([1, 2, 3, 4].map(rowFor)).toEqual([
        ROW,
        ROW + 20,
        ROW + 40,
        ROW + 60,
      ]);
      // The empty field and one line stay one row: the first line's box fills the field (36 less 4 above and below);
      // maxRows (8) lines then scroll.
      expect(style.minHeight).toBe(28);
      expect(style.maxHeight).toBe(8 * 20 + 2 * 4);
    });

    it("with core's 32 pt controls the rows are Messages' exactly: 40, 60, 80, 100", () => {
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      const {line, rowFor} = metrics(
        renderWithTheme(<ChatComposerCapsule onSubmit={() => undefined} />, {
          theme: 'stone',
        }),
      );
      expect(line).toBe(20);
      expect([1, 2, 3, 4].map(rowFor)).toEqual([40, 60, 80, 100]);
    });

    it('Dynamic Type: the lines grow with the text size, the first row stays the body line', () => {
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      let a: Astryx | undefined;
      const big = metrics(
        renderWithTheme(
          <>
            <ChatComposerCapsule onSubmit={() => undefined} />
            <Probe onValue={v => (a = v)} />
          </>,
          {textScale: 2},
        ),
      );
      expect(big.line).toBe(a!.scaled(20));
      expect(big.line).toBeGreaterThan(20);
      expect(big.style.minHeight).toBe(textAreaRowsHeight(a!, 1));
      expect(big.rowFor(2) - big.rowFor(1)).toBeCloseTo(a!.scaled(20), 5);
    });

    it("the stacked ChatComposer and the Android capsule keep the body line (the theme's touch body, 24)", () => {
      Object.defineProperty(Platform, 'OS', {value: 'ios', configurable: true});
      const stacked = flattenedStyle(
        field(
          renderWithTheme(<ChatComposer onSubmit={() => undefined} />).root,
        ),
      );
      expect(stacked.lineHeight).toBe(24);
      expect(stacked.paddingVertical).toBe(0);
      expect(stacked.maxHeight).toBe(8 * 24);
      Object.defineProperty(Platform, 'OS', {
        value: 'android',
        configurable: true,
      });
      const android = flattenedStyle(
        field(
          renderWithTheme(<ChatComposerCapsule onSubmit={() => undefined} />)
            .root,
        ),
      );
      expect(android.lineHeight).toBe(24);
      expect(android.paddingVertical).toBe(0);
      expect(android.maxHeight).toBe(8 * 24);
    });
  });

  it('leadingAccessory sits outside the field, before it, centred on the one row', () => {
    const tree = renderWithTheme(
      <ChatComposerCapsule
        id="c"
        leadingAccessory={plus}
        onSubmit={() => undefined}
      />,
    );
    const body = findByTestID(tree.root, 'c');
    const accessory = findByTestID(tree.root, 'plus');
    expect(isInside(accessory, body)).toBe(false);
    const hosts = tree.root.findAll(n => typeof n.type === 'string');
    expect(hosts.indexOf(accessory)).toBeLessThan(hosts.indexOf(body));
    let wrapper = accessory.parent!;
    while (
      typeof wrapper.type !== 'string' ||
      flattenedStyle(wrapper).height === undefined
    ) {
      wrapper = wrapper.parent!;
    }
    expect(flattenedStyle(wrapper)).toMatchObject({
      height: ROW,
      justifyContent: 'center',
      alignItems: 'center',
    });
    // 12 pt between the accessory and the field (Messages: + 16–56, field from 68).
    const frame = wrapper.parent!;
    let host: renderer.ReactTestInstance = frame;
    while (typeof host.type !== 'string') {
      host = host.parent!;
    }
    expect(flattenedStyle(host)).toMatchObject({
      flexDirection: 'row',
      gap: theme().tokens.space.s3,
    });
  });

  it('the small send circle gets a 44 pt touch target (hitSlop to the floor)', () => {
    const a = theme();
    const element = themedElement(
      <ChatComposerCapsule onSubmit={() => undefined} />,
    );
    const tree = renderWithTheme(
      <ChatComposerCapsule onSubmit={() => undefined} />,
    );
    const side = Number(flattenedStyle(sendButton(tree.root)).width);
    expect(side).toBe(a.tokens.size.elementSm);
    // The test renderer's View stand-in measures nothing: give the circle's view its laid-out frame, then render again
    // (useHitSlop measures after every layout).
    let view: renderer.ReactTestInstance | null = sendButton(tree.root);
    while (
      view &&
      !(
        view.instance &&
        typeof (view.instance as {measure?: unknown}).measure === 'function'
      )
    ) {
      view = view.parent;
    }
    expect(view).not.toBeNull();
    (
      view!.instance as {
        measure: (
          callback: (x: number, y: number, w: number, h: number) => void,
        ) => void;
      }
    ).measure = callback => callback(0, 0, side, side);
    act(() => tree.update(element));
    const slop = sendButton(tree.root).props.hitSlop as {
      top: number;
      bottom: number;
      left: number;
      right: number;
    };
    expect(side + slop.top + slop.bottom).toBeGreaterThanOrEqual(44);
    expect(side + slop.left + slop.right).toBeGreaterThanOrEqual(44);
    expect(side + slop.top + slop.bottom).toBe(
      Math.max(side, MIN_TOUCH_TARGET) + ((MIN_TOUCH_TARGET - side) % 2),
    );
  });

  it('accessibility: the input, send and the accessory keep their names and hints; the field is no element', () => {
    const tree = renderWithTheme(
      <ChatComposerCapsule
        id="c"
        leadingAccessory={plus}
        sendButton={
          <ChatSendButton size="sm" accessibilityHint="Sends your message" />
        }
        onSubmit={() => undefined}
      />,
    );
    expect(field(tree.root).props.accessibilityLabel).toBe('Message input');
    expect(sendButton(tree.root).props).toMatchObject({
      accessibilityLabel: 'Send',
      accessibilityHint: 'Sends your message',
    });
    expect(findByTestID(tree.root, 'plus').props).toMatchObject({
      accessibilityLabel: 'Add attachment',
      accessibilityHint: 'Opens photos and files to attach',
    });
    expect(findByTestID(tree.root, 'c').props.accessible).toBe(false);
  });

  it('the same slots as ChatComposer: drawer and header above the row, footer actions leading inside it; send works', () => {
    const submits: string[] = [];
    const tree = renderWithTheme(
      <ChatComposerCapsule
        id="c"
        onSubmit={v => submits.push(v)}
        drawer={<Text testID="drawer">d</Text>}
        headerContext={<Text testID="ctx">h</Text>}
        footerActions={<Text testID="foot">f</Text>}
        sendActions={<Text testID="extra">s</Text>}
      />,
    );
    const body = findByTestID(tree.root, 'c');
    for (const id of ['drawer', 'ctx', 'foot', 'extra']) {
      expect(isInside(findByTestID(tree.root, id), body)).toBe(true);
    }
    const hosts = tree.root.findAll(n => typeof n.type === 'string');
    const at = (n: renderer.ReactTestInstance) => hosts.indexOf(n);
    expect(at(findByTestID(tree.root, 'drawer'))).toBeLessThan(
      at(findByTestID(tree.root, 'foot')),
    );
    const input = field(tree.root).findAll(n => typeof n.type === 'string')[0]!;
    expect(at(findByTestID(tree.root, 'foot'))).toBeLessThan(at(input));
    expect(at(input)).toBeLessThan(at(findByTestID(tree.root, 'extra')));
    changeText(field(tree.root), 'Hi');
    press(sendButton(tree.root));
    expect(submits).toEqual(['Hi']);
  });

  it("the ref focuses the input, as ChatComposer's does", () => {
    const ref = React.createRef<InputHandle>();
    const tree = renderWithTheme(
      <ChatComposerCapsule ref={ref} onSubmit={() => undefined} />,
    );
    const input = field(tree.root).instance as {focus: () => void};
    const focus = jest
      .spyOn(input, 'focus')
      .mockImplementation(() => undefined);
    act(() => ref.current!.focus());
    expect(focus).toHaveBeenCalledTimes(1);
    expect(Object.keys(ref.current!).sort()).toEqual([
      'blur',
      'focus',
      'isFocused',
    ]);
  });

  it('dark mode and RTL: the field reads the mode; the row uses start/end padding (mirrors under RTL)', () => {
    const light = flattenedStyle(
      findByTestID(
        renderWithTheme(
          <ChatComposerCapsule id="c" onSubmit={() => undefined} />,
        ).root,
        'c',
      ),
    );
    const dark = flattenedStyle(
      findByTestID(
        renderWithTheme(
          <ChatComposerCapsule id="c" onSubmit={() => undefined} />,
          {mode: 'dark'},
        ).root,
        'c',
      ),
    );
    expect(dark.backgroundColor).not.toBe(light.backgroundColor);
    const tree = renderWithTheme(
      <ChatComposerCapsule onSubmit={() => undefined} />,
    );
    const lefts = tree.root.findAll(
      n =>
        typeof n.type === 'string' &&
        (flattenedStyle(n).paddingLeft !== undefined ||
          flattenedStyle(n).paddingRight !== undefined),
    );
    expect(lefts).toEqual([]);
  });
});
