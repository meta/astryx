// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * LinkProvider. These tests check what the provider passes to the links under it and what the view tree sets, not
 * what VoiceOver or TalkBack read or what a device does with a URL.
 */
import React from 'react';
import {Linking, Pressable, Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, press, queryByTestID} from '../../test/tree';
import {useOpenURL} from '../internal/link';
import {isAcceptedHref} from '../internal/href';
import {RouterSample} from './internal/RouterSample';
import {LinkProvider} from './LinkProvider';
import {LINK_PROVIDER_CONTRACT} from './LinkProvider.contract';
import {examples} from './LinkProvider.examples';

/** A script destination, built so no script URL literal appears in source. */
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');

function Opener({
  href,
  onReady,
}: {
  href: string;
  onReady: (open: () => void) => void;
}) {
  const open = useOpenURL();
  onReady(() => open(href));
  return null;
}

/** A minimal press target that opens its href through the nearest opener, as Link, Item and Button do. */
function Target({id, href}: {id: string; href: string}) {
  const open = useOpenURL();
  return (
    <Pressable
      testID={id}
      accessible
      accessibilityRole="link"
      onPress={() => open(href)}>
      <RNText>{href}</RNText>
    </Pressable>
  );
}

describe('LinkProvider', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: component (the opener, a type override of the web link component) and children are required', () => {
    expect(LINK_PROVIDER_CONTRACT.core.component).toMatchObject({
      kind: 'fn',
      required: true,
    });
    expect(LINK_PROVIDER_CONTRACT.core.children?.required).toBe(true);
    expect(LINK_PROVIDER_CONTRACT.typeOverrides).toEqual(['component']);
  });

  it('routes every accepted href in its subtree through component, not Linking', () => {
    const openURL = jest.spyOn(Linking, 'openURL');
    const component = jest.fn();
    let open: (() => void) | undefined;
    renderWithTheme(
      <LinkProvider component={component}>
        <Opener href="/settings" onReady={fn => (open = fn)} />
      </LinkProvider>,
    );
    act(() => open!());
    expect(component).toHaveBeenCalledWith('/settings');
    expect(openURL).not.toHaveBeenCalled();
    openURL.mockRestore();
  });

  it('a rejected destination never reaches component (javascript:, vbscript:, data:text/html)', () => {
    for (const href of [
      SCRIPT_URL,
      ` Java${'Script'}:void(0)`,
      `java\tscript${':'}x`,
      ['vbscript', 'msgbox'].join(':'),
      'data:text/html,<b>x</b>',
    ]) {
      expect(isAcceptedHref(href)).toBe(false);
    }
    for (const href of [
      '/a',
      '#top',
      '//cdn.example.com/x',
      'https://example.com',
      'mailto:a@example.com',
      'tel:+15550100',
      'myapp://open',
      'data:image/png;base64,AAAA',
    ]) {
      expect(isAcceptedHref(href)).toBe(true);
    }
    const component = jest.fn();
    const tree = renderWithTheme(
      <LinkProvider component={component}>
        <Target id="l" href={SCRIPT_URL} />
      </LinkProvider>,
    );
    press(findByTestID(tree.root, 'l'));
    expect(component).not.toHaveBeenCalled();
  });

  it('the nearest provider wins', () => {
    const outer = jest.fn();
    const inner = jest.fn();
    const tree = renderWithTheme(
      <LinkProvider component={outer}>
        <LinkProvider component={inner}>
          <Target id="l" href="/inner" />
        </LinkProvider>
      </LinkProvider>,
    );
    press(findByTestID(tree.root, 'l'));
    expect(inner).toHaveBeenCalledWith('/inner');
    expect(outer).not.toHaveBeenCalled();
  });

  it('a rejected promise from component is reported as a development warning, never thrown', async () => {
    const warn = jest
      .spyOn(console, 'warn')
      .mockImplementation(() => undefined);
    let open: (() => void) | undefined;
    renderWithTheme(
      <LinkProvider component={() => Promise.reject(new Error('no route'))}>
        <Opener href="/missing" onReady={fn => (open = fn)} />
      </LinkProvider>,
    );
    await act(async () => {
      open!();
      for (let tick = 0; tick < 5; tick += 1) {
        await Promise.resolve();
      }
    });
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('no route'));
    warn.mockRestore();
  });

  it('base props: no view without id/isHidden; a boundary with testID + nativeID, hidden when isHidden', () => {
    const plain = renderWithTheme(
      <LinkProvider component={jest.fn()}>
        <Target id="l" href="/a" />
      </LinkProvider>,
    );
    expect(queryByTestID(plain.root, 'p')).toBeNull();
    const boundary = renderWithTheme(
      <LinkProvider id="p" component={jest.fn()}>
        <Target id="l" href="/a" />
      </LinkProvider>,
    );
    expect(findByTestID(boundary.root, 'p').props.nativeID).toBe('p');
    const hidden = renderWithTheme(
      <LinkProvider id="p" isHidden component={jest.fn()}>
        <Target id="l" href="/a" />
      </LinkProvider>,
    );
    const view = findByTestID(hidden.root, 'p');
    expect(flattenedStyle(view).display).toBe('none');
    expect(view.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: adds no element of its own', () => {
    const tree = renderWithTheme(
      <LinkProvider id="p" component={jest.fn()}>
        <Target id="l" href="/a" />
      </LinkProvider>,
    );
    expect(focusableNodes(tree.root).map(node => node.props.testID)).toEqual([
      'l',
    ]);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <LinkProvider component={jest.fn()}>
        <Target id="x" href="/a" />
      </LinkProvider>,
    );
    act(() =>
      tree.update(
        themedElement(
          <LinkProvider component={jest.fn()}>
            <Target id="x" href="/b" />
          </LinkProvider>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('the doc-site sample reads the theme and shows the routed href; renders with no AstryxProvider', () => {
    const tree = renderWithTheme(
      <RouterSample>
        <Target id="l" href="/projects/42" />
      </RouterSample>,
    );
    press(findByTestID(tree.root, 'l'));
    expect(findByText(tree.root, 'route: /projects/42')).toBeTruthy();
    expectTwoThemes(
      <RouterSample>
        <Target id="x" href="/a" />
      </RouterSample>,
      root => [
        findByText(root, 'route: /').parent!.parent!,
        findByText(root, 'route: /'),
      ],
    );
    let bare: renderer.ReactTestRenderer | undefined;
    act(() => {
      bare = renderer.create(
        <LinkProvider id="p" component={jest.fn()}>
          <Target id="x" href="/a" />
        </LinkProvider>,
      );
    });
    expect(findByTestID(bare!.root, 'p')).toBeTruthy();
  });
});
