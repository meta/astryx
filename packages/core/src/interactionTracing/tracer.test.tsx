// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tracer.test.tsx
 * @input Vitest, Testing Library, Dialog, Spinner, the interaction tracing
 *   module
 * @output Tests for the experimental tracer contract: the no-op default, a
 *   modal open, loader marks, joining a scope, inline and nested dialogs, and
 *   cancel
 * @position Colocated tests for /packages/core/src/interactionTracing/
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
import {InteractionScope} from './surface';
import {setInteractionTracer_experimental} from './tracer';
import type {
  InteractionScopeHostProps_experimental,
  InteractionTracer_experimental,
  TracedInteraction_experimental,
} from './types';

interface RecordedInteraction extends TracedInteraction_experimental {
  id: string;
  cancel: Mock<() => void>;
}

function installRecordingTracer(
  overrides: Partial<InteractionTracer_experimental> = {},
) {
  const started: RecordedInteraction[] = [];
  const surfaces: HTMLElement[] = [];
  const tracked: {
    interaction: TracedInteraction_experimental;
    element: HTMLElement;
  }[] = [];
  setInteractionTracer_experimental({
    startInteraction: name => {
      const interaction = {
        id: `${name}#${started.length + 1}`,
        cancel: vi.fn<() => void>(),
      };
      started.push(interaction);
      return interaction;
    },
    getLoadingProps: interaction => ({
      'data-test-pending': (interaction as RecordedInteraction).id,
    }),
    trackSurface: (interaction, element) => {
      surfaces.push(element);
      tracked.push({interaction, element});
      return undefined;
    },
    ...overrides,
  });
  return {started, surfaces, tracked};
}

const spinner = <Spinner />;

function ReportDialog({
  isOpen,
  isInline = false,
  children = spinner,
}: {
  isOpen: boolean;
  isInline?: boolean;
  children?: ReactNode;
}) {
  return (
    <Dialog
      isOpen={isOpen}
      isInline={isInline}
      onOpenChange={() => {}}
      aria-label="Report">
      {children}
    </Dialog>
  );
}

function pendingMarks(): (string | null)[] {
  return screen
    .getAllByRole('progressbar', {hidden: true})
    .map(ring => ring.getAttribute('data-test-pending'));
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
  setInteractionTracer_experimental(null);
});

