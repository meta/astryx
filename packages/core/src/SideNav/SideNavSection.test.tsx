// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file SideNavSection.test.tsx
 * @input SideNavSection, SideNavCollapseContext
 * @output Tests for the section's ref, theme target, styling props, the role
 *   and name winning over caller props, the header's part order, and the
 *   header hidden in a collapsed rail
 * @position Colocated tests for SideNavSection
 */

import React, {createRef} from 'react';
import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
import * as stylex from '@stylexjs/stylex';
import {SideNavSection} from './SideNavSection';
import {SideNavCollapseContext} from './SideNavCollapseContext';

const TARGET = 'astryx-side-nav-section';

const outer = stylex.create({box: {marginBlockStart: 7}});
const outerClass = stylex.props(outer.box).className!;

const COLLAPSED_RAIL = {
  isCollapsed: true,
  toggle: () => {},
  isCollapsible: true,
};

const item = <a href="/home">Home</a>;

/** The header element: the group's child that holds the title. */
function headerOf(group: HTMLElement) {
  const title = document.getElementById(group.getAttribute('aria-labelledby')!);
  return Array.from(group.children).find(child => child.contains(title))!;
}

describe('SideNavSection', () => {
  it('gives the ref to the group', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <SideNavSection ref={ref} title="Main">
        {item}
      </SideNavSection>,
    );
    expect(ref.current).toBe(screen.getByRole('group', {name: 'Main'}));
  });

  it('keeps its group role and its title as the name over caller props', () => {
    render(
      <>
        <span id="other">Other</span>
        <SideNavSection title="Main" role="list" aria-labelledby="other">
          {item}
        </SideNavSection>
      </>,
    );
    const group = screen.getByRole('group', {name: 'Main'});
    expect(group).not.toHaveAttribute('role', 'list');
  });

  it('carries the theme target beside the caller className and xstyle', () => {
    render(
      <SideNavSection title="Main" className="caller-class" xstyle={outer.box}>
        {item}
      </SideNavSection>,
    );
    const group = screen.getByRole('group', {name: 'Main'});
    expect(group).toHaveClass(TARGET, 'caller-class');
    for (const name of outerClass.split(' ')) {
      expect(group).toHaveClass(name);
    }
  });

  it('puts the subtitle after the title and the end content after both', () => {
    render(
      <SideNavSection
        title="Recent"
        subtitle="Last 7 days"
        endContent={<span>12</span>}>
        {item}
      </SideNavSection>,
    );
    const title = screen.getByText('Recent');
    const subtitle = screen.getByText('Last 7 days');
    const end = screen.getByText('12');
    const follows = (a: Node, b: Node) =>
      (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
    expect(follows(title, subtitle)).toBe(true);
    expect(follows(subtitle, end)).toBe(true);
    expect(follows(end, screen.getByRole('link', {name: 'Home'}))).toBe(true);
  });

  it('hides the header in a collapsed rail as isHeaderHidden does, and keeps the name', () => {
    render(
      <>
        <SideNavSection title="Shown">{item}</SideNavSection>
        <SideNavSection title="Hidden" isHeaderHidden>
          {item}
        </SideNavSection>
        <SideNavCollapseContext value={COLLAPSED_RAIL}>
          <SideNavSection title="Rail">{item}</SideNavSection>
        </SideNavCollapseContext>
      </>,
    );
    const shown = headerOf(screen.getByRole('group', {name: 'Shown'}));
    const hidden = headerOf(screen.getByRole('group', {name: 'Hidden'}));
    const rail = headerOf(screen.getByRole('group', {name: 'Rail'}));
    expect(rail.className).toBe(hidden.className);
    expect(rail.className).not.toBe(shown.className);
  });
});
