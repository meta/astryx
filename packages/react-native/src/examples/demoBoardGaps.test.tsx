// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Demo-board library gaps (branch demo-lib-core): what the view tree sets for the new props — icon names
 * and their platform symbols, Text status colours and shrink-to-fit, Avatar initials and palette colour, Badge and Token
 * spoken names, Button toggle state, Link icon, Card background roles, ProgressBar value words, AstryxProvider token
 * overrides. Not what a device draws or a screen reader says.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {Avatar, avatarColorForHue} from '../Avatar/Avatar';
import {Badge} from '../Badge/Badge';
import {Button} from '../Button/Button';
import {Card} from '../Card/Card';
import {Icon} from '../Icon/Icon';
import {ADDITION_ICON_NAMES} from '../icons/registry';
import {Link} from '../Link/Link';
import {SYMBOL_NAMES} from '../platform/capabilities/symbolNames';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Text} from '../Text/Text';
import {AstryxProvider} from '../theme/AstryxProvider';
import {
  tokenOverridesFromCssVariables,
  withTokenOverrides,
} from '../theme/tokenOverrides';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {defaultTheme} from '../theme/generated/defaultTheme';
import {Token} from '../Token/Token';

const NEW_ICONS = [
  'chart',
  'inbox',
  'cart',
  'bag',
  'star',
  'starFill',
  'mail',
  'sparkle',
  'flag',
  'bolt',
  'undo',
  'refresh',
  'history',
  'creditCard',
  'wallet',
  'banknote',
  'truck',
  'mapPin',
  'diagram',
  'paperclip',
  'smiley',
  'atSign',
  'minus',
  'list',
  'arrowRight',
] as const;

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

