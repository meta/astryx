// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * InputClearButton. These tests check what the view tree sets (press wiring, names, hints, audit registration), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, expectSingleFocusable} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findAllByRole, findByTestID, isIconGlyph, press} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {InputClearButton} from './InputClearButton';
import {INPUT_CLEAR_BUTTON_CONTRACT} from './InputClearButton.contract';
import {examples} from './InputClearButton.examples';

describe('InputClearButton', () => {
  it('renders every example under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hand-written from the core source; label and onClick required, styling web-only', () => {
    expect(INPUT_CLEAR_BUTTON_CONTRACT.core.label?.required).toBe(true);
    expect(INPUT_CLEAR_BUTTON_CONTRACT.core.onClick?.required).toBe(true);
    expect(INPUT_CLEAR_BUTTON_CONTRACT.webOnly).toEqual([
      'xstyle',
      'iconClassName',
    ]);
  });

  it('a press calls onClick with no arguments', () => {
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <InputClearButton label="Clear, Search" onClick={onClick} />,
    );
    press(findAllByRole(tree.root, 'button')[0]!);
    expect(onClick).toHaveBeenCalledWith();
  });

  it('accessibility: one button named by the contextual label; the generic localized "Clear" is its hint; the glyph is decorative', () => {
    const tree = renderWithTheme(
      <InputClearButton label="Clear, Search" onClick={() => undefined} />,
    );
    const [button] = findAllByRole(tree.root, 'button');
    expectAccessible(button!, {
      role: 'button',
      label: 'Clear, Search',
      hint: 'Clear',
    });
    expectSingleFocusable(tree.root);
    const glyph = tree.root.findAll(node => isIconGlyph(node), {deep: true});
    expect(glyph[0]!.props.accessibilityElementsHidden).toBe(true);
    const localized = renderWithTheme(
      <InputClearButton label="Effacer, Recherche" onClick={() => undefined} />,
      {strings: {clear: 'Effacer'}},
    );
    expectAccessible(findAllByRole(localized.root, 'button')[0]!, {
      hint: 'Effacer',
    });
  });

  it('registers its press target for the audit (IconButton pads it with hit slop)', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(
      <InputClearButton label="x" onClick={() => undefined} />,
    );
    expect(targetAuditRegistry.size()).toBeGreaterThan(before);
    act(() => tree.unmount());
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        renderWithTheme(
          <InputClearButton id="c" label="x" onClick={() => undefined} />,
        ).root,
        'c',
      ).props.nativeID,
    ).toBe('c');
    const hidden = findByTestID(
      renderWithTheme(
        <InputClearButton
          id="c"
          label="x"
          onClick={() => undefined}
          isHidden
        />,
      ).root,
      'c',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    renderWithTheme(<InputClearButton label="x" onClick={() => undefined} />);
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <InputClearButton label="x" onClick={() => undefined} />,
      root => findAllByRole(root, 'button'),
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <InputClearButton id="c" label="x" onClick={() => undefined} />,
      );
    });
    expect(findByTestID(tree!.root, 'c')).toBeTruthy();
  });
});
