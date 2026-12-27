// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Banner. These tests check what the view tree sets (status colours, toggle, dismiss, accessibility properties), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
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
  findAllByRole,
  findByTestID,
  findByText,
  iconTint,
  isIconGlyph,
  press,
  queryByTestID,
} from '../../test/tree';
import {Button} from '../Button/Button';
import {Text} from '../Text/Text';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Banner} from './Banner';
import {BANNER_CONTRACT} from './Banner.contract';
import {examples} from './Banner.examples';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderBanner(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: () => findByTestID(tree.root, 'b'), a: a as Astryx};
}

/** The status surface: the first host View under the frame. */
const statusSurface = (frame: ReactTestInstance) =>
  frame.findAll(
    node => (node.type as unknown) === 'View' && node !== frame,
  )[0]!;

describe('Banner', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: card, no elevation, not dismissable, collapsible', () => {
    const core = BANNER_CONTRACT.core;
    expect([
      core.container?.default,
      core.elevation?.default,
      core.isDismissable?.default,
      core.collapsible?.default,
    ]).toEqual(['card', 'none', false, true]);
    const {root, a} = renderBanner(
      <Banner id="b" status="info" title="Hello" />,
    );
    expect(flattenedStyle(root())).toMatchObject({
      borderRadius: a.tokens.radius.container,
    });
    expect(flattenedStyle(root()).boxShadow).toBeUndefined();
  });

  it('status: muted surface with no border, on-colour words and icon (core Banner statusStyles); the icon can be replaced', () => {
    const {a} = renderBanner(<Banner id="b" status="info" title="x" />);
    const c = a.tokens.color;
    const looks = {
      info: [c.infoMuted, c.onInfoMuted],
      warning: [c.warningMuted, c.onWarningMuted],
      error: [c.errorMuted, c.onErrorMuted],
      success: [c.successMuted, c.onSuccessMuted],
    } as const;
    for (const [status, [fill, words]] of Object.entries(looks)) {
      const {root, tree} = renderBanner(
        <Banner id="b" status={status as keyof typeof looks} title="Title" />,
      );
      expect(flattenedStyle(statusSurface(root()))).toMatchObject({
        backgroundColor: fill,
        paddingHorizontal: a.tokens.space.s4,
        paddingVertical: a.tokens.space.s3,
      });
      expect(flattenedStyle(statusSurface(root())).borderWidth).toBeUndefined();
      expect(flattenedStyle(findByText(root(), 'Title')).color).toBe(words);
      const glyph = tree.root.findAll(node => isIconGlyph(node))[0]!;
      expect(iconTint(glyph)).toBe(wireColor(words as string));
      expect(glyph.props.accessibilityElementsHidden).toBe(true);
    }
  });

  it('container and elevation', () => {
    const {root, a} = renderBanner(
      <Banner
        id="b"
        status="info"
        title="x"
        container="section"
        elevation="high"
      />,
    );
    expect(flattenedStyle(root()).borderRadius).toBeUndefined();
    expect(flattenedStyle(root()).boxShadow).toEqual(a.tokens.shadow.high);
    expect(flattenedStyle(statusSurface(root())).borderRadius).toBe(0);
  });

  it('collapsible: children start collapsed behind a header toggle; false keeps them visible with no toggle', () => {
    const {root, tree} = renderBanner(
      <Banner id="b" status="error" title="Errors">
        <Text>Email is required.</Text>
      </Banner>,
    );
    const toggle = () => findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(toggle(), {
      role: 'button',
      label: 'More, Errors',
      state: {expanded: false},
    });
    expect(
      root().findAll(node => node.props.children === 'Email is required.'),
    ).toHaveLength(0);
    press(toggle());
    expect(toggle().props.accessibilityState).toMatchObject({expanded: true});
    expect(findByText(root(), 'Email is required.')).toBeTruthy();
    const open = renderBanner(
      <Banner id="b" status="error" title="Errors" collapsible={false}>
        Details
      </Banner>,
    );
    expect(findByText(open.root(), 'Details')).toBeTruthy();
    expect(findAllByRole(open.tree.root, 'button')).toHaveLength(0);
    // No children: no toggle.
    expect(
      findAllByRole(
        renderBanner(<Banner id="b" status="info" title="x" />).tree.root,
        'button',
      ),
    ).toHaveLength(0);
  });

  it('dismiss: the banner hides itself and calls onDismiss; named "Dismiss <title>" unless dismissLabel is given', () => {
    const onDismiss = jest.fn();
    const {tree} = renderBanner(
      <Banner
        id="b"
        status="info"
        title="Update ready"
        isDismissable
        onDismiss={onDismiss}
      />,
    );
    const [dismiss] = findAllByRole(tree.root, 'button');
    expectAccessible(dismiss!, {role: 'button', label: 'Dismiss Update ready'});
    press(dismiss!);
    expect(onDismiss).toHaveBeenCalledWith();
    expect(queryByTestID(tree.root, 'b')).toBeNull();
    const custom = renderBanner(
      <Banner
        id="b"
        status="info"
        title="x"
        isDismissable
        dismissLabel="Close notice"
      />,
    );
    expectAccessible(findAllByRole(custom.tree.root, 'button')[0]!, {
      label: 'Close notice',
    });
    // It hides itself without onDismiss too.
    press(findAllByRole(custom.tree.root, 'button')[0]!);
    expect(queryByTestID(custom.tree.root, 'b')).toBeNull();
  });

  it('endContent sits in the header with the status words available to inherit', () => {
    const {root, a} = renderBanner(
      <Banner
        id="b"
        status="warning"
        title="T"
        endContent={<Text color="inherit">Inherited</Text>}
      />,
    );
    expect(flattenedStyle(findByText(root(), 'Inherited')).color).toBe(
      a.tokens.color.onWarningMuted,
    );
  });

  it('accessibility: the frame is not an element; title then description; never announced', () => {
    const {root, tree} = renderBanner(
      <Banner
        id="b"
        status="error"
        title="Payment failed"
        description="Check your card."
      />,
    );
    expect(root().props.accessible).toBeUndefined();
    expect(root().props.accessibilityLiveRegion).toBeUndefined();
    const texts = root()
      .findAll(node => (node.type as unknown) === 'Text')
      .map(node => node.props.children);
    expect(texts.indexOf('Payment failed')).toBeLessThan(
      texts.indexOf('Check your card.'),
    );
    act(() =>
      tree.update(
        themedElement(
          <>
            <Banner id="b" status="success" title="Paid" />
          </>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('accessibility: the message is one text element that leads with the status word (strings catalog); the icon is silent', () => {
    const statuses = {
      info: 'Information',
      success: 'Success',
      warning: 'Warning',
      error: 'Error',
    } as const;
    for (const [status, word] of Object.entries(statuses)) {
      const {tree} = renderBanner(
        <Banner
          id="b"
          status={status as keyof typeof statuses}
          title="System maintenance scheduled"
          description="The platform will be down."
        />,
      );
      expectAccessible(findByTestID(tree.root, 'b-message'), {
        role: 'text',
        label: `${word}, System maintenance scheduled, The platform will be down.`,
        accessible: true,
      });
    }
    const titleOnly = renderBanner(
      <Banner id="b" status="warning" title="Low storage" isDismissable />,
    );
    expectAccessible(findByTestID(titleOnly.tree.root, 'b-message'), {
      label: 'Warning, Low storage',
    });
    // The dismiss button stays a separate element after the message.
    expect(
      focusableNodes(titleOnly.tree.root).map(
        node => node.props.testID ?? node.props.accessibilityLabel,
      ),
    ).toEqual(['b-message', 'Dismiss Low storage']);
    const localized = renderWithTheme(
      <Banner id="b" status="error" title="Échec" />,
      {strings: {statusError: 'Erreur'}},
    );
    expectAccessible(findByTestID(localized.root, 'b-message'), {
      label: 'Erreur, Échec',
    });
    act(() => localized.unmount());
  });

  it('base props: id → testID + nativeID on the frame; isHidden hides it', () => {
    expect(
      renderBanner(<Banner id="b" status="info" title="x" />).root().props
        .nativeID,
    ).toBe('b');
    const hidden = renderBanner(
      <Banner id="b" status="info" title="x" isHidden />,
    ).root();
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Banner id="b" status="info" title="T" description="D" />,
      root => [
        statusSurface(findByTestID(root, 'b')),
        findByText(root, 'T'),
        findByText(root, 'D'),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Banner id="b" status="info" title="x" />);
    });
    expect(findByTestID(tree!.root, 'b')).toBeTruthy();
  });
});

describe('Banner endContent at compact width (demo-board gap)', () => {
  it('moves endContent under the words below 480 dp, and keeps it beside them when wider', () => {
    const tree = renderWithTheme(
      <Banner
        id="b"
        status="info"
        title="Update ready"
        endContent={<Button label="Install" />}
      />,
    );
    const frame = tree.root.findAll(
      node =>
        node.props.testID === 'b' && typeof node.props.onLayout === 'function',
    )[0]!;
    act(() =>
      frame.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 360, height: 60}},
      }),
    );
    expect(queryByTestID(tree.root, 'b-end-below')).not.toBeNull();
    act(() =>
      frame.props.onLayout({
        nativeEvent: {layout: {x: 0, y: 0, width: 640, height: 60}},
      }),
    );
    expect(queryByTestID(tree.root, 'b-end-below')).toBeNull();
  });
});
