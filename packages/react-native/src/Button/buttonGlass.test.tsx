// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Button `surface="glass"` (library addition: a labelled Liquid Glass control over media,
 * IconButton surface's name and meaning): a capsule at least the touch target tall with the words (and an optional
 * leading icon) in it, never cut, on the same glass as IconButton's (the engine's interactive GlassView where the host
 * serves it, the content inside it; the platform material behind it; a drawn translucent fill with a rim otherwise; the
 * opaque surface under Reduce Transparency), the ink by variant, the accessible name from the words. Test-renderer facts
 * on the press host and the glass view's props; not native glass or device evidence.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {
  createRecordingPlatform,
  glassViews,
  itWithGlassView,
  type RecordingPlatform,
} from '../../test/capabilities';
import {
  ALL_FIXTURE_THEMES,
  flattenedStyle,
  renderWithTheme,
  type FixtureThemeName,
} from '../../test/render';
import {iconGlyphs} from '../../test/tree';
import {AstryxCapabilitiesProvider} from '../platform/capabilities';
import {MIN_TOUCH_TARGET} from '../platform/constants';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {contrastOf} from '../theme/contrast';
import {withAlpha} from '../theme/cssValues';
import {Button} from './Button';
import {GLASS_BUTTON_GAP, GLASS_BUTTON_PADDING} from './Button.styles';

let recording: RecordingPlatform | null = null;
afterEach(() => {
  recording?.restore();
  recording = null;
});

function render(
  node: React.ReactElement,
  options: {
    textScale?: number;
    engine?: boolean;
    glassView?: boolean;
    mode?: 'light' | 'dark';
    theme?: FixtureThemeName;
  } = {},
) {
  let a: Astryx | undefined;
  function Probe(): null {
    a = useAstryx();
    return null;
  }
  recording?.restore();
  recording = createRecordingPlatform(
    options.glassView === true ? {glassView: true} : undefined,
  );
  const tree = renderWithTheme(
    <AstryxCapabilitiesProvider
      isPlatformEnabled={options.engine !== false}
      isHapticsEnabled={false}
      surfaceMaterial="opaque">
      {node}
      <Probe />
    </AstryxCapabilitiesProvider>,
    {
      ...(options.textScale !== undefined
        ? {textScale: options.textScale}
        : null),
      ...(options.mode !== undefined ? {mode: options.mode} : null),
      ...(options.theme !== undefined ? {theme: options.theme} : null),
    },
  );
  return {tree, a: a!};
}
const pressHost = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' &&
      node.props.accessibilityRole === 'button',
  )[0]!;
const texts = (root: ReactTestInstance) =>
  root.findAll(
    node =>
      typeof node.type === 'string' && typeof node.props.children === 'string',
  );

