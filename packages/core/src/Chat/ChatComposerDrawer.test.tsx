// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {ChatComposerDrawer} from './ChatComposerDrawer';
import {declaredValue} from '../__tests__/stylexDeclarations';

describe('ChatComposerDrawer', () => {
  it('links the toggle to the drawer content via aria-controls', () => {
    render(
      <ChatComposerDrawer count={2} label="Attachments">
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    const toggle = screen.getByRole('button', {name: /Attachments/});
    const controlsId = toggle.getAttribute('aria-controls');
    // aria-controls must be present and point at the real content region.
    expect(controlsId).toBeTruthy();
    const region = document.getElementById(controlsId as string);
    expect(region).not.toBeNull();
    expect(region).toContainElement(screen.getByText('Drawer content'));
  });

  it('keeps aria-controls resolvable while collapsed (content stays mounted)', () => {
    render(
      <ChatComposerDrawer count={2} label="Attachments" defaultIsCollapsed>
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    const toggle = screen.getByRole('button', {name: /Attachments/});
    const controlsId = toggle.getAttribute('aria-controls');
    expect(controlsId).toBeTruthy();
    const region = document.getElementById(controlsId as string);
    expect(region).not.toBeNull();
    expect(region).toContainElement(screen.getByText('Drawer content'));
  });

  it('removes collapsed children from the focus order and restores them on expand', () => {
    render(
      <ChatComposerDrawer count={1} label="Attachment">
        <button type="button">Remove attachment</button>
      </ChatComposerDrawer>,
    );

    const toggle = screen.getByRole('button', {name: /Attachment/});
    const region = document.getElementById(
      toggle.getAttribute('aria-controls') as string,
    )!;
    expect(region).not.toHaveAttribute('inert');

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(region).toHaveAttribute('inert');
    expect(
      screen
        .getByRole('button', {name: 'Remove attachment', hidden: true})
        .closest('[inert]'),
    ).toBe(region);

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(region).not.toHaveAttribute('inert');
  });

  it('fades the content and hides it when collapsed, with no height animation', () => {
    render(
      <ChatComposerDrawer count={1} label="Attachment">
        <button type="button">Remove attachment</button>
      </ChatComposerDrawer>,
    );
    const toggle = screen.getByRole('button', {name: /Attachment/});
    const region = document.getElementById(
      toggle.getAttribute('aria-controls') as string,
    )!;
    const content = region.firstElementChild as HTMLElement;
    // No height animates, so the composer takes its new height once.
    expect(declaredValue(region, 'transition-property')).toBe('display');
    expect(declaredValue(region, 'display')).toBeNull();

    fireEvent.click(toggle);
    expect(declaredValue(region, 'display')).toBe('none');
    expect(declaredValue(content, 'opacity')).toBe('0');

    fireEvent.click(toggle);
    expect(declaredValue(region, 'display')).toBeNull();
    expect(declaredValue(content, 'opacity')).toBe('1');
  });

  it('supports both disclosure keys and reports the requested state', () => {
    const onCollapsedChange = vi.fn();
    render(
      <ChatComposerDrawer
        count={2}
        label="Attachments"
        onCollapsedChange={onCollapsedChange}>
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    const toggle = screen.getByRole('button', {name: /Attachments/});
    fireEvent.keyDown(toggle, {key: 'Enter'});
    expect(onCollapsedChange).toHaveBeenLastCalledWith(true);

    fireEvent.keyDown(toggle, {key: ' '});
    expect(onCollapsedChange).toHaveBeenLastCalledWith(false);
  });

  it('preserves the Badge and label as the default collapsed summary', () => {
    const {container} = render(
      <ChatComposerDrawer count={3} label="Attachments" defaultIsCollapsed>
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    expect(container.querySelector('.astryx-badge')).toHaveTextContent('3');
    expect(screen.getByText('Attachments')).toBeInTheDocument();
  });

  it('replaces the complete collapsed summary with caller content', () => {
    const {container} = render(
      <ChatComposerDrawer
        count={3}
        label="Attachments"
        collapsedSummary={<button type="button">Files ready</button>}
        defaultIsCollapsed>
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    const toggle = screen.getByRole('button', {name: /Attachments/});
    const customSummary = screen.getByText('Files ready');
    const summaryBoundary = customSummary.closest('[inert]');
    expect(toggle).not.toHaveAccessibleName(/Files ready/);
    expect(summaryBoundary).toHaveAttribute('aria-hidden', 'true');
    expect(container.querySelector('.astryx-badge')).toBeNull();
    expect(screen.queryByText('Attachments')).toBeNull();
    expect(
      screen.queryByRole('button', {name: 'Files ready'}),
    ).not.toBeInTheDocument();
  });

  it('rounds its top corners and its tuck with the composer corner', () => {
    render(
      <ChatComposerDrawer data-testid="drawer">
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    // The composer sets --_chat-composer-radius, which a theme replaces through
    // `chat-composer` borderRadius; outside a composer it is unset.
    const corner = 'var(--_chat-composer-radius,var(--radius-chat))';
    const style = getComputedStyle(screen.getByTestId('drawer'));
    const read = (value: string) => value.replace(/\s+/g, '');
    expect(read(style.borderStartStartRadius)).toBe(corner);
    expect(read(style.borderStartEndRadius)).toBe(corner);
    expect(read(style.marginBottom)).toBe(`calc(-1*${corner})`);
    expect(read(style.paddingBottom)).toBe(`calc(var(--spacing-3)+${corner})`);
  });

  it('does not expose collapsedSummary when count is omitted', () => {
    render(
      <ChatComposerDrawer collapsedSummary={<span>Files ready</span>}>
        <span>Drawer content</span>
      </ChatComposerDrawer>,
    );

    expect(screen.queryByText('Files ready')).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    expect(screen.getByText('Drawer content')).toBeInTheDocument();
  });
});
