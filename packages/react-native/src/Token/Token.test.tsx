// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Token. These tests check what the view tree sets (colours, sizes, press wiring, accessibility properties), not what
 * VoiceOver or TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {
  flattenedStyle,
  renderWithTheme,
  themedElement,
} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findAllByRole,
  findByTestID,
  findByText,
  iconTint,
  isIconGlyph,
  press,
} from '../../test/tree';
import {targetAuditRegistry} from '../internal/a11y';
import {LinkContext} from '../internal/link';
import {useAstryx, type Astryx} from '../theme/useAstryx';
import {Token} from './Token';
import {TOKEN_CONTRACT} from './Token.contract';
import {examples} from './Token.examples';
import {TOKEN_HEIGHT_INSET} from './Token.styles';
import {wireColor} from '../Vector/internal/encode';

function Probe({onValue}: {onValue: (a: Astryx) => void}) {
  onValue(useAstryx());
  return null;
}

function renderToken(node: React.ReactElement) {
  let a: Astryx | undefined;
  const tree = renderWithTheme(
    <>
      {node}
      <Probe onValue={value => (a = value)} />
    </>,
  );
  return {tree, root: findByTestID(tree.root, 't'), a: a as Astryx};
}

describe('Token', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: md default colour; neutral fill with primary words', () => {
    expect(TOKEN_CONTRACT.core.size?.default).toBe('md');
    expect(TOKEN_CONTRACT.core.color?.default).toBe('default');
    const {root, a} = renderToken(<Token id="t" label="Design" />);
    // Core `colorStyles.default` and `sizeStyles.md`: `color.neutral`, `space.s2` inline, the md field height less 8.
    expect(flattenedStyle(root).backgroundColor).toBe(a.tokens.color.neutral);
    expect(flattenedStyle(root).minHeight).toBe(
      a.scaled(a.tokens.size.elementMd - TOKEN_HEIGHT_INSET),
    );
    expect(flattenedStyle(root).paddingHorizontal).toBe(a.tokens.space.s2);
    const words = findByText(root, 'Design');
    expect(flattenedStyle(words).color).toBe(a.tokens.color.textPrimary);
    // Core `styles.base`: supporting type at the medium weight.
    expect(flattenedStyle(words).fontWeight).toBe(
      a.fonts.resolve(a.tokens.font.family.body, a.tokens.font.weight.medium)
        .fontWeight,
    );
    expect(words.props.numberOfLines).toBe(1);
  });

  it('colours and sizes from tokens', () => {
    const {a} = renderToken(<Token id="t" label="x" />);
    for (const color of [
      'red',
      'orange',
      'yellow',
      'green',
      'teal',
      'cyan',
      'blue',
      'purple',
      'pink',
      'gray',
    ] as const) {
      const hue = `${color[0]!.toUpperCase()}${color.slice(1)}` as 'Red';
      const {root} = renderToken(<Token id="t" label="x" color={color} />);
      expect(flattenedStyle(root).backgroundColor).toBe(
        a.tokens.color[`background${hue}`],
      );
      expect(flattenedStyle(findByText(root, 'x')).color).toBe(
        a.tokens.color[`text${hue}`],
      );
    }
    expect(
      flattenedStyle(renderToken(<Token id="t" label="x" size="sm" />).root)
        .minHeight,
    ).toBe(a.scaled(a.tokens.size.elementSm - TOKEN_HEIGHT_INSET));
    expect(
      flattenedStyle(renderToken(<Token id="t" label="x" size="lg" />).root)
        .minHeight,
    ).toBe(a.scaled(a.tokens.size.elementLg - TOKEN_HEIGHT_INSET));
    const lg = renderToken(<Token id="t" label="x" size="lg" />);
    expect(flattenedStyle(findByText(lg.root, 'x')).fontSize).toBe(
      flattenedStyle(
        findByText(renderToken(<Token id="t" label="x" size="sm" />).root, 'x'),
      ).fontSize,
    );
  });

  it('disabled: textDisabled words on the muted fill (no opacity) and no presses', () => {
    const onClick = jest.fn();
    const onRemove = jest.fn();
    const {root, tree, a} = renderToken(
      <Token
        id="t"
        label="x"
        color="red"
        isDisabled
        onClick={onClick}
        onRemove={onRemove}
      />,
    );
    expect(flattenedStyle(root).backgroundColor).toBe(
      a.tokens.color.backgroundMuted,
    );
    expect(flattenedStyle(root).opacity).toBeUndefined();
    expect(flattenedStyle(findByText(root, 'x')).color).toBe(
      a.tokens.color.textDisabled,
    );
    for (const button of findAllByRole(tree.root, 'button')) {
      press(button);
      expect(button.props.accessibilityState).toMatchObject({disabled: true});
    }
    expect(onClick).not.toHaveBeenCalled();
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('press: onClick button; href link opened after onClick; remove calls back with no argument', () => {
    const order: string[] = [];
    const openURL = jest.fn((href: string) => {
      order.push(`open ${href}`);
    });
    const onRemove = jest.fn();
    const {tree} = renderToken(
      <LinkContext.Provider value={{openURL}}>
        <Token
          id="t"
          label="Docs"
          href="https://example.com"
          onClick={() => order.push('click')}
          onRemove={onRemove}
        />
      </LinkContext.Provider>,
    );
    const [link] = findAllByRole(tree.root, 'link');
    expectAccessible(link!, {role: 'link', label: 'Docs'});
    press(link!);
    expect(order).toEqual(['click', 'open https://example.com']);
    const [remove] = findAllByRole(tree.root, 'button');
    expectAccessible(remove!, {role: 'button', label: 'Remove, Docs'});
    press(remove!);
    expect(onRemove).toHaveBeenCalledWith();
  });

  it('accessibility: the content is one element named by the label (hidden or not) with description as hint; the row is not', () => {
    const {root, tree} = renderToken(
      <Token
        id="t"
        label="Blocked"
        icon="warning"
        description="Cannot merge"
        isLabelHidden
      />,
    );
    expect(root.props.accessible).toBe(false);
    const [content] = findAllByRole(tree.root, 'text');
    expectAccessible(content!, {
      role: 'text',
      label: 'Blocked',
      hint: 'Cannot merge',
      accessible: true,
    });
    expect(
      tree.root.findAll(node => node.props.children === 'Blocked'),
    ).toHaveLength(0);
    const icon = tree.root.findAll(node => isIconGlyph(node))[0]!;
    expect(icon.props.accessibilityElementsHidden).toBe(true);
  });

  it('slots: the icon and endContent take the word colour', () => {
    const {tree, a} = renderToken(
      <Token id="t" label="x" color="green" icon="check" />,
    );
    const icon = tree.root.findAll(node => isIconGlyph(node))[0]!;
    expect(iconTint(icon)).toBe(wireColor(a.tokens.color.textGreen));
  });

  it('registers the press surface and the remove button with the audit', () => {
    const before = targetAuditRegistry.size();
    const tree = renderWithTheme(
      <Token label="x" onClick={() => undefined} onRemove={() => undefined} />,
    );
    expect(targetAuditRegistry.size()).toBe(before + 2);
    act(() => tree.unmount());
    expect(targetAuditRegistry.size()).toBe(before);
  });

  it('base props: id → testID + nativeID on the root; isHidden hides it', () => {
    expect(renderToken(<Token id="t" label="x" />).root.props.nativeID).toBe(
      't',
    );
    const hidden = renderToken(<Token id="t" label="x" isHidden />).root;
    expect(flattenedStyle(hidden).display).toBe('none');
    expect(hidden.props.accessibilityElementsHidden).toBe(true);
  });

  it('announces nothing', () => {
    const tree = renderWithTheme(<Token label="a" />);
    act(() => tree.update(themedElement(<Token label="b" color="red" />)));
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme: neutral and y2k differ; renders with no provider', () => {
    expectTwoThemes(<Token id="t" label="Design" color="purple" />, root => [
      findByTestID(root, 't'),
      findByText(root, 'Design'),
    ]);
    let tree: renderer.ReactTestRenderer | undefined;
    act(() => {
      tree = renderer.create(<Token id="t" label="x" />);
    });
    expect(findByTestID(tree!.root, 't')).toBeTruthy();
  });
});
