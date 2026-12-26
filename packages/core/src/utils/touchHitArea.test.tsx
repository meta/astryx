// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file touchHitArea.test.tsx
 * @input Vitest, Testing Library, StyleX's injected rules, stubbed element
 *   rects and a stubbed `document.elementsFromPoint`
 * @output Tests for the touch hit area: no work before a press, the press
 *   check at a tap's click (a visible box under the finger takes the tap),
 *   and the band's per-side room in CSS
 * @position Unit test for utils/touchHitArea.ts and
 *   internal/touchHitArea.stylex.ts. The real-browser geometry is in
 *   __tests__/touchHitArea.interaction.browser.spec.ts
 */

import type {ReactElement} from 'react';
import * as stylex from '@stylexjs/stylex';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {render, screen} from '@testing-library/react';
import {useTouchHitArea} from './touchHitArea';
import {getLastPointerType} from './inputStream';
import {holdInput} from '../Layer/inputHold';
import {grownHitInputProps} from '../privateAttributes/grownHitInput.stylex';
import {fieldFrameProps} from '../privateAttributes/fieldFrame.stylex';
import {touchHitAreaStyles} from '../internal/touchHitArea.stylex';
import {Selector} from '../Selector/Selector';
import {Typeahead} from '../Typeahead/Typeahead';

function Host({id, onClick}: {id: string; onClick?: () => void}) {
  const ref = useTouchHitArea(true);
  return (
    <button
      ref={ref}
      id={id}
      type="button"
      onClick={onClick}
      {...stylex.props(touchHitAreaStyles.layer)}>
      {id}
    </button>
  );
}

const coarse = (media: string) =>
  ({
    media,
    matches: media.includes('pointer: coarse'),
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }) as unknown as MediaQueryList;

function rect(left: number, top: number, width: number, height: number) {
  const box = {left, top, right: left + width, bottom: top + height};
  return {...box, x: left, y: top, width, height, toJSON: () => box} as DOMRect;
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('before a press', () => {
  it('reads no layout, starts no observer and adds no element or document listener, however many controls mount', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(coarse);
    const reads = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    let observers = 0;
    for (const name of [
      'MutationObserver',
      'ResizeObserver',
      'IntersectionObserver',
    ]) {
      vi.stubGlobal(
        name,
        class {
          constructor() {
            observers += 1;
          }
          observe() {}
          unobserve() {}
          disconnect() {}
          takeRecords() {
            return [];
          }
        },
      );
    }
    // React's root delegates events: count only the controls' own listeners.
    const onControls: string[] = [];
    vi.spyOn(HTMLElement.prototype, 'addEventListener').mockImplementation(
      function (this: HTMLElement, type: string) {
        if (this.id.startsWith('control-')) {
          onControls.push(type);
        }
      },
    );
    const onDocument = vi.spyOn(document, 'addEventListener');
    const onWindow = vi.spyOn(window, 'addEventListener');
    const frames = vi.fn();
    vi.stubGlobal('requestAnimationFrame', frames);
    const {unmount} = render(
      <div>
        {Array.from({length: 50}, (_, index) => (
          <Host key={index} id={`control-${index}`} />
        ))}
      </div>,
    );
    expect(reads).not.toHaveBeenCalled();
    expect(observers).toBe(0);
    expect(frames).not.toHaveBeenCalled();
    expect(onControls).toEqual([]);
    // React's root adds its own document listeners, such as selectionchange.
    expect(
      onDocument.mock.calls.filter(([type]) =>
        /^(pointer|touch|click|scroll|resize)/.test(type),
      ),
    ).toEqual([]);
    // At most the window's shared press listener, one for every control.
    expect(
      onWindow.mock.calls.filter(([type]) => type !== 'pointerdown'),
    ).toEqual([]);
    expect(
      onWindow.mock.calls.filter(([type]) => type === 'pointerdown').length,
    ).toBeLessThanOrEqual(1);
    unmount();
  });
});

