// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file missedImageError.ssr.test.tsx
 * @input Avatar and Thumbnail server markup, with every image already failed
 *   or loaded before hydration
 * @output Proves that hydration shows the fallback for an image that failed
 *   too early for `onError`, and keeps an image that the browser can show
 * @position SSR test for utils/missedImageError.ts through its two components
 */

import {act} from 'react';
import {hydrateRoot, type Root} from 'react-dom/client';
import {renderToString} from 'react-dom/server';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {Avatar} from '../Avatar/Avatar';
import {Thumbnail} from '../Thumbnail/Thumbnail';

let root: Root | null = null;

// jsdom loads no images, so the test reports what the browser knows by the
// time React starts: each image is complete, and `/broken` ones failed.
const isBroken = (image: HTMLImageElement) => image.src.includes('/broken');

beforeEach(() => {
  vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(true);
  HTMLImageElement.prototype.decode = async function () {
    if (isBroken(this)) {
      throw new DOMException('', 'EncodingError');
    }
  };
});

afterEach(() => {
  act(() => root?.unmount());
  root = null;
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLImageElement.prototype, 'decode');
  document.body.replaceChildren();
});

async function hydrate(tree: React.ReactElement): Promise<HTMLElement> {
  const container = document.createElement('div');
  container.innerHTML = renderToString(tree);
  document.body.appendChild(container);
  await act(async () => {
    root = hydrateRoot(container, tree);
  });
  return container;
}

const sources = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('img'), image =>
    image.getAttribute('src'),
  );

describe('an image that failed before hydration', () => {
  it('gives way to the fallback photo, then to the initials', async () => {
    const container = await hydrate(
      <Avatar name="Ada Lovelace" src="/broken.jpg" fallbackSrc="/ok.jpg" />,
    );
    expect(sources(container)).toEqual(['/ok.jpg']);

    act(() => root?.unmount());
    const both = await hydrate(
      <Avatar name="Ada" src="/broken.jpg" fallbackSrc="/broken-too.jpg" />,
    );
    expect(sources(both)).toEqual([]);
    expect(both.querySelector('.astryx-avatar-fallback')).not.toBeNull();
  });

  it('gives way to the placeholder in a Thumbnail', async () => {
    const container = await hydrate(
      <Thumbnail src="/broken.jpg" alt="Receipt" />,
    );
    expect(sources(container)).toEqual([]);
    expect(container.querySelector('svg')).not.toBeNull();
  });
});

it('keeps an SVG photo for which the browser reports no width', async () => {
  // jsdom's naturalWidth is 0, as some browsers report for an SVG that sets
  // no size.
  const container = await hydrate(<Avatar name="Ada" src="/ok.svg" />);
  expect(sources(container)).toEqual(['/ok.svg']);
});
