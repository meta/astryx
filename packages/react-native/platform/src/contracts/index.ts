// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Every contract suite by entry (contracts/types.ts): what a runner iterates — the Jest runner (`contracts.test.ts`)
 * against the doubles, the doc app's runner against the device's modules.
 */
import {describeContract as describeCameraContract} from './camera.contract';
import {describeContract as describeControlsContract} from './controls.contract';
import {describeContract as describeCoreContract} from './core.contract';
import {describeContract as describeMediaContract} from './media.contract';
import {describeContract as describeMicrophoneContract} from './microphone.contract';
import {describeContract as describeNavigationContract} from './navigation.contract';
import {describeContract as describeNetworkContract} from './network.contract';
import {describeContract as describePdfContract} from './pdf.contract';
import {describeContract as describePhotosContract} from './photos.contract';
import {describeContract as describeStorageContract} from './storage.contract';
import {describeContract as describeUpdatesContract} from './updates.contract';
import {describeContract as describeWebContract} from './web.contract';
import type {ContractSuite} from './types';
import type {
  CameraCapabilityModule,
  ControlsCapabilityModule,
  CoreCapabilityModule,
  MediaCapabilityModule,
  MicrophoneCapabilityModule,
  NetworkCapabilityModule,
  PdfCapabilityModule,
  PhotosCapabilityModule,
  StorageCapabilityModule,
  UpdatesCapabilityModule,
  WebCapabilityModule,
} from '../capabilities';
import type {NavigationHostsApi} from '../navigation/types';

export {
  describeCameraContract,
  describeControlsContract,
  describeCoreContract,
  describeMediaContract,
  describeMicrophoneContract,
  describeNavigationContract,
  describeNetworkContract,
  describePdfContract,
  describePhotosContract,
  describeStorageContract,
  describeUpdatesContract,
  describeWebContract,
};

/** Each entry's `api` (what its suite takes): the entry's public objects by export name. */
export interface ContractApis {
  readonly core: CoreCapabilityModule;
  readonly storage: StorageCapabilityModule;
  readonly network: NetworkCapabilityModule;
  readonly updates: UpdatesCapabilityModule;
  readonly camera: CameraCapabilityModule;
  readonly media: MediaCapabilityModule;
  readonly microphone: MicrophoneCapabilityModule;
  readonly web: WebCapabilityModule;
  readonly pdf: PdfCapabilityModule;
  readonly photos: PhotosCapabilityModule;
  readonly controls: ControlsCapabilityModule;
  readonly navigation: NavigationHostsApi;
}

/** The entries with a contract suite: the capability subpaths, `core` (the root's capability objects), `storage`, `network`, `updates` and the navigation hosts. */
export type ContractName = keyof ContractApis;

/** Each entry's suite, for a runner to iterate (`CONTRACTS.storage(storage, harness)`). */
export const CONTRACTS: {
  readonly [N in ContractName]: ContractSuite<ContractApis[N]>;
} = {
  core: describeCoreContract,
  storage: describeStorageContract,
  network: describeNetworkContract,
  updates: describeUpdatesContract,
  camera: describeCameraContract,
  media: describeMediaContract,
  microphone: describeMicrophoneContract,
  web: describeWebContract,
  pdf: describePdfContract,
  photos: describePhotosContract,
  controls: describeControlsContract,
  navigation: describeNavigationContract,
};
