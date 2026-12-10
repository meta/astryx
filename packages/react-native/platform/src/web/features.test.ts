// Copyright (c) Meta Platforms, Inc. and affiliates.

// The web view's feature report: features follow AstryxWebViewInfo's revision; no module, nothing claimed.
import {webViewSupports} from './features';
import type {Spec} from '../specs/web/NativeAstryxWebViewInfo';

const info = (version: number) =>
  ({getConstants: () => ({version})}) as unknown as Spec;

it('session and hardening from revision 2, userAgent from 3; nothing without the module', () => {
  expect(webViewSupports(null, 'session')).toBe(false);
  expect(webViewSupports(undefined, 'hardening')).toBe(false);
  expect(webViewSupports(info(2), 'session')).toBe(true);
  expect(webViewSupports(info(2), 'hardening')).toBe(true);
  expect(webViewSupports(info(2), 'userAgent')).toBe(false);
  expect(webViewSupports(info(3), 'userAgent')).toBe(true);
  expect(webViewSupports(info(2), 'externalNavigation')).toBe(false);
  expect(webViewSupports(info(3), 'externalNavigation')).toBe(true);
  expect(webViewSupports(info(3), 'nonsense' as never)).toBe(false);
  // Revision 5: preventsCapture, Android only (iOS accepts the prop and ignores it: never claimed there).
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    Platform.OS = 'android';
    expect(webViewSupports(info(4), 'preventsCapture')).toBe(false);
    expect(webViewSupports(info(5), 'preventsCapture')).toBe(true);
    expect(webViewSupports(info(5), 'clientIdentity')).toBe(false); // a project's view presents none on Android
    expect(webViewSupports(info(5), 'appIdentity')).toBe(false);
    expect(webViewSupports(info(6), 'appIdentity')).toBe(true);
    Platform.OS = 'ios';
    expect(webViewSupports(info(5), 'preventsCapture')).toBe(false);
    expect(webViewSupports(info(3), 'clientIdentity')).toBe(false);
    expect(webViewSupports(info(4), 'clientIdentity')).toBe(true);
    // The app runtime's pinned-origin identity, both platforms (Android included).
    expect(webViewSupports(info(5), 'appIdentity')).toBe(false);
    expect(webViewSupports(info(6), 'appIdentity')).toBe(true);
  } finally {
    Platform.OS = os;
  }
});

it('revision 7: pageStorage on both platforms', () => {
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    for (const platform of ['android', 'ios'] as const) {
      Platform.OS = platform;
      expect(webViewSupports(info(6), 'pageStorage')).toBe(false);
      expect(webViewSupports(info(7), 'pageStorage')).toBe(true);
    }
  } finally {
    Platform.OS = os;
  }
});

it('revision 4: session handle, external schemes, grantsOrigin and channel isolation', () => {
  for (const feature of [
    'sessionHandle',
    'externalSchemes',
    'grantsOrigin',
    'channelIsolation',
  ] as const) {
    expect(webViewSupports(info(3), feature)).toBe(false);
    expect(webViewSupports(info(4), feature)).toBe(true);
  }
});

it("channelIsolation is also the binary's own word: the module's constant false (Android's bridge fallback) means not claimed; true or absent keeps the revision rule", () => {
  const withConstant = (version: number, channelIsolation: unknown) =>
    ({getConstants: () => ({version, channelIsolation})}) as unknown as Spec;
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    for (const platform of ['android', 'ios'] as const) {
      Platform.OS = platform;
      expect(webViewSupports(withConstant(6, false), 'channelIsolation')).toBe(
        false,
      );
      expect(webViewSupports(withConstant(6, true), 'channelIsolation')).toBe(
        true,
      );
      expect(
        webViewSupports(withConstant(6, undefined), 'channelIsolation'),
      ).toBe(true);
      expect(webViewSupports(withConstant(6, 'no'), 'channelIsolation')).toBe(
        true,
      ); // not a boolean: as absent
      expect(webViewSupports(withConstant(3, true), 'channelIsolation')).toBe(
        false,
      ); // the constant never claims below revision 4
      // The constant speaks for the channel only.
      expect(webViewSupports(withConstant(6, false), 'sessionHandle')).toBe(
        true,
      );
      expect(webViewSupports(withConstant(6, false), 'grantsOrigin')).toBe(
        true,
      );
    }
    const throwing = {
      getConstants: () => {
        throw new Error('no constants');
      },
    } as unknown as Spec;
    expect(webViewSupports(throwing, 'channelIsolation')).toBe(false);
  } finally {
    Platform.OS = os;
  }
});

