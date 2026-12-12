// Copyright (c) Meta Platforms, Inc. and affiliates.

import React from 'react';
import {defineExamples} from '../examples/defineExamples';
import {seed} from '../examples/seed';
import {LayerSample} from './internal/LayerSample';
import {LayerProvider, type LayerProviderProps} from './LayerProvider';
import {LAYER_PROVIDER_CONTRACT} from './LayerProvider.contract';

// Each example owns its LayerProvider (the example harness of A §5.4), so its layers and tooltip stay inside
// the preview. In an app it is mounted once around everything.
export const examples = defineExamples<LayerProviderProps>({
  name: 'LayerProvider',
  status: 'platform-differences',
  gaps: [
    {
      kind: 'platform',
      text: 'Nested providers: core passes a nested LayerProvider through to the outer one; here each provider hosts its own layers and tooltip (the nearest wins), which the doc site relies on to keep example layers inside their preview.',
    },
  ],
  platforms: ['ios', 'android'],
  examples: [
    {
      id: 'default',
      title: 'Hosts the tooltip every control shows on a long press',
      props: seed<LayerProviderProps>('LayerProvider', LAYER_PROVIDER_CONTRACT),
      source: [
        '// LayerSample is the doc site’s demo (a control whose long press shows the provider’s tooltip, and a toggle that presents a layer through the library’s layer hook), not a library component.',
        '<LayerProvider><LayerSample /></LayerProvider>',
      ].join('\n'),
      render: props => (
        <LayerProvider {...props}>
          <LayerSample />
        </LayerProvider>
      ),
    },
    {
      id: 'presented-layer',
      title: 'A layer presented above the app',
      props: {},
      source: [
        '// LayerSample is the doc site’s demo (a control whose long press shows the provider’s tooltip, and a toggle that presents a layer through the library’s layer hook), not a library component.',
        '<LayerProvider>',
        '  <LayerSample presentOnMount />',
        '</LayerProvider>',
      ].join('\n'),
      render: props => (
        <LayerProvider {...props}>
          <LayerSample presentOnMount />
        </LayerProvider>
      ),
    },
  ],
  stories: [
    {
      id: 'toast-top-start',
      label: 'Toasts at the top start',
      props: {toast: {position: 'topStart'}},
    },
    {
      id: 'toast-bottom-centre',
      label: 'Toasts centred at the bottom',
      props: {toast: {position: 'bottom'}},
    },
    {
      id: 'toast-one-visible',
      label: 'One toast at a time',
      props: {toast: {maxVisible: 1}},
    },
    {
      id: 'toast-all-visible',
      label: 'Every toast visible',
      props: {toast: {maxVisible: 0}},
    },
    {
      id: 'toast-inset',
      label: 'Toasts inset above a bar',
      props: {toast: {position: 'bottomStart', inset: {bottom: 56}}},
    },
    {
      id: 'nested',
      label: 'Nested providers (the nearest hosts)',
      render: props => (
        <LayerProvider {...props}>
          <LayerProvider>
            <LayerSample />
          </LayerProvider>
        </LayerProvider>
      ),
    },
    {
      id: 'nested-presented',
      label: 'Nested providers, layer presented',
      render: props => (
        <LayerProvider {...props}>
          <LayerProvider>
            <LayerSample presentOnMount />
          </LayerProvider>
        </LayerProvider>
      ),
    },
    {
      id: 'two-samples',
      label: 'Two controls sharing one provider',
      render: props => (
        <LayerProvider {...props}>
          <LayerSample />
          <LayerSample />
        </LayerProvider>
      ),
    },
  ],
});
