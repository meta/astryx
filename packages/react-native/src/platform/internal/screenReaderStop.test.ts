// Copyright (c) Meta Platforms, Inc. and affiliates.

import {Platform} from 'react-native';
import {screenReaderOnlyStop} from './screenReaderStop';

describe('screenReaderOnlyStop', () => {
  it('iOS: VoiceOver element through `accessible`, nothing Android-only', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'ios');
    try {
      expect(screenReaderOnlyStop(true)).toEqual({accessible: true});
      expect(screenReaderOnlyStop(false)).toEqual({accessible: false});
    } finally {
      os.restore();
    }
  });

  it('Android: never focusable (an `accessible` view is a keyboard stop there); TalkBack stops through `screenReaderFocusable`', () => {
    const os = jest.replaceProperty(Platform, 'OS', 'android');
    try {
      expect(screenReaderOnlyStop(true)).toEqual({
        accessible: false,
        screenReaderFocusable: true,
      });
      expect(screenReaderOnlyStop(false)).toEqual({
        accessible: false,
        screenReaderFocusable: false,
      });
    } finally {
      os.restore();
    }
  });
});
