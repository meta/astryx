// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Section. These tests check what the view tree sets (background, borders, padding, contexts), not what a device
 * draws or what VoiceOver or TalkBack read.
 */
import React from 'react';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {
  expectBaseProps,
  expectLayoutOnly,
  expectNoAnnouncement,
  expectRendersWithoutProvider,
  render,
} from '../Layout/__tests__/layoutTestUtils';
import {
  useParentStack,
  type StackContextValue,
} from '../Stack/internal/StackFrame';
import {Text} from '../Text/Text';
import {useContainerInset} from '../internal/containerInset';
import {Section} from './Section';
import {SECTION_CONTRACT} from './Section.contract';
import {examples} from './Section.examples';
import {SECTION_DIVIDER_WIDTH} from './Section.styles';

describe('Section', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: variant defaults to section, padding to 4; size props are web-only', () => {
    expect(SECTION_CONTRACT.core.variant?.default).toBe('section');
    expect(SECTION_CONTRACT.core.padding?.default).toBe(4);
    expect(SECTION_CONTRACT.webOnly).toEqual(
      expect.arrayContaining(['width', 'height', 'maxWidth', 'minHeight']),
    );
    const {style, a} = render(<Section id="x" />);
    // Neutral's theme component override (DECISIONS I13): section padding is spacing step 3 (core: the container theme default).
    expect(style()).toMatchObject({
      backgroundColor: a.tokens.color.backgroundSurface,
      padding: a.tokens.space.s3,
    });
  });

  it('variants: muted paints the muted wash, transparent paints nothing', () => {
    const muted = render(<Section id="x" variant="muted" />);
    expect(muted.style().backgroundColor).toBe(
      muted.a.tokens.color.backgroundMuted,
    );
    expect(
      render(<Section id="x" variant="transparent" />).style().backgroundColor,
    ).toBeUndefined();
  });

  it('dividers draw the border on the chosen logical sides only', () => {
    const {style, a} = render(<Section id="x" dividers={['top', 'end']} />);
    // core Section dividerStyles: a literal 1px (not the theme border width) in color.border.
    expect(style()).toMatchObject({
      borderTopWidth: SECTION_DIVIDER_WIDTH,
      borderEndWidth: SECTION_DIVIDER_WIDTH,
      borderColor: a.border(),
    });
    expect(SECTION_DIVIDER_WIDTH).toBe(1);
    expect(style().borderBottomWidth).toBeUndefined();
    expect(style().borderStartWidth).toBeUndefined();
    expect(style().borderLeftWidth).toBeUndefined();
    const all = render(
      <Section id="x" dividers={['top', 'bottom', 'start', 'end']} />,
    ).style();
    expect(
      Object.keys(all)
        .filter(key => key.endsWith('Width'))
        .sort(),
    ).toEqual([
      'borderBottomWidth',
      'borderEndWidth',
      'borderStartWidth',
      'borderTopWidth',
    ]);
  });

  it('padding: an edge overrides its axis, which overrides padding (logical edges); 0 is edge to edge', () => {
    const {style, a} = render(
      <Section
        id="x"
        padding={2}
        paddingInline={3}
        paddingInlineStart={6}
        paddingInlineEnd={1}
        paddingBlock={1.5}
        paddingBlockStart={8}
        paddingBlockEnd={10}
      />,
    );
    expect(style()).toMatchObject({
      padding: a.tokens.space.s2,
      paddingHorizontal: a.tokens.space.s3,
      paddingStart: a.tokens.space.s6,
      paddingEnd: a.tokens.space.s1,
      paddingVertical: a.tokens.space.s1_5,
      paddingTop: a.tokens.space.s8,
      paddingBottom: a.tokens.space.s10,
    });
    expect(render(<Section id="x" padding={0} />).style().padding).toBe(0);
  });

  it('publishes a block container (B03 StackContext) and its padding step for nested Layout regions', () => {
    let stack: StackContextValue | null = null;
    let inset: unknown;
    function Probe() {
      stack = useParentStack();
      inset = useContainerInset();
      return null;
    }
    const {a} = render(
      <Section padding={2} paddingInlineEnd={6}>
        <Probe />
      </Section>,
    );
    expect(stack).toEqual({
      flow: 'column',
      alignItems: 'stretch',
      padding: {
        start: a.tokens.space.s2,
        end: a.tokens.space.s6,
        top: a.tokens.space.s2,
        bottom: a.tokens.space.s2,
      },
    });
    expect(inset).toBe(2);
  });

  it('renders words as body Text', () => {
    expect(
      findByText(render(<Section id="x">Privacy</Section>).tree.root, 'Privacy')
        .type,
    ).toBe('Text');
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <Section {...base}>{child}</Section>);
  });

  it('accessibility: a region of the page, not an element; no role or label', () => {
    expectLayoutOnly(
      <Section id="x">
        <Text>One</Text>
        <Text>Two</Text>
      </Section>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <Section variant="section" />,
      <Section variant="muted" />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Section id="x" dividers={['bottom']} />, root => [
      findByTestID(root, 'x'),
    ]);
    expectTwoThemes(<Section id="x" variant="muted" />, root => [
      findByTestID(root, 'x'),
    ]);
    expectRendersWithoutProvider(<Section id="x" />);
  });
});
