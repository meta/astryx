// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file InteractionTracing.test.tsx
 * @input Vitest, Testing Library, Dialog, Spinner, InteractionTracingProvider,
 *   InteractionScope
 * @output Tests for the tracer contract: no-op default, dialog open, loader
 *   marking, scope joining and cancel on close
 * @position Colocated tests for /packages/core/src/InteractionTracing/
 */

import {useEffect, type ReactNode} from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
} from 'vitest';
import {cleanup, render, screen} from '@testing-library/react';
import {Dialog} from '../Dialog/Dialog';
import {Spinner} from '../Spinner/Spinner';
import {InteractionTracingProvider} from './InteractionTracingProvider';
import {InteractionScope} from './InteractionScope';
import type {
  InteractionScopeHostProps,
  InteractionTracer,
  TracedInteraction,
} from './types';

interface RecordedInteraction extends TracedInteraction {
  name: string;
  cancel: Mock<() => void>;
}

function createRecordingTracer(overrides: Partial<InteractionTracer> = {}) {
  const started: RecordedInteraction[] = [];
  const surfaces: HTMLElement[] = [];
  const tracer: InteractionTracer = {
    startInteraction: name => {
      const interaction = {name, cancel: vi.fn<() => void>()};
      started.push(interaction);
      return interaction;
    },
    getLoadingProps: () => ({'data-test-pending': 'true'}),
    trackSurface: (_interaction, element) => {
      surfaces.push(element);
      return undefined;
    },
    ...overrides,
  };
  return {tracer, started, surfaces};
}

function ReportDialog({isOpen}: {isOpen: boolean}) {
  return (
    <Dialog isOpen={isOpen} onOpenChange={() => {}} aria-label="Report">
      <Spinner />
    </Dialog>
  );
}

function withTracer(tracer: InteractionTracer, children: ReactNode) {
  return (
    <InteractionTracingProvider tracer={tracer}>
      {children}
    </InteractionTracingProvider>
  );
}

// jsdom does not implement the modal methods of <dialog>.
beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn(function (
    this: HTMLDialogElement,
  ) {
    this.setAttribute('open', '');
  });
  HTMLDialogElement.prototype.close = vi.fn(function (this: HTMLDialogElement) {
    this.removeAttribute('open');
  });
});

afterEach(() => {
  cleanup();
});

describe('interaction tracing', () => {
  it('marks nothing when the app installs no tracer', () => {
    render(<ReportDialog isOpen />);

    const ring = screen.getByRole('progressbar', {hidden: true});
    expect(ring.hasAttribute('data-test-pending')).toBe(false);
  });

  it('starts one interaction when a dialog opens and marks its spinner', () => {
    const {tracer, started, surfaces} = createRecordingTracer();

    render(withTracer(tracer, <ReportDialog isOpen />));

    expect(started.map(interaction => interaction.name)).toEqual([
      'dialog.open',
    ]);
    expect(surfaces).toEqual([screen.getByRole('dialog', {hidden: true})]);
    const ring = screen.getByRole('progressbar', {hidden: true});
    expect(ring.getAttribute('data-test-pending')).toBe('true');
  });

  it('starts nothing for a dialog that stays closed', () => {
    const {tracer, started} = createRecordingTracer();

    render(withTracer(tracer, <ReportDialog isOpen={false} />));

    expect(started).toEqual([]);
  });

  it('cancels the interaction and unmarks the spinner when the dialog closes', () => {
    const {tracer, started} = createRecordingTracer();
    const {rerender} = render(withTracer(tracer, <ReportDialog isOpen />));

    rerender(withTracer(tracer, <ReportDialog isOpen={false} />));

    expect(started).toHaveLength(1);
    expect(started[0].cancel).toHaveBeenCalledTimes(1);
    const ring = screen.getByRole('progressbar', {hidden: true});
    expect(ring.hasAttribute('data-test-pending')).toBe(false);
  });

  it('cancels the interaction when an open dialog unmounts', () => {
    const {tracer, started} = createRecordingTracer();
    const {unmount} = render(withTracer(tracer, <ReportDialog isOpen />));

    unmount();

    expect(started[0].cancel).toHaveBeenCalledTimes(1);
  });

  it('leaves a spinner outside any interaction unmarked', () => {
    const {tracer} = createRecordingTracer();

    render(withTracer(tracer, <Spinner />));

    const ring = screen.getByRole('progressbar');
    expect(ring.hasAttribute('data-test-pending')).toBe(false);
  });

  it('lets a dialog in a scope join that interaction instead of starting one', () => {
    const {tracer, started, surfaces} = createRecordingTracer();
    const pageLoad = {cancel: vi.fn<() => void>()};

    render(
      withTracer(
        tracer,
        <InteractionScope interaction={pageLoad}>
          <ReportDialog isOpen />
        </InteractionScope>,
      ),
    );

    expect(started).toEqual([]);
    expect(surfaces).toHaveLength(1);
    expect(pageLoad.cancel).not.toHaveBeenCalled();
    const ring = screen.getByRole('progressbar', {hidden: true});
    expect(ring.getAttribute('data-test-pending')).toBe('true');
  });

  it('leaves the open untraced when the tracer declines to start', () => {
    const {tracer} = createRecordingTracer({startInteraction: () => null});

    render(withTracer(tracer, <ReportDialog isOpen />));

    const ring = screen.getByRole('progressbar', {hidden: true});
    expect(ring.hasAttribute('data-test-pending')).toBe(false);
  });

  it("wraps scoped content in the tracer's Scope without remounting it", () => {
    const scopes: (TracedInteraction | null)[] = [];
    function RecordingScope({
      interaction,
      children,
    }: InteractionScopeHostProps): ReactNode {
      scopes.push(interaction);
      return children;
    }
    const {tracer, started} = createRecordingTracer({Scope: RecordingScope});
    const mounts = vi.fn();
    function Content() {
      useEffect(() => {
        mounts();
      }, []);
      return null;
    }

    render(
      withTracer(
        tracer,
        <Dialog isOpen onOpenChange={() => {}} aria-label="Report">
          <Content />
        </Dialog>,
      ),
    );

    expect(scopes.at(-1)).toBe(started[0]);
    expect(scopes).toContain(null);
    expect(mounts).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('dialog', {hidden: true})).toBeTruthy();
  });
});
