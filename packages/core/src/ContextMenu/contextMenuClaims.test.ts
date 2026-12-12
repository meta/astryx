// Copyright (c) Meta Platforms, Inc. and affiliates.

import {describe, expect, it} from 'vitest';
import {
  contextMenuClaims,
  hasInnerContextMenuTrigger,
} from './contextMenuClaims';

describe('hasInnerContextMenuTrigger', () => {
  it('walks the flat tree, so a trigger around a slot holds the content slotted into it', () => {
    const outer = document.createElement('div');
    const host = document.createElement('div');
    const slotted = document.createElement('span');
    host.append(slotted);
    outer.append(host);
    document.body.append(outer);
    const trigger = document.createElement('div');
    trigger.append(document.createElement('slot'));
    host.attachShadow({mode: 'open'}).append(trigger);
    contextMenuClaims.add(trigger);
    try {
      expect(hasInnerContextMenuTrigger(slotted, outer)).toBe(true);
    } finally {
      contextMenuClaims.delete(trigger);
      outer.remove();
    }
  });
});
