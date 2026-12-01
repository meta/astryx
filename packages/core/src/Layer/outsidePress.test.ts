// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file outsidePress.test.ts
 * @input isFocusInsideOwnedLayer, isPressInsideOwnedLayer and
 *   watchOutsidePress
 * @output The shared focus-leave test, and the outside-press watch. The
 *   watch closes as a finger outside begins to pan, at a cancel or at a lift.
 *   For a mouse or a pen it closes at the press. With onPan, the watch
 *   reports only that pan, once, and no press or count, and no pan that
 *   touch-action keeps from the browser. With onPress, it reports where each
 *   press begins, and closes and counts nothing
 */

import {fireEvent} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {
  isFocusInsideOwnedLayer,
  isPressInsideOwnedLayer,
  outsideDismissalCount,
  watchOutsidePress,
} from './outsidePress';

describe('isFocusInsideOwnedLayer', () => {
  function setup() {
    const field = document.createElement('div');
    const input = document.createElement('input');
    field.append(input);
    const layer = document.createElement('div');
    layer.id = 'owned-layer';
    const option = document.createElement('button');
    // A popover nested in the layer (a tooltip on an option) is still in it.
    const nested = document.createElement('div');
    nested.setAttribute('popover', 'manual');
    const nestedButton = document.createElement('button');
    nested.append(nestedButton);
    layer.append(option, nested);
    const outside = document.createElement('button');
    document.body.append(field, layer, outside);
    return {field, input, option, nestedButton, outside};
  }

  afterEach(() => {
    document.body.replaceChildren();
  });

  it('counts the field, the layer and a popover nested in the layer as inside', () => {
    const {field, input, option, nestedButton} = setup();
    expect(isFocusInsideOwnedLayer(input, field, 'owned-layer')).toBe(true);
    expect(isFocusInsideOwnedLayer(option, field, 'owned-layer')).toBe(true);
    expect(isFocusInsideOwnedLayer(nestedButton, field, 'owned-layer')).toBe(
      true,
    );
  });

  it('never matches a layer by an empty id', () => {
    const {field, outside} = setup();
    expect(isPressInsideOwnedLayer([outside], field, '')).toBe(false);
  });

  it('counts anything else, and no target, as outside', () => {
    const {field, outside} = setup();
    expect(isFocusInsideOwnedLayer(outside, field, 'owned-layer')).toBe(false);
    expect(isFocusInsideOwnedLayer(null, field, 'owned-layer')).toBe(false);
  });

  it('finds a layer whose content sits inside a shadow root', () => {
    const host = document.createElement('div');
    host.id = 'owned-layer';
    const root = host.attachShadow({mode: 'open'});
    const option = document.createElement('button');
    root.append(option);
    document.body.append(host);
    expect(isFocusInsideOwnedLayer(option, null, 'owned-layer')).toBe(true);
  });
});

describe('inside tests across realms', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('count a field and layer in a same-origin iframe, whose nodes fail instanceof here', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameDocument = frame.contentDocument!;
    const field = frameDocument.createElement('div');
    const input = frameDocument.createElement('input');
    field.append(input);
    const layer = frameDocument.createElement('div');
    layer.id = 'framed-layer';
    const option = frameDocument.createElement('button');
    layer.append(option);
    frameDocument.body.append(field, layer);
    // The precondition this guards: another realm's nodes are not this
    // window's Node.
    expect(option instanceof Node).toBe(false);

    expect(isFocusInsideOwnedLayer(input, field, 'framed-layer')).toBe(true);
    expect(isFocusInsideOwnedLayer(option, field, 'framed-layer')).toBe(true);
    expect(
      isPressInsideOwnedLayer([option, layer], field, 'framed-layer'),
    ).toBe(true);
    expect(
      isPressInsideOwnedLayer([frameDocument.body], field, 'framed-layer'),
    ).toBe(false);
  });
});

