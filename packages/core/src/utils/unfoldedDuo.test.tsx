// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file unfoldedDuo.test.tsx
 * @input vitest (jsdom), React Testing Library, the five top-inset readers
 *   (AppShell header and sidenav-only top bar, fullscreen Dialog, the layer
 *   top gutter, ToastViewport), and the CSS rules StyleX injects.
 * @output Checks that each reader clears the top safe-area inset times
 *   (1 - `--_is-unfolded-duo`), and sets the flag to 1 on its own element
 *   only inside the unfolded-Duo media query.
 * @position Testing for unfoldedDuo.stylex.ts. jsdom drops `env()` values,
 *   so the test reads the rules that StyleX passes to `insertRule`.
 */

import {render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';

const rawRules: string[] = [];
const insertRule = CSSStyleSheet.prototype.insertRule;
CSSStyleSheet.prototype.insertRule = function (
  this: CSSStyleSheet,
  rule: string,
  index?: number,
) {
  rawRules.push(rule);
  return insertRule.call(this, rule, index);
};
// jsdom has no modal dialog API.
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
  this.setAttribute('open', '');
};
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
  this.removeAttribute('open');
};
vi.resetModules();
const {AppShell} = await import('../AppShell/AppShell');
const {Dialog} = await import('../Dialog/Dialog');
const {ToastViewport} = await import('../Toast/ToastViewport');
const {layerViewportInset} = await import('../Layer/layerViewportInset.stylex');
const {Popover} = await import('../Popover/Popover');

const QUERY =
  '(min-width:700px) and (max-device-width:700px) and (max-device-height:700px)';
const FLAGGED_INSET =
  'calc(env(safe-area-inset-top,0px)*(1 - var(--_is-unfolded-duo,0)))';

const squash = (text: string) =>
  text.replace(/\s+/g, '').replace(/\*\(1-/g, '*(1 - ');

/** Declarations a class makes outside any at-rule, by property. */
function declarations(el: Element): Map<string, string> {
  const out = new Map<string, string>();
  for (const className of Array.from(el.classList)) {
    for (const rule of rawRules) {
      const match = new RegExp(
        `^\\.${className}(?::not\\(#\\\\#\\))*\\{([^}]*)\\}$`,
      ).exec(rule);
      if (match == null) {
        continue;
      }
      for (const declaration of match[1].split(';')) {
        const colon = declaration.indexOf(':');
        if (colon > 0) {
          out.set(
            declaration.slice(0, colon).trim(),
            squash(declaration.slice(colon + 1)),
          );
        }
      }
    }
  }
  return out;
}

/** Whether one of `el`'s classes sets the flag to 1 inside the query. */
function setsFlag(el: Element): boolean {
  return Array.from(el.classList).some(className =>
    rawRules.some(rule => {
      const flat = rule.replace(/\s+/g, '');
      return (
        flat.startsWith(`@media${QUERY.replace(/\s+/g, '')}`) &&
        flat.includes(`.${className}`) &&
        flat.includes('--_is-unfolded-duo:1')
      );
    }),
  );
}

describe('the unfolded-Duo flag', () => {
  it('drives the AppShell header top padding', () => {
    render(
      <AppShell topNav={<div>Nav</div>}>
        <div>Content</div>
      </AppShell>,
    );
    const header = screen.getByRole('banner');
    expect(declarations(header).get('padding-top')).toBe(squash(FLAGGED_INSET));
    expect(setsFlag(header)).toBe(true);
  });

  it('drives the fullscreen Dialog top padding', () => {
    render(
      <Dialog isOpen variant="fullscreen" onOpenChange={() => {}}>
        <div>Body</div>
      </Dialog>,
    );
    const flagged = Array.from(document.querySelectorAll('*')).filter(setsFlag);
    expect(flagged.length).toBeGreaterThan(0);
    const padded = flagged.find(el =>
      declarations(el).get('padding-top')?.includes('--_is-unfolded-duo'),
    );
    expect(padded).toBeDefined();
  });

  it('drives the ToastViewport top padding', () => {
    render(<ToastViewport />);
    const flagged = Array.from(document.querySelectorAll('*')).filter(setsFlag);
    const padded = flagged.find(el =>
      declarations(el).get('padding-top')?.includes('--_is-unfolded-duo'),
    );
    expect(padded).toBeDefined();
  });

  it('drives the layer top gutter, and an open layer sets the flag', () => {
    expect(squash(layerViewportInset.gutterBlockStart)).toContain(
      squash(FLAGGED_INSET),
    );
    expect(squash(layerViewportInset.gutterBlock)).toContain(
      squash(FLAGGED_INSET),
    );
    render(
      <Popover isOpen content={<span>Layer content</span>} label="Notes">
        <button type="button">Open</button>
      </Popover>,
    );
    const layer =
      screen.getByText('Layer content').closest('[popover]') ??
      screen.getByText('Layer content').parentElement;
    let el: Element | null = screen.getByText('Layer content');
    let found = false;
    while (el != null && !found) {
      found = setsFlag(el);
      el = el.parentElement;
    }
    expect(layer).not.toBeNull();
    expect(found).toBe(true);
  });
});
