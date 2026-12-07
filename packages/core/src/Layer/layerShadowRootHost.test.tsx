// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file layerShadowRootHost.test.tsx
 * @input Tooltip, Popover and HoverCard, each rendered by a React portal
 *   straight into an open shadow root
 * @output Unit tests: a context layer whose host is a shadow root mounts its
 *   surface in that root
 * @position Tests; validates the context mount in useLayer.tsx
 */

import {act, cleanup, render} from '@testing-library/react';
import {createPortal} from 'react-dom';
import type {ReactNode} from 'react';
import {afterEach, describe, expect, it} from 'vitest';
import {HoverCard} from '../HoverCard/HoverCard';
import {Popover} from '../Popover/Popover';
import {Tooltip} from '../Tooltip/Tooltip';

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
});

/** Renders `ui` with a portal straight into a new open shadow root. */
function renderIntoShadowRoot(ui: ReactNode): ShadowRoot {
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({mode: 'open'});
  render(<div>{createPortal(ui, shadow as unknown as Element)}</div>);
  return shadow;
}

describe('a layer whose host is a shadow root', () => {
  it.each([
    [
      'Tooltip',
      <Tooltip key="tooltip" isDefaultOpen content="Tooltip text">
        <button type="button">Trigger</button>
      </Tooltip>,
      'Tooltip text',
    ],
    [
      'Popover',
      <Popover
        key="popover"
        isOpen
        label="Notes"
        content={<span>Popover text</span>}>
        <button type="button">Trigger</button>
      </Popover>,
      'Popover text',
    ],
    [
      'HoverCard',
      <HoverCard key="hovercard" isDefaultOpen content={<span>Card text</span>}>
        <button type="button">Trigger</button>
      </HoverCard>,
      'Card text',
    ],
  ] as const)('%s mounts its surface in that root', (_name, ui, text) => {
    const shadow = renderIntoShadowRoot(ui);
    act(() => {});

    const surface = shadow.querySelector('[popover]');
    expect(surface).not.toBeNull();
    expect(surface?.textContent).toContain(text);
    expect(document.querySelector('[popover]')).toBeNull();
  });
});
