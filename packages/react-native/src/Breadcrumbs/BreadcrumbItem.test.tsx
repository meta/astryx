// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * BreadcrumbItem. These tests check what the view tree sets (roles, labels, styles, callbacks), not what VoiceOver or
 * TalkBack read or what a device draws.
 */
import React from 'react';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestInstance, ReactTestRenderer} from 'react-test-renderer';
import {expectAccessible} from '../../test/a11y';
import {fakeAccessibilityInfo} from '../../test/fakeAccessibilityInfo';
import {flattenedStyle, renderWithTheme} from '../../test/render';
import {renderEveryExample, storyCount} from '../../test/renderEveryExample';
import {expectTwoThemes} from '../../test/themes';
import {
  findByTestID,
  findByText,
  iconTint,
  isIconGlyph,
  press,
} from '../../test/tree';
import {LinkContext} from '../internal/link';
import {neutralTheme} from '../theme/generated/neutralTheme';
import {BreadcrumbItem, type BreadcrumbItemProps} from './BreadcrumbItem';
import {BREADCRUMB_ITEM_CONTRACT} from './BreadcrumbItem.contract';
import {examples} from './BreadcrumbItem.examples';
import {Breadcrumbs} from './Breadcrumbs';
import {wireColor} from '../Vector/internal/encode';

const light = neutralTheme.light;
const SCRIPT_URL = ['javascript', 'alert(1)'].join(':');
const mounted: ReactTestRenderer[] = [];
const mount = (node: React.ReactElement) => {
  const tree = renderWithTheme(node);
  mounted.push(tree);
  return tree;
};
afterEach(() => {
  act(() => mounted.splice(0).forEach(tree => tree.unmount()));
});

function inTrail(
  props: Partial<BreadcrumbItemProps>,
  variant: 'default' | 'supporting' = 'default',
) {
  return (
    <Breadcrumbs variant={variant}>
      <BreadcrumbItem id="step" {...props}>
        {props.children ?? 'Projects'}
      </BreadcrumbItem>
      <BreadcrumbItem id="last">Astryx</BreadcrumbItem>
    </Breadcrumbs>
  );
}
const image = (root: ReactTestInstance) =>
  root.findAll(node => isIconGlyph(node))[0] as ReactTestInstance;

