// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Blockquote. These tests check what the view tree sets (rule, colours, order), not what VoiceOver or TalkBack read
 * or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {findByTestID, findByText} from '../../test/tree';
import {Text} from '../Text/Text';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Blockquote} from './Blockquote';
import {BLOCKQUOTE_CONTRACT} from './Blockquote.contract';
import {examples} from './Blockquote.examples';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderQuote(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 'q'), a: a as Astryx};
}

describe('Blockquote', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: children required, cite optional; the rule sits on the logical start edge', () => {
    expect(BLOCKQUOTE_CONTRACT.core.children?.required).toBe(true);
    expect(BLOCKQUOTE_CONTRACT.core.cite?.required).toBe(false);
    const {root, a} = renderQuote(<Blockquote id="q">Quote</Blockquote>);
    const style = flattenedStyle(root);
    // Core Blockquote `styles.root`: a `space.s0_5` start rule in `borderEmphasized`, no block padding (web-parity fix).
    expect(style).toMatchObject({
      borderStartColor: a.tokens.color.borderEmphasized,
      borderStartWidth: a.tokens.space.s0_5,
      paddingStart: a.tokens.space.s4,
    });
    expect(style.paddingVertical).toBeUndefined();
    expect(style.borderLeftWidth).toBeUndefined();
    expect(style.paddingLeft).toBeUndefined();
  });

  it('draws the quotation in secondary body text and the attribution after it in supporting text', () => {
    const {root, a} = renderQuote(
      <Blockquote id="q" cite="Steve Jobs">
        Design is how it works.
      </Blockquote>,
    );
    const quote = findByText(root, 'Design is how it works.');
    const cite = findByText(root, 'Steve Jobs');
    expect(flattenedStyle(quote)).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.body.size,
    });
    expect(flattenedStyle(cite)).toMatchObject({
      color: a.tokens.color.textSecondary,
      fontSize: a.tokens.font.supporting.size,
    });
    const texts = root.findAll(node => (node.type as unknown) === 'Text');
    expect(texts.indexOf(quote)).toBeLessThan(texts.indexOf(cite));
    expect(
      root.findAll(node => (node.type as unknown) === 'Text'),
    ).toHaveLength(2);
    expect(
      renderQuote(
        <Blockquote id="q" cite="">
          Q
        </Blockquote>,
      ).root.findAll(node => (node.type as unknown) === 'Text'),
    ).toHaveLength(1);
  });

  it('element children take the quote colour through inherit', () => {
    const {root, a} = renderQuote(
      <Blockquote id="q">
        <Text color="inherit">Inherited words</Text>
      </Blockquote>,
    );
    expect(flattenedStyle(findByText(root, 'Inherited words')).color).toBe(
      a.tokens.color.textSecondary,
    );
  });

  it('accessibility: not merged; the quotation and attribution stay readable in order', () => {
    const {root} = renderQuote(
      <Blockquote id="q" cite="Steve Jobs">
        Quote
      </Blockquote>,
    );
    expect(root.props.accessible).toBeUndefined();
    expect(root.props.accessibilityLabel).toBeUndefined();
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(
      renderQuote(<Blockquote id="q">Q</Blockquote>).root.props.nativeID,
    ).toBe('q');
    const hidden = renderQuote(
      <Blockquote id="q" isHidden>
        Q
      </Blockquote>,
    ).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Blockquote>One</Blockquote>);
    act(() => tree.update(themedElement(<Blockquote>Two</Blockquote>)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(
      <Blockquote id="q" cite="Someone">
        Quote
      </Blockquote>,
      root => [
        findByTestID(root, 'q'),
        findByText(root, 'Quote'),
        findByText(root, 'Someone'),
      ],
      {allowEqual: ['borderStartWidth']},
    );
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Blockquote id="q">Q</Blockquote>);
    });
    expect(findByTestID(tree!.root, 'q')).toBeTruthy();
  });
});
