// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Core's `/testing` mirrors this package's recorder spec by hand (core cannot import a capability package); both ways
 * here, so the mirror cannot drift from `specs/microphone/NativeAstryxAudioRecorder.ts`.
 */
import type {AudioRecorderModuleSpec} from '../testing/index';
import type {Spec} from '../specs/microphone/NativeAstryxAudioRecorder';

type Methods<T> = Omit<T, 'onLevel' | 'onState'>;
const specAsMirror: Methods<AudioRecorderModuleSpec> = {} as Methods<Spec>;
const mirrorAsSpec: Methods<Spec> = {} as Methods<AudioRecorderModuleSpec>;

test("core's AudioRecorderModuleSpec is this package's spec, both ways (a type-level check)", () => {
  expect([specAsMirror, mirrorAsSpec]).toHaveLength(2);
});
