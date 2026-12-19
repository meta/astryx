// Copyright (c) Meta Platforms, Inc. and affiliates.

import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {
  HoverGestureRecognizer,
  type HoverOwner,
} from '../HoverGestureRecognizer';

function makeOwner(overrides: Partial<HoverOwner> = {}) {
  let open = false;
  const owner = {
    canShow: () => true,
    joinsGroup: () => true,
    isOpen: () => open,
    show: vi.fn(() => {
      open = true;
    }),
    hide: vi.fn(() => {
      open = false;
    }),
    ...overrides,
  };
  return owner;
}

const intent = {enterMs: 200, exitMs: 100, group: 'test-group'};

describe('HoverGestureRecognizer', () => {
  // Each test has its own document, so no open member carries over.
  let document: Document;
  beforeEach(() => {
    vi.useFakeTimers();
    document = globalThis.document.implementation.createHTMLDocument();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows after the entry delay, not before', () => {
    const recognizer = new HoverGestureRecognizer();
    const owner = makeOwner();
    recognizer.enter(document, intent, owner);
    vi.advanceTimersByTime(199);
    expect(owner.show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(owner.show).toHaveBeenCalledTimes(1);
  });

  it('a pointer that brushes past shows nothing', () => {
    const recognizer = new HoverGestureRecognizer();
    const owner = makeOwner();
    recognizer.enter(document, intent, owner);
    vi.advanceTimersByTime(50);
    recognizer.leave(owner.hide, intent.exitMs);
    vi.advanceTimersByTime(500);
    expect(owner.show).not.toHaveBeenCalled();
  });

  it('hides after the exit guard, and a cancelled exit keeps it open', () => {
    const recognizer = new HoverGestureRecognizer();
    const owner = makeOwner();
    recognizer.enter(document, intent, owner);
    vi.advanceTimersByTime(200);
    recognizer.leave(owner.hide, intent.exitMs);
    vi.advanceTimersByTime(50);
    recognizer.cancelExit();
    vi.advanceTimersByTime(500);
    expect(owner.hide).not.toHaveBeenCalled();
    recognizer.leave(owner.hide, intent.exitMs);
    vi.advanceTimersByTime(99);
    expect(owner.hide).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(owner.hide).toHaveBeenCalledTimes(1);
  });

  it('hands off at once within a group and hides the open member', () => {
    const first = new HoverGestureRecognizer();
    const second = new HoverGestureRecognizer();
    const a = makeOwner();
    const b = makeOwner();
    first.enter(document, intent, a);
    vi.advanceTimersByTime(200);
    expect(a.show).toHaveBeenCalledTimes(1);
    second.enter(document, intent, b);
    expect(b.show).toHaveBeenCalledTimes(1);
    expect(a.hide).toHaveBeenCalledTimes(1);
  });

  it('waits the entry delay again once no member is open', () => {
    const first = new HoverGestureRecognizer();
    const second = new HoverGestureRecognizer();
    const a = makeOwner();
    const b = makeOwner();
    first.enter(document, intent, a);
    vi.advanceTimersByTime(200);
    first.leave(a.hide, intent.exitMs);
    vi.advanceTimersByTime(100);
    second.enter(document, intent, b);
    expect(b.show).not.toHaveBeenCalled();
    vi.advanceTimersByTime(200);
    expect(b.show).toHaveBeenCalledTimes(1);
  });

  it('an owner outside the group neither opens at once nor closes the open one', () => {
    const first = new HoverGestureRecognizer();
    const second = new HoverGestureRecognizer();
    const a = makeOwner();
    const b = makeOwner({joinsGroup: () => false});
    first.enter(document, intent, a);
    vi.advanceTimersByTime(200);
    second.enter(document, intent, b);
    expect(b.show).not.toHaveBeenCalled();
    expect(a.hide).not.toHaveBeenCalled();
  });

  it('a member closed for another reason no longer hands off', () => {
    const first = new HoverGestureRecognizer();
    const second = new HoverGestureRecognizer();
    const a = makeOwner();
    const b = makeOwner();
    first.enter(document, intent, a);
    vi.advanceTimersByTime(200);
    a.hide();
    first.closed();
    second.enter(document, intent, b);
    expect(b.show).not.toHaveBeenCalled();
  });

  it('skips a show the owner refuses', () => {
    let allowed = true;
    const recognizer = new HoverGestureRecognizer();
    const owner = makeOwner({canShow: () => allowed});
    recognizer.enter(document, intent, owner);
    allowed = false;
    vi.advanceTimersByTime(200);
    expect(owner.show).not.toHaveBeenCalled();
  });

  it('detach drops a pending show but keeps a pending hide', () => {
    const recognizer = new HoverGestureRecognizer();
    const owner = makeOwner();
    recognizer.enter(document, intent, owner);
    recognizer.detach();
    vi.advanceTimersByTime(500);
    expect(owner.show).not.toHaveBeenCalled();

    recognizer.enter(document, intent, owner);
    vi.advanceTimersByTime(200);
    recognizer.leave(owner.hide, intent.exitMs);
    recognizer.detach();
    vi.advanceTimersByTime(100);
    expect(owner.hide).toHaveBeenCalledTimes(1);
  });
});
