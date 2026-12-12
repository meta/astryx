// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * SizeProvider. These tests check the size parts receive and the view tree, not what VoiceOver or TalkBack
 * read or what a device draws.
 */
import React from 'react';
import {Text} from 'react-native';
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
import {findByTestID, findByText, queryByTestID} from '../../test/tree';
import {useSlotSize, type SlotSize} from '../internal/size';
import {SizeSample} from './internal/SizeSample';
import {SizeProvider} from './SizeProvider';
import {SIZE_PROVIDER_CONTRACT} from './SizeProvider.contract';
import {examples} from './SizeProvider.examples';

function sizeUnder(
  node: (probe: React.ReactElement) => React.ReactElement,
  explicit?: SlotSize,
): SlotSize {
  let value: SlotSize | undefined;
  function Probe() {
    value = useSlotSize(explicit, 'md');
    return null;
  }
  renderWithTheme(node(<Probe />));
  return value as SlotSize;
}

describe('SizeProvider', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: value (closed set, or null) is required and children optional, as core SizeContext.Provider', () => {
    expect(SIZE_PROVIDER_CONTRACT.core.value).toEqual({
      kind: 'enum',
      required: true,
      values: ['sm', 'md', 'lg'],
    });
    expect(SIZE_PROVIDER_CONTRACT.core.children?.required).toBe(false);
  });

  it.each(['sm', 'md', 'lg'] as const)('unsized parts read value=%s', size => {
    expect(sizeUnder(p => <SizeProvider value={size}>{p}</SizeProvider>)).toBe(
      size,
    );
  });

  it('an explicit size wins over the provider; no provider falls back to the part default', () => {
    expect(
      sizeUnder(p => <SizeProvider value="lg">{p}</SizeProvider>, 'sm'),
    ).toBe('sm');
    expect(sizeUnder(p => p)).toBe('md');
  });

  it('the nearest provider wins', () => {
    expect(
      sizeUnder(p => (
        <SizeProvider value="lg">
          <SizeProvider value="sm">{p}</SizeProvider>
        </SizeProvider>
      )),
    ).toBe('sm');
  });

  it('value={null} clears an outer provider, so parts use their own default', () => {
    expect(
      sizeUnder(p => (
        <SizeProvider value="lg">
          <SizeProvider value={null}>{p}</SizeProvider>
        </SizeProvider>
      )),
    ).toBe('md');
    expect(
      sizeUnder(
        p => (
          <SizeProvider value="lg">
            <SizeProvider value={null}>{p}</SizeProvider>
          </SizeProvider>
        ),
        'sm',
      ),
    ).toBe('sm');
  });

  it('renders no view without base props; children stay mounted across a size change', () => {
    let mounts = 0;
    function Child() {
      React.useEffect(() => {
        mounts += 1;
      }, []);
      return <Text testID="child">a</Text>;
    }
    const tree = renderWithTheme(
      <SizeProvider value="sm">
        <Child />
      </SizeProvider>,
    );
    expect(
      tree.root.findAll(node => (node.type as unknown) === 'View'),
    ).toHaveLength(0);
    act(() =>
      tree.update(
        themedElement(
          <SizeProvider value="lg">
            <Child />
          </SizeProvider>,
        ),
      ),
    );
    expect(mounts).toBe(1);
  });

  it('id → testID + nativeID; isHidden hides it from layout and accessibility, children stay mounted', () => {
    const tree = renderWithTheme(
      <SizeProvider value="md" id="sizes" isHidden>
        <Text testID="child">a</Text>
      </SizeProvider>,
    );
    const base = findByTestID(tree.root, 'sizes');
    expect(base.props.nativeID).toBe('sizes');
    expect(flattenedStyle(base).display).toBe('none');
    expect(base.props.accessibilityElementsHidden).toBe(true);
    expect(base.props.importantForAccessibility).toBe('no-hide-descendants');
    expect(queryByTestID(tree.root, 'child')).not.toBeNull();
  });

  it('accessibility: adds no focusable element and announces nothing, also on a size change', () => {
    const tree = renderWithTheme(
      <SizeProvider value="sm">
        <Text accessible>a</Text>
      </SizeProvider>,
    );
    expect(focusableNodes(tree.root)).toHaveLength(1);
    act(() =>
      tree.update(
        <SizeProvider value="lg">
          <Text accessible>a</Text>
        </SizeProvider>,
      ),
    );
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('two themes: the sample swatch reads the theme’s element sizes; renders with no provider', () => {
    expectTwoThemes(
      <SizeProvider value="lg">
        <SizeSample label="t" />
      </SizeProvider>,
      root => [findByTestID(root, 'size-sample-t-swatch')],
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(
        <SizeProvider value="sm">
          <SizeSample label="bare" />
        </SizeProvider>,
      );
    });
    expect(findByText(tree!.root, 'bare: sm')).toBeTruthy();
  });
});
