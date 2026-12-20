// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FormLayout. These tests check what the view tree sets (direction, spacing, tracks, the context fields read), not
 * what a device lays out or what VoiceOver or TalkBack read.
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  hostChildren,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {Text} from '../Text/Text';
import {FormLayout} from './FormLayout';
import {FORM_LAYOUT_CONTRACT} from './FormLayout.contract';
import {examples} from './FormLayout.examples';
import {
  useFormLayout,
  type FormLayoutContextValue,
} from '../internal/formLayout';
import {FieldSample} from './internal/FieldSample';

const mockWindow = {width: 1024};
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({
  __esModule: true,
  default: () => ({
    width: mockWindow.width,
    height: 800,
    scale: 2,
    fontScale: 1,
  }),
}));

function seen(
  node: React.ReactElement,
  options: {textScale?: number} = {},
): FormLayoutContextValue | null {
  let value: FormLayoutContextValue | null = null;
  function Probe() {
    value = useFormLayout();
    return null;
  }
  render(React.cloneElement(node, {}, <Probe />), options);
  return value;
}

describe('FormLayout', () => {
  beforeEach(() => {
    mockWindow.width = 1024;
  });

  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: direction defaults to vertical; defaultOptionality unset', () => {
    expect(FORM_LAYOUT_CONTRACT.core.direction?.default).toBe('vertical');
    expect(
      FORM_LAYOUT_CONTRACT.core.defaultOptionality?.default,
    ).toBeUndefined();
    const {style, a} = render(<FormLayout id="x" />);
    expect(style()).toMatchObject({
      flexDirection: 'column',
      gap: a.tokens.space.s4,
    });
  });

  it('horizontal: one equal track per field in a row; children keep their order', () => {
    const {style, host, a} = render(
      <FormLayout id="x" direction="horizontal">
        <Text>City</Text>
        <Text>State</Text>
        <Text>ZIP</Text>
      </FormLayout>,
    );
    // Core: `base` gap `spacing-4` between the grid's tracks (parity fix; was space.s3).
    expect(style()).toMatchObject({
      flexDirection: 'row',
      gap: a.tokens.space.s4,
    });
    const tracks = hostChildren(host());
    expect(tracks).toHaveLength(3);
    for (const track of tracks) {
      expect(track.props.style).toMatchObject({
        flexGrow: 1,
        flexShrink: 1,
        flexBasis: 0,
      });
    }
    expect(findByText(tracks[2] as ReactTestInstance, 'ZIP')).toBeTruthy();
  });

  it('horizontal-labels: core rows are space.s3 apart while labels sit beside, space.s4 once collapsed', () => {
    const beside = render(<FormLayout id="x" direction="horizontal-labels" />);
    expect(beside.style()).toMatchObject({
      flexDirection: 'column',
      rowGap: beside.a.tokens.space.s3,
      gap: beside.a.tokens.space.s4,
    });
    mockWindow.width = 400;
    const collapsed = render(
      <FormLayout id="x" direction="horizontal-labels" />,
    );
    expect(collapsed.style()).toMatchObject({gap: collapsed.a.tokens.space.s4});
    expect(collapsed.style().rowGap).toBeUndefined();
  });

  it('publishes direction and defaultOptionality to the fields', () => {
    expect(
      seen(<FormLayout direction="horizontal" defaultOptionality="required" />),
    ).toEqual({
      direction: 'horizontal',
      defaultOptionality: 'required',
      labelPlacement: 'top',
    });
    expect(seen(<FormLayout />)?.defaultOptionality).toBeUndefined();
  });

  it('horizontal-labels puts labels beside controls only with room: top at large text and at 480 dp or narrower', () => {
    expect(
      seen(<FormLayout direction="horizontal-labels" />)?.labelPlacement,
    ).toBe('start');
    expect(
      seen(<FormLayout direction="horizontal-labels" />, {textScale: 1.6})
        ?.labelPlacement,
    ).toBe('top');
    mockWindow.width = 480;
    expect(
      seen(<FormLayout direction="horizontal-labels" />)?.labelPlacement,
    ).toBe('top');
    mockWindow.width = 481;
    expect(
      seen(<FormLayout direction="horizontal-labels" />)?.labelPlacement,
    ).toBe('start');
    expect(seen(<FormLayout direction="vertical" />)?.labelPlacement).toBe(
      'top',
    );
  });

  it('a field reading the context marks only the exception to defaultOptionality', () => {
    const {tree} = render(
      <FormLayout defaultOptionality="optional">
        <FieldSample label="Name" isRequired />
        <FieldSample label="Website" />
      </FormLayout>,
    );
    expect(findByText(tree.root, 'Name (required)')).toBeTruthy();
    expect(findByText(tree.root, 'Website')).toBeTruthy();
    const required = render(
      <FormLayout defaultOptionality="required">
        <FieldSample label="Apt" isOptional />
        <FieldSample label="Street" isRequired />
      </FormLayout>,
    );
    expect(findByText(required.tree.root, 'Apt (optional)')).toBeTruthy();
    expect(findByText(required.tree.root, 'Street')).toBeTruthy();
  });

  it('nests: an inner FormLayout publishes its own direction', () => {
    expect(
      seen(
        <FormLayout direction="horizontal-labels">
          <FormLayout direction="horizontal" />
        </FormLayout>,
      )?.direction,
    ).toBe('horizontal-labels');
    let inner: FormLayoutContextValue | null = null;
    function Probe() {
      inner = useFormLayout();
      return null;
    }
    render(
      <FormLayout direction="vertical">
        <FormLayout direction="horizontal">
          <Probe />
        </FormLayout>
      </FormLayout>,
    );
    expect(inner).toMatchObject({direction: 'horizontal'});
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => (
      <FormLayout {...base}>{child}</FormLayout>
    ));
  });

  it('accessibility: layout only; fields stay separate', () => {
    expectLayoutOnly(
      <FormLayout id="x">
        <Text>One</Text>
        <Text>Two</Text>
      </FormLayout>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(<FormLayout />, <FormLayout direction="horizontal" />);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<FormLayout id="x" />, root => [findByTestID(root, 'x')]);
    expectRendersWithoutProvider(<FormLayout id="x" />);
  });
});
