// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file layerShadowRootHost.test.tsx
 * @input Tooltip, Popover and HoverCard, each rendered by a React portal
 *   straight into an open shadow root
 * @output Unit tests: a context layer whose host is a shadow root mounts its
 *   surface in that root, shows and hides there again, and follows its render
 *   call between an element and a shadow root; an SVG foreignObject host
 *   still mounts
 * @position Tests; validates the context mount in useLayer.tsx
 */

import {act, cleanup, render} from '@testing-library/react';
import {createPortal} from 'react-dom';
import type {ReactNode} from 'react';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {useLayer} from './useLayer';
import {HoverCard} from '../HoverCard/HoverCard';
import {Popover} from '../Popover/Popover';
import {Tooltip} from '../Tooltip/Tooltip';

const originalShowPopover = HTMLElement.prototype.showPopover;
const originalHidePopover = HTMLElement.prototype.hidePopover;
let shown: HTMLElement[] = [];
let hidden: HTMLElement[] = [];

beforeEach(() => {
  shown = [];
  hidden = [];
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  HTMLElement.prototype.showPopover = originalShowPopover;
  HTMLElement.prototype.hidePopover = originalHidePopover;
});

/** Records each surface the layer asks the browser to show or hide. */
function recordPopoverCalls() {
  HTMLElement.prototype.showPopover = vi.fn(function (this: HTMLElement) {
    shown.push(this);
  });
  HTMLElement.prototype.hidePopover = vi.fn(function (this: HTMLElement) {
    hidden.push(this);
  });
}

/** A context layer whose render call goes to an element or a shadow root. */
function MovableLayer({
  host,
  shadow,
  onReady,
}: {
  readonly host: 'element' | 'shadow';
  readonly shadow: ShadowRoot;
  readonly onReady: (api: {show: () => void; hide: () => void}) => void;
}) {
  const layer = useLayer({mode: 'context'});
  onReady({show: layer.show, hide: layer.hide});
  const surface = layer.render(<span>Layer text</span>);
  return (
    <div>
      <button type="button" ref={layer.ref}>
        Trigger
      </button>
      {host === 'element' ? (
        <div data-testid="element-host">{surface}</div>
      ) : (
        createPortal(surface, shadow)
      )}
    </div>
  );
}

function makeShadowRoot(): ShadowRoot {
  const shadowHost = document.createElement('div');
  document.body.append(shadowHost);
  return shadowHost.attachShadow({mode: 'open'});
}

/** Renders `ui` with a portal straight into a new open shadow root. */
function renderIntoShadowRoot(ui: ReactNode): ShadowRoot {
  const host = document.createElement('div');
  document.body.append(host);
  const shadow = host.attachShadow({mode: 'open'});
  render(<div>{createPortal(ui, shadow)}</div>);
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

describe('a context layer with a shadow-root host', () => {
  it('shows, hides and shows again in that root', () => {
    recordPopoverCalls();
    const shadow = makeShadowRoot();
    let api = {show: () => {}, hide: () => {}};
    render(
      <MovableLayer
        host="shadow"
        shadow={shadow}
        onReady={next => {
          api = next;
        }}
      />,
    );

    act(() => api.show());
    const surface = shadow.querySelector<HTMLElement>('[popover]');
    expect(surface).not.toBeNull();
    expect(shown).toEqual([surface]);

    act(() => api.hide());
    expect(hidden).toEqual([surface]);

    act(() => api.show());
    expect(shadow.querySelector('[popover]')).toBe(surface);
    expect(shown).toEqual([surface, surface]);
  });

  it('follows its render call from an element to a shadow root and back', () => {
    recordPopoverCalls();
    const shadow = makeShadowRoot();
    let api = {show: () => {}, hide: () => {}};
    const onReady = (next: typeof api) => {
      api = next;
    };
    const view = render(
      <MovableLayer host="element" shadow={shadow} onReady={onReady} />,
    );
    act(() => api.show());
    expect(
      view.getByTestId('element-host').querySelector('[popover]'),
    ).not.toBeNull();

    act(() => api.hide());
    view.rerender(
      <MovableLayer host="shadow" shadow={shadow} onReady={onReady} />,
    );
    act(() => api.show());
    const inRoot = shadow.querySelector<HTMLElement>('[popover]');
    expect(inRoot).not.toBeNull();
    expect(shown.at(-1)).toBe(inRoot);

    act(() => api.hide());
    view.rerender(
      <MovableLayer host="element" shadow={shadow} onReady={onReady} />,
    );
    act(() => api.show());
    const inElement = view
      .getByTestId('element-host')
      .querySelector<HTMLElement>('[popover]');
    expect(inElement).not.toBeNull();
    expect(shown.at(-1)).toBe(inElement);
  });
});

describe('a layer whose host is an SVG foreignObject', () => {
  it('mounts its surface there, as before', () => {
    render(
      <svg>
        <foreignObject width={200} height={100}>
          <Tooltip isDefaultOpen content="Tooltip text">
            <button type="button">Trigger</button>
          </Tooltip>
        </foreignObject>
      </svg>,
    );
    act(() => {});
    const surface = document.querySelector('foreignObject > [popover]');
    expect(surface?.textContent).toContain('Tooltip text');
  });
});
