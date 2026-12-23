// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's `/testing` mirrors this package's web view feature-report, web sessions and web data module specs by
 * hand (core cannot import a capability package); both ways here, so the mirrors cannot drift from
 * `specs/NativeAstryxWebViewInfo.ts`, `specs/NativeAstryxWebSessions.ts` and
 * `specs/NativeAstryxWebData.ts`.
 */
import type {
  WebDataModuleSpec,
  WebSessionsModuleSpec,
  WebViewInfoModuleSpec,
} from '../testing/index';
import type {Spec as WebDataSpec} from '../specs/web/NativeAstryxWebData';
import type {Spec as WebSessionsSpec} from '../specs/web/NativeAstryxWebSessions';
import type {Spec as WebViewInfoSpec} from '../specs/web/NativeAstryxWebViewInfo';

const infoSpecAsMirror: WebViewInfoModuleSpec = {} as WebViewInfoSpec;
const infoMirrorAsSpec: WebViewInfoSpec = {} as WebViewInfoModuleSpec;
const sessionsSpecAsMirror: WebSessionsModuleSpec = {} as WebSessionsSpec;
const sessionsMirrorAsSpec: WebSessionsSpec = {} as WebSessionsModuleSpec;
const dataSpecAsMirror: WebDataModuleSpec = {} as WebDataSpec;
const dataMirrorAsSpec: WebDataSpec = {} as WebDataModuleSpec;

test("core's WebViewInfoModuleSpec, WebSessionsModuleSpec and WebDataModuleSpec are this package's specs, both ways (a type-level check)", () => {
  expect([
    infoSpecAsMirror,
    infoMirrorAsSpec,
    sessionsSpecAsMirror,
    sessionsMirrorAsSpec,
    dataSpecAsMirror,
    dataMirrorAsSpec,
  ]).toHaveLength(6);
});
