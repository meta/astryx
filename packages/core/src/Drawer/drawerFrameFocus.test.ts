// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, it, expect, afterEach, vi} from 'vitest';
import {
  ancestorsAbove,
  focusedOutsideFrames,
  framesHolding,
  isDrawerFocusStranded,
  isFocusStrandedByHiding,
  prepareDrawerFocusReturnOnRemoval,
  trackDrawerFocus,
} from './drawerFrameFocus';

describe('isFocusStrandedByHiding', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  /** A field on the top page, and a surface with a button two frames down. */
  function nestFramedSurface() {
    const outer = document.createElement('iframe');
    document.body.append(outer);
    const inner = outer.contentDocument!.createElement('iframe');
    outer.contentDocument!.body.append(inner);
    const doc = inner.contentDocument!;
    const opener = doc.createElement('button');
    const surface = doc.createElement('div');
    const inside = doc.createElement('button');
    surface.append(inside);
    doc.body.append(opener, surface);
    const field = document.createElement('input');
    document.body.append(field);
    return {doc, opener, surface, inside, field};
  }

  it('reads focus in the shadow root that holds the surface', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({mode: 'open'});
    const surface = document.createElement('div');
    const inside = document.createElement('button');
    surface.append(inside);
    const sibling = document.createElement('button');
    shadowRoot.append(surface, sibling);
    inside.focus();
    expect(document.activeElement).toBe(host);
    expect(isFocusStrandedByHiding(surface)).toBe(true);
    sibling.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(false);
  });

  it('reads every page that holds the frame, up to the top page', () => {
    const {surface, inside, field} = nestFramedSurface();
    inside.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(true);
    field.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(false);
  });

  it('reads a frame that sits in a shadow root', () => {
    // jsdom gives a frame inside a shadow root no document. So the frame
    // stays in the page, and the stubs give what a browser gives for a frame
    // in a shadow root: the page's focused element is the shadow host, and
    // the shadow root's is the frame.
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({mode: 'open'});
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const doc = frame.contentDocument!;
    const surface = doc.createElement('div');
    const inside = doc.createElement('button');
    surface.append(inside);
    doc.body.append(surface);
    inside.focus();
    vi.spyOn(frame, 'getRootNode').mockReturnValue(shadowRoot);
    const pageFocus = vi
      .spyOn(document, 'activeElement', 'get')
      .mockReturnValue(host);
    const rootFocus = vi
      .spyOn(shadowRoot, 'activeElement', 'get')
      .mockReturnValue(frame);
    expect(isFocusStrandedByHiding(surface)).toBe(true);
    // A person focuses a field on the page, outside the shadow root.
    pageFocus.mockReturnValue(document.createElement('input'));
    rootFocus.mockReturnValue(null);
    expect(isFocusStrandedByHiding(surface)).toBe(false);
  });

  it('reads a top page of the surface\u2019s origin above a page the chain cannot reach', () => {
    const {doc, surface, inside, field} = nestFramedSurface();
    // The outer frame's page stands in for a page of another origin: the
    // inner page gets no frame element, but its top page is readable.
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    expect(framesHolding(doc)).toEqual([]);
    inside.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(true);
    field.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(false);
  });

  it('reads every page of the surface\u2019s origin above a page the chain cannot reach, not only the top page', () => {
    const {doc, surface, inside} = nestFramedSurface();
    const middle = framesHolding(doc)[0].ownerDocument;
    const middleField = middle.createElement('input');
    middle.body.append(middleField);
    // The middle page stands in for a page of its origin between the top
    // page and a page of another origin, which gives no frame element.
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    inside.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(true);
    middleField.focus();
    expect(isFocusStrandedByHiding(surface)).toBe(false);
  });

  it('reads a page above the chain through the open shadow root that holds its frame', () => {
    const {doc, surface, inside} = nestFramedSurface();
    const outer = framesHolding(doc)[1];
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    // jsdom gives a frame inside a shadow root no document, so the top page
    // keeps the frame and gives what a browser gives: the shadow host as its
    // focused element, and the frame as the shadow root's.
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({mode: 'open'});
    vi.spyOn(shadowRoot, 'activeElement', 'get').mockReturnValue(outer);
    inside.focus();
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(host);
    expect(isFocusStrandedByHiding(surface)).toBe(true);
  });

  it('reads no verdict from a page above the chain that holds its frame in a closed shadow root', () => {
    const {doc, surface, inside} = nestFramedSurface();
    const outer = framesHolding(doc)[1];
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    // jsdom gives a frame inside a shadow root no document, so the top page
    // keeps the frame and gives what a browser gives: the host of a closed
    // shadow root as its focused element, and no frame it can find.
    const host = document.createElement('div');
    document.body.append(host);
    host.attachShadow({mode: 'closed'});
    vi.spyOn(
      outer as HTMLIFrameElement,
      'contentWindow',
      'get',
    ).mockReturnValue(null);
    inside.focus();
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(host);
    expect(isFocusStrandedByHiding(surface)).toBe(true);
  });

  it('counts a focused field as outside on a page above the chain that holds its frame in a closed shadow root', () => {
    const {doc, surface, inside, field} = nestFramedSurface();
    const outer = framesHolding(doc)[1];
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    // As in the case above, the page finds no frame. A field cannot hold a
    // shadow root, so focus on it is outside the chain.
    vi.spyOn(
      outer as HTMLIFrameElement,
      'contentWindow',
      'get',
    ).mockReturnValue(null);
    inside.focus();
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(field);
    expect(isFocusStrandedByHiding(surface)).toBe(false);
  });

  it.each([
    [
      'an element that hosts an open shadow root',
      () => {
        const host = document.createElement('div');
        host.tabIndex = 0;
        host.attachShadow({mode: 'open'});
        return host;
      },
    ],
    [
      'an element whose name attachShadow refuses',
      () => document.createElement('font-face'),
    ],
    [
      'a custom element whose class disables shadow roots',
      () => {
        if (customElements.get('focus-return-no-shadow') == null) {
          customElements.define(
            'focus-return-no-shadow',
            class extends HTMLElement {
              static disabledFeatures = ['shadow'];
            },
          );
        }
        return document.createElement('focus-return-no-shadow');
      },
    ],
  ])(
    'counts focus on %s as outside on a page above the chain that holds its frame out of reach',
    (_name, make) => {
      const {doc, surface, inside} = nestFramedSurface();
      const outer = framesHolding(doc)[1];
      vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
      vi.spyOn(
        outer as HTMLIFrameElement,
        'contentWindow',
        'get',
      ).mockReturnValue(null);
      const focused = make();
      document.body.append(focused);
      inside.focus();
      vi.spyOn(document, 'activeElement', 'get').mockReturnValue(focused);
      expect(isFocusStrandedByHiding(surface)).toBe(false);
    },
  );

  it('keeps focus on the top page when a surface two frames down is removed', async () => {
    const {doc, opener, surface, inside, field} = nestFramedSurface();
    inside.focus();
    const returnOnRemoval = prepareDrawerFocusReturnOnRemoval(surface);
    field.focus();
    returnOnRemoval(opener);
    surface.remove();
    await Promise.resolve();
    expect(doc.activeElement).not.toBe(opener);
    expect(document.activeElement).toBe(field);
  });
});

