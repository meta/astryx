// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The replace handoff's state machine (internal/stack): which updates pair as a replace, the retained sheet's phases,
 * Back to a sheet still retained, and the release when the flow closes. Pure module state; no rendering.
 */
import {
  endSheetBatch,
  finishReplace,
  noteSheetOpenChange,
  popSheet,
  pushSheet,
  reportAligned,
  reportAligning,
  reportReplacerEntered,
  resetSheetStackForTesting,
  retainedSheetForTesting,
  setSheetOpener,
  sheetOpener,
  stackOrderForTesting,
} from './stack';

/** One update: the sheets that opened and closed in it (layout phase), then its passive effects (the batch ends). */
function update(
  changes: Array<[string, boolean]>,
  stackChanges: () => void = () => undefined,
): void {
  for (const [key, isOpen] of changes) {
    noteSheetOpenChange(key, isOpen);
  }
  stackChanges();
  endSheetBatch();
}

function open(key: string): void {
  update([[key, true]], () => pushSheet(key));
}

describe('sheet stack: replace handoff', () => {
  beforeEach(() => resetSheetStackForTesting());

  it('one close (the top sheet) and one open in the same update pair: the closing sheet is retained beneath its replacer, which inherits its opener', () => {
    open('a');
    setSheetOpener('a', 'flow opener');
    update(
      [
        ['a', false],
        ['b', true],
      ],
      () => {
        popSheet('a');
        pushSheet('b');
      },
    );
    expect(retainedSheetForTesting('a')).toMatchObject({
      replacer: 'b',
      phase: 'covered',
      isEntered: false,
      isAligned: false,
    });
    // Kept in the stack, beneath the replacer (so it keeps the scrim); the replacer is on top.
    expect(stackOrderForTesting()).toEqual(['a', 'b']);
    expect(sheetOpener('b')).toBe('flow opener');
  });

  it('the order of the reports does not matter (the opening sheet can report first)', () => {
    open('a');
    update(
      [
        ['b', true],
        ['a', false],
      ],
      () => {
        popSheet('a');
        pushSheet('b');
      },
    );
    expect(retainedSheetForTesting('a')?.replacer).toBe('b');
  });

  it('no pair when the closing sheet is covered, or when more than one sheet opens or closes (core: exactly one of each)', () => {
    open('a');
    open('b');
    update([
      ['a', false],
      ['c', true],
    ]);
    expect(retainedSheetForTesting('a')).toBeNull();
    resetSheetStackForTesting();
    open('a');
    update([
      ['a', false],
      ['b', true],
      ['c', true],
    ]);
    expect(retainedSheetForTesting('a')).toBeNull();
    resetSheetStackForTesting();
    open('a');
    open('x');
    update([
      ['x', false],
      ['a', false],
      ['b', true],
    ]);
    expect(retainedSheetForTesting('x')).toBeNull();
    expect(retainedSheetForTesting('a')).toBeNull();
  });

  it('phases: covered until the replacer has risen and the retained sheet has aligned (either order), then fading; finishing ends it and lets it leave the stack', () => {
    open('a');
    update(
      [
        ['a', false],
        ['b', true],
      ],
      () => {
        popSheet('a');
        pushSheet('b');
      },
    );
    reportAligning('a', 120);
    expect(retainedSheetForTesting('a')).toMatchObject({
      phase: 'aligning',
      offset: 120,
    });
    reportReplacerEntered('b');
    expect(retainedSheetForTesting('a')?.phase).toBe('aligning');
    reportAligned('a');
    expect(retainedSheetForTesting('a')?.phase).toBe('fading');
    finishReplace('a');
    expect(retainedSheetForTesting('a')).toBeNull();
    popSheet('a');
    expect(stackOrderForTesting()).toEqual(['b']);
  });

  it('a retained sheet keeps its place: a push does not move it above its replacer', () => {
    open('a');
    update(
      [
        ['a', false],
        ['b', true],
      ],
      () => {
        popSheet('a');
        pushSheet('b');
      },
    );
    pushSheet('a');
    expect(stackOrderForTesting()).toEqual(['a', 'b']);
  });

  it('Back to a sheet still retained beneath the closing one (native): its retention ends and nothing new is retained', () => {
    open('a');
    update(
      [
        ['a', false],
        ['b', true],
      ],
      () => {
        popSheet('a');
        pushSheet('b');
      },
    );
    update([
      ['b', false],
      ['a', true],
    ]);
    expect(retainedSheetForTesting('a')).toBeNull();
    expect(retainedSheetForTesting('b')).toBeNull();
  });

  it('the flow closing (the replacer closes alone) releases what it retained, a chain from the top down', () => {
    open('a');
    update(
      [
        ['a', false],
        ['b', true],
      ],
      () => {
        popSheet('a');
        pushSheet('b');
      },
    );
    update(
      [
        ['b', false],
        ['c', true],
      ],
      () => pushSheet('c'),
    );
    expect(retainedSheetForTesting('a')?.replacer).toBe('b');
    expect(retainedSheetForTesting('b')?.replacer).toBe('c');
    update([['c', false]]);
    expect(retainedSheetForTesting('a')).toBeNull();
    expect(retainedSheetForTesting('b')).toBeNull();
  });
});