describe('demo-board library gaps', () => {
  it('icons: the 25 new names are built in, each with a platform symbol, and draw in every theme', () => {
    for (const name of NEW_ICONS) {
      expect(ADDITION_ICON_NAMES).toContain(name);
      expect(SYMBOL_NAMES[name].ios).not.toBeNull();
      expect(SYMBOL_NAMES[name].android).not.toBeNull();
    }
    for (const theme of ['neutral', 'y2k', 'gothic'] as const) {
      const tree = renderWithTheme(
        <>
          {NEW_ICONS.map(name => (
            <Icon key={name} icon={name} label={name} />
          ))}
        </>,
        {theme},
      );
      expect(
        tree.root.findAll(
          node =>
            node.props.accessibilityRole === 'image' &&
            typeof node.type === 'string',
        ),
      ).toHaveLength(NEW_ICONS.length);
    }
  });

  it('Text: status colours are the theme text tokens; adjustsFontSizeToFit sets one shrinking line', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Text color="success">ok</Text>
        <Text color="error">no</Text>
        <Text hasShrinkToFit minimumScale={0.5}>
          Supercalifragilistic
        </Text>
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const texts = tree.root.findAllByType(RNText);
    expect(flattenedStyle(texts[0]!).color).toBe(a!.tokens.color.textSuccess);
    expect(flattenedStyle(texts[1]!).color).toBe(a!.tokens.color.textError);
    expect(texts[2]!.props).toMatchObject({
      adjustsFontSizeToFit: true,
      numberOfLines: 1,
      minimumFontScale: 0.5,
    });
  });

  it('Avatar: given initials and the palette pairing; avatarColorForHue picks the nearest palette colour', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Avatar name="María José Carreño" initials="MJ" color="teal" />
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const initials = tree.root
      .findAllByType(RNText)
      .find(node => node.props.children === 'MJ');
    expect(initials).toBeDefined();
    expect(flattenedStyle(initials!).color).toBe(a!.tokens.color.textTeal);
    expect(avatarColorForHue(0)).toBe('red');
    expect(avatarColorForHue(215)).toBe('blue');
    expect(avatarColorForHue(-40)).toBe('pink');
    expect(avatarColorForHue(Number.NaN)).toBe('gray');
  });

  it("Badge and Token take the caller's spoken words", () => {
    const tree = renderWithTheme(
      <>
        <Badge label="3" accessibilityLabel="3 unread" />
        <Token
          label="Category"
          onRemove={() => undefined}
          removeLabel="Remove filter Category"
        />
      </>,
    );
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === '3 unread' &&
          typeof node.type === 'string',
      ).length,
    ).toBeGreaterThan(0);
    expect(
      tree.root.findAll(
        node =>
          node.props.accessibilityLabel === 'Remove filter Category' &&
          node.props.accessibilityRole === 'button',
      ).length,
    ).toBeGreaterThan(0);
  });

  it('Button isPressed is a toggle that reports the next state', () => {
    const changes: boolean[] = [];
    const tree = renderWithTheme(
      <Button
        label="Like"
        isPressed={false}
        onPressedChange={next => changes.push(next)}
        id="like"
      />,
    );
    const target = tree.root.findAll(
      node =>
        node.props.testID === 'like' &&
        typeof node.props.onPress === 'function',
    )[0]!;
    expect(
      JSON.stringify(target.props.accessibilityState ?? {}) +
        String(target.props.accessibilityRole),
    ).toMatch(/checked|selected|togglebutton/);
    target.props.onPress();
    expect(changes).toEqual([true]);
  });

  it('Link draws its icon inside the press target; Card body/surface use the background roles; ProgressBar shows value words', () => {
    let a: Astryx | undefined;
    const tree = renderWithTheme(
      <>
        <Link icon="chevronLeft" onClick={() => undefined}>
          All orders
        </Link>
        <Card variant="body" id="body-card">
          x
        </Card>
        <ProgressBar
          label="Steps"
          value={3}
          max={5}
          hasValueLabel
          valueText="3 of 5 steps"
        />
        <Probe onValue={value => (a = value)} />
      </>,
    );
    const link = tree.root.findAll(
      node => node.props.accessibilityRole === 'link',
    )[0]!;
    expect(
      link.findAll(
        node =>
          node.props.accessibilityRole !== 'link' &&
          typeof node.type === 'string' &&
          'tintColor' in (flattenedStyle(node) ?? {}),
      ).length +
        link.findAll(
          node =>
            typeof node.type !== 'string' &&
            (node.type as {name?: string}).name === 'Icon',
        ).length,
    ).toBeGreaterThan(0);
    const card = tree.root.findAll(
      node =>
        node.props.testID === 'body-card' && typeof node.type === 'string',
    )[0]!;
    expect(flattenedStyle(card).backgroundColor).toBe(
      a!.tokens.color.backgroundBody,
    );
    expect(
      tree.root
        .findAllByType(RNText)
        .some(node => node.props.children === '3 of 5 steps'),
    ).toBe(true);
  });

  it('AstryxProvider tokens lay values over the theme per mode; CSS variable names map to token groups', () => {
    let a: Astryx | undefined;
    renderWithTheme(
      <AstryxProvider
        theme={defaultTheme}
        tokens={{light: {color: {accent: '#123456'}, radius: {container: 3}}}}
        mode="light">
        <Probe onValue={value => (a = value)} />
      </AstryxProvider>,
    );
    expect(a!.tokens.color.accent).toBe('#123456');
    // The accent family follows (the default theme keeps these equal to its accent); onAccent reads on the new accent.
    expect(a!.tokens.color.textAccent).toBe('#123456');
    expect(a!.tokens.color.iconAccent).toBe('#123456');
    expect(a!.tokens.focus.outlineColor).toBe('#123456');
    expect(a!.tokens.color.onAccent).toBe('#ffffffff');
    expect(a!.tokens.color.accentMuted).toBe('#12345633');
    // A theme whose accentMuted is an opaque colour of its own keeps it, and says so in development.
    const warnMuted = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    let n: Astryx | undefined;
    renderWithTheme(
      <AstryxProvider
        tokens={{light: {color: {accent: '#654321'}}}}
        mode="light">
        <Probe onValue={value => (n = value)} />
      </AstryxProvider>,
    );
    expect(n!.tokens.color.accent).toBe('#654321');
    expect(warnMuted).toHaveBeenCalledWith(
      expect.stringContaining('accentMuted is an opaque colour of its own'),
    );
    warnMuted.mockRestore();
    expect(a!.tokens.radius.container).toBe(3);
    expect(
      tokenOverridesFromCssVariables({
        '--color-background-body': '#fafafa',
        'radius-container': 12,
        'font-size-body': 14,
      }),
    ).toEqual({color: {backgroundBody: '#fafafaff'}, radius: {container: 12}});
    // A core theme fragment: var() within the map, light-dark() per mode, color-mix(), px and rem lengths.
    const fragment = {
      '--color-background-blue': '#dbeafe',
      '--color-info-muted': 'var(--color-background-blue)',
      '--color-accent': 'light-dark(#2563eb, #60a5fa)',
      '--color-accent-muted':
        'color-mix(in srgb, var(--color-accent) 20%, transparent)',
      '--radius-container': '12px',
      '--space-s4': '1rem',
      '--color-text-primary': 'light-dark(oklch(0.2 0 0), white)',
    };
    expect(tokenOverridesFromCssVariables(fragment, 'light')).toEqual({
      color: {
        backgroundBlue: '#dbeafeff',
        infoMuted: '#dbeafeff',
        accent: '#2563ebff',
        accentMuted: '#2563eb33',
        textPrimary: '#161616ff',
      },
      radius: {container: 12},
      space: {s4: 16},
    });
    expect(
      tokenOverridesFromCssVariables(fragment, 'dark').color,
    ).toMatchObject({
      accent: '#60a5faff',
      accentMuted: '#60a5fa33',
      textPrimary: '#ffffffff',
    });
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    expect(
      tokenOverridesFromCssVariables({
        '--color-accent': 'var(--missing)',
        '--color-border': '#000',
      }),
    ).toEqual({color: {border: '#000000ff'}});
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('cannot read: color-accent'),
    );
    // Core's spacing names (`--spacing-<n>`, `-` → `_`) reach the space tokens; `space-` reads the same way.
    expect(
      tokenOverridesFromCssVariables({
        '--spacing-4': '20px',
        '--spacing-2': '0.5rem',
        '--spacing-0-5': 3,
        'space-6': '28px',
        '--space-s1_5': '7px',
      }),
    ).toEqual({
      space: {s4: 20, s2: 8, s0_5: 3, s6: 28, s1_5: 7},
    });
    // A name in a read group with no token here is left out with a warning, never dropped silently.
    expect(
      tokenOverridesFromCssVariables({
        '--spacing-13': '60px',
        '--color-brand-glow': '#fff',
        '--radius-pill': '99px',
        '--radius-element': '6px',
      }),
    ).toEqual({radius: {element: 6}});
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining(
        'no token here: spacing-13, color-brand-glow, radius-pill',
      ),
    );
    warn.mockRestore();
    expect(withTokenOverrides(defaultTheme, undefined)).toBe(defaultTheme);
    const once = withTokenOverrides(defaultTheme, {
      dark: {color: {accent: '#000000'}},
    });
    expect(
      withTokenOverrides(defaultTheme, {dark: {color: {accent: '#000000'}}}),
    ).toBe(once);
    expect(once.light).toBe(defaultTheme.light);
    expect((once.dark.color as unknown as Record<string, unknown>).accent).toBe(
      '#000000',
    );
  });
});
