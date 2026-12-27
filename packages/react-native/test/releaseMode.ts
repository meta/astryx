// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The `router-release` Jest project's setup (jest.router-release.cjs): React.StrictMode renders its children as a plain
 * fragment, so effects run once and renders happen once, as in a release build. `__ASTRYX_RELEASE_MODE__` is set for a
 * suite that ever needs to count StrictMode's extra pass (none does today).
 */
jest.mock('react', () => {
  const actual = jest.requireActual<typeof import('react')>('react');
  return {...actual, StrictMode: actual.Fragment};
});
(globalThis as {__ASTRYX_RELEASE_MODE__?: boolean}).__ASTRYX_RELEASE_MODE__ =
  true;
