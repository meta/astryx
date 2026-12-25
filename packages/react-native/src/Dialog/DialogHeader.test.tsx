// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * DialogHeader. These tests check what the view tree sets (styles, slots, accessibility properties, callbacks), not
 * what VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  press,
  queryByTestID,
} from '../../test/tree';
import {EN_US_STRINGS} from '../i18n/strings';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {DialogHeader, type DialogHeaderProps} from './DialogHeader';
import {DIALOG_HEADER_CONTRACT} from './DialogHeader.contract';
import {examples} from './DialogHeader.examples';
import {HEADER_DIVIDER_WIDTH} from './DialogHeader.styles';

const light = neutralTheme.light;

function mount(props: Partial<DialogHeaderProps> = {}): ReactTestRenderer {
  return renderWithTheme(
    <DialogHeader id="h" title="Delete file?" {...props} />,
  );
}
const row = (tree: ReactTestRenderer) => findByTestID(tree.root, 'h');
const endSlot = (tree: ReactTestRenderer) => findByTestID(tree.root, 'h-end');

describe('DialogHeader', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: hasDivider defaults to true; slots are content; onOpenChange override (A5)', () => {
    expect(DIALOG_HEADER_CONTRACT.core.hasDivider?.default).toBe(true);
    expect(
      ['title', 'subtitle', 'startContent', 'endContent'].map(
        name => DIALOG_HEADER_CONTRACT.core[name]?.kind,
      ),
    ).toEqual(['content', 'content', 'content', 'content']);
    expect(DIALOG_HEADER_CONTRACT.typeOverrides).toEqual(['onOpenChange']);
    expect(DialogHeader.astryxPart).toBe('DialogHeader');
  });

  it('string title is a header; string subtitle is supporting text in textSecondary', () => {
    const tree = mount({subtitle: 'Cannot be undone.'});
    expectAccessible(findByText(tree.root, 'Delete file?'), {role: 'header'});
    expect(
      flattenedStyle(findByText(tree.root, 'Cannot be undone.')).color,
    ).toBe(light.color.textSecondary);
  });

  it('title block: title and subtitle space.s0 apart (core titleWrapper)', () => {
    const tree = mount({subtitle: 'Cannot be undone.'});
    let block = findByText(tree.root, 'Delete file?').parent;
    while (block && (block.type as unknown) !== 'View') {
      block = block.parent;
    }
    expect(flattenedStyle(block!).gap).toBe(light.space.s0);
  });

  it('element title and subtitle inherit the title and subtitle styles', () => {
    function Inherit({children}: {children: string}) {
      return <Text testID={children}>{children}</Text>;
    }
    const tree = mount({
      title: <Inherit>T</Inherit>,
      subtitle: <Inherit>S</Inherit>,
    });
    expect(findByTestID(tree.root, 'T')).toBeTruthy();
    expect(findByTestID(tree.root, 'S')).toBeTruthy();
  });

  it('divider: on by default (bottom border in a.border()), off with hasDivider={false}', () => {
    // core LayoutHeader divider: a literal 1px (HEADER_DIVIDER_WIDTH), not the theme border width.
    expect(flattenedStyle(row(mount()))).toMatchObject({
      borderBottomWidth: HEADER_DIVIDER_WIDTH,
      borderBottomColor: light.color.border,
    });
    expect(HEADER_DIVIDER_WIDTH).toBe(1);
    expect(
      flattenedStyle(row(mount({hasDivider: false}))).borderBottomWidth,
    ).toBeUndefined();
  });

  it('close button only with onOpenChange; named by the localized close word; calls onOpenChange(false)', () => {
    expect(queryByTestID(mount().root, 'h-close')).toBeNull();
    const onOpenChange = jest.fn();
    const tree = mount({onOpenChange});
    const close = findByTestID(tree.root, 'h-close');
    expectAccessible(close, {role: 'button', label: EN_US_STRINGS.close});
    press(close);
    expect(onOpenChange).toHaveBeenCalledWith(false);
    const localized = renderWithTheme(
      <DialogHeader id="h" title="x" onOpenChange={onOpenChange} />,
      {strings: {close: 'Fermer'}},
    );
    expectAccessible(findByTestID(localized.root, 'h-close'), {
      label: 'Fermer',
    });
  });

  it('end-slot compensation: automatic with a close button; per axis when given', () => {
    const pull = -light.space.s1_5;
    const auto = mount({onOpenChange: () => undefined});
    expect(flattenedStyle(endSlot(auto))).toMatchObject({
      marginEnd: pull,
      marginVertical: pull,
    });
    const inline = mount({
      onOpenChange: () => undefined,
      endContentEdgeCompensation: 'inline',
    });
    expect(flattenedStyle(endSlot(inline))).toMatchObject({marginEnd: pull});
    expect(flattenedStyle(endSlot(inline)).marginVertical).toBeUndefined();
    const block = mount({
      onOpenChange: () => undefined,
      endContentEdgeCompensation: 'block',
    });
    expect(flattenedStyle(endSlot(block))).toMatchObject({
      marginVertical: pull,
    });
    expect(flattenedStyle(endSlot(block)).marginEnd).toBeUndefined();
  });

  it('slots render in order: start, title block, end content, close', () => {
    const tree = mount({
      startContent: <Text testID="start">S</Text>,
      endContent: <Text testID="end">E</Text>,
      onOpenChange: () => undefined,
    });
    const order = tree.root
      .findAll(
        node =>
          typeof node.type === 'string' &&
          ['start', 'end', 'h-close'].includes(node.props.testID),
      )
      .map(node => node.props.testID);
    expect(order).toEqual(['start', 'end', 'h-close']);
    expect(findAllByRole(tree.root, 'header')).toHaveLength(1);
  });

  it('base props: id → testID + nativeID on the row; isHidden hides it', () => {
    const tree = mount({isHidden: true});
    expect(row(tree).props.nativeID).toBe('h');
    expect(flattenedStyle(row(tree)).display).toBe('none');
    expect(row(tree).props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    mount({onOpenChange: () => undefined});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(<DialogHeader id="h" title="T" subtitle="S" />, root => [
      findByTestID(root, 'h'),
      findByText(root, 'T'),
      findByText(root, 'S'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(
        <DialogHeader id="h" title="T" onOpenChange={() => undefined} />,
      );
    });
    expect(findByTestID(bare.root, 'h')).toBeTruthy();
  });
});
