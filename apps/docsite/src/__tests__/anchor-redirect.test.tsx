// Copyright (c) Meta Platforms, Inc. and affiliates.

// @vitest-environment jsdom

import {act, render} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {AnchorRedirect} from '../components/docs/AnchorRedirect';

const anchors = {
  'choose-a-path': '/docs/new-page#choose-a-path',
};

afterEach(() => {
  window.history.replaceState(null, '', '/');
});

describe('AnchorRedirect', () => {
  it('opens a moved anchor on its new page when the page loads with it', () => {
    window.history.replaceState(null, '', '/docs/old-page#choose-a-path');
    const navigate = vi.fn();
    render(<AnchorRedirect anchors={anchors} navigate={navigate} />);
    expect(navigate).toHaveBeenCalledWith('/docs/new-page#choose-a-path');
  });

  it('opens a moved anchor that a later hash change selects', () => {
    window.history.replaceState(null, '', '/docs/old-page');
    const navigate = vi.fn();
    render(<AnchorRedirect anchors={anchors} navigate={navigate} />);
    expect(navigate).not.toHaveBeenCalled();
    act(() => {
      window.history.replaceState(null, '', '/docs/old-page#choose-a-path');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(navigate).toHaveBeenCalledWith('/docs/new-page#choose-a-path');
  });

  it('leaves an anchor that did not move, and an inherited property name, alone', () => {
    const navigate = vi.fn();
    for (const hash of ['#overview', '#constructor', '']) {
      window.history.replaceState(null, '', `/docs/old-page${hash}`);
      render(<AnchorRedirect anchors={anchors} navigate={navigate} />);
    }
    expect(navigate).not.toHaveBeenCalled();
  });

  it('leaves a malformed anchor alone instead of throwing', () => {
    window.history.replaceState(
      null,
      '',
      '/docs/old-page#choose-a-path%E0%A4%A',
    );
    const navigate = vi.fn();
    expect(() =>
      render(<AnchorRedirect anchors={anchors} navigate={navigate} />),
    ).not.toThrow();
    expect(navigate).not.toHaveBeenCalled();
  });
});