describe('interaction tracing', () => {
  it('marks nothing when the app sets no tracer', () => {
    render(<ReportDialog isOpen />);

    expect(pendingMarks()).toEqual([null]);
  });

  it('starts one interaction when a modal dialog opens and marks its spinner', () => {
    const {started, surfaces} = installRecordingTracer();

    render(<ReportDialog isOpen />);

    expect(started.map(interaction => interaction.id)).toEqual([
      'dialog.open#1',
    ]);
    expect(surfaces).toEqual([screen.getByRole('dialog', {hidden: true})]);
    expect(pendingMarks()).toEqual(['dialog.open#1']);
  });

  it('starts nothing for a dialog that stays closed', () => {
    const {started, surfaces} = installRecordingTracer();

    render(<ReportDialog isOpen={false} />);

    expect(started).toEqual([]);
    expect(surfaces).toEqual([]);
    expect(pendingMarks()).toEqual([null]);
  });

  it('cancels the interaction and unmarks the spinner when the dialog closes', () => {
    const {started} = installRecordingTracer();
    const {rerender} = render(<ReportDialog isOpen />);

    rerender(<ReportDialog isOpen={false} />);

    expect(started).toHaveLength(1);
    expect(started[0].cancel).toHaveBeenCalledTimes(1);
    expect(pendingMarks()).toEqual([null]);
  });

  it('cancels the interaction when an open dialog unmounts', () => {
    const {started} = installRecordingTracer();
    const {unmount} = render(<ReportDialog isOpen />);

    unmount();

    expect(started[0].cancel).toHaveBeenCalledTimes(1);
  });

  it('leaves a spinner outside any interaction unmarked', () => {
    installRecordingTracer();

    render(<Spinner />);

    expect(pendingMarks()).toEqual([null]);
  });

  it('lets a modal dialog in a scope join that interaction instead of starting one', () => {
    const {started, surfaces} = installRecordingTracer();
    const pageLoad = {id: 'page-load', cancel: vi.fn<() => void>()};

    render(
      <InteractionScope interaction={pageLoad}>
        <ReportDialog isOpen />
      </InteractionScope>,
    );

    expect(started).toEqual([]);
    expect(surfaces).toHaveLength(1);
    expect(pageLoad.cancel).not.toHaveBeenCalled();
    expect(pendingMarks()).toEqual(['page-load']);
  });

  it('keeps the interaction in scope for the content of an inline dialog', () => {
    const {started, surfaces} = installRecordingTracer();
    const pageLoad = {id: 'page-load', cancel: vi.fn<() => void>()};

    render(
      <InteractionScope interaction={pageLoad}>
        <ReportDialog isOpen isInline />
      </InteractionScope>,
    );

    expect(started).toEqual([]);
    expect(surfaces).toEqual([]);
    expect(pendingMarks()).toEqual(['page-load']);
  });

  it('lets a dialog that opens inside an open traced dialog join its interaction', () => {
    const {started} = installRecordingTracer();

    render(
      <ReportDialog isOpen>
        <ReportDialog isOpen />
      </ReportDialog>,
    );

    const [outer] = pendingMarks();
    expect(outer).not.toBeNull();
    expect(pendingMarks()).toEqual([outer]);
    for (const interaction of started) {
      expect(interaction.cancel).toHaveBeenCalledTimes(
        interaction.id === outer ? 0 : 1,
      );
    }
  });

  it('lets a dialog that opens later inside an open traced dialog join its interaction', () => {
    const {started, tracked} = installRecordingTracer();
    const {rerender} = render(
      <ReportDialog isOpen>
        <ReportDialog isOpen={false} />
      </ReportDialog>,
    );

    rerender(
      <ReportDialog isOpen>
        <ReportDialog isOpen />
      </ReportDialog>,
    );

    const [outerDialog, innerDialog] = screen.getAllByRole('dialog', {
      hidden: true,
    });
    expect(started).toHaveLength(1);
    expect(tracked).toEqual([
      {interaction: started[0], element: outerDialog},
      {interaction: started[0], element: innerDialog},
    ]);
    expect(pendingMarks()).toEqual([started[0].id]);
  });

  it('starts nothing new for an open inner dialog when its outer dialog closes', () => {
    const {started} = installRecordingTracer();
    function Nested({isOuterOpen}: {isOuterOpen: boolean}) {
      return (
        <ReportDialog isOpen={isOuterOpen}>
          <ReportDialog isOpen />
        </ReportDialog>
      );
    }
    const {rerender} = render(<Nested isOuterOpen />);
    const startsBefore = started.length;

    rerender(<Nested isOuterOpen={false} />);

    expect(started).toHaveLength(startsBefore);
    expect(started[0].cancel).toHaveBeenCalledTimes(1);
    expect(pendingMarks()).toEqual([null]);
  });

  it('starts nothing for a dialog inside an open dialog the tracer declined', () => {
    const startInteraction = vi.fn(() => null);
    installRecordingTracer({startInteraction});

    render(
      <ReportDialog isOpen>
        <ReportDialog isOpen />
      </ReportDialog>,
    );

    expect(startInteraction).toHaveBeenCalledTimes(1);
    expect(pendingMarks()).toEqual([null]);
  });

  it('cancels the interaction when an open modal dialog becomes inline', () => {
    const {started} = installRecordingTracer();
    const {rerender} = render(<ReportDialog isOpen />);

    rerender(<ReportDialog isOpen isInline />);

    expect(started[0].cancel).toHaveBeenCalledTimes(1);
    expect(pendingMarks()).toEqual([null]);
  });

  it('cancels and restarts the interaction when an open dialog renders with another tracer', () => {
    const first = installRecordingTracer();
    const {rerender} = render(<ReportDialog isOpen />);
    const second = installRecordingTracer();

    rerender(<ReportDialog isOpen />);

    expect(first.started[0].cancel).toHaveBeenCalledTimes(1);
    expect(second.started).toHaveLength(1);
    expect(second.started[0].cancel).not.toHaveBeenCalled();
    expect(pendingMarks()).toEqual([second.started[0].id]);
    expect(second.surfaces).toHaveLength(1);
  });

  it("keeps a caller's data-testid over the tracer's attributes", () => {
    installRecordingTracer({
      getLoadingProps: () => ({
        'data-testid': 'tracer',
        'data-test-pending': 'yes',
      }),
    });

    render(
      <ReportDialog isOpen>
        <Spinner data-testid="caller" />
      </ReportDialog>,
    );

    const ring = screen.getByRole('progressbar', {hidden: true});
    expect(ring.getAttribute('data-testid')).toBe('caller');
    expect(ring.getAttribute('data-test-pending')).toBe('yes');
  });

  it('leaves the open untraced when the tracer declines to start', () => {
    const startInteraction = vi.fn(() => null);
    const {surfaces} = installRecordingTracer({startInteraction});

    render(<ReportDialog isOpen />);

    expect(startInteraction).toHaveBeenCalledTimes(1);
    expect(surfaces).toEqual([]);
    expect(pendingMarks()).toEqual([null]);
  });

  it("wraps the content in the tracer's Scope without remounting it", () => {
    const scopes: (TracedInteraction_experimental | null)[] = [];
    function RecordingScope({
      interaction,
      children,
    }: InteractionScopeHostProps_experimental): ReactNode {
      scopes.push(interaction);
      return children;
    }
    const {started} = installRecordingTracer({Scope: RecordingScope});
    const mounts = vi.fn();
    function Content() {
      useEffect(() => {
        mounts();
      }, []);
      return null;
    }

    render(
      <ReportDialog isOpen>
        <Content />
      </ReportDialog>,
    );

    expect(scopes.at(-1)).toBe(started[0]);
    expect(scopes).toContain(null);
    expect(mounts).toHaveBeenCalledTimes(1);
  });
});
