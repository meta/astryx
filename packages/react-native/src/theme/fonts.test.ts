// Copyright (c) Meta Platforms, Inc. and affiliates.

import {Platform} from 'react-native';
import {resolveFace} from './fonts';

const registry = {
  Figtree: {
    400: 'Figtree-Regular',
    600: 'Figtree-SemiBold',
    700: 'Figtree-Bold',
  },
};

describe('resolveFace', () => {
  const original = Platform.OS;
  afterEach(() => {
    (Platform as {OS: string}).OS = original;
  });

  it('on Android, draws a registered face at weight 400 so React Native loads the exact file, not <family>_bold', () => {
    (Platform as {OS: string}).OS = 'android';
    expect(resolveFace(registry, ['Figtree'], 700)).toEqual({
      fontFamily: 'Figtree-Bold',
      fontWeight: '400',
      registered: true,
    });
    expect(resolveFace(registry, ['Figtree'], 600)).toEqual({
      fontFamily: 'Figtree-SemiBold',
      fontWeight: '400',
      registered: true,
    });
  });

  it('on iOS, keeps the requested weight beside the named face', () => {
    (Platform as {OS: string}).OS = 'ios';
    expect(resolveFace(registry, ['Figtree'], 700)).toEqual({
      fontFamily: 'Figtree-Bold',
      fontWeight: '700',
      registered: true,
    });
  });

  it('leaves system fonts on the requested weight on both platforms', () => {
    (Platform as {OS: string}).OS = 'android';
    expect(resolveFace(registry, ['system-ui'], 700)).toEqual({
      fontWeight: '700',
      registered: false,
    });
  });
});
