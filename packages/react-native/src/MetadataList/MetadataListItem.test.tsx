// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * MetadataListItem. These tests check what the view tree sets (words, colours, merged labels), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import {Text as RNText} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible, focusableNodes} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {useSurroundingText} from '../internal/surroundingText';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {MetadataListItem} from './MetadataListItem';
import {METADATA_LIST_ITEM_CONTRACT} from './MetadataListItem.contract';
import {examples} from './MetadataListItem.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function render(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, a: a as Astryx};
}

function Ink({id}: {id: string}) {
  const {color} = useSurroundingText();
  return <RNText testID={id}>{String(color)}</RNText>;
}

describe('MetadataListItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: label and value required, icon optional', () => {
    const core = METADATA_LIST_ITEM_CONTRACT.core;
    expect([
      core.label?.required,
      core.children?.required,
      core.icon?.required,
    ]).toEqual([true, true, false]);
  });

  it('label is supporting text in textSecondary; a words value is body text in textPrimary; icon before the label', () => {
    const {tree, a} = render(
      <MetadataListItem id="i" label="Status" icon={<RNText>I</RNText>}>
        Active
      </MetadataListItem>,
    );
    expect(flattenedStyle(findByText(tree.root, 'Status')).color).toBe(
      a.tokens.color.textSecondary,
    );
    expect(flattenedStyle(findByText(tree.root, 'Active')).color).toBe(
      a.tokens.color.textPrimary,
    );
    const order = findByTestID(tree.root, 'i')
      .findAll(node => (node.type as unknown) === 'Text', {deep: true})
      .map(node => String(node.props.children));
    expect(order).toEqual(['I', 'Status', 'Active']);
  });

  it('a content value and the icon read their colour through SurroundingText', () => {
    const {tree, a} = render(
      <MetadataListItem label="Status" icon={<Ink id="icon" />}>
        <Ink id="value" />
      </MetadataListItem>,
    );
    // Core MetadataListItem `iconWrapper`: textSecondary (web parity fix, was iconSecondary).
    expect(findByTestID(tree.root, 'icon').props.children).toBe(
      String(a.tokens.color.textSecondary),
    );
    expect(findByTestID(tree.root, 'value').props.children).toBe(
      String(a.tokens.color.textPrimary),
    );
  });

  it('accessibility: a words value merges into one element "label, value"; a content value is not merged', () => {
    const {tree} = render(
      <MetadataListItem id="i" label="Status">
        Active
      </MetadataListItem>,
    );
    expectAccessible(findByTestID(tree.root, 'i'), {
      label: 'Status, Active',
      accessible: true,
    });
    const rich = render(
      <MetadataListItem id="i" label="Status">
        <RNText>Badge</RNText>
      </MetadataListItem>,
    ).tree;
    expect(findByTestID(rich.root, 'i').props.accessible).toBe(false);
    expect(focusableNodes(rich.root).length).toBe(0);
  });

  it('alone it lays out with the label at the start', () => {
    expect(
      flattenedStyle(
        findByTestID(
          render(
            <MetadataListItem id="i" label="k">
              v
            </MetadataListItem>,
          ).tree.root,
          'i',
        ),
      ).flexDirection,
    ).toBe('row');
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      findByTestID(
        render(
          <MetadataListItem id="i" label="k">
            v
          </MetadataListItem>,
        ).tree.root,
        'i',
      ).props.nativeID,
    ).toBe('i');
    const hidden = findByTestID(
      render(
        <MetadataListItem id="i" label="k" isHidden>
          v
        </MetadataListItem>,
      ).tree.root,
      'i',
    );
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(
      <MetadataListItem label="k">v</MetadataListItem>,
    );
    act(() =>
      tree.update(
        themedElement(<MetadataListItem label="k">w</MetadataListItem>),
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <MetadataListItem id="i" label="Status">
        Active
      </MetadataListItem>,
      root => [
        findByTestID(root, 'i'),
        findByText(root, 'Status'),
        findByText(root, 'Active'),
      ],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <MetadataListItem id="i" label="k">
          v
        </MetadataListItem>,
      );
    });
    expect(findByTestID(tree!.root, 'i')).toBeTruthy();
  });
});