describe('at a tap', () => {
  let elementsAtPoint: Element[];

  beforeEach(() => {
    // The band, and so the check, exists while the primary pointer is coarse.
    vi.spyOn(window, 'matchMedia').mockImplementation(coarse);
    elementsAtPoint = [];
    Object.defineProperty(document, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => elementsAtPoint),
    });
  });

  afterEach(() => {
    delete (document as {elementsFromPoint?: unknown}).elementsFromPoint;
  });

  function setUp() {
    const onA = vi.fn();
    const onB = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <a href="#b" id="b" onClick={onB}>
          Neighbour
        </a>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const b = document.getElementById('b') as HTMLElement;
    const container = screen.getByTestId('container');
    // A 24 px control, and a link 4 px after it.
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    b.getBoundingClientRect = () => rect(128, 100, 60, 24);
    return {a, b, container, onA, onB};
  }

  /** A finger's tap on `target` at (x, 112): its press, then its click. */
  function tap(target: Element, x: number, pointerType = 'touch'): boolean {
    const press = new Event('pointerdown', {bubbles: true});
    Object.assign(press, {pointerType, clientX: x, clientY: 112});
    target.dispatchEvent(press);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    target.dispatchEvent(click);
    return click.defaultPrevented;
  }

  it('keeps a finger’s tap a touch for the input stream when WebKit reports its click as a mouse, so a layer the tap opens holds its shield', () => {
    const {a} = setUp();
    const layer = document.createElement('div');
    document.body.append(layer);
    let release = () => {};
    a.addEventListener('click', () => {
      release = holdInput(layer, {
        until: new Promise(() => {}),
        scope: 'viewport',
      });
    });
    const press = new Event('pointerdown', {bubbles: true});
    Object.assign(press, {
      pointerType: 'touch',
      pointerId: 7,
      clientX: 110,
      clientY: 112,
    });
    a.dispatchEvent(press);
    // WebKit gives the click that follows a finger's tap the pointer type
    // "mouse".
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    Object.defineProperty(click, 'pointerType', {value: 'mouse'});
    a.dispatchEvent(click);
    expect(getLastPointerType(window)).toBe('touch');
    const shield = layer.lastElementChild as HTMLElement;
    expect(shield).not.toBeNull();
    expect(shield.style.pointerEvents).not.toBe('none');
    const lift = new Event('pointerup', {bubbles: true});
    Object.assign(lift, {pointerType: 'touch', pointerId: 7});
    a.dispatchEvent(lift);
    release();
    layer.remove();
  });

  it('lets a tap inside the control act, and reads only the control', () => {
    const {a, onA} = setUp();
    const reads = vi.spyOn(a, 'getBoundingClientRect');
    expect(tap(a, 110)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(reads).toHaveBeenCalledTimes(1);
    expect(document.elementsFromPoint).not.toHaveBeenCalled();
  });

  it('lets a tap on the band act where no neighbour is under the finger', () => {
    const {a, container, onA} = setUp();
    // 6 px above the control: on its band only.
    elementsAtPoint = [a, container, document.body];
    const press = new Event('pointerdown', {bubbles: true});
    Object.assign(press, {pointerType: 'touch', clientX: 110, clientY: 94});
    a.dispatchEvent(press);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    a.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
  });

  it('gives a tap on the band that lies on another target’s visible box to that target, as without the band', () => {
    const {a, b, container, onA, onB} = setUp();
    // 6 px past the control, 2 px inside the link: the link's box wins.
    elementsAtPoint = [a, b, container, document.body];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledTimes(1);
    // One tap only: the next tap inside the control acts.
    expect(tap(a, 110)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
  });

  it('gives a tap on the band of a control inside a shadow root that lies on a neighbour’s visible box to that neighbour', () => {
    const onA = vi.fn();
    const onB = vi.fn();
    render(
      <div data-testid="container">
        <div data-testid="shadow-host" />
        <a href="#b" id="b" onClick={onB}>
          Neighbour
        </a>
      </div>,
    );
    const shadowHost = screen.getByTestId('shadow-host');
    const shadow = shadowHost.attachShadow({mode: 'open'});
    const mount = document.createElement('div');
    shadow.append(mount);
    render(<Host id="a" onClick={onA} />, {container: mount});
    const a = shadow.getElementById('a') as HTMLElement;
    const b = document.getElementById('b') as HTMLElement;
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    b.getBoundingClientRect = () => rect(128, 100, 60, 24);
    Object.defineProperty(shadow, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => [
        a,
        b,
        screen.getByTestId('container'),
        document.body,
      ]),
    });
    // A browser's pointer events and clicks leave a shadow root (composed).
    const press = new Event('pointerdown', {bubbles: true, composed: true});
    Object.assign(press, {pointerType: 'touch', clientX: 130, clientY: 112});
    a.dispatchEvent(press);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: 1,
    });
    a.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledTimes(1);
  });

  it('keeps a tap on the band of a control inside a shadow root, over plain content in a focusable region, for that control', () => {
    const onA = vi.fn();
    const onMain = vi.fn();
    render(
      <main tabIndex={-1} data-testid="main" onClick={onMain}>
        <div data-testid="shadow-host" />
        <p data-testid="plain">Plain text</p>
      </main>,
    );
    const shadow = screen
      .getByTestId('shadow-host')
      .attachShadow({mode: 'open'});
    const mount = document.createElement('div');
    shadow.append(mount);
    render(<Host id="a" onClick={onA} />, {container: mount});
    const a = shadow.getElementById('a') as HTMLElement;
    const plain = screen.getByTestId('plain');
    const main = screen.getByTestId('main');
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    plain.getBoundingClientRect = () => rect(100, 130, 200, 20);
    main.getBoundingClientRect = () => rect(0, 0, 800, 600);
    Object.defineProperty(shadow, 'elementsFromPoint', {
      configurable: true,
      value: vi.fn(() => [a, plain, main, document.body]),
    });
    const press = new Event('pointerdown', {bubbles: true, composed: true});
    Object.assign(press, {pointerType: 'touch', clientX: 110, clientY: 132});
    a.dispatchEvent(press);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      composed: true,
      detail: 1,
    });
    a.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(document.activeElement).not.toBe(main);
  });

  it('gives a tap in the empty gap to the candidate whose box is nearest the finger', () => {
    const {a, b, container, onA, onB} = setUp();
    // The control ends at 124 and the link starts at 128. Both bands lie over
    // the gap; the finger is on neither box.
    elementsAtPoint = [a, b, container, document.body];
    // 1 px before the link: the link's box is nearer.
    expect(tap(a, 127)).toBe(true);
    expect(onB).toHaveBeenCalledTimes(1);
    expect(onA).not.toHaveBeenCalled();
    // 1 px past the control: the control's box is nearer.
    expect(tap(a, 125)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onB).toHaveBeenCalledTimes(1);
  });

  it('measures a marked grown hit input, such as a switch’s, by its parent’s box', () => {
    const onA = vi.fn();
    const onSwitch = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <span id="track">
          <input
            id="switch"
            type="checkbox"
            role="switch"
            aria-label="Sync"
            onClick={onSwitch}
            {...grownHitInputProps}
          />
        </span>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const track = document.getElementById('track') as HTMLElement;
    const input = document.getElementById('switch') as HTMLElement;
    const container = screen.getByTestId('container');
    // The control ends at 124; the switch's track starts at 128, and its
    // grown input reaches back to 118.
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    track.getBoundingClientRect = () => rect(128, 104, 32, 16);
    input.getBoundingClientRect = () => rect(118, 90, 52, 44);
    elementsAtPoint = [a, input, track, container, document.body];
    // 1 px past the control, 3 px before the track: the control's tap.
    expect(tap(a, 125)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onSwitch).not.toHaveBeenCalled();
  });

  it('measures an unmarked target by its own box, even when it reaches past its parent', () => {
    const onA = vi.fn();
    const onPin = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <span id="holder">
          <button
            id="pin"
            type="button"
            onClick={onPin}
            style={{position: 'absolute'}}>
            Pin
          </button>
        </span>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const holder = document.getElementById('holder') as HTMLElement;
    const pin = document.getElementById('pin') as HTMLElement;
    const container = screen.getByTestId('container');
    // The control ends at 124. The pin's holder ends at 116, and the visible
    // pin reaches past it to 126.
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    holder.getBoundingClientRect = () => rect(92, 100, 24, 24);
    pin.getBoundingClientRect = () => rect(102, 100, 24, 24);
    elementsAtPoint = [a, pin, holder, container, document.body];
    // The finger is on the pin's own box, under the control's band.
    const press = new Event('pointerdown', {bubbles: true});
    Object.assign(press, {pointerType: 'touch', clientX: 125, clientY: 112});
    a.dispatchEvent(press);
    const click = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      detail: 1,
    });
    a.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(onPin).toHaveBeenCalledTimes(1);
    expect(onA).not.toHaveBeenCalled();
  });

  it('gives a tap on a field’s frame to its text entry, which takes the focus', () => {
    const onA = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <div id="frame" {...fieldFrameProps}>
          <input id="entry" aria-label="Search" />
        </div>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const frame = document.getElementById('frame') as HTMLElement;
    const entry = document.getElementById('entry') as HTMLElement;
    const container = screen.getByTestId('container');
    // The control ends at 124; the field's frame starts at 128, its entry
    // at 136.
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    frame.getBoundingClientRect = () => rect(128, 100, 120, 24);
    entry.getBoundingClientRect = () => rect(136, 104, 100, 16);
    elementsAtPoint = [a, frame, container, document.body];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(entry);
  });

  describe.each([
    ['holds the band’s control too', true],
    ['does not hold the band’s control', false],
  ])('a field inside a focusable region that %s', (_name, holdsHost) => {
    it('gives a tap on the field’s frame to its text entry', () => {
      const onA = vi.fn();
      const field = (
        <div id="frame" {...fieldFrameProps}>
          <input id="entry" aria-label="Search" />
        </div>
      );
      render(
        holdsHost ? (
          <main data-testid="container" tabIndex={-1}>
            <Host id="a" onClick={onA} />
            {field}
          </main>
        ) : (
          <div data-testid="container">
            <Host id="a" onClick={onA} />
            <main id="region" tabIndex={-1}>
              {field}
            </main>
          </div>
        ),
      );
      const a = document.getElementById('a') as HTMLElement;
      const frame = document.getElementById('frame') as HTMLElement;
      const entry = document.getElementById('entry') as HTMLElement;
      const container = screen.getByTestId('container');
      a.getBoundingClientRect = () => rect(100, 100, 24, 24);
      frame.getBoundingClientRect = () => rect(128, 100, 120, 24);
      entry.getBoundingClientRect = () => rect(136, 104, 100, 16);
      const region = document.getElementById('region');
      if (region != null) {
        region.getBoundingClientRect = () => rect(126, 96, 200, 32);
      }
      elementsAtPoint = [
        a,
        frame,
        ...(region == null ? [] : [region]),
        container,
        document.body,
      ];
      expect(tap(a, 130)).toBe(true);
      expect(onA).not.toHaveBeenCalled();
      expect(document.activeElement).toBe(entry);
    });
  });

  it('never gives a tap on a container’s own text to a checkbox the container holds', () => {
    const onA = vi.fn();
    const onBox = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <div id="holder">
          <input id="box" type="checkbox" aria-label="Agree" onClick={onBox} />
          Terms and conditions
        </div>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const holder = document.getElementById('holder') as HTMLElement;
    const box = document.getElementById('box') as HTMLElement;
    const container = screen.getByTestId('container');
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    holder.getBoundingClientRect = () => rect(128, 100, 160, 24);
    box.getBoundingClientRect = () => rect(260, 104, 16, 16);
    // On the holder's text, under the control's band: not a text entry.
    elementsAtPoint = [a, holder, container, document.body];
    expect(tap(a, 130)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
    expect(onBox).not.toHaveBeenCalled();
  });

  it('gives a tap on a date field’s frame, whose entry sits inset in a slot, to the date entry: focus and picker', () => {
    const onA = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <div id="frame" {...fieldFrameProps}>
          <button type="button" tabIndex={-1} aria-label="Open calendar" />
          <span id="slot">
            <input id="day" type="date" aria-label="Pick" />
          </span>
        </div>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const frame = document.getElementById('frame') as HTMLElement;
    const day = document.getElementById('day') as HTMLInputElement;
    const showPicker = vi.fn();
    day.showPicker = showPicker;
    const container = screen.getByTestId('container');
    // The control ends at 124; the field's frame starts at 128, and its
    // entry sits 10 px inside it.
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    frame.getBoundingClientRect = () => rect(128, 100, 140, 24);
    day.getBoundingClientRect = () => rect(160, 104, 98, 16);
    elementsAtPoint = [a, frame, container, document.body];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(day);
    expect(showPicker).toHaveBeenCalledTimes(1);
  });

  it('gives a tap on a select under the band to the select: focus and picker', () => {
    const onA = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <select id="size" aria-label="Size">
          <option>S</option>
          <option>M</option>
        </select>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const size = document.getElementById('size') as HTMLSelectElement;
    const showPicker = vi.fn();
    size.showPicker = showPicker;
    const container = screen.getByTestId('container');
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    size.getBoundingClientRect = () => rect(128, 100, 80, 24);
    elementsAtPoint = [a, size, container, document.body];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(size);
    expect(showPicker).toHaveBeenCalledTimes(1);
  });

  it('gives a tap on a field root’s status message or beside its frame to the band’s control, and a tap inside the frame to the field', () => {
    const onA = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <div id="root">
          <label htmlFor="entry">Search</label>
          <div id="frame" {...fieldFrameProps}>
            <input id="entry" />
          </div>
          <span id="status">Required</span>
        </div>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const root = document.getElementById('root') as HTMLElement;
    const frame = document.getElementById('frame') as HTMLElement;
    const entry = document.getElementById('entry') as HTMLElement;
    const status = document.getElementById('status') as HTMLElement;
    const container = screen.getByTestId('container');
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    root.getBoundingClientRect = () => rect(128, 80, 200, 64);
    frame.getBoundingClientRect = () => rect(140, 100, 160, 24);
    entry.getBoundingClientRect = () => rect(148, 104, 144, 16);
    status.getBoundingClientRect = () => rect(128, 126, 80, 16);
    // On the status message, under the control's band: empty space.
    elementsAtPoint = [a, status, root, container, document.body];
    expect(tap(a, 130)).toBe(false);
    // Beside the frame, on the root's own box: empty space.
    elementsAtPoint = [a, root, container, document.body];
    expect(tap(a, 132)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(2);
    expect(document.activeElement).not.toBe(entry);
    // Inside the marked frame, on its padding: the field's.
    elementsAtPoint = [a, frame, root, container, document.body];
    expect(tap(a, 142)).toBe(true);
    expect(onA).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(entry);
  });

  it('checks a pen tap and a mouse click on the band too, while the primary pointer is coarse', () => {
    const {a, b, container, onA, onB} = setUp();
    // 6 px past the control, 2 px inside the link: the link's box wins.
    elementsAtPoint = [a, b, container, document.body];
    expect(tap(a, 130, 'pen')).toBe(true);
    expect(tap(a, 130, 'mouse')).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(onB).toHaveBeenCalledTimes(2);
  });

  it('gives a tap on a Typeahead’s frame to its entry, which takes the focus', () => {
    const onA = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <Typeahead
          label="Fruit"
          isLabelHidden
          searchSource={{search: () => [], bootstrap: () => []}}
          value={null}
          onChange={() => {}}
        />
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const entry = screen.getByRole('combobox', {name: 'Fruit'});
    const frame = entry.closest('[data-astryx-field-frame]') as HTMLElement;
    expect(frame).not.toBeNull();
    const container = screen.getByTestId('container');
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    frame.getBoundingClientRect = () => rect(128, 100, 160, 32);
    entry.getBoundingClientRect = () => rect(140, 104, 136, 24);
    elementsAtPoint = [a, frame, container, document.body];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(entry);
  });

  it('gives a tap on a marked box that holds no entry, such as a field’s description, to that box’s own click', () => {
    const onA = vi.fn();
    const onDescription = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <span id="description" onClick={onDescription} {...fieldFrameProps}>
          As on your passport
        </span>
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const description = document.getElementById('description') as HTMLElement;
    const container = screen.getByTestId('container');
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    description.getBoundingClientRect = () => rect(128, 100, 140, 16);
    elementsAtPoint = [a, description, container, document.body];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(onDescription).toHaveBeenCalledTimes(1);
  });

  it('stops at the control’s own container: what paints below it, such as the page under a layer, is not beside it', () => {
    const {a, b, container, onA} = setUp();
    elementsAtPoint = [a, container, b, document.body];
    expect(tap(a, 130)).toBe(false);
    expect(onA).toHaveBeenCalledTimes(1);
  });

  it('leaves a finger, a pen and a mouse under a fine pointer, and a keyboard click after a touch, alone', () => {
    const {a, b, container, onA} = setUp();
    elementsAtPoint = [a, b, container, document.body];
    vi.mocked(window.matchMedia).mockImplementation(media => ({
      ...coarse(media),
      matches: false,
    }));
    expect(tap(a, 130, 'touch')).toBe(false);
    expect(tap(a, 130, 'pen')).toBe(false);
    expect(tap(a, 130, 'mouse')).toBe(false);
    expect(onA).toHaveBeenCalledTimes(3);
    vi.mocked(window.matchMedia).mockImplementation(coarse);
    const press = new Event('pointerdown', {bubbles: true});
    Object.assign(press, {pointerType: 'touch', clientX: 130, clientY: 112});
    a.dispatchEvent(press);
    const key = new MouseEvent('click', {bubbles: true, cancelable: true});
    a.dispatchEvent(key);
    expect(key.defaultPrevented).toBe(false);
    expect(onA).toHaveBeenCalledTimes(4);
  });
  it('gives a tap on a Selector’s frame outside its trigger button, under a neighbour’s band, to the Selector’s frame', () => {
    const onA = vi.fn();
    render(
      <div data-testid="container">
        <Host id="a" onClick={onA} />
        <Selector
          label="Fruit"
          options={['Apple', 'Banana']}
          onChange={() => {}}
          presentation="popover"
        />
      </div>,
    );
    const a = document.getElementById('a') as HTMLElement;
    const frame = screen.getByRole('combobox').parentElement as HTMLElement;
    a.getBoundingClientRect = () => rect(100, 100, 24, 24);
    frame.getBoundingClientRect = () => rect(128, 100, 200, 36);
    const onFrame = vi.fn();
    frame.addEventListener('click', onFrame);
    // 6 px past the control, 2 px inside the frame's padding.
    elementsAtPoint = [
      a,
      frame,
      screen.getByTestId('container'),
      document.body,
    ];
    expect(tap(a, 130)).toBe(true);
    expect(onA).not.toHaveBeenCalled();
    expect(onFrame).toHaveBeenCalledTimes(1);
  });

  describe.each([
    ['a media player with controls', <video key="media" id="b" controls />],
    [
      'a plain-text editor',
      <div key="plaintext" id="b" contentEditable="plaintext-only" />,
    ],
    ['a grid cell', <div key="gridcell" id="b" role="gridcell" />],
    [
      'a scrollbar',
      <div key="scrollbar" id="b" role="scrollbar" aria-valuenow={0} />,
    ],
    [
      'a treegrid row out of the tab order',
      <div key="treegrid-row" id="b" role="row" tabIndex={-1} />,
    ],
    ['a column header', <div key="columnheader" id="b" role="columnheader" />],
    ['a row header', <div key="rowheader" id="b" role="rowheader" />],
    [
      'a focusable separator',
      <div key="separator" id="b" role="separator" tabIndex={-1} />,
    ],
    ['a listbox', <div key="listbox" id="b" role="listbox" />],
    [
      'a switch whose role names a fallback',
      <div key="fallback-role" id="b" role="switch checkbox" />,
    ],
  ])('a tap on %s under the band', (_name, neighbour) => {
    it("goes to that target, not to the band's control", () => {
      const onA = vi.fn();
      render(
        <div data-testid="container">
          <Host id="a" onClick={onA} />
          {neighbour}
        </div>,
      );
      const a = document.getElementById('a') as HTMLElement;
      const b = document.getElementById('b') as HTMLElement;
      a.getBoundingClientRect = () => rect(100, 100, 24, 24);
      b.getBoundingClientRect = () => rect(128, 100, 60, 24);
      const onB = vi.fn();
      b.addEventListener('click', onB);
      elementsAtPoint = [a, b, screen.getByTestId('container'), document.body];
      expect(tap(a, 130)).toBe(true);
      expect(onA).not.toHaveBeenCalled();
      expect(onB).toHaveBeenCalledTimes(1);
    });
  });

  describe('beside a neighbour that no tap can reach', () => {
    /**
     * Renders the control and `neighbour` (id `b`) 4 px after it, then taps
     * 6 px past the control, 2 px inside the neighbour's box (or, with
     * `neighbourLeft` 132, 2 px before it). `prepare` runs on the neighbour
     * before the tap.
     */
    // React writes no `xlink:href` without `href`, so the test builds the
    // link through the DOM.
    function appendXlinkOnlyLink(svg: SVGSVGElement | null): void {
      if (svg == null || svg.firstChild != null) {
        return;
      }
      const svgNamespace = 'http://www.w3.org/2000/svg';
      const link = document.createElementNS(svgNamespace, 'a');
      link.id = 'b';
      link.setAttributeNS('http://www.w3.org/1999/xlink', 'xlink:href', '#b');
      const text = document.createElementNS(svgNamespace, 'text');
      text.textContent = 'Details';
      link.append(text);
      svg.append(link);
    }

    function tapBeside(
      neighbour: ReactElement,
      prepare: (b: HTMLElement) => void = () => {},
      neighbourLeft = 128,
    ) {
      const onA = vi.fn();
      render(
        <div data-testid="container">
          <Host id="a" onClick={onA} />
          {neighbour}
        </div>,
      );
      const a = document.getElementById('a') as HTMLElement;
      const b = document.getElementById('b') as HTMLElement;
      a.getBoundingClientRect = () => rect(100, 100, 24, 24);
      b.getBoundingClientRect = () => rect(neighbourLeft, 100, 60, 24);
      prepare(b);
      elementsAtPoint = [a, b, screen.getByTestId('container'), document.body];
      const isGivenAway = tap(a, 130);
      return {isGivenAway, onA};
    }

    const link = (
      <a href="#b" id="b">
        Details
      </a>
    );

    it('lets the control act in empty space nearer a disabled neighbour', () => {
      const {isGivenAway, onA} = tapBeside(
        <button id="b" type="button" disabled>
          Details
        </button>,
        () => {},
        132,
      );
      expect(isGivenAway).toBe(false);
      expect(onA).toHaveBeenCalledTimes(1);
    });

    it('gives the tap to an SVG link neighbour, which has no click()', () => {
      const onB = vi.fn();
      const {isGivenAway, onA} = tapBeside(
        <svg>
          <a href="#b" id="b" onClick={onB}>
            <text>Details</text>
          </a>
        </svg>,
      );
      expect(isGivenAway).toBe(true);
      expect(onA).not.toHaveBeenCalled();
      expect(onB).toHaveBeenCalledTimes(1);
    });

    it('gives the tap to an SVG link that has only xlink:href', () => {
      const onB = vi.fn();
      const {isGivenAway, onA} = tapBeside(
        <svg ref={appendXlinkOnlyLink} />,
        b => b.addEventListener('click', onB),
      );
      expect(isGivenAway).toBe(true);
      expect(onA).not.toHaveBeenCalled();
      expect(onB).toHaveBeenCalledTimes(1);
    });

    it('focuses a target that is out of the tab order when it gives it the tap', () => {
      tapBeside(<div id="b" role="tab" tabIndex={-1} />);
      expect(document.activeElement?.id).toBe('b');
    });

    it('lets the control act on a region whose contenteditable is "FALSE"', () => {
      const {isGivenAway, onA} = tapBeside(
        <div id="b" contentEditable={'FALSE' as 'false'} />,
      );
      expect(isGivenAway).toBe(false);
      expect(onA).toHaveBeenCalledTimes(1);
    });

    it('lets the control act beside a neighbour in an inert subtree', () => {
      const {isGivenAway, onA} = tapBeside(<div inert>{link}</div>);
      expect(isGivenAway).toBe(false);
      expect(onA).toHaveBeenCalledTimes(1);
    });

    it('drops a tap on a disabled neighbour, as a tap there does without the band', () => {
      const {isGivenAway, onA} = tapBeside(
        <button id="b" type="button" disabled>
          Details
        </button>,
      );
      expect(isGivenAway).toBe(true);
      expect(onA).not.toHaveBeenCalled();
    });

    it('lets the control act beside a neighbour that takes no pointer events', () => {
      const {isGivenAway} = tapBeside(
        <div style={{pointerEvents: 'none'}}>{link}</div>,
      );
      expect(isGivenAway).toBe(false);
    });

    it('drops a tap on a disabled control that the browser does not list under the finger', () => {
      const onA = vi.fn();
      render(
        <div data-testid="container">
          <Host id="a" onClick={onA} />
          <a
            href="#b"
            id="b"
            aria-disabled="true"
            style={{pointerEvents: 'none'}}>
            Details
          </a>
        </div>,
      );
      const a = document.getElementById('a') as HTMLElement;
      const b = document.getElementById('b') as HTMLElement;
      a.getBoundingClientRect = () => rect(100, 100, 24, 24);
      b.getBoundingClientRect = () => rect(128, 100, 60, 24);
      elementsAtPoint = [a, screen.getByTestId('container'), document.body];
      expect(tap(a, 130)).toBe(true);
      expect(onA).not.toHaveBeenCalled();
    });

    it('lets the control act over the padding of a disabled group, which is not a control', () => {
      const onA = vi.fn();
      render(
        <div data-testid="container">
          <Host id="a" onClick={onA} />
          <div
            id="b"
            role="group"
            aria-disabled="true"
            style={{pointerEvents: 'none'}}>
            <a href="#c" id="c" aria-disabled="true">
              Details
            </a>
          </div>
        </div>,
      );
      const a = document.getElementById('a') as HTMLElement;
      a.getBoundingClientRect = () => rect(100, 100, 24, 24);
      (document.getElementById('b') as HTMLElement).getBoundingClientRect =
        () => rect(128, 100, 120, 24);
      (document.getElementById('c') as HTMLElement).getBoundingClientRect =
        () => rect(140, 100, 60, 24);
      elementsAtPoint = [a, screen.getByTestId('container'), document.body];
      expect(tap(a, 130)).toBe(false);
      expect(onA).toHaveBeenCalledTimes(1);
    });

    it('lets the control act over a disabled link that another box covers', () => {
      const onA = vi.fn();
      render(
        <div data-testid="container">
          <Host id="a" onClick={onA} />
          <div data-testid="cover">
            <span>Cover</span>
          </div>
          <a
            href="#b"
            id="b"
            aria-disabled="true"
            style={{pointerEvents: 'none'}}>
            Details
          </a>
        </div>,
      );
      const a = document.getElementById('a') as HTMLElement;
      a.getBoundingClientRect = () => rect(100, 100, 24, 24);
      (document.getElementById('b') as HTMLElement).getBoundingClientRect =
        () => rect(128, 100, 60, 24);
      elementsAtPoint = [
        a,
        screen.getByTestId('cover'),
        screen.getByTestId('container'),
        document.body,
      ];
      expect(tap(a, 130)).toBe(false);
      expect(onA).toHaveBeenCalledTimes(1);
    });

    it('lets the control act in empty space nearer a disabled link that takes no pointer events', () => {
      const {isGivenAway, onA} = tapBeside(
        <a
          href="#b"
          id="b"
          aria-disabled="true"
          style={{pointerEvents: 'none'}}>
          Details
        </a>,
        () => {},
        132,
      );
      expect(isGivenAway).toBe(false);
      expect(onA).toHaveBeenCalledTimes(1);
    });

    it('lets the control act beside a neighbour that checkVisibility calls hidden', () => {
      const checkVisibility = vi.fn(() => false);
      const {isGivenAway} = tapBeside(link, b =>
        Object.defineProperty(b, 'checkVisibility', {
          configurable: true,
          value: checkVisibility,
        }),
      );
      expect(isGivenAway).toBe(false);
      expect(checkVisibility).toHaveBeenCalledWith({checkVisibilityCSS: true});
    });

    describe('where checkVisibility is missing, as in jsdom', () => {
      it('lets the control act beside a neighbour in a hidden subtree', () => {
        const {isGivenAway} = tapBeside(
          <div style={{visibility: 'hidden'}}>{link}</div>,
          b => expect(typeof b.checkVisibility).toBe('undefined'),
        );
        expect(isGivenAway).toBe(false);
      });

      it('lets the control act beside a neighbour whose ancestor skips its contents', () => {
        const {isGivenAway} = tapBeside(
          <div style={{contentVisibility: 'hidden'}}>{link}</div>,
        );
        expect(isGivenAway).toBe(false);
      });
    });

    it('still gives the tap to a neighbour drawn at opacity 0, which still takes taps', () => {
      const {isGivenAway} = tapBeside(<div style={{opacity: 0}}>{link}</div>);
      expect(isGivenAway).toBe(true);
    });
  });
});
