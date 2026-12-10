// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Card. These tests check what the view tree sets (fill, border, radius, shadow, padding, contexts), not what a device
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
import {Card} from './Card';
import {CARD_CONTRACT} from './Card.contract';
import {examples} from './Card.examples';

describe('Card', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: variant default, elevation none, size props web-only; base props on the container', () => {
    expect(CARD_CONTRACT.core.variant?.default).toBe('default');
    expect(CARD_CONTRACT.core.elevation?.default).toBe('none');
    expect(CARD_CONTRACT.baseTarget).toBe('container');
    expect(CARD_CONTRACT.webOnly).toEqual([
      'width',
      'height',
      'maxWidth',
      'minHeight',
    ]);
    const {style, a} = render(<Card id="x" />);
    expect(style()).toMatchObject({
      backgroundColor: a.tokens.color.backgroundCard,
      borderRadius: a.tokens.radius.container,
      borderWidth: a.tokens.size.borderWidth,
      borderColor: a.border(),
      overflow: 'hidden',
      // Neutral's theme component override (DECISIONS I13): card padding is spacing step 3 (core: the theme's card padding).
      padding: a.tokens.space.s3,
      boxShadow: [],
    });
  });

  it('variants: each paints its own background token; transparent paints nothing', () => {
    const {a} = render(<Card id="x" />);
    const c = a.tokens.color;
    const expected = {
      muted: c.backgroundMuted,
      blue: c.backgroundBlue,
      cyan: c.backgroundCyan,
      gray: c.backgroundGray,
      green: c.backgroundGreen,
      orange: c.backgroundOrange,
      pink: c.backgroundPink,
      purple: c.backgroundPurple,
      red: c.backgroundRed,
      teal: c.backgroundTeal,
      yellow: c.backgroundYellow,
      // LIBRARY ADDITION: background roles
      body: c.backgroundBody,
      surface: c.backgroundSurface,
    } as const;
    for (const [variant, color] of Object.entries(expected)) {
      expect(
        render(
          <Card id="x" variant={variant as keyof typeof expected} />,
        ).style().backgroundColor,
      ).toBe(color);
    }
    expect(CARD_CONTRACT.core.variant?.values).toEqual([
      'default',
      'transparent',
      'muted',
      ...Object.keys(expected).filter(v => v !== 'muted'),
    ]);
    expect(
      render(<Card id="x" variant="transparent" />).style().backgroundColor,
    ).toBeUndefined();
  });

  it('border (web parity): only the default variant draws one, inside its padding (total inset = the spacing step)', () => {
    const {style, a} = render(<Card id="x" />);
    const bw = a.tokens.size.borderWidth;
    // Neutral's card padding is step 3 (theme override); core subtracts the border width from each padded side.
    expect(style()).toMatchObject({
      borderWidth: bw,
      paddingTop: a.tokens.space.s3 - bw,
      paddingBottom: a.tokens.space.s3 - bw,
      paddingStart: a.tokens.space.s3 - bw,
      paddingEnd: a.tokens.space.s3 - bw,
    });
    expect(render(<Card id="x" padding={0} />).style().paddingTop).toBe(0);
    for (const variant of ['muted', 'blue', 'transparent'] as const) {
      const other = render(<Card id="x" variant={variant} />).style();
      expect(other.borderWidth).toBeUndefined();
      expect(other.paddingTop).toBeUndefined();
      expect(other.padding).toBe(a.tokens.space.s3);
    }
  });

  it('elevation maps to the shadow token scale', () => {
    for (const step of ['low', 'med', 'high'] as const) {
      const {style, a} = render(<Card id="x" elevation={step} />);
      expect(style().boxShadow).toEqual(a.tokens.shadow[step]);
    }
  });

  it('padding: every step from the spacing scale; 0 is edge to edge', () => {
    const {style, a} = render(<Card id="x" padding={1.5} />);
    expect(style().padding).toBe(a.tokens.space.s1_5);
    expect(render(<Card id="x" padding={0} />).style().padding).toBe(0);
  });

  it('publishes its padding step (ContainerInsetContext) and a block container (StackContext)', () => {
    let inset: unknown;
    let stack: StackContextValue | null = null;
    function Probe() {
      inset = useContainerInset();
      stack = useParentStack();
      return null;
    }
    const {a} = render(
      <Card>
        <Probe />
      </Card>,
    );
    // Neutral's theme component override (DECISIONS I13): the theme's card padding, step 3.
    expect(inset).toBe(3);
    expect(stack).toEqual({
      flow: 'column',
      alignItems: 'stretch',
      padding: {
        start: a.tokens.space.s3,
        end: a.tokens.space.s3,
        top: a.tokens.space.s3,
        bottom: a.tokens.space.s3,
      },
    });
    render(
      <Card padding={2}>
        <Probe />
      </Card>,
    );
    expect(inset).toBe(2);
  });

  it('renders words as body Text', () => {
    expect(
      findByText(render(<Card id="x">Slide 1</Card>).tree.root, 'Slide 1').type,
    ).toBe('Text');
  });

  it('base props: id → testID + nativeID on the container; isHidden hides it without unmounting', () => {
    expectBaseProps((base, child) => <Card {...base}>{child}</Card>);
  });

  it('accessibility: holds separately usable things, so it is not an element and has no role or label', () => {
    expectLayoutOnly(
      <Card id="x">
        <Text>One</Text>
        <Text>Two</Text>
      </Card>,
    );
  });

  it('announces nothing', () => {
    expectNoAnnouncement(
      <Card variant="default" />,
      <Card variant="muted" elevation="high" />,
    );
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Card id="x" elevation="low" />, root => [
      findByTestID(root, 'x'),
    ]);
    expectRendersWithoutProvider(<Card id="x" />);
  });
});
