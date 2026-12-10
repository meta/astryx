// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's `/testing` mirrors this package's sign-in, web view feature-report, web sessions and web data module specs by
 * hand (core cannot import a capability package); both ways here, so the mirrors cannot drift from
 * `specs/NativeAstryxAuthSession.ts`, `specs/NativeAstryxWebViewInfo.ts`, `specs/NativeAstryxWebSessions.ts` and
 * `specs/NativeAstryxWebData.ts`.
 */
import type {
  AuthSessionModuleSpec,
  WebDataModuleSpec,
  WebSessionsModuleSpec,
  WebViewInfoModuleSpec,
} from '../testing/index';
import type {Spec as AuthSessionSpec} from '../specs/web/NativeAstryxAuthSession';
import type {Spec as WebDataSpec} from '../specs/web/NativeAstryxWebData';
import type {Spec as WebSessionsSpec} from '../specs/web/NativeAstryxWebSessions';
import type {Spec as WebViewInfoSpec} from '../specs/web/NativeAstryxWebViewInfo';

const authSpecAsMirror: AuthSessionModuleSpec = {} as AuthSessionSpec;
const authMirrorAsSpec: AuthSessionSpec = {} as AuthSessionModuleSpec;
const infoSpecAsMirror: WebViewInfoModuleSpec = {} as WebViewInfoSpec;
const infoMirrorAsSpec: WebViewInfoSpec = {} as WebViewInfoModuleSpec;
const sessionsSpecAsMirror: WebSessionsModuleSpec = {} as WebSessionsSpec;
const sessionsMirrorAsSpec: WebSessionsSpec = {} as WebSessionsModuleSpec;
const dataSpecAsMirror: WebDataModuleSpec = {} as WebDataSpec;
const dataMirrorAsSpec: WebDataSpec = {} as WebDataModuleSpec;

test("core's AuthSessionModuleSpec, WebViewInfoModuleSpec, WebSessionsModuleSpec and WebDataModuleSpec are this package's specs, both ways (a type-level check)", () => {
  expect([
    authSpecAsMirror,
    authMirrorAsSpec,
    infoSpecAsMirror,
    infoMirrorAsSpec,
    sessionsSpecAsMirror,
    sessionsMirrorAsSpec,
    dataSpecAsMirror,
    dataMirrorAsSpec,
  ]).toHaveLength(8);
});