describe('outsideDismissalCount', () => {
  it('counts each layer an outside press closes, and not a press inside', () => {
    const owner = document.createElement('div');
    const outside = document.createElement('div');
    document.body.append(owner, outside);
    const stop = watchOutsidePress(
      owner,
      path => path.includes(owner),
      () => {},
    );
    const before = outsideDismissalCount(document);
    owner.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    owner.dispatchEvent(new Event('pointerup', {bubbles: true}));
    expect(outsideDismissalCount(document)).toBe(before);
    outside.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    outside.dispatchEvent(new Event('pointerup', {bubbles: true}));
    expect(outsideDismissalCount(document)).toBe(before + 1);
    stop();
    owner.remove();
    outside.remove();
  });

  it('counts no dismissal for an outside press whose owner closes no layer', () => {
    const owner = document.createElement('div');
    const outside = document.createElement('div');
    document.body.append(owner, outside);
    const onOutside = vi.fn();
    const stop = watchOutsidePress(
      owner,
      path => path.includes(owner),
      onOutside,
      {isDismissal: false},
    );
    const before = outsideDismissalCount(document);
    outside.dispatchEvent(new Event('pointerdown', {bubbles: true}));
    outside.dispatchEvent(new Event('pointerup', {bubbles: true}));
    expect(onOutside).toHaveBeenCalledTimes(1);
    expect(outsideDismissalCount(document)).toBe(before);
    stop();
    owner.remove();
    outside.remove();
  });
});

describe('watchOutsidePress, ignoring a pan', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  function setup() {
    const owner = document.createElement('div');
    const outside = document.createElement('button');
    document.body.append(owner, outside);
    const onOutside = vi.fn();
    const stop = watchOutsidePress(
      owner,
      path => path.includes(owner),
      onOutside,
      {ignoresPans: true},
    );
    return {outside, onOutside, stop};
  }
  const pointer = (pointerType: string, x = 0, y = 0) => ({
    pointerType,
    pointerId: 1,
    clientX: x,
    clientY: y,
    composed: true,
  });

  it('does not close for a touch press outside that pans, and closes for a tap', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, pointer('touch'));
    fireEvent.pointerMove(outside, pointer('touch', 0, 30));
    fireEvent.pointerUp(outside, pointer('touch', 0, 30));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerDown(outside, pointer('touch'));
    fireEvent.pointerUp(outside, pointer('touch'));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('does not close for a pen press outside that pans', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, pointer('pen'));
    fireEvent.pointerMove(outside, pointer('pen', 0, 30));
    fireEvent.pointerUp(outside, pointer('pen', 0, 30));
    expect(onOutside).not.toHaveBeenCalled();
    stop();
  });

  it('closes for a mouse press outside that moves before its release', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, pointer('mouse'));
    fireEvent.pointerMove(outside, pointer('mouse', 0, 30));
    fireEvent.pointerUp(outside, pointer('mouse', 0, 30));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });
});

