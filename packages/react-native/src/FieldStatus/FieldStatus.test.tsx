// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FieldStatus. These tests check what the view tree sets (fills, words, accessibility properties, announcement calls),
 * not what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText, iconTint, isIconGlyph} from '../../test/tree';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {FieldStatus} from './FieldStatus';
import {FIELD_STATUS_CONTRACT} from './FieldStatus.contract';
import {examples} from './FieldStatus.examples';
import {FieldStatusAnnouncerContext} from './internal/announce';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderStatus(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 's'), a: a as Astryx};
}

const images = (root: renderer.ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node), {deep: true});

describe('FieldStatus', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: attached by default; each type is its muted fill with the on-colour words', () => {
    expect(FIELD_STATUS_CONTRACT.core.variant?.default).toBe('attached');
    expect(FIELD_STATUS_CONTRACT.core.type?.values).toEqual([
      'error',
      'warning',
      'success',
    ]);
    const {a} = renderStatus(<FieldStatus id="s" type="error" message="x" />);
    const c = a.tokens.color;
    const tones = {
      error: [c.errorMuted, c.onErrorMuted],
      warning: [c.warningMuted, c.onWarningMuted],
      success: [c.successMuted, c.onSuccessMuted],
    } as const;
    for (const [type, [fill, words]] of Object.entries(tones)) {
      const {tree, root} = renderStatus(
        <FieldStatus
          id="s"
          type={type as keyof typeof tones}
          message="Message"
        />,
      );
      expect(flattenedStyle(root).backgroundColor).toBe(fill);
      expect(flattenedStyle(findByText(tree.root, 'Message')).color).toBe(
        words,
      );
    }
  });

  it('contract: attached squares its top corners and has no icon; detached is a separate box led by the status icon', () => {
    const attached = renderStatus(
      <FieldStatus id="s" type="warning" message="x" />,
    );
    expect(flattenedStyle(attached.root).borderTopStartRadius).toBe(0);
    expect(images(attached.tree.root)).toHaveLength(0);
    const detached = renderStatus(
      <FieldStatus id="s" type="warning" message="x" variant="detached" />,
    );
    expect(flattenedStyle(detached.root).borderTopStartRadius).toBeUndefined();
    expect(flattenedStyle(detached.root).marginTop).toBe(
      detached.a.tokens.space.s1,
    );
    const icon = images(detached.tree.root);
    expect(icon).toHaveLength(1);
    expect(iconTint(icon[0]!)).toBe(
      wireColor(detached.a.tokens.color.onWarningMuted),
    );
    expect(icon[0]!.props.accessibilityElementsHidden).toBe(true);
  });

  it('base props: id → testID + nativeID on the message box (the describedby target); isHidden hides it', () => {
    expect(
      renderStatus(<FieldStatus id="s" type="error" message="x" />).root.props
        .nativeID,
    ).toBe('s');
    const hidden = renderStatus(
      <FieldStatus id="s" type="error" message="x" isHidden />,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('accessibility: one text element read as the message; the icon is decorative', () => {
    const {tree, root} = renderStatus(
      <FieldStatus
        id="s"
        type="error"
        message="Enter a date"
        variant="detached"
      />,
    );
    expectAccessible(root, {role: 'text', accessible: true});
    expect(findByText(tree.root, 'Enter a date')).toBeTruthy();
    expectSingleFocusable(tree.root);
  });

  it('announces a changed message once after mount (errors interrupt), never at mount or for the same words', () => {
    const spy = jest.spyOn(
      require('react-native').AccessibilityInfo,
      'announceForAccessibilityWithOptions',
    );
    const tree = renderWithTheme(
      <FieldStatus type="warning" message="Weak password" />,
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(<FieldStatus type="warning" message="Weak password" />),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
    act(() =>
      tree.update(
        themedElement(
          <FieldStatus type="error" message="Password is too short" />,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([
      'Password is too short',
    ]);
    expect(spy).toHaveBeenLastCalledWith('Password is too short', {
      queue: false,
    });
    spy.mockRestore();
  });

  it('stays quiet inside a field shell, which announces for it', () => {
    const tree = renderWithTheme(
      <FieldStatusAnnouncerContext.Provider value>
        <FieldStatus type="error" message="One" />
      </FieldStatusAnnouncerContext.Provider>,
    );
    act(() =>
      tree.update(
        themedElement(
          <FieldStatusAnnouncerContext.Provider value>
            <FieldStatus type="error" message="Two" />
          </FieldStatusAnnouncerContext.Provider>,
        ),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <FieldStatus id="s" type="error" message="Words" variant="detached" />,
      root => [findByTestID(root, 's'), findByText(root, 'Words')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<FieldStatus id="s" type="success" message="x" />);
    });
    expect(findByTestID(tree!.root, 's')).toBeTruthy();
  });
});
