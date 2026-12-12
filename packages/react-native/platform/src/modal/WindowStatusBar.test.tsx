// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {Platform} from 'react-native';
import renderer, {act} from 'react-test-renderer';
import {WindowStatusBar, windowStatusBarProps} from './WindowStatusBar';
import {setViewRegisteredForTesting} from '../platform';

describe('WindowStatusBar', () => {
  const original = Platform.OS;
  afterEach(() => {
    setViewRegisteredForTesting('AstryxWindowStatusBar', undefined);
    Object.defineProperty(Platform, 'OS', {
      value: original,
      configurable: true,
    });
  });

  it("maps a route's statusBarStyle / statusBarHidden to the native props (undefined = auto)", () => {
    expect(windowStatusBarProps('light', undefined)).toEqual({
      barStyle: 'light',
      barVisibility: 'auto',
    });
    expect(windowStatusBarProps(undefined, true)).toEqual({
      barStyle: 'auto',
      barVisibility: 'hidden',
    });
    expect(windowStatusBarProps('dark', false)).toEqual({
      barStyle: 'dark',
      barVisibility: 'shown',
    });
  });

  function render(
    os: 'ios' | 'android',
    registered: boolean,
    props: React.ComponentProps<typeof WindowStatusBar>,
  ) {
    Object.defineProperty(Platform, 'OS', {value: os, configurable: true});
    setViewRegisteredForTesting('AstryxWindowStatusBar', registered);
    let tree!: renderer.ReactTestRenderer;
    act(() => {
      tree = renderer.create(<WindowStatusBar {...props} />);
    });
    // The native view by its props (the platform project's codegen mock may not render it under its string name).
    const found = tree.root.findAll(node => node.props.barStyle !== undefined, {
      deep: false,
    });
    act(() => tree.unmount());
    return found;
  }

  // The Android render with the view registered is covered end to end through the router (src/navigation/hosts.test.tsx,
  // "the route's own status bar on its window").
  it('renders nothing without an ask, on iOS, or on a binary without the view', () => {
    expect(render('android', true, {})).toHaveLength(0);
    expect(render('ios', true, {style: 'light'})).toHaveLength(0);
    expect(render('android', false, {style: 'light'})).toHaveLength(0);
  });
});
