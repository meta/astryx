// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The doc-site drawings of an open surface sit beside the live trigger: a screen reader reaches each as one element,
 * "Preview of <name>, open", and none of its drawn rows as a live control (review of A3's open-surface examples:
 * VoiceOver read MoreMenu's preview rows as buttons).
 */
import React from 'react';
import type {ReactTestInstance} from 'react-test-renderer';
import {focusableNodes} from '../../test/a11y';
import {renderWithTheme} from '../../test/render';
import {ExampleRenderer} from '../examples/ExampleRenderer';
import type {AnyComponentExamples} from '../examples/types';
import {examples as moreMenu} from '../MoreMenu/MoreMenu.examples';
import {examples as popover} from '../Popover/Popover.examples';
import {examples as selector} from '../Selector/Selector.examples';
import {examples as multiSelector} from '../MultiSelector/MultiSelector.examples';
import {examples as mobileNav} from '../MobileNav/MobileNav.examples';
import {passThroughStyle} from './staticPreview';

const CASES: ReadonlyArray<[AnyComponentExamples, string]> = [
  [moreMenu, 'default'],
  [moreMenu, 'card-header'],
  [popover, 'default'],
  [popover, 'flush-list'],
  [popover, 'roomy-form'],
  [selector, 'search'],
  [selector, 'disabled-options'],
  [selector, 'ios-pop-up'],
  [multiSelector, 'select-all-search'],
  [multiSelector, 'create'],
  [mobileNav, 'default'],
  [mobileNav, 'custom-header'],
];

const isPreview = (node: ReactTestInstance) =>
  typeof node.type === 'string' &&
  typeof node.props.accessibilityLabel === 'string' &&
  /^Preview of /.test(node.props.accessibilityLabel);
function inside(node: ReactTestInstance, ancestor: ReactTestInstance): boolean {
  for (let current = node.parent; current; current = current.parent) {
    if (current === ancestor) {
      return true;
    }
  }
  return false;
}

describe('open-surface previews', () => {
  it.each(CASES.map(([file, id]) => [file.name, id, file] as const))(
    '%s %s: one "Preview of …, open" element, no live control inside it',
    (_name, id, file) => {
      const example = file.examples.find(entry => entry.id === id);
      expect(example).toBeDefined();
      const tree = renderWithTheme(<ExampleRenderer example={example!} />);
      const previews = tree.root.findAll(isPreview, {deep: true});
      expect(previews.length).toBe(1);
      const preview = previews[0]!;
      expect(preview.props).toMatchObject({
        accessible: true,
        accessibilityRole: 'image',
      });
      expect(preview.props.accessibilityLabel).toMatch(
        /^Preview of .+, open$|^Preview of an open surface$/,
      );
      const stops = focusableNodes(tree.root);
      expect(stops).toContain(preview);
      expect(stops.filter(node => inside(node, preview))).toEqual([]);
    },
  );

  it('the hiding view is layout-transparent: it fills the frame and keeps its row (the drawer preview: scrim, then panel)', () => {
    expect(
      passThroughStyle([
        {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 8,
          borderRadius: 12,
          padding: 4,
        },
      ]),
    ).toEqual({
      flexGrow: 1,
      flexShrink: 1,
      alignSelf: 'stretch',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
    });
    expect(passThroughStyle(undefined)).toEqual({
      flexGrow: 1,
      flexShrink: 1,
      alignSelf: 'stretch',
    });
  });
});
