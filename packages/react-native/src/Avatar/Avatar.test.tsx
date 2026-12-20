// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Avatar. These tests check what the view tree sets (frames, fallbacks, press wiring, accessibility properties), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Dimensions, Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {composite, contrastOver} from '../../test/contrast';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
  type FixtureThemeName,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {TooltipHostContext} from '../internal/tooltip';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Item} from '../Item/Item';
import {List} from '../List/List';
import {ListItem} from '../List/ListItem';
import {Avatar} from './Avatar';
import {AVATAR_CONTRACT} from './Avatar.contract';
import {examples} from './Avatar.examples';
import {AVATAR_SIZE_DP} from './Avatar.styles';
import {AvatarStatusDot} from './AvatarStatusDot';
import {
  initialsAtTextSize,
  initialsOf,
  resetInitialsCache,
} from './internal/initials';
import {resetAvatarWarnings} from './internal/warnings';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderAvatar(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'av'), a: a as Astryx};
}

const images = (root: ReactTestInstance) =>
  root.findAll(node => (node.type as unknown) === 'Image');

describe('Avatar', () => {
  beforeEach(() => resetAvatarWarnings());

  it('a plain image is never measured as a press target (first: no other tree is mounted yet)', async () => {
    const tree = renderWithTheme(
      <Avatar name="Jane Doe" size="xsm" tooltip={false} />,
    );
    for (const node of tree.root.findAll(
      n =>
        n.instance != null && typeof n.instance.measureInWindow === 'function',
    )) {
      node.instance.measureInWindow = (
        cb: (x: number, y: number, w: number, h: number) => void,
      ) => cb(0, 0, 17, 17);
    }
    const measured = await targetAuditRegistry.measureAll();
    expect(measured.filter(entry => entry.width === 17)).toEqual([]);
    act(() => tree.unmount());
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md circle by default; each named size and shape', () => {
    expect(AVATAR_CONTRACT.core.size?.default).toBe('md');
    expect(AVATAR_CONTRACT.core.shape?.default).toBe('circle');
    const {root, a} = renderAvatar(<Avatar id="av" name="Jane Doe" />);
    expect(flattenedStyle(root)).toMatchObject({
      width: 36,
      height: 36,
      borderRadius: a.tokens.radius.full,
    });
    for (const size of ['xsm', 'sm', 'md', 'lg', 'xl'] as const) {
      expect(
        flattenedStyle(
          renderAvatar(<Avatar id="av" name="J" size={size} />).root,
        ).width,
      ).toBe(AVATAR_SIZE_DP[size]);
    }
    // Core's pixel sizes (library divergence from upstream's named-only projection): drawn at that many dp.
    for (const size of [
      16, 20, 24, 32, 36, 40, 48, 60, 64, 72, 96, 128, 144, 180,
    ] as const) {
      const style = flattenedStyle(
        renderAvatar(<Avatar id="av" name="J" size={size} />).root,
      );
      expect([style.width, style.height]).toEqual([size, size]);
    }
    expect(AVATAR_CONTRACT.core.size?.values).toEqual([
      'xsm',
      'sm',
      'md',
      'lg',
      'xl',
      16,
      20,
      24,
      32,
      36,
      40,
      48,
      60,
      64,
      72,
      96,
      128,
      144,
      180,
    ]);
    expect(AVATAR_CONTRACT.divergesFromUpstream).toEqual([
      'onPress',
      'tooltip',
      'initials',
      'color',
      'size',
    ]);
    expect(
      flattenedStyle(renderAvatar(<Avatar id="av" shape="rounded" />).root)
        .borderRadius,
    ).toBe(a.tokens.radius.element);
    expect(
      flattenedStyle(renderAvatar(<Avatar id="av" shape="square" />).root)
        .borderRadius,
    ).toBe(a.tokens.radius.none);
  });

  it('initials: first visible mark of the first and last words, punctuation skipped', () => {
    expect(initialsOf('Jane Doe')).toBe('JD');
    expect(initialsOf('jane van der doe')).toBe('JD');
    expect(initialsOf('Grace')).toBe('G');
    expect(initialsOf('(Ada) "Lovelace"')).toBe('AL');
    expect(initialsOf('2nd Team')).toBe('2T');
    expect(initialsOf('🎉 Party')).toBe('🎉P');
    expect(initialsOf('— ?')).toBe('');
    expect(initialsOf(undefined)).toBe('');
  });

  it('fallback chain: src, then fallbackSrc on a load error, then initials, then the silhouette', () => {
    const {tree} = renderAvatar(
      <Avatar
        id="av"
        name="Jane Doe"
        src="https://example.com/a.png"
        fallbackSrc="https://example.com/b.png"
      />,
    );
    expect(images(tree.root)[0]!.props.source).toEqual({
      uri: 'https://example.com/a.png',
    });
    act(() => images(tree.root)[0]!.props.onError());
    expect(images(tree.root)[0]!.props.source).toEqual({
      uri: 'https://example.com/b.png',
    });
    act(() => images(tree.root)[0]!.props.onError());
    expect(images(tree.root)).toHaveLength(0);
    expect(findByText(tree.root, 'JD')).toBeTruthy();
    // A new source is tried again.
    act(() =>
      tree.update(
        themedElement(
          <Avatar id="av" name="Jane Doe" src="https://example.com/c.png" />,
        ),
      ),
    );
    expect(images(tree.root)[0]!.props.source).toEqual({
      uri: 'https://example.com/c.png',
    });
    const silhouette = renderAvatar(<Avatar id="av" />);
    expect(images(silhouette.tree.root)).toHaveLength(0);
    expect(
      silhouette.root.findAll(node => (node.type as unknown) === 'Text'),
    ).toHaveLength(0);
  });

  it('accessibility: an image named by alt, else name, with the status label; unnamed is decorative', () => {
    expectAccessible(renderAvatar(<Avatar id="av" name="Jane Doe" />).root, {
      role: 'image',
      label: 'Jane Doe',
      accessible: true,
    });
    expectAccessible(
      renderAvatar(<Avatar id="av" name="Jane Doe" alt="Jane, product lead" />)
        .root,
      {role: 'image', label: 'Jane, product lead'},
    );
    const withStatus = renderAvatar(
      <Avatar
        id="av"
        name="Jane Doe"
        status={<AvatarStatusDot label="Online" />}
      />,
    );
    expectAccessible(withStatus.root, {
      role: 'image',
      label: 'Jane Doe, Online',
    });
    expectSingleFocusable(withStatus.tree.root);
    const unnamed = renderAvatar(<Avatar id="av" tooltip={false} />).root;
    expect(unnamed.props.accessible).toBe(false);
    expect(unnamed.props.accessibilityElementsHidden).toBe(true);
    // The photo itself is never a separate element.
    expect(
      images(
        renderAvatar(
          <Avatar id="av" name="J" src="https://example.com/a.png" />,
        ).tree.root,
      )[0]!.props.accessible,
    ).toBe(false);
  });

  it('Android 9+: a named plain avatar is screenReaderFocusable, not keyboard-focusable, and kept whole (collapsable false); in an Item row only the row is keyboard-focusable', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(28);
    try {
      const plain = renderAvatar(
        <Avatar id="av" name="Jane Doe" tooltip={false} />,
      ).root;
      expect(plain.props.accessible).toBe(false);
      expect(plain.props.screenReaderFocusable).toBe(true);
      expect(plain.props.collapsable).toBe(false);
      expectAccessible(plain, {role: 'image', label: 'Jane Doe'});
      const row = renderWithTheme(
        <Item
          id="row"
          label="Jane Doe"
          startContent={<Avatar id="av" name="Jane Doe" size={40} />}
          onClick={() => {}}
        />,
      );
      const avatar = findByTestID(row.root, 'av');
      expect(avatar.props.accessible).toBe(false);
      expect(avatar.props.focusable).not.toBe(true);
      expect(avatar.props.screenReaderFocusable).toBe(true);
      expect(avatar.props.collapsable).toBe(false);
    } finally {
      version.mockRestore();
      os.restore();
    }
  });

  it('preservation, Android 8.1 and older: a named plain avatar stays accessible (no screenReaderFocusable there)', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    const version = jest.spyOn(Platform, 'Version', 'get').mockReturnValue(27);
    try {
      const plain = renderAvatar(
        <Avatar id="av" name="Jane Doe" tooltip={false} />,
      ).root;
      expect(plain.props.accessible).toBe(true);
      expect(plain.props.screenReaderFocusable).toBeUndefined();
      expect(plain.props.collapsable).toBeUndefined();
      expectAccessible(plain, {role: 'image', label: 'Jane Doe'});
    } finally {
      version.mockRestore();
      os.restore();
    }
  });

  it('press: onClick makes a button; href a link opened after onClick; both named by the person', () => {
    const onClick = jest.fn();
    const button = renderAvatar(
      <Avatar id="av" name="Jane Doe" onClick={onClick} />,
    );
    expectAccessible(button.root, {role: 'button', label: 'Jane Doe'});
    press(button.root);
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(onClick.mock.calls[0]).toEqual([]);
    const order: string[] = [];
    const openURL = jest.fn((href: string) => {
      order.push(`open ${href}`);
    });
    const link = renderAvatar(
      <LinkContext.Provider value={{openURL}}>
        <Avatar
          id="av"
          name="Jane Doe"
          href="https://example.com/jane"
          onClick={() => order.push('click')}
        />
      </LinkContext.Provider>,
    );
    expectAccessible(link.root, {role: 'link', label: 'Jane Doe'});
    press(link.root);
    expect(order).toEqual(['click', 'open https://example.com/jane']);
  });

  it('warns once in development when an interactive avatar has no name or alt', () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    renderAvatar(<Avatar id="av" onClick={() => undefined} />);
    renderAvatar(<Avatar id="av" onClick={() => undefined} />);
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]![0])).toMatch(/needs `name` or `alt`/);
    warn.mockRestore();
  });

  it('tooltip: the name by default, a string instead, none for false; long press shows it on the host', () => {
    const show = jest.fn();
    const hide = jest.fn();
    const host = {show, hide};
    const render = (tooltip?: string | boolean) =>
      renderAvatar(
        <TooltipHostContext.Provider value={host}>
          <Avatar
            id="av"
            name="Jane Doe"
            {...(tooltip !== undefined ? {tooltip} : null)}
          />
        </TooltipHostContext.Provider>,
      );
    const pressable = (r: {tree: renderer.ReactTestRenderer}) =>
      r.tree.root.find(
        node =>
          typeof node.type !== 'string' &&
          typeof node.props.onLongPress === 'function',
      );
    const byName = render();
    const target = pressable(byName);
    expect(target.props.onLongPress).toBeInstanceOf(Function);
    // The default tooltip repeats the name, so it is not also the hint.
    expect(byName.root.props.accessibilityHint).toBeUndefined();
    for (const node of byName.tree.root.findAll(
      n =>
        n.instance != null && typeof n.instance.measureInWindow === 'function',
    )) {
      node.instance.measureInWindow = (
        cb: (x: number, y: number, w: number, h: number) => void,
      ) => cb(1, 2, 36, 36);
    }
    act(() => target.props.onLongPress());
    expect(show).toHaveBeenCalledWith('Jane Doe', {
      x: 1,
      y: 2,
      width: 36,
      height: 36,
    });
    act(() => target.props.onPressOut());
    expect(hide).toHaveBeenCalled();
    const custom = render('Jane Doe · Design');
    expect(custom.root.props.accessibilityHint).toBe('Jane Doe · Design');
    // Not interactive: still an image, with no press handler.
    expect(custom.root.props.accessibilityRole).toBe('image');
    expect(pressable(custom).props.onPress).toBeUndefined();
    const none = render(false);
    expect(
      none.tree.root.findAll(
        node => typeof node.props.onLongPress === 'function',
      ),
    ).toHaveLength(0);
  });

  it('in an Item or List row an omitted tooltip is off (no second press target per row); an explicit one is kept', () => {
    // The avatars that are long-press targets of their own.
    const pressTargets = (tree: renderer.ReactTestRenderer) =>
      tree.root
        .findAll(node => node.type === Avatar)
        .filter(
          avatar =>
            avatar.findAll(node => typeof node.props.onLongPress === 'function')
              .length > 0,
        );
    // Alone: the name is the tooltip, so the avatar is a long-press target.
    expect(
      pressTargets(renderWithTheme(<Avatar name="Jane Doe" size="sm" />)),
    ).toHaveLength(1);
    // In a row (Item, and List's ListItem, which draws an Item): a plain image; the row owns the press and long press.
    const inItem = renderWithTheme(
      <Item
        label="Jane Doe"
        startContent={<Avatar name="Jane Doe" size="sm" />}
        onClick={() => undefined}
      />,
    );
    expect(pressTargets(inItem)).toHaveLength(0);
    const inList = renderWithTheme(
      <List>
        <ListItem
          label="Jane Doe"
          startContent={<Avatar name="Jane Doe" size="sm" />}
        />
      </List>,
    );
    expect(pressTargets(inList)).toHaveLength(0);
    // Asked for explicitly, a row avatar still has it.
    expect(
      pressTargets(
        renderWithTheme(
          <Item
            label="Row"
            endContent={<Avatar name="Jane Doe" size="sm" tooltip />}
          />,
        ),
      ),
    ).toHaveLength(1);
    expect(
      pressTargets(
        renderWithTheme(
          <Item
            label="Row"
            endContent={<Avatar name="Jane Doe" size="sm" tooltip="Jane Doe" />}
          />,
        ),
      ),
    ).toHaveLength(1);
  });

  it('initials are sized to the avatar, not the text size: they draw at 40 % of the frame at every text size (no ellipsis, never cut)', () => {
    // React Native's Jest window reports a font scale of 2: the style is divided by it so the drawn size is the frame's share.
    const {fontScale} = Dimensions.get('window');
    expect(fontScale).not.toBe(1);
    for (const size of ['xsm', 'sm', 'md', 'xl'] as const) {
      for (const textScale of [1, 2, 3.1]) {
        const tree = renderWithTheme(<Avatar name="Kai Okafor" size={size} />, {
          textScale,
        });
        const text = tree.root.find(
          node =>
            (node.type as unknown) === 'Text' && node.props.children === 'KO',
        );
        expect(text.props.dynamicTypeRamp).toBeUndefined();
        expect(text.props.numberOfLines).toBe(1);
        const style = flattenedStyle(text);
        expect((style.fontSize as number) * fontScale).toBeCloseTo(
          Math.round(AVATAR_SIZE_DP[size] * 0.4),
          5,
        );
        expect((style.lineHeight as number) * fontScale).toBeLessThanOrEqual(
          AVATAR_SIZE_DP[size],
        );
        act(() => tree.unmount());
      }
    }
    expect(initialsAtTextSize({fontSize: 10, lineHeight: 12}, 1)).toBeNull();
    expect(initialsAtTextSize({fontSize: 10, lineHeight: 12}, 2.5)).toEqual({
      fontSize: 4,
      lineHeight: 4.8,
    });
  });

  it('initials: one grapheme segmenter for the module and each name worked out once (they recur across rows and renders)', () => {
    resetInitialsCache();
    const Real = (
      Intl as unknown as {Segmenter?: new (...args: unknown[]) => unknown}
    ).Segmenter;
    if (Real === undefined) {
      return;
    } // engines without Intl.Segmenter split by code point (covered above)
    let made = 0;
    const Counting = function (this: unknown, ...args: unknown[]) {
      made += 1;
      return new Real(...args);
    } as unknown as new (...args: unknown[]) => unknown;
    (Intl as unknown as {Segmenter: unknown}).Segmenter = Counting;
    try {
      for (let i = 0; i < 50; i += 1) {
        expect(initialsOf('Kai Okafor')).toBe('KO');
      }
      expect(initialsOf('Grace Hopper')).toBe('GH');
      expect(initialsOf('👩‍💻 Coder')).toBe('👩‍💻C');
      expect(made).toBe(1);
    } finally {
      (Intl as unknown as {Segmenter: unknown}).Segmenter = Real;
      resetInitialsCache();
    }
  });

  it('press targets register with the audit; a non-interactive avatar without a tooltip does not', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(
      <Avatar name="Jane Doe" size="xsm" onClick={() => undefined} />,
    );
    expect(targetAuditRegistry.size()).toBe(before + 1);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('status slot: the dot sits in the corner of the frame and is not clipped by it', () => {
    const {root} = renderAvatar(
      <Avatar
        id="av"
        name="J D"
        shape="square"
        status={<AvatarStatusDot id="dot" label="Online" />}
      />,
    );
    let node: ReactTestInstance | null = findByTestID(root, 'dot').parent;
    while (
      node &&
      node !== root &&
      flattenedStyle(node).position !== 'absolute'
    ) {
      node = node.parent;
    }
    expect(node).not.toBe(root);
    expect(flattenedStyle(node!).end).toBeLessThan(0);
    // The holder is a sibling of the clipping frame, not inside it.
    expect(flattenedStyle(node!.parent!).overflow).not.toBe('hidden');
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(renderAvatar(<Avatar id="av" name="J" />).root.props.nativeID).toBe(
      'av',
    );
    const hidden = renderAvatar(
      <Avatar id="av" name="J" isHidden onClick={() => undefined} />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
    expect(
      queryByTestID(
        renderAvatar(<Avatar id="av" name="J" />).tree.root,
        'missing',
      ),
    ).toBeNull();
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <Avatar name="Jane Doe" status={<AvatarStatusDot label="Online" />} />,
    );
    act(() =>
      tree.update(
        themedElement(
          <Avatar
            name="Jane Doe"
            status={<AvatarStatusDot variant="error" label="Busy" />}
          />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  /** The frame: the clipped view that holds the photo, initials or silhouette. */
  const frameOf = (root: ReactTestInstance) =>
    root.findAll(
      node =>
        (node.type as unknown) === 'View' &&
        flattenedStyle(node).overflow === 'hidden',
    )[0] as ReactTestInstance;

  it('fallback: a gray fill and a ring that read on muted, body and card surfaces in every theme and mode; a photo has no ring', () => {
    // Round-5 review: bare initials on a muted stage (iOS) and on a dark panel (Android) — the fill equalled the surface.
    for (const theme of ['neutral', 'y2k', 'default'] as FixtureThemeName[]) {
      for (const mode of ['light', 'dark'] as const) {
        for (const node of [
          <Avatar id="av" name="Jane Doe" />,
          <Avatar id="av" />,
        ]) {
          let a: Astryx | undefined;
          const tree = renderWithTheme(
            <>
              {node}
              <Probe onValue={value => (a = value)} />
            </>,
            {theme, mode},
          );
          const c = a!.tokens.color;
          const frame = flattenedStyle(frameOf(findByTestID(tree.root, 'av')));
          expect(frame).toMatchObject({
            backgroundColor: c.backgroundGray,
            borderColor: c.borderEmphasized,
            borderWidth: a!.tokens.size.borderWidth,
          });
          expect(a!.tokens.size.borderWidth).toBeGreaterThan(0);
          for (const surface of [
            c.backgroundMuted,
            c.backgroundBody,
            c.backgroundCard,
          ]) {
            const bg = composite(c.backgroundBody, surface);
            const edge = Math.max(
              contrastOver(c.backgroundGray, bg),
              contrastOver(c.borderEmphasized, bg),
            );
            expect({theme, mode, surface, readable: edge >= 1.3}).toEqual({
              theme,
              mode,
              surface,
              readable: true,
            });
            // The initials read on the fill (WCAG AA for text), Y2K dark included, where the gray fill is light.
            const fill = composite(c.backgroundBody, surface, c.backgroundGray);
            expect({
              theme,
              mode,
              initials: contrastOver(c.textGray, fill) >= 4.5,
            }).toEqual({theme, mode, initials: true});
          }
          const initials = tree.root.findAll(
            n => (n.type as unknown) === 'Text',
          );
          if (initials.length) {
            expect(flattenedStyle(initials[0]!).color).toBe(c.textGray);
          }
          act(() => tree.unmount());
        }
      }
    }
    const photo = renderAvatar(
      <Avatar id="av" name="Jane Doe" src="https://example.com/a.png" />,
    );
    expect(flattenedStyle(frameOf(photo.root)).borderWidth).toBeUndefined();
    act(() => images(photo.tree.root)[0]!.props.onError());
    expect(flattenedStyle(frameOf(photo.root)).borderColor).toBe(
      photo.a.tokens.color.borderEmphasized,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    // Frame sizes are core's documented avatar pixel sizes, identical under every theme.
    expectTwoThemes(
      <Avatar id="av" name="Jane Doe" shape="rounded" />,
      root => [findByTestID(root, 'av'), frameOf(root), findByText(root, 'JD')],
      {allowEqual: ['width', 'height', 'fontSize', 'lineHeight']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Avatar id="av" name="Jane Doe" />);
    });
    expect(findByTestID(tree!.root, 'av')).toBeTruthy();
  });
});
