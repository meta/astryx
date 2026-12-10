// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * The safe-area module's app-facing names: react-native-safe-area-context's API over the platform's own
 * native provider and view. Everything here is typed with React and React Native types only, so the library can
 * re-export this file unchanged as the app-facing entry; the platform root re-exports it for the
 * library. The platform object (`AstryxSafeArea`) and the probes are exported beside it, from the root only.
 */
export {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
  SafeAreaProvider,
  useSafeAreaFrame,
  useSafeAreaInsets,
} from './SafeAreaProvider';
export {SafeAreaView} from './SafeAreaView';
export {initialWindowMetrics} from './safeArea';
export type {
  Edge,
  EdgeInsets,
  EdgeMode,
  Edges,
  Metrics,
  Rect,
  SafeAreaProviderProps,
  SafeAreaViewProps,
} from './types';
