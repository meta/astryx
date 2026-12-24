// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * PowerSearchToken. These tests check what the view tree sets (words, names, presses), not what VoiceOver or TalkBack
 * read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  press,
  queryByTestID,
  textContent,
} from '../../test/tree';
import {ISSUE_CONFIG, STATUS_OPEN, TITLE_CRASH} from './internal/samples';
import {PowerSearchToken, type PowerSearchTokenProps} from './PowerSearchToken';
import {POWER_SEARCH_TOKEN_CONTRACT} from './PowerSearchToken.contract';
import {examples} from './PowerSearchToken.examples';

const status = ISSUE_CONFIG.fields[0]!;
const title = ISSUE_CONFIG.fields[1]!;
const base: PowerSearchTokenProps = {
  id: 'k',
  config: ISSUE_CONFIG,
  filter: STATUS_OPEN,
  field: status,
  operator: status.operators[0]!,
  maxLength: 40,
};

describe('PowerSearchToken', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hand-written from the core source; maxLength required; presses take no arguments', () => {
    expect(POWER_SEARCH_TOKEN_CONTRACT.core.maxLength).toEqual({
      kind: 'number',
      required: true,
    });
    expect(POWER_SEARCH_TOKEN_CONTRACT.core.onClick?.kind).toBe('fn');
    expect(POWER_SEARCH_TOKEN_CONTRACT.webOnly).toEqual([]);
  });

  it('large text (AX1 and up): the words wrap at word breaks instead of ending in an ellipsis', () => {
    const wordsAt = (textScale: number) => {
      const tree = renderWithTheme(
        <PowerSearchToken
          {...base}
          filter={TITLE_CRASH}
          field={title}
          operator={title.operators[0]!}
        />,
        {textScale},
      );
      return tree.root.find(
        node =>
          typeof node.type === 'string' &&
          Array.isArray(node.props.children) &&
          node.props.children.includes(
            title.label + ': ' + title.operators[0]!.label,
          ),
      );
    };
    expect(wordsAt(1).props.numberOfLines).toBe(1);
    for (const textScale of [1.6, 28 / 17, 3.1]) {
      expect(wordsAt(textScale).props.numberOfLines).toBeUndefined();
    }
  });

  it('draws "<field>: <operator>" and the value label in bold; one button named by all the words', () => {
    const onClick = jest.fn();
    const tree = renderWithTheme(
      <PowerSearchToken {...base} onClick={onClick} />,
    );
    const button = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(button, {label: 'Status: is, Open'});
    expect(textContent(button)).toContain('Status: is Open');
    const bold = tree.root.findAll(
      node => typeof node.type === 'string' && node.props.children === 'Open',
    )[0]!;
    expect(String(flattenedStyle(bold).fontWeight)).toMatch(/^(700|bold)$/);
    press(button);
    expect(onClick).toHaveBeenCalledWith();
  });

  it('cuts the value to maxLength less the labels, never under 10 characters, with an ellipsis', () => {
    const tree = renderWithTheme(
      <PowerSearchToken
        {...base}
        filter={TITLE_CRASH}
        field={title}
        operator={title.operators[0]!}
        maxLength={24}
      />,
    );
    const words = tree.root.findAll(
      node =>
        typeof node.type === 'string' &&
        typeof node.props.children === 'string' &&
        node.props.children.endsWith('…'),
    );
    expect(words[0]?.props.children).toBe('crash on l…'); // 24 − 'Title' (5) − 'contains' (8) = 11 characters;
  });

  it('onRemove draws a remove button named "Remove, <words>"; disabled blocks both presses', () => {
    const onRemove = jest.fn();
    const tree = renderWithTheme(
      <PowerSearchToken {...base} onRemove={onRemove} />,
    );
    const remove = findAllByRole(tree.root, 'button')[0]!;
    expectAccessible(remove, {label: 'Remove, Status: is, Open'});
    press(remove);
    expect(onRemove).toHaveBeenCalledTimes(1);
    const disabled = renderWithTheme(
      <PowerSearchToken
        {...base}
        onRemove={onRemove}
        onClick={() => undefined}
        isDisabled
      />,
    );
    findAllByRole(disabled.root, 'button').forEach(node =>
      expectAccessible(node, {state: {disabled: true}}),
    );
  });

  it('base props: id → testID + nativeID on the pill; isHidden hides it; announces nothing', () => {
    const tree = renderWithTheme(<PowerSearchToken {...base} isHidden />);
    expect(findByTestID(tree.root, 'k').props.nativeID).toBe('k');
    expect(flattenedStyle(findByTestID(tree.root, 'k')).display).toBe('none');
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<PowerSearchToken {...base} />, root => [
      findByTestID(root, 'k'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<PowerSearchToken {...base} />);
    });
    expect(queryByTestID(tree!.root, 'k')).toBeTruthy();
  });
});
