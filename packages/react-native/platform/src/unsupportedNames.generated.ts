// Copyright (c) Meta Platforms, Inc. and affiliates.

// The props and options this package does not take, by the public type an app passes them in, with what to use
// instead (null: nothing to pass instead), and the values a member does not take. Read by unsupportedNames.ts.
// scripts/unsupported-names.json lists every name; scripts/unsupported-names.test.mjs checks that these tables
// carry exactly the names it marks as reported.

export const UNSUPPORTED_MEMBERS: Readonly<
  Record<string, Readonly<Record<string, string | null>>>
> = {
  AstryxAppRootProps: {
    native:
      'Wrap the tree in that component yourself (as a child of the root); the native hosts render by default (`nativeHosts`).',
  },
  AstryxCapabilitiesProviderProps: {
    capabilities: 'Use `isPlatformEnabled={false}` to turn the platform off.',
    haptics: 'Use `isHapticsEnabled`.',
  },
  BottomSheetCoreProps: {
    hasCloseButton: "Use `closeButton` (`'hidden'` draws no Close button).",
  },
  CalendarCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  CameraViewProps: {
    torch: 'Use `isTorchOn`.',
  },
  CarouselCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  DragOwnerOptions: {
    isBackSwipeAllowed: "Use `backGesture: 'always'`.",
  },
  FilePickerRequest: {
    extensions: "Use `accept` (`['.heic']`).",
    mimeTypes: "Use `accept` (`['image/*']`).",
  },
  GestureOwnerViewProps: {
    unstable_gestureOwnerStrategy:
      'Leave it out: the native view always makes the pop recognizers wait through its delegate.',
  },
  ItemCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  MaterialViewProps: {
    appearance: 'Use `colorScheme`.',
  },
  MeasureOptions: {
    skipUnfocusedScreens: 'Use `skipHidden`.',
  },
  MediaPlayerOptions: {
    background: 'Use `allowsBackground`.',
    nowPlaying: 'Use `showsNowPlaying`.',
    skipInterval: 'Use `skipIntervalSeconds`.',
    video: 'Use `hasVideo`.',
  },
  NativeDragSnapProps: {
    handleRef: 'Use `ref`.',
  },
  NativeGestureOwnerProviderProps: {
    strategy:
      'Leave it out: the native view always makes the pop recognizers wait through its delegate.',
  },
  NativeHostsProviderProps: {
    actionSheet: 'Use `actionSheetHost`.',
    capabilities: 'Use `isPlatformEnabled={false}` to turn the platform off.',
    haptics: 'Use `isHapticsEnabled`.',
    systemMenu: 'Use `systemMenuHost`.',
  },
  NativeSwipeRowProps: {
    handleRef: 'Use `ref`.',
  },
  NativeTextFieldProps: {
    handleRef: 'Use `ref`.',
  },
  NativeTextInputProps: {
    handleRef: 'Use `ref`.',
  },
  NativeVideoViewProps: {
    handleRef: 'Use `ref`.',
  },
  NativeWebViewProps: {
    handleRef: 'Use `ref`.',
  },
  NativeZoomPagerProps: {
    handleRef: 'Use `ref`.',
  },
  PdfViewProps: {
    initialPage: 'Use `initialPageIndex` (0-based).',
  },
  PlatformMocks: {
    native:
      'Use the module keys (`haptics`, `clipboard`, `datePicker`, `webViewInfo`) and `views`.',
  },
  ResizeHandleCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  SafeAreaProviderProps: {
    initialSafeAreaInsets: 'Use `initialMetrics`.',
  },
  SheetOptions: {
    covered: 'Use `isCovered`.',
    grabber: 'Use `hasGrabber`.',
    retained: 'Use `isRetained`.',
    scrollExpands: 'Use `expandsOnScroll`.',
  },
  SliderCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  SymbolViewProps: {
    isMirrored: 'Use `mirrored`.',
  },
  SystemMenuAction: {
    destructive: 'Use `isDestructive`.',
    disabled: 'Use `isDisabled`.',
  },
  SystemMenuGroup: {
    disabled: 'Use `isDisabled`.',
  },
  ToastCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  TokenGroupCoreProps: {
    isBackSwipeAllowed:
      "Use `backGesture` (`'always'` gives its horizontal drags to the back gestures).",
  },
  WebSessionOptions: {
    cookies:
      'Create a session with `AstryxWebSessions.create({cookies})` and pass `{sessionId}`.',
  },
};

export const UNSUPPORTED_VALUES: Readonly<
  Record<string, Readonly<Record<string, readonly string[]>>>
> = {
  AppHeaderCoreProps: {
    variant: ['inline', 'large'],
  },
};