it('revision 8: bundledOrigin on iOS by the revision; on Android only with AstryxWebBundles at version 2 or later (the binary that serves bundles)', () => {
  const {Platform} = require('react-native');
  const os = Platform.OS;
  const bundles = (version: number) => ({getConstants: () => ({version})});
  try {
    Platform.OS = 'ios';
    expect(webViewSupports(info(7), 'bundledOrigin')).toBe(false);
    expect(webViewSupports(info(8), 'bundledOrigin')).toBe(true);
    expect(webViewSupports(info(8), 'bundledOrigin', bundles(1))).toBe(true); // iOS: the revision decides
    Platform.OS = 'android';
    expect(webViewSupports(info(8), 'bundledOrigin')).toBe(false); // no bundles module: an older Android binary
    expect(webViewSupports(info(9), 'bundledOrigin', bundles(1))).toBe(false); // a binary that registers but does not serve
    expect(webViewSupports(info(8), 'bundledOrigin', bundles(2))).toBe(true);
    expect(webViewSupports(info(9), 'bundledOrigin', bundles(3))).toBe(true);
    expect(webViewSupports(info(7), 'bundledOrigin', bundles(2))).toBe(false); // the web view revision still gates
  } finally {
    Platform.OS = os;
  }
});

it("revision 9: pageProfile on both platforms, and the binary's own word: the module's pageProfile constant false (Android without MULTI_PROFILE, iOS before 17) means not claimed", () => {
  const withConstant = (version: number, pageProfile: unknown) =>
    ({getConstants: () => ({version, pageProfile})}) as unknown as Spec;
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    for (const platform of ['android', 'ios'] as const) {
      Platform.OS = platform;
      expect(webViewSupports(info(8), 'pageProfile')).toBe(false);
      expect(webViewSupports(info(9), 'pageProfile')).toBe(true);
      expect(webViewSupports(withConstant(9, false), 'pageProfile')).toBe(
        false,
      );
      expect(webViewSupports(withConstant(9, true), 'pageProfile')).toBe(true);
      expect(webViewSupports(withConstant(9, 'no'), 'pageProfile')).toBe(true); // not a boolean: as absent
      expect(webViewSupports(withConstant(8, true), 'pageProfile')).toBe(false); // the constant never claims below revision 9
      // The constant speaks for the page store only.
      expect(webViewSupports(withConstant(9, false), 'pageStorage')).toBe(true);
      expect(webViewSupports(withConstant(9, false), 'session')).toBe(true);
    }
  } finally {
    Platform.OS = os;
  }
});

it('revision 12: warmBundle on iOS only (Android reports 11 and ignores `warm`)', () => {
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    Platform.OS = 'ios';
    expect(webViewSupports(info(11), 'warmBundle')).toBe(false);
    expect(webViewSupports(info(12), 'warmBundle')).toBe(true);
    expect(webViewSupports(null, 'warmBundle')).toBe(false);
    Platform.OS = 'android';
    expect(webViewSupports(info(12), 'warmBundle')).toBe(false);
  } finally {
    Platform.OS = os;
  }
});

it('revision 11: messageOrigin on both platforms (the message event says who sent it, from the engine)', () => {
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    for (const platform of ['android', 'ios'] as const) {
      Platform.OS = platform;
      expect(webViewSupports(info(10), 'messageOrigin')).toBe(false);
      expect(webViewSupports(info(11), 'messageOrigin')).toBe(true);
      expect(webViewSupports(null, 'messageOrigin')).toBe(false);
    }
  } finally {
    Platform.OS = os;
  }
});

it('revision 13: contentProcessEnd on both platforms (onContentProcessEnded, reloadsOnContentProcessEnd)', () => {
  const {Platform} = require('react-native');
  const os = Platform.OS;
  try {
    for (const platform of ['ios', 'android']) {
      Platform.OS = platform;
      expect(webViewSupports(info(12), 'contentProcessEnd')).toBe(false);
      expect(webViewSupports(info(13), 'contentProcessEnd')).toBe(true);
      expect(webViewSupports(null, 'contentProcessEnd')).toBe(false);
    }
    // Android at 13 still claims neither iOS-only feature.
    Platform.OS = 'android';
    expect(webViewSupports(info(13), 'linkMenu')).toBe(false);
    expect(webViewSupports(info(13), 'warmBundle')).toBe(false);
  } finally {
    Platform.OS = os;
  }
});
