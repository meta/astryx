// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Android Button md, for a theme that sets no Button md height of its own (`size.buttonMd`): Material 3's 40 dp common
 * button, so two
 * md buttons stacked 8 dp apart (the embedder's confirm Open and Cancel) pad to the 48 dp touch floor by 4 dp each side and
 * their touch targets tile the 8 dp gap exactly: no overlap, a touch in the gap goes to the nearer one. At 32 dp
 * each would pad 8 dp and they would overlap by 8.
 */
import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import type {ReactTestRenderer} from 'react-test-renderer';
import {themedElement} from '../../test/render';
import {findByTestID, isHost} from '../../test/tree';
import {InputGroup} from '../InputGroup/InputGroup';
import {TextInput} from '../TextInput/TextInput';
import {Button} from './Button';
import {ANDROID_MD_BUTTON_HEIGHT} from './Button.styles';
import {hitSlopFor} from '../platform/hitTarget';

const ANDROID_FLOOR = 48;

/** The md Button's drawn height (its minHeight) on `os` in `theme`. */
function heightOf(
  os: 'ios' | 'android',
  theme: 'stone' | 'neutral' = 'stone',
): number | undefined {
  const original = Platform.OS;
  Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
  try {
    let t: ReactTestRenderer | undefined;
    act(() => {
      t = renderer.create(
        themedElement(<Button id="b" label="Go" onClick={() => undefined} />, {
          theme,
        }),
      );
    });
    const host = findByTestID(t!.root, 'b');
    const node = isHost(host) ? host : host.findAll(n => isHost(n))[0]!;
    const style = Object.assign(
      {},
      ...[node.props.style].flat(Infinity).filter(Boolean),
    ) as {minHeight?: number};
    act(() => t!.unmount());
    return style.minHeight;
  } finally {
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  }
}

describe('Android Button md', () => {
  it("is 40 dp (Material 3) when the theme sets no Button md, Neutral included; iOS keeps its token (under 40); Neutral's iOS md is 34.333", () => {
    expect(heightOf('android')).toBe(ANDROID_MD_BUTTON_HEIGHT);
    expect(heightOf('ios')).toBeLessThan(ANDROID_MD_BUTTON_HEIGHT);
    expect(heightOf('android', 'neutral')).toBe(ANDROID_MD_BUTTON_HEIGHT);
    expect(heightOf('ios', 'neutral')).toBe(34.33);
  });

  it("two md buttons 8 dp apart: each pads 4 dp toward the other, so their touch targets meet at the gap's middle (no overlap), in Stone and Neutral; at 32 dp they overlapped by 8", () => {
    const gap = 8;
    const padded = (height: number) =>
      hitSlopFor(200, height, ANDROID_FLOOR) as {top: number; bottom: number};
    for (const theme of ['stone', 'neutral'] as const) {
      const now = padded(heightOf('android', theme)!);
      expect([theme, now.bottom + now.top <= gap, now.bottom]).toEqual([
        theme,
        true,
        4,
      ]);
    }
    const before = padded(32);
    expect(before.bottom + before.top - gap).toBe(8);
  });
});

describe('Button md in a connected group', () => {
  it("an InputGroup's md Button is as tall as its field on iOS and Android (Neutral), not size.buttonMd", () => {
    const original = Platform.OS;
    const heights = (os: 'ios' | 'android', theme: 'stone' | 'neutral') => {
      Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
      let t: ReactTestRenderer | undefined;
      act(() => {
        t = renderer.create(
          themedElement(
            <InputGroup id="group" label="Search">
              <TextInput label="Query" value="" onChange={() => undefined} />
              <Button id="go" label="Go" onClick={() => undefined} />
            </InputGroup>,
            {theme},
          ),
        );
      });
      const minHeightOf = (id: string) => {
        const host = findByTestID(t!.root, id);
        const node = isHost(host) ? host : host.findAll(n => isHost(n))[0]!;
        return (
          Object.assign(
            {},
            ...[node.props.style].flat(Infinity).filter(Boolean),
          ) as {minHeight?: number}
        ).minHeight;
      };
      const result = {field: minHeightOf('group'), button: minHeightOf('go')};
      act(() => t!.unmount());
      return result;
    };
    try {
      for (const os of ['ios', 'android'] as const) {
        const neutral = heights(os, 'neutral');
        expect(neutral.field).toBe(36);
        expect(neutral.button).toBe(neutral.field);
        const stone = heights(os, 'stone');
        expect(stone.button).toBe(stone.field);
      }
    } finally {
      Object.defineProperty(Platform, 'OS', {
        value: original,
        configurable: true,
      });
    }
  });
});
