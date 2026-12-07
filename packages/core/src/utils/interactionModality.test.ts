// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file interactionModality.test.ts
 * @input The interaction-modality utility loaded more than once
 * @output Verifies document-wide continuity, shared Shift-key modality policy,
 *   and a second document's separate value
 * @position Unit coverage for interactionModality.ts
 */

import type {ReactNode} from 'react';
import {afterEach, describe, expect, it, vi, type MockInstance} from 'vitest';
import {renderHook} from '@testing-library/react';

const isolatedDocument = document.implementation.createHTMLDocument();

async function loadTracker() {
  vi.resetModules();
  return import('./interactionModality');
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('interactionModality', () => {
  it.each(['Shift', 'Tab', 'ArrowRight'])(
    'counts %s with Shift held as keyboard input',
    async key => {
      const targetDocument = document.implementation.createHTMLDocument();
      vi.stubGlobal('document', targetDocument);
      const tracker = await loadTracker();
      tracker.__startInteractionModalityTrackingForTest();
      targetDocument.dispatchEvent(new Event('pointerdown'));
      expect(tracker.getInteractionModality()).toBe('pointer');

      targetDocument.dispatchEvent(
        new KeyboardEvent('keydown', {key, shiftKey: true}),
      );
      expect(tracker.getInteractionModality()).toBe('keyboard');
    },
  );

  it('does not touch the document when the module loads', async () => {
    vi.stubGlobal('document', isolatedDocument);
    const addEventListener = vi.spyOn(isolatedDocument, 'addEventListener');

    await loadTracker();

    expect(addEventListener).not.toHaveBeenCalled();
  });

  it('shares one listener pair and tracks input between consumers', async () => {
    vi.stubGlobal('document', isolatedDocument);
    const addEventListener = vi.spyOn(isolatedDocument, 'addEventListener');
    const removeEventListener = vi.spyOn(
      isolatedDocument,
      'removeEventListener',
    );
    const firstModule = await loadTracker();
    const secondModule = await loadTracker();

    const firstConsumer =
      firstModule.__startInteractionModalityTrackingForTest();
    const secondConsumer =
      secondModule.__startInteractionModalityTrackingForTest();

    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'pointerdown'),
    ).toHaveLength(1);
    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'keydown'),
    ).toHaveLength(1);

    isolatedDocument.dispatchEvent(new Event('pointerdown'));
    expect(secondModule.getInteractionModality()).toBe('pointer');

    firstConsumer();
    secondConsumer();
    isolatedDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
    expect(firstModule.getInteractionModality()).toBe('keyboard');
    expect(removeEventListener).not.toHaveBeenCalled();

    secondModule.__startInteractionModalityTrackingForTest()();
    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'pointerdown'),
    ).toHaveLength(1);
    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'keydown'),
    ).toHaveLength(1);
  });

  it('records whether the last pointer press was a finger or a pen', async () => {
    vi.stubGlobal('document', isolatedDocument);
    const tracker = await loadTracker();
    const stopTracking = tracker.__startInteractionModalityTrackingForTest();
    tracker.__resetInteractionModalityForTest();
    const press = (pointerType: string) => {
      const event = new Event('pointerdown');
      Object.defineProperty(event, 'pointerType', {value: pointerType});
      isolatedDocument.dispatchEvent(event);
    };

    expect(tracker.isLastPointerPressTouch()).toBeUndefined();
    press('touch');
    expect(tracker.isLastPointerPressTouch()).toBe(true);
    press('pen');
    expect(tracker.isLastPointerPressTouch()).toBe(true);
    press('mouse');
    expect(tracker.isLastPointerPressTouch()).toBe(false);
    tracker.__resetInteractionModalityForTest();
    expect(tracker.isLastPointerPressTouch()).toBeUndefined();
    stopTracking();
  });

  it("keeps a second document's input apart from the page's", async () => {
    const pageDocument = document.implementation.createHTMLDocument();
    const secondDocument = document.implementation.createHTMLDocument();
    vi.stubGlobal('document', pageDocument);
    const tracker = await loadTracker();
    tracker.__startInteractionModalityTrackingForTest();
    tracker.__trackInteractionModalityInForTest(secondDocument);

    pageDocument.dispatchEvent(new Event('pointerdown'));
    secondDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
    expect(tracker.getInteractionModality()).toBe('pointer');
    expect(tracker.getInteractionModality(pageDocument)).toBe('pointer');
    expect(tracker.getInteractionModality(secondDocument)).toBe('keyboard');

    secondDocument.dispatchEvent(new Event('pointerdown'));
    pageDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
    expect(tracker.getInteractionModality()).toBe('keyboard');
    expect(tracker.getInteractionModality(secondDocument)).toBe('pointer');
  });

  it("releases a second document's listeners with its last consumer", async () => {
    const secondDocument = document.implementation.createHTMLDocument();
    const tracker = await loadTracker();
    const removeEventListener = vi.spyOn(secondDocument, 'removeEventListener');
    const releaseFirst =
      tracker.__trackInteractionModalityInForTest(secondDocument);
    const releaseSecond =
      tracker.__trackInteractionModalityInForTest(secondDocument);
    secondDocument.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality(secondDocument)).toBe('pointer');

    releaseFirst();
    releaseFirst();
    secondDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
    expect(tracker.getInteractionModality(secondDocument)).toBe('keyboard');
    expect(removeEventListener).not.toHaveBeenCalled();

    releaseSecond();
    expect(removeEventListener.mock.calls.map(([type]) => type).sort()).toEqual(
      ['keydown', 'pointerdown'],
    );
    secondDocument.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality(secondDocument)).toBe('keyboard');
  });

  describe("a second document's last press", () => {
    const pressWith = (targetDocument: Document, pointerType: string) => {
      const event = new Event('pointerdown');
      Object.defineProperty(event, 'pointerType', {value: pointerType});
      targetDocument.dispatchEvent(event);
    };

    it('is forgotten when the last consumer releases the document', async () => {
      const secondDocument = document.implementation.createHTMLDocument();
      const tracker = await loadTracker();
      const release =
        tracker.__trackInteractionModalityInForTest(secondDocument);
      pressWith(secondDocument, 'touch');
      expect(tracker.isLastPointerPressTouch(secondDocument)).toBe(true);

      release();
      await Promise.resolve();
      expect(tracker.isLastPointerPressTouch(secondDocument)).toBeUndefined();
    });

    it('is kept when a re-render releases and takes the document in one task', async () => {
      const secondDocument = document.implementation.createHTMLDocument();
      const tracker = await loadTracker();
      const release =
        tracker.__trackInteractionModalityInForTest(secondDocument);
      pressWith(secondDocument, 'touch');

      release();
      const releaseAgain =
        tracker.__trackInteractionModalityInForTest(secondDocument);
      await Promise.resolve();
      expect(tracker.isLastPointerPressTouch(secondDocument)).toBe(true);
      releaseAgain();
    });

    it("is kept across a re-render of a hook consumer's object ref", async () => {
      const secondDocument = document.implementation.createHTMLDocument();
      const tracker = await loadTracker();
      const elementRef = {current: secondDocument.createElement('input')};
      const hook = renderHook(() =>
        tracker.useInteractionModalityTrackingFor(elementRef),
      );
      pressWith(secondDocument, 'touch');

      hook.rerender();
      await Promise.resolve();
      expect(tracker.isLastPointerPressTouch(secondDocument)).toBe(true);

      hook.unmount();
      await Promise.resolve();
      expect(tracker.isLastPointerPressTouch(secondDocument)).toBeUndefined();
    });

    it('is forgotten when another bundle stopped the listeners and kept it', async () => {
      const secondDocument = document.implementation.createHTMLDocument();
      const tracker = await loadTracker();
      const release =
        tracker.__trackInteractionModalityInForTest(secondDocument);
      pressWith(secondDocument, 'touch');
      // An older bundle's release: it stops the shared store's listening and
      // does not forget the press.
      const store = (
        secondDocument as unknown as Record<
          symbol,
          {consumers?: number; isListening: boolean}
        >
      )[Symbol.for('@astryxdesign/core/interaction-modality/v1')];
      store.consumers = 0;
      store.isListening = false;
      await Promise.resolve();

      const releaseAgain =
        tracker.__trackInteractionModalityInForTest(secondDocument);
      expect(tracker.isLastPointerPressTouch(secondDocument)).toBeUndefined();
      releaseAgain();
      release();
    });
  });

  it("tracks a hook consumer's object-ref document until its last consumer unmounts", async () => {
    const tracker = await loadTracker();
    const secondDocument = document.implementation.createHTMLDocument();
    const addEventListener = vi.spyOn(secondDocument, 'addEventListener');
    const removeEventListener = vi.spyOn(secondDocument, 'removeEventListener');
    const elementRef = {current: secondDocument.createElement('div')};

    const first = renderHook(() =>
      tracker.useInteractionModalityTrackingFor(elementRef),
    );
    const second = renderHook(() =>
      tracker.useInteractionModalityTrackingFor(elementRef),
    );
    // One listener pair for the document, however many components track it.
    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'pointerdown'),
    ).toHaveLength(1);
    secondDocument.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality(secondDocument)).toBe('pointer');

    // A re-render keeps the same tracking; it neither adds nor drops it.
    first.rerender();
    expect(
      addEventListener.mock.calls.filter(([type]) => type === 'pointerdown'),
    ).toHaveLength(1);
    expect(removeEventListener).not.toHaveBeenCalled();

    first.unmount();
    secondDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
    expect(tracker.getInteractionModality(secondDocument)).toBe('keyboard');
    expect(removeEventListener).not.toHaveBeenCalled();

    // The last component in that document unmounts: tracking there stops.
    second.unmount();
    expect(removeEventListener.mock.calls.map(([type]) => type).sort()).toEqual(
      ['keydown', 'pointerdown'],
    );
    secondDocument.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality(secondDocument)).toBe('keyboard');
  });

  it("keeps the page's document-lifetime tracking for a component on the page", async () => {
    const tracker = await loadTracker();
    const removeEventListener = vi.spyOn(document, 'removeEventListener');
    const elementRef = {current: document.createElement('div')};
    const {unmount} = renderHook(() =>
      tracker.useInteractionModalityTrackingFor(elementRef),
    );
    document.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality()).toBe('pointer');
    unmount();
    expect(
      removeEventListener.mock.calls.filter(
        ([type]) => type === 'pointerdown' || type === 'keydown',
      ),
    ).toHaveLength(0);
  });

  it('moves the tracking when the element moves to another document', async () => {
    const tracker = await loadTracker();
    const firstDocument = document.implementation.createHTMLDocument();
    const secondDocument = document.implementation.createHTMLDocument();
    const firstRemove = vi.spyOn(firstDocument, 'removeEventListener');
    const elementRef: {current: Element | null} = {
      current: firstDocument.createElement('div'),
    };
    const {rerender, unmount} = renderHook(() =>
      tracker.useInteractionModalityTrackingFor(elementRef),
    );
    elementRef.current = secondDocument.createElement('div');
    rerender();
    expect(firstRemove.mock.calls.map(([type]) => type).sort()).toEqual([
      'keydown',
      'pointerdown',
    ]);
    secondDocument.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality(secondDocument)).toBe('pointer');
    unmount();
  });

  it('releases an object-ref document when the element detaches, and holds one under StrictMode replay', async () => {
    const tracker = await loadTracker();
    const {StrictMode, createElement} = await import('react');
    const secondDocument = document.implementation.createHTMLDocument();
    const addEventListener = vi.spyOn(secondDocument, 'addEventListener');
    const removeEventListener = vi.spyOn(secondDocument, 'removeEventListener');
    const elementRef: {current: Element | null} = {
      current: secondDocument.createElement('div'),
    };
    const listeners = (spy: typeof addEventListener) =>
      spy.mock.calls.filter(([type]) => type === 'pointerdown').length;

    const {rerender, unmount} = renderHook(
      () => tracker.useInteractionModalityTrackingFor(elementRef),
      {wrapper: ({children}) => createElement(StrictMode, null, children)},
    );
    // StrictMode replays the effects; one hold remains.
    expect(listeners(addEventListener) - listeners(removeEventListener)).toBe(
      1,
    );
    secondDocument.dispatchEvent(new Event('pointerdown'));
    expect(tracker.getInteractionModality(secondDocument)).toBe('pointer');

    // `null` detachment releases the document.
    elementRef.current = null;
    rerender();
    expect(listeners(addEventListener) - listeners(removeEventListener)).toBe(
      0,
    );

    // Re-attaching tracks it again; unmount releases it.
    elementRef.current = secondDocument.createElement('div');
    rerender();
    expect(listeners(addEventListener) - listeners(removeEventListener)).toBe(
      1,
    );
    unmount();
    expect(listeners(addEventListener) - listeners(removeEventListener)).toBe(
      0,
    );
  });

  describe('the callback ref a component attaches', () => {
    async function renderInFrame(element: ReactNode) {
      const {createRoot} = await import('react-dom/client');
      const {act} = await import('react');
      const frame = document.createElement('iframe');
      document.body.appendChild(frame);
      const frameDocument = frame.contentDocument!;
      const container = frameDocument.createElement('div');
      frameDocument.body.appendChild(container);
      const root = createRoot(container);
      const render = async (next: ReactNode) => {
        await act(async () => {
          root.render(next);
        });
      };
      await render(element);
      return {
        frameDocument,
        render,
        unmount: async () => {
          await act(async () => {
            root.unmount();
          });
          frame.remove();
        },
      };
    }

    function listenerCount(add: MockInstance, remove: MockInstance) {
      const count = (spy: MockInstance) =>
        spy.mock.calls.filter(([type]) => type === 'pointerdown').length;
      return count(add) - count(remove);
    }

    it('holds the element document once, keeps it across re-renders, and releases it with the last component', async () => {
      const tracker = await loadTracker();
      const {createElement: h, Fragment} = await import('react');
      function Probe() {
        const {ref} = tracker.useInteractionModalityTracking();
        return h('div', {ref});
      }
      const both = h(
        Fragment,
        null,
        h(Probe, {key: 'a'}),
        h(Probe, {key: 'b'}),
      );
      const frame = await renderInFrame(both);
      const add = vi.spyOn(frame.frameDocument, 'addEventListener');
      const remove = vi.spyOn(frame.frameDocument, 'removeEventListener');
      // Spies attach after the first render; re-render to prove no churn.
      await frame.render(both);
      expect(add).not.toHaveBeenCalled();
      expect(remove).not.toHaveBeenCalled();
      frame.frameDocument.dispatchEvent(new Event('pointerdown'));
      expect(tracker.getInteractionModality(frame.frameDocument)).toBe(
        'pointer',
      );

      await frame.render(h(Fragment, null, h(Probe, {key: 'a'})));
      expect(remove).not.toHaveBeenCalled();
      await frame.render(h(Fragment, null));
      expect(remove.mock.calls.map(([type]) => type).sort()).toEqual([
        'keydown',
        'pointerdown',
      ]);
      await frame.unmount();
    });

    it('releases the old node before holding a replacement, and holds one under StrictMode', async () => {
      const tracker = await loadTracker();
      const {createElement: h, StrictMode} = await import('react');
      function Probe({tag}: {tag: 'div' | 'span'}) {
        const {ref} = tracker.useInteractionModalityTracking();
        return h(tag, {ref});
      }
      const frame = await renderInFrame(
        h(StrictMode, null, h(Probe, {tag: 'div'})),
      );
      const add = vi.spyOn(frame.frameDocument, 'addEventListener');
      const remove = vi.spyOn(frame.frameDocument, 'removeEventListener');
      // A different tag replaces the node: the old hold releases first, so the
      // document's listeners are removed and added back, one pair at the end.
      await frame.render(h(StrictMode, null, h(Probe, {tag: 'span'})));
      expect(listenerCount(add, remove)).toBe(0);
      expect(remove.mock.invocationCallOrder[0]).toBeLessThan(
        add.mock.invocationCallOrder[0],
      );
      frame.frameDocument.dispatchEvent(new Event('pointerdown'));
      expect(tracker.getInteractionModality(frame.frameDocument)).toBe(
        'pointer',
      );
      await frame.unmount();
      expect(listenerCount(add, remove)).toBe(-1);
    });

    it('reads the element document, and the page before it attaches', async () => {
      const tracker = await loadTracker();
      const {result} = renderHook(() =>
        tracker.useInteractionModalityTracking(),
      );
      document.dispatchEvent(new Event('pointerdown'));
      expect(result.current.readModality()).toBe('pointer');
      const secondDocument = document.implementation.createHTMLDocument();
      const node = secondDocument.createElement('div');
      const cleanup = result.current.ref(node);
      secondDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
      expect(result.current.readModality()).toBe('keyboard');
      // React's ref cleanup and a later `null` call release it only once.
      const remove = vi.spyOn(secondDocument, 'removeEventListener');
      cleanup?.();
      result.current.ref(null);
      expect(
        remove.mock.calls.filter(([type]) => type === 'pointerdown'),
      ).toHaveLength(1);
      // A detached element no longer answers from its old document.
      document.dispatchEvent(new Event('pointerdown'));
      expect(result.current.readModality()).toBe('pointer');
    });

    it('forgets the node when React runs the ref cleanup instead of a null call', async () => {
      const tracker = await loadTracker();
      const {result} = renderHook(() =>
        tracker.useInteractionModalityTracking(),
      );
      const secondDocument = document.implementation.createHTMLDocument();
      const cleanup = result.current.ref(secondDocument.createElement('div'));
      secondDocument.dispatchEvent(new KeyboardEvent('keydown', {key: 'Tab'}));
      document.dispatchEvent(new Event('pointerdown'));
      expect(result.current.readModality()).toBe('keyboard');
      cleanup?.();
      expect(result.current.readModality()).toBe('pointer');
    });
  });

  describe('text entry since the last pointer press', () => {
    async function trackIn(targetDocument: Document) {
      vi.stubGlobal('document', targetDocument);
      const tracker = await loadTracker();
      tracker.__startInteractionModalityTrackingForTest();
      const field = targetDocument.createElement('input');
      field.type = 'text';
      const button = targetDocument.createElement('button');
      targetDocument.body.append(field, button);
      const press = (target: Element, key: string) =>
        target.dispatchEvent(
          new KeyboardEvent('keydown', {key, bubbles: true}),
        );
      return {tracker, field, button, press};
    }

    it('is false before any input', async () => {
      const {tracker} = await trackIn(
        document.implementation.createHTMLDocument(),
      );
      expect(tracker.isTextEntrySincePointer()).toBe(false);
    });

    it.each(['a', ' ', 'Backspace', 'Delete', 'Enter', 'Unidentified'])(
      'stays true while %s types into a text field, and the modality turns to keyboard',
      async key => {
        const {tracker, field, press} = await trackIn(
          document.implementation.createHTMLDocument(),
        );
        field.ownerDocument.dispatchEvent(new Event('pointerdown'));
        expect(tracker.isTextEntrySincePointer()).toBe(true);

        press(field, key);

        expect(tracker.getInteractionModality()).toBe('keyboard');
        expect(tracker.isTextEntrySincePointer()).toBe(true);
      },
    );

    it('stays true while an emoji, one character of two code units, types into a text field', async () => {
      const {tracker, field, press} = await trackIn(
        document.implementation.createHTMLDocument(),
      );
      field.ownerDocument.dispatchEvent(new Event('pointerdown'));

      press(field, '\u{1F600}');

      expect(tracker.isTextEntrySincePointer()).toBe(true);
    });

    it('turns false for a key of more than one character that is not a text-entry key', async () => {
      const {tracker, field, press} = await trackIn(
        document.implementation.createHTMLDocument(),
      );
      field.ownerDocument.dispatchEvent(new Event('pointerdown'));

      press(field, 'ab');

      expect(tracker.isTextEntrySincePointer()).toBe(false);
    });

    it.each(['Tab', 'Escape', 'ArrowLeft', 'ArrowDown', 'Home'])(
      'turns false when %s navigates from a text field',
      async key => {
        const {tracker, field, press} = await trackIn(
          document.implementation.createHTMLDocument(),
        );
        field.ownerDocument.dispatchEvent(new Event('pointerdown'));
        press(field, 'a');

        press(field, key);

        expect(tracker.isTextEntrySincePointer()).toBe(false);
      },
    );

    it.each(['date', 'time', 'month', 'week'])(
      'stays true while a key types into a %s field',
      async type => {
        const {tracker, field, press} = await trackIn(
          document.implementation.createHTMLDocument(),
        );
        field.type = type;
        field.ownerDocument.dispatchEvent(new Event('pointerdown'));

        press(field, '1');

        expect(tracker.isTextEntrySincePointer()).toBe(true);
      },
    );

    it.each([
      ['read-only', (field: HTMLInputElement) => (field.readOnly = true)],
      ['disabled', (field: HTMLInputElement) => (field.disabled = true)],
      [
        'inputmode="none"',
        (field: HTMLInputElement) => field.setAttribute('inputmode', 'none'),
      ],
    ])(
      'turns false for a character key in a field that is %s, which brings up no keyboard',
      async (_, setUp) => {
        const {tracker, field, press} = await trackIn(
          document.implementation.createHTMLDocument(),
        );
        setUp(field);
        field.ownerDocument.dispatchEvent(new Event('pointerdown'));

        press(field, 'a');

        expect(tracker.isTextEntrySincePointer()).toBe(false);
      },
    );

    it('turns false for a character key outside a text field', async () => {
      const {tracker, button, press} = await trackIn(
        document.implementation.createHTMLDocument(),
      );
      button.ownerDocument.dispatchEvent(new Event('pointerdown'));

      press(button, ' ');

      expect(tracker.isTextEntrySincePointer()).toBe(false);
    });

    it('reads a keydown without a key as navigation, without throwing', async () => {
      const {tracker, field} = await trackIn(
        document.implementation.createHTMLDocument(),
      );
      field.ownerDocument.dispatchEvent(new Event('pointerdown'));

      expect(() =>
        field.dispatchEvent(new Event('keydown', {bubbles: true})),
      ).not.toThrow();

      expect(tracker.getInteractionModality()).toBe('keyboard');
      expect(tracker.isTextEntrySincePointer()).toBe(false);
    });

    it('stays false after navigation until the next pointer press', async () => {
      const {tracker, field, press} = await trackIn(
        document.implementation.createHTMLDocument(),
      );
      field.ownerDocument.dispatchEvent(new Event('pointerdown'));
      press(field, 'Tab');
      press(field, 'a');
      expect(tracker.isTextEntrySincePointer()).toBe(false);

      field.ownerDocument.dispatchEvent(new Event('pointerdown'));
      expect(tracker.isTextEntrySincePointer()).toBe(true);
    });
  });

  it('uses the keyboard-safe default without a document', async () => {
    vi.stubGlobal('document', undefined);
    const serverModule = await loadTracker();

    expect(serverModule.getInteractionModality()).toBe('keyboard');
    expect(() =>
      serverModule.__startInteractionModalityTrackingForTest()(),
    ).not.toThrow();
  });
});
