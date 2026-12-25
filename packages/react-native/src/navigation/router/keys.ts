// Copyright (c) Meta Platforms, Inc. and affiliates.
/**
 * Route and navigator keys: `<name>-<session><counter>`. The session part is random per JavaScript runtime, so keys
 * minted after a restore never collide with restored ones; the counter keeps them unique within the runtime.
 */
const SESSION = Math.floor(Math.random() * 36 ** 4)
  .toString(36)
  .padStart(4, '0');
let counter = 0;

export function createKey(prefix: string): string {
  counter += 1;
  return `${prefix}-${SESSION}${counter.toString(36)}`;
}

// Route keys are unique within a session (a session prefix plus a counter), but state restored twice (two roots from
// the same saved state) repeats them; module-global maps keyed by route key (the chrome scroll registry)
// would then be shared by both roots.