describe('focusedOutsideFrames', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
  });

  /** A surface with a button two frames down, and a field on each page. */
  function nestFramedSurface() {
    const outer = document.createElement('iframe');
    document.body.append(outer);
    const middle = outer.contentDocument!;
    const inner = middle.createElement('iframe');
    middle.body.append(inner);
    const doc = inner.contentDocument!;
    const surface = doc.createElement('div');
    const inside = doc.createElement('button');
    surface.append(inside);
    doc.body.append(surface);
    const middleField = middle.createElement('input');
    middle.body.append(middleField);
    const field = document.createElement('input');
    document.body.append(field);
    return {doc, frames: framesHolding(doc), inside, middleField, field};
  }

  it('gives nothing while focus is in the frame', () => {
    const {frames, inside} = nestFramedSurface();
    inside.focus();
    expect(focusedOutsideFrames(frames)).toBeNull();
  });

  it('gives the top page’s field when a person focuses it', () => {
    const {frames, field} = nestFramedSurface();
    field.focus();
    expect(focusedOutsideFrames(frames)).toBe(field);
  });

  it('gives the field on the nearest page whose focus is outside the frame', () => {
    const {frames, middleField} = nestFramedSurface();
    middleField.focus();
    expect(focusedOutsideFrames(frames)).toBe(middleField);
  });

  it('reads through a shadow root on the page that holds the frame', () => {
    const {frames} = nestFramedSurface();
    const host = document.createElement('div');
    document.body.append(host);
    const shadowField = document.createElement('input');
    host.attachShadow({mode: 'open'}).append(shadowField);
    shadowField.focus();
    expect(document.activeElement).toBe(host);
    expect(focusedOutsideFrames(frames)).toBe(shadowField);
  });

  it('gives an SVG control that has focus on the page that holds the frame', () => {
    const {frames} = nestFramedSurface();
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('tabindex', '0');
    document.body.append(svg);
    svg.focus();
    expect(document.activeElement).toBe(svg);
    expect(focusedOutsideFrames(frames)).toBe(svg);
  });

  it('reads into other same-origin frames on the page that holds the frame', () => {
    const {frames} = nestFramedSurface();
    const other = document.createElement('iframe');
    document.body.append(other);
    const nested = other.contentDocument!.createElement('iframe');
    other.contentDocument!.body.append(nested);
    const otherField = nested.contentDocument!.createElement('input');
    nested.contentDocument!.body.append(otherField);
    otherField.focus();
    // jsdom carries focus up one frame only; a browser gives the outer frame
    // as the top page's focused element.
    vi.spyOn(document, 'activeElement', 'get').mockReturnValue(other);
    expect(other.contentDocument!.activeElement).toBe(nested);
    expect(focusedOutsideFrames(frames)).toBe(otherField);
  });

  it('gives the field of a top page of the frame\u2019s origin above a page the chain cannot reach', () => {
    const {doc, field} = nestFramedSurface();
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    const frames = framesHolding(doc);
    expect(frames).toEqual([]);
    field.focus();
    expect(focusedOutsideFrames(frames)).toBeNull();
    expect(focusedOutsideFrames(frames, ancestorsAbove(doc, frames))).toBe(
      field,
    );
  });

  it('gives the field of the nearest page of the frame\u2019s origin above a page the chain cannot reach', () => {
    const {doc, middleField} = nestFramedSurface();
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    const frames = framesHolding(doc);
    middleField.focus();
    expect(focusedOutsideFrames(frames)).toBeNull();
    expect(focusedOutsideFrames(frames, ancestorsAbove(doc, frames))).toBe(
      middleField,
    );
  });

  it('gives a focused field of a page above the chain that holds its frame in a closed shadow root', () => {
    const {doc, frames, field} = nestFramedSurface();
    const outer = frames[1];
    vi.spyOn(doc.defaultView!, 'frameElement', 'get').mockReturnValue(null);
    vi.spyOn(
      outer as HTMLIFrameElement,
      'contentWindow',
      'get',
    ).mockReturnValue(null);
    field.focus();
    expect(focusedOutsideFrames([], ancestorsAbove(doc, []))).toBe(field);
  });

  it('gives the host of a closed shadow root, which a page cannot read past', () => {
    const {frames} = nestFramedSurface();
    const host = document.createElement('div');
    document.body.append(host);
    const closedField = document.createElement('input');
    host.attachShadow({mode: 'closed'}).append(closedField);
    closedField.focus();
    expect(document.activeElement).toBe(host);
    expect(focusedOutsideFrames(frames)).toBe(host);
  });
});

describe('trackDrawerFocus', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('reads focus that entered it inside the shadow root that holds it, and the frame chain', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadowRoot = host.attachShadow({mode: 'open'});
    const drawer = document.createElement('div');
    const inside = document.createElement('button');
    drawer.append(inside);
    shadowRoot.append(drawer);
    const field = document.createElement('input');
    document.body.append(field);
    const record = trackDrawerFocus(drawer, false);
    expect(record.hadFocusInside).toBe(false);
    expect(isDrawerFocusStranded(record, drawer)).toBe(false);
    inside.focus();
    expect(record.hadFocusInside).toBe(true);
    expect(isDrawerFocusStranded(record, drawer)).toBe(true);
    field.focus();
    expect(isDrawerFocusStranded(record, drawer)).toBe(false);
    record.stopListening();
  });
});