describe('BreadcrumbItem', () => {
  it('renders every example and state under both modes and themes', () => {
    expect(renderEveryExample(examples).length).toBe(4 * storyCount(examples));
  });

  it('contract: words as children, an icon name; menu/menuSize off (A3), as web-only', () => {
    expect(BREADCRUMB_ITEM_CONTRACT.core.children).toEqual({
      kind: 'string',
      required: true,
    });
    expect(BREADCRUMB_ITEM_CONTRACT.core.startIcon?.kind).toBe('icon');
    expect(BREADCRUMB_ITEM_CONTRACT.webOnly).toEqual([
      'menu',
      'menuSize',
      'as',
    ]);
    expect(BreadcrumbItem.astryxPart).toBe('BreadcrumbItem');
  });

  it('href: a link; a press runs onClick, then opens the destination', () => {
    const order: string[] = [];
    const openURL = (href: string) => {
      order.push(`open ${href}`);
    };
    const tree = mount(
      <LinkContext.Provider value={{openURL}}>
        {inTrail({
          href: 'https://example.com/p',
          onClick: () => order.push('click'),
        })}
      </LinkContext.Provider>,
    );
    expectAccessible(findByTestID(tree.root, 'step'), {
      role: 'link',
      label: 'Projects',
    });
    press(findByTestID(tree.root, 'step'));
    expect(order).toEqual(['click', 'open https://example.com/p']);
  });

  it('onClick only: a button; a rejected href with nothing else: plain text', () => {
    const onClick = jest.fn();
    const tree = mount(inTrail({onClick}));
    expectAccessible(findByTestID(tree.root, 'step'), {role: 'button'});
    press(findByTestID(tree.root, 'step'));
    expect(onClick).toHaveBeenCalled();
    const rejected = mount(inTrail({href: SCRIPT_URL}));
    expectAccessible(findByTestID(rejected.root, 'step'), {
      role: 'text',
      label: 'Projects',
    });
  });

  it('current: text named with "current page", never pressable (even with href); explicit isCurrent wins', () => {
    const onClick = jest.fn();
    const tree = mount(
      inTrail({href: 'https://example.com/p', onClick, isCurrent: true}),
    );
    const step = findByTestID(tree.root, 'step');
    expectAccessible(step, {role: 'text', label: 'Projects, current page'});
    expect(step.props.onPress).toBeUndefined();
    expectAccessible(findByTestID(tree.root, 'last'), {label: 'Astryx'});
  });

  it('isCurrent={false} on the last step opts out of the auto rule', () => {
    const tree = mount(
      <Breadcrumbs>
        <BreadcrumbItem id="last" isCurrent={false}>
          Archive
        </BreadcrumbItem>
      </Breadcrumbs>,
    );
    expectAccessible(findByTestID(tree.root, 'last'), {
      role: 'text',
      label: 'Archive',
    });
  });

  it('colours: steps secondary, the current page primary (supporting: secondary, smaller)', () => {
    const tree = mount(inTrail({href: 'https://example.com/p'}));
    expect(flattenedStyle(findByText(tree.root, 'Projects')).color).toBe(
      light.color.textSecondary,
    );
    expect(flattenedStyle(findByText(tree.root, 'Astryx')).color).toBe(
      light.color.textPrimary,
    );
    const supporting = mount(
      inTrail({href: 'https://example.com/p'}, 'supporting'),
    );
    const small = flattenedStyle(findByText(supporting.root, 'Astryx'));
    expect(small.color).toBe(light.color.textSecondary);
    expect(small.fontSize as number).toBeLessThan(
      flattenedStyle(findByText(tree.root, 'Astryx')).fontSize as number,
    );
  });

  it('startIcon: decorative, small, tinted like the words', () => {
    const tree = mount(
      inTrail({href: 'https://example.com/p', startIcon: 'viewColumns'}),
    );
    expect(iconTint(image(findByTestID(tree.root, 'step')))).toBe(
      wireColor(light.color.textSecondary),
    );
  });

  it('outside a trail: renders, not current by default', () => {
    const tree = mount(<BreadcrumbItem id="alone">Alone</BreadcrumbItem>);
    expectAccessible(findByTestID(tree.root, 'alone'), {
      role: 'text',
      label: 'Alone',
    });
  });

  it('base props on the crumb; isHidden hides it; no announcement', () => {
    const tree = mount(
      inTrail({href: 'https://example.com/p', isHidden: true}),
    );
    const step = findByTestID(tree.root, 'step');
    expect(step.props.nativeID).toBe('step');
    expect(flattenedStyle(step)).toMatchObject({display: 'none'});
    expect(fakeAccessibilityInfo.announcements).toEqual([]);
  });

  it('reads the theme (two themes) and renders with no provider', () => {
    expectTwoThemes(inTrail({href: 'https://example.com/p'}), root => [
      findByText(root, 'Projects'),
      findByText(root, 'Astryx'),
    ]);
    let bare!: ReactTestRenderer;
    act(() => {
      bare = renderer.create(inTrail({href: 'https://example.com/p'}));
    });
    expect(bare.toJSON()).not.toBeNull();
    act(() => bare.unmount());
  });

  it('web parity: the current step reads semibold; a link crumb carries core’s space.s1 block padding and no radius', () => {
    const tree = mount(inTrail({href: 'https://example.com/projects'}));
    expect(flattenedStyle(findByText(tree.root, 'Astryx'))).toMatchObject({
      fontWeight: String(light.font.weight.semibold),
      color: light.color.textPrimary,
    });
    const crumb = flattenedStyle(findByTestID(tree.root, 'step'));
    expect(crumb).toMatchObject({
      paddingVertical: light.space.s1,
      gap: light.space.s1,
    });
    expect(crumb.borderRadius).toBeUndefined();
  });
});
