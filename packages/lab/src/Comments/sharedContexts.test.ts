// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file sharedContexts.test.ts
 * @input Two fresh copies of each module that creates a Comments context, as
 *   a swizzled part brings its own copy
 * @output Tests that both copies hold the same context object, so a swizzled
 *   part reads the package's provider instead of throwing
 * @position Unit test of the Comments family's part contexts
 */

import {afterEach, describe, expect, it, vi} from 'vitest';

afterEach(() => {
  vi.resetModules();
});

async function twoCopies<T>(load: () => Promise<T>): Promise<[T, T]> {
  const first = await load();
  vi.resetModules();
  const second = await load();
  return [first, second];
}

describe('Comments part contexts', () => {
  it.each([
    ['CommentPartContext', () => import('./CommentPartContext')],
    ['CommentThreadContext', () => import('./CommentThreadContext')],
    ['CommentListContext', () => import('./commentSurface')],
    ['ComposerContext', () => import('./useCommentComposer')],
    ['PickerInsertContext', () => import('./useCommentComposer')],
  ] as const)(
    'gives a second copy of %s the same context',
    async (name, load) => {
      const [first, second] = await twoCopies(load);
      const key = name as keyof typeof first;
      expect(first[key]).toBeDefined();
      expect(second[key]).toBe(first[key]);
    },
  );

  it('gives a second copy of the scope the same provider', async () => {
    const [first, second] = await twoCopies(() => import('./CommentsScope'));
    expect(second.CommentsContextProvider).toBe(first.CommentsContextProvider);
  });
});