describe('Button surface="glass"', () => {
  it("without the engine's glass view: a capsule at least the touch target tall, padded in its own frame, the glass fill and rim, the words never cut", () => {
    const {tree, a} = render(
      <Button
        id="add"
        label="Add · $5.75"
        icon="plus"
        variant="secondary"
        surface="glass"
        onClick={() => undefined}
      />,
      {engine: false},
    );
    const style = flattenedStyle(pressHost(tree.root));
    expect(style).toMatchObject({
      minHeight: MIN_TOUCH_TARGET,
      borderRadius: 9999,
      paddingHorizontal: GLASS_BUTTON_PADDING,
      gap: GLASS_BUTTON_GAP,
      backgroundColor: a.tokens.color.neutral,
    });
    expect(style.borderWidth).toBe(a.tokens.size.borderWidth);
    const words = texts(tree.root).find(
      node => node.props.children === 'Add · $5.75',
    )!;
    expect(words.props.numberOfLines).toBeUndefined();
    expect(flattenedStyle(words).color).toBe(a.tokens.color.textPrimary);
    expect(pressHost(tree.root).props.accessibilityLabel).toBe('Add · $5.75');
  });

  itWithGlassView(
    "with the engine's glass view: the words and icon sit inside the interactive capsule glass, which carries the padding; the frame is clear",
    () => {
      const onClick = jest.fn();
      const {tree} = render(
        <Button
          id="add"
          label="Add · $5.75"
          icon="plus"
          variant="secondary"
          surface="glass"
          onClick={onClick}
        />,
        {glassView: true},
      );
      const glass = glassViews(tree.root).find(
        node => node.props.testID === 'add-glass',
      )!;
      expect(glass.props.interactive).toBe(true);
      expect(flattenedStyle(glass)).toMatchObject({
        flexGrow: 1,
        flexDirection: 'row',
        minHeight: MIN_TOUCH_TARGET,
        paddingHorizontal: GLASS_BUTTON_PADDING,
        gap: GLASS_BUTTON_GAP,
      });
      expect(flattenedStyle(glass).position).toBeUndefined();
      expect(
        texts(glass).some(node => node.props.children === 'Add · $5.75'),
      ).toBe(true);
      expect(iconGlyphs(glass).length).toBeGreaterThan(0);
      const frame = flattenedStyle(pressHost(tree.root));
      expect(frame).toMatchObject({
        backgroundColor: 'transparent',
        borderWidth: 0,
        paddingHorizontal: 0,
        minHeight: MIN_TOUCH_TARGET,
      });
    },
  );

  it.each(
    ALL_FIXTURE_THEMES.flatMap(theme =>
      (['secondary', 'ghost', 'destructive'] as const).map(
        variant => [theme, variant] as const,
      ),
    ),
  )(
    'dark mode, %s %s: a deep veil (the page colour, 70 % or more) under the words the button draws, which hold 4.5:1 over a white photo',
    (theme, variant) => {
      const {tree} = render(
        <Button
          id="dk"
          label="Add · $5.75"
          variant={variant}
          surface="glass"
          onClick={() => undefined}
        />,
        {engine: false, mode: 'dark', theme},
      );
      const veil = String(flattenedStyle(pressHost(tree.root)).backgroundColor);
      const ink = String(
        flattenedStyle(
          texts(tree.root).find(node => node.props.children === 'Add · $5.75')!,
        ).color,
      );
      // A platform-colour page veils with the theme's black (onLight); with neither a hex colour, the opaque page itself.
      if (!veil.startsWith('#')) {
        return;
      }
      const alpha = parseInt(veil.slice(7, 9), 16) / 255;
      expect(alpha).toBeGreaterThanOrEqual(0.69);
      if (!ink.startsWith('#')) {
        return;
      } // a platform-colour ink cannot be computed here
      const channel = (index: number) =>
        parseInt(veil.slice(1 + index * 2, 3 + index * 2), 16) / 255;
      const onWhite = `#${[0, 1, 2]
        .map(index =>
          Math.round((channel(index) * alpha + (1 - alpha)) * 255)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')}`;
      expect(contrastOf(ink, onWhite)!).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("withAlpha replaces a colour's alpha (an #rrggbbaa page keeps its channels)", () => {
    expect(withAlpha('#11223344', 0.7).toLowerCase()).toBe('#112233b3');
  });

  itWithGlassView(
    "dark mode on the engine's glass: the glass is tinted with the deep veil",
    () => {
      const {tree, a} = render(
        <Button
          id="dg"
          label="Add"
          variant="secondary"
          surface="glass"
          onClick={() => undefined}
        />,
        {glassView: true, mode: 'dark'},
      );
      const glass = glassViews(tree.root).find(
        node => node.props.testID === 'dg-glass',
      )!;
      expect(String(glass.props.tint).toLowerCase()).toBe(
        withAlpha(String(a.tokens.color.backgroundBody), 0.7).toLowerCase(),
      );
    },
  );

  it('primary: the accent ink on the accent; disabled: the disabled words', () => {
    const {tree, a} = render(
      <Button
        id="p"
        label="Buy"
        variant="primary"
        surface="glass"
        onClick={() => undefined}
      />,
      {engine: false},
    );
    expect(
      flattenedStyle(
        texts(tree.root).find(node => node.props.children === 'Buy')!,
      ).color,
    ).toBe(a.tokens.color.onAccent);
    const disabled = render(
      <Button
        id="d"
        label="Buy"
        variant="secondary"
        surface="glass"
        isDisabled
        onClick={() => undefined}
      />,
      {engine: false},
    );
    expect(
      pressHost(disabled.tree.root).props.accessibilityState,
    ).toMatchObject({disabled: true});
  });

  it('grows with the text: at AX5 the words wrap (never cut) and the capsule floor stays the touch target', () => {
    const {tree} = render(
      <Button
        id="ax"
        label="Add to bag · $5.75"
        icon="plus"
        variant="secondary"
        surface="glass"
        onClick={() => undefined}
      />,
      {engine: false, textScale: 3.1},
    );
    const words = texts(tree.root).find(
      node => node.props.children === 'Add to bag · $5.75',
    )!;
    expect(words.props.numberOfLines).toBeUndefined();
    expect(words.props.ellipsizeMode).toBeUndefined();
    expect(flattenedStyle(pressHost(tree.root)).minHeight).toBe(
      MIN_TOUCH_TARGET,
    );
  });

  it('default surface is unchanged (no glass)', () => {
    const {tree} = render(
      <Button id="n" label="Save" onClick={() => undefined} />,
      {engine: false},
    );
    expect(
      tree.root.findAll(node => node.props.testID === 'n-glass'),
    ).toHaveLength(0);
  });
});