describe('watchOutsidePress, closing on a pan', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  const touch = (pointerId: number, x = 0, y = 0) => ({
    pointerType: 'touch',
    pointerId,
    clientX: x,
    clientY: y,
    composed: true,
  });

  function setup(root?: Node, closesOnPan = true, doc: Document = document) {
    const owner = doc.createElement('div');
    const layer = doc.createElement('div');
    const item = doc.createElement('button');
    layer.append(item);
    const outside = doc.createElement('button');
    doc.body.append(owner, outside);
    (root ?? doc.body).appendChild(layer);
    const onOutside = vi.fn();
    const stop = watchOutsidePress(
      owner,
      path => path.includes(layer),
      onOutside,
      {closesOnPan, pointerTypes: ['touch'], root},
    );
    return {item, outside, onOutside, stop};
  }

  it('closes as a press that starts outside pans past the pan threshold', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerMove(outside, touch(1, 0, 8));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerMove(outside, touch(1, 0, 30));
    expect(onOutside).toHaveBeenCalledOnce();
    fireEvent.pointerUp(outside, touch(1, 0, 30));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('measures the pan threshold on each axis, as a pan does: a diagonal drift under it on both axes does not close', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerMove(outside, touch(1, 8, 8));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerMove(outside, touch(1, 8, 30));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('begins the pan at the threshold itself, as a pan does: a finger outside that moves exactly 10 px closes', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerMove(outside, touch(1, 10, 0));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('closes when the browser takes the press, and at the lift of a tap', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerCancel(outside, touch(1));
    expect(onOutside).toHaveBeenCalledOnce();
    fireEvent.pointerDown(outside, touch(2));
    fireEvent.pointerUp(outside, touch(2));
    expect(onOutside).toHaveBeenCalledTimes(2);
    stop();
  });

  it('lets a second finger wait for the first, and leaves a mouse alone', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, {pointerType: 'mouse', pointerId: 9});
    fireEvent.pointerUp(outside, {pointerType: 'mouse', pointerId: 9});
    fireEvent.pointerDown(outside, touch(2));
    fireEvent.pointerDown(outside, touch(3));
    fireEvent.pointerUp(outside, touch(3));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerUp(outside, touch(2));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it.each([true, false])(
    'keeps the layer open for a press that starts outside and lifts on it, in a closed shadow root too (closesOnPan: %s)',
    closesOnPan => {
      const host = document.createElement('div');
      document.body.append(host);
      const shadow = host.attachShadow({mode: 'closed'});
      const {item, outside, onOutside, stop} = setup(shadow, closesOnPan);
      fireEvent.pointerDown(outside, touch(1));
      fireEvent.pointerUp(item, touch(1));
      expect(onOutside).not.toHaveBeenCalled();
      stop();
    },
  );

  it.each([true, false])(
    'keeps the layer open for a press that starts outside and lifts on it, in a closed root inside another (closesOnPan: %s)',
    closesOnPan => {
      const outerHost = document.createElement('div');
      document.body.append(outerHost);
      const outer = outerHost.attachShadow({mode: 'closed'});
      const innerHost = document.createElement('div');
      outer.append(innerHost);
      const inner = innerHost.attachShadow({mode: 'closed'});
      const {item, outside, onOutside, stop} = setup(inner, closesOnPan);
      fireEvent.pointerDown(outside, touch(1));
      fireEvent.pointerUp(item, touch(1));
      expect(onOutside).not.toHaveBeenCalled();
      // A lift on the outer root's own content is outside the layer.
      fireEvent.pointerDown(outside, touch(2));
      fireEvent.pointerUp(innerHost, touch(2));
      expect(onOutside).toHaveBeenCalledOnce();
      stop();
    },
  );

  it.each([true, false])(
    'closes for a lift on a control in an outer closed root that stops the lift (closesOnPan: %s)',
    closesOnPan => {
      const outerHost = document.createElement('div');
      document.body.append(outerHost);
      const outer = outerHost.attachShadow({mode: 'closed'});
      const control = document.createElement('button');
      control.addEventListener('pointerup', event => event.stopPropagation());
      const innerHost = document.createElement('div');
      outer.append(control, innerHost);
      const inner = innerHost.attachShadow({mode: 'closed'});
      const {outside, onOutside, stop} = setup(inner, closesOnPan);
      fireEvent.pointerDown(outside, touch(1));
      fireEvent.pointerUp(control, touch(1));
      expect(onOutside).toHaveBeenCalledOnce();
      // The watch does not keep following that press: the next one closes too.
      fireEvent.pointerDown(outside, touch(2));
      fireEvent.pointerUp(outside, touch(2));
      expect(onOutside).toHaveBeenCalledTimes(2);
      stop();
    },
  );

  it('follows a new primary pointer when the followed press’s lift went unseen', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, {...touch(1), isPrimary: true});
    // The lift of pointer 1 never reaches this document.
    fireEvent.pointerDown(outside, {...touch(2), isPrimary: true});
    fireEvent.pointerMove(outside, touch(2, 0, 12));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('keeps the layer open for a press that starts outside and lifts on it, in a closed root of a same-origin iframe', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const frameDocument = frame.contentDocument!;
    const host = frameDocument.createElement('div');
    frameDocument.body.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    // The precondition this guards: another window's shadow root is not this
    // window's ShadowRoot.
    expect(shadow instanceof ShadowRoot).toBe(false);
    const {item, outside, onOutside, stop} = setup(shadow, true, frameDocument);
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerUp(item, touch(1));
    expect(onOutside).not.toHaveBeenCalled();
    // The watch follows this window's presses: a lift outside closes.
    fireEvent.pointerDown(outside, touch(2));
    fireEvent.pointerUp(outside, touch(2));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('leaves a followed press alone when a pointer type it does not follow is cancelled', () => {
    const {outside, onOutside, stop} = setup(undefined, false);
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerCancel(outside, {pointerType: 'pen', pointerId: 7});
    fireEvent.pointerUp(outside, touch(1));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('counts a layer it closes on a pan or a cancel as an outside dismissal, as at a lift', () => {
    const {outside, stop} = setup();
    const before = outsideDismissalCount(document);
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerMove(outside, touch(1, 0, 30));
    expect(outsideDismissalCount(document)).toBe(before + 1);
    fireEvent.pointerUp(outside, touch(1, 0, 30));
    fireEvent.pointerDown(outside, touch(2));
    fireEvent.pointerCancel(outside, touch(2));
    expect(outsideDismissalCount(document)).toBe(before + 2);
    stop();
  });

  it('counts a press inside the layer as inside, in a closed shadow root too', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    const {item, onOutside, stop} = setup(shadow);
    fireEvent.pointerDown(item, touch(1));
    fireEvent.pointerUp(item, touch(1));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerDown(host, touch(2));
    fireEvent.pointerUp(host, touch(2));
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });
});

describe('watchOutsidePress, reporting pans (onPan)', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  const touch = (pointerId: number, x = 0, y = 0) => ({
    pointerType: 'touch',
    pointerId,
    clientX: x,
    clientY: y,
    composed: true,
  });

  function setup() {
    const layer = document.createElement('div');
    const item = document.createElement('button');
    layer.append(item);
    const outside = document.createElement('button');
    document.body.append(layer, outside);
    const onOutside = vi.fn();
    const onPan = vi.fn();
    const stop = watchOutsidePress(
      layer,
      path => path.includes(layer),
      onOutside,
      {pointerTypes: ['touch'], onPan},
    );
    return {item, outside, onOutside, onPan, stop};
  }

  it('reports a press outside once, as it begins to pan, and judges it no more', () => {
    const {outside, onOutside, onPan, stop} = setup();
    const before = outsideDismissalCount(document);
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerMove(outside, touch(1, 0, 9));
    expect(onPan).not.toHaveBeenCalled();
    fireEvent.pointerMove(outside, touch(1, 0, 10));
    fireEvent.pointerMove(outside, touch(1, 0, 40));
    fireEvent.pointerUp(outside, touch(1, 0, 40));
    expect(onPan).toHaveBeenCalledOnce();
    expect(onOutside).not.toHaveBeenCalled();
    expect(outsideDismissalCount(document)).toBe(before);
    stop();
  });

  it('reports no tap, no cancel and no pan that starts inside', () => {
    const {item, outside, onOutside, onPan, stop} = setup();
    const before = outsideDismissalCount(document);
    fireEvent.pointerDown(outside, touch(1));
    fireEvent.pointerUp(outside, touch(1));
    fireEvent.pointerDown(outside, touch(2));
    fireEvent.pointerCancel(outside, touch(2));
    fireEvent.pointerMove(outside, touch(2, 0, 40));
    fireEvent.pointerDown(item, touch(3));
    fireEvent.pointerMove(item, touch(3, 0, 40));
    expect(onPan).not.toHaveBeenCalled();
    expect(onOutside).not.toHaveBeenCalled();
    expect(outsideDismissalCount(document)).toBe(before);
    stop();
  });

  it('reports no pan on a control that keeps the pan from the browser (touch-action)', () => {
    const {outside, onPan, stop} = setup();
    const control = document.createElement('div');
    outside.append(control);
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      element =>
        ({
          touchAction: element === control ? 'pan-y' : 'auto',
        }) as CSSStyleDeclaration,
    );
    fireEvent.pointerDown(control, touch(1, 0, 0));
    fireEvent.pointerMove(control, touch(1, 40, 0));
    expect(onPan).not.toHaveBeenCalled();
    fireEvent.pointerDown(control, touch(2, 0, 0));
    fireEvent.pointerMove(control, touch(2, 0, 40));
    expect(onPan).toHaveBeenCalledOnce();
    vi.restoreAllMocks();
    stop();
  });

  it('leaves a mouse alone, and stops listening when stopped', () => {
    const {outside, onPan, stop} = setup();
    fireEvent.pointerDown(outside, {...touch(1), pointerType: 'mouse'});
    fireEvent.pointerMove(outside, {...touch(1, 0, 40), pointerType: 'mouse'});
    expect(onPan).not.toHaveBeenCalled();
    stop();
    fireEvent.pointerDown(outside, touch(2));
    fireEvent.pointerMove(outside, touch(2, 0, 40));
    expect(onPan).not.toHaveBeenCalled();
  });
});

describe('watchOutsidePress, closing at the press', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  const press = (pointerType: string, pointerId = 1) => ({
    pointerType,
    pointerId,
    composed: true,
  });

  function setup(root?: Node, pressTypes = ['mouse', 'pen']) {
    const owner = document.createElement('div');
    const layer = document.createElement('div');
    const item = document.createElement('button');
    layer.append(item);
    const outside = document.createElement('button');
    document.body.append(owner, outside);
    (root ?? document.body).appendChild(layer);
    const onOutside = vi.fn();
    const stop = watchOutsidePress(
      owner,
      path => path.includes(layer),
      onOutside,
      {closesOnPan: true, pointerTypes: ['touch'], pressTypes, root},
    );
    return {item, outside, onOutside, stop};
  }

  it('closes at the mousedown of a mouse or a pen press outside, and not again at its lift', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, press('mouse'));
    fireEvent.mouseDown(outside);
    expect(onOutside).toHaveBeenCalledOnce();
    fireEvent.pointerUp(outside, press('mouse'));
    fireEvent.mouseUp(outside);
    expect(onOutside).toHaveBeenCalledOnce();
    fireEvent.pointerDown(outside, press('pen', 2));
    fireEvent.mouseDown(outside);
    expect(onOutside).toHaveBeenCalledTimes(2);
    stop();
  });

  it('keeps the layer open for a mouse press inside it, in a closed shadow root too', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    const {item, onOutside, stop} = setup(shadow);
    fireEvent.pointerDown(item, press('mouse'));
    fireEvent.mouseDown(item, {composed: true});
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.pointerDown(host, press('mouse'));
    fireEvent.mouseDown(host, {composed: true});
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('judges a mousedown that no pointerdown came before as a mouse press', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.mouseDown(outside);
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('leaves a press whose handler stops its mousedown before the document unjudged', () => {
    const {outside, onOutside, stop} = setup();
    outside.addEventListener('mousedown', event => event.stopPropagation());
    fireEvent.pointerDown(outside, press('mouse'));
    fireEvent.mouseDown(outside);
    expect(onOutside).not.toHaveBeenCalled();
    stop();
  });

  it('leaves a touch to its own judgment, and its compatibility mousedown alone', () => {
    const {outside, onOutside, stop} = setup();
    fireEvent.pointerDown(outside, press('touch'));
    fireEvent.pointerUp(outside, press('touch'));
    expect(onOutside).toHaveBeenCalledOnce();
    fireEvent.mouseDown(outside);
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('judges a touch at its compatibility mousedown when touch is a press type', () => {
    const {outside, onOutside, stop} = setup(undefined, [
      'mouse',
      'pen',
      'touch',
    ]);
    fireEvent.pointerDown(outside, press('touch'));
    fireEvent.pointerUp(outside, press('touch'));
    expect(onOutside).not.toHaveBeenCalled();
    fireEvent.mouseDown(outside);
    expect(onOutside).toHaveBeenCalledOnce();
    stop();
  });

  it('counts a layer it closes at the press as an outside dismissal', () => {
    const {outside, stop} = setup();
    const before = outsideDismissalCount(document);
    fireEvent.pointerDown(outside, press('mouse'));
    fireEvent.mouseDown(outside);
    expect(outsideDismissalCount(document)).toBe(before + 1);
    stop();
  });
});

describe('watchOutsidePress, reporting each press (onPress)', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  const mouse = (pointerId: number) => ({
    pointerType: 'mouse',
    pointerId,
    composed: true,
  });

  it('reports whether each press begins inside, and closes and counts nothing', () => {
    const layer = document.createElement('div');
    const item = document.createElement('button');
    layer.append(item);
    const outside = document.createElement('button');
    document.body.append(layer, outside);
    const onOutside = vi.fn();
    const onPress = vi.fn();
    const before = outsideDismissalCount(document);
    const stop = watchOutsidePress(
      layer,
      path => path.includes(layer),
      onOutside,
      {onPress},
    );
    fireEvent.pointerDown(item, mouse(1));
    fireEvent.pointerUp(item, mouse(1));
    fireEvent.pointerDown(outside, mouse(2));
    fireEvent.pointerUp(outside, mouse(2));
    expect(onPress.mock.calls).toEqual([[true], [false]]);
    expect(onOutside).not.toHaveBeenCalled();
    expect(outsideDismissalCount(document)).toBe(before);
    stop();
    fireEvent.pointerDown(item, mouse(3));
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('ends with the inner root’s report for a press inside a closed shadow root', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const shadow = host.attachShadow({mode: 'closed'});
    const layer = document.createElement('div');
    const item = document.createElement('button');
    layer.append(item);
    shadow.append(layer);
    const reports: boolean[] = [];
    const stop = watchOutsidePress(
      host,
      path => path.includes(layer),
      () => {},
      {
        root: shadow,
        onPress: isInside => {
          reports.push(isInside);
        },
      },
    );
    fireEvent.pointerDown(item, mouse(1));
    expect(reports.at(-1)).toBe(true);
    fireEvent.pointerDown(host, mouse(2));
    expect(reports.at(-1)).toBe(false);
    stop();
  });
});
