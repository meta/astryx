# Copyright (c) Meta Platforms, Inc. and affiliates.

require 'json'

# The library's package.json (one package; this pod is its native platform, the sources under platform/).
package = JSON.parse(File.read(File.join(__dir__, 'package.json')))
# The capabilities, from declarations/<capability>.json (one source; adding a capability is a declarations entry and its
# folders): name, iOS frameworks.
# A declaration with `status: "reserved"` (a name held for a later release, no sources) gets no subspec.
capability_declarations = Dir.glob(File.join(__dir__, 'platform', 'declarations', '*.json')).sort.map { |file| JSON.parse(File.read(file)) }.select { |decl| decl['capability'] && decl['capability'] != 'core' && decl['status'] != 'reserved' }

# Source-only pod linked by React Native autolinking from the app's node_modules (CocoaPods). Package.swift beside it is
# the same native platform for React Native's Swift Package Manager integration (one target per subspec, additive to
# this pod for 0.1.x; the platform capability check holds the two to the same source sets).
Pod::Spec.new do |s|
  s.name         = 'AstryxPlatform'
  s.version      = package['version']
  s.summary      = 'The native platform layer of @astryxdesign/react-native: core (gesture owner and root, system menu, UIKit presentation host, action sheet, haptics, clipboard, file picker, symbols, material, storage, secure storage, files, network, client identities) AstryxPlatformRegistry, the seam the opt-in capabilities meet through, and the capability subspecs (Camera, Controls, Media, Navigation, Pdf, Photos, Preview, Web).'
  s.license      = package['license']
  s.authors      = 'Meta Platforms, Inc. and affiliates'
  s.homepage     = 'packages/react-native/platform/README.md' # neutral until a public home exists (the platform capability check holds it)
  s.platforms    = { :ios => min_ios_version_supported }
  s.source       = { :path => '.' }
  # Swift: the file picker's presenter (ios/filePicker/AstryxFilePickerPresenter.swift: PHPicker, UTType) in Core and
  # the date picker's UIKit half (ios/controls/AstryxDatePickerView.swift) in Controls, written in Swift by choice.
  # Every header stays private, so the Swift half's module (umbrella header) carries no C++ (the LiquidGlass pod's
  # pattern). The Objective-C++ beside each Swift class reaches it by name (NSClassFromString) through a protocol it
  # declares (ios/filePicker/AstryxFilePickerPresenting.h, ios/controls/AstryxDatePickerContent.h), never the generated
  # -Swift.h: the Swift package compiles the Swift sources as targets of their own, and an Objective-C++ target there
  # cannot import a Swift target's header.
  s.swift_version = '5.9'
  # One pod, native capabilities opted in per app. `Core` is the default subspec (what autolinking links); each
  # capability is a subspec the app adds — the Podfile helper `astryx_capabilities(['camera', 'pdf'])`
  # (scripts/podfile/astryx_platform.rb), which the config plugin writes — with its own sources (ios/<capability>/),
  # frameworks and codegen'd views. A capability's `+load` links it in AstryxPlatformRegistry (its views register with
  # React Native there: the codegen `componentProvider` lists core's views only).
  s.default_subspecs = 'Core'
  capabilities = capability_declarations.map { |decl| decl['capability'] }
  capability_dirs = capabilities.map { |cap| "platform/ios/#{cap}" }
  # Core's folders: every folder under ios/ but the capabilities' and the XCTest sources'.
  core_dirs = Dir.children(File.join(__dir__, 'platform', 'ios')).select { |name| File.directory?(File.join(__dir__, 'platform', 'ios', name)) }.reject { |name| capabilities.include?(name) || name == 'Tests' || name == 'HostedTests' }.sort

  # Public headers: Objective-C only (no C++), so the Swift module's umbrella stays importable; the capabilities' sources
  # import them as <AstryxPlatform/…> (the Swift package forwards exactly these from platform/include/AstryxPlatform/;
  # C18). Everything else stays private.
  public_headers = %w[
    platform/ios/app/AstryxAppDelegate.h
    platform/ios/app/AstryxSceneDelegate.h
    platform/ios/app/AstryxAppLifecycle.h
    platform/ios/AstryxPlatformRegistry.h
    platform/ios/AstryxCapabilityGate.h
    platform/ios/AstryxDisplayLinkPolicy.h
    platform/ios/AstryxOpenURLClaim.h
    platform/ios/AstryxGestureOwnerClaims.h
    platform/ios/AstryxScrollEdgeRelease.h
    platform/ios/AstryxStatusBarForwarding.h
    platform/ios/AstryxViewControllerBoundary.h
    platform/ios/AstryxSceneWindows.h
    platform/ios/AstryxLogRedaction.h
    platform/ios/presentation/AstryxSurfacePresenter.h
    platform/ios/presentation/AstryxPresentationHostSurfaceView.h
    platform/ios/storage/AstryxStorageNamespace.h
    platform/ios/files/AstryxFilesCache.h
    platform/ios/files/AstryxFilesService.h
    platform/ios/storage/AstryxBackup.h
    platform/ios/storage/AstryxAuthRouting.h
    platform/ios/network/AstryxProjectNetworking.h
    platform/ios/network/AstryxCookieRules.h
    platform/ios/network/AstryxPublicSuffix.h
    platform/ios/identity/AstryxClientIdentityStore.h
    platform/ios/scrollView/AstryxScrollTarget.h
    platform/ios/menu/AstryxMenuBuilder.h
    platform/ios/icons/AstryxIconCache.h
    platform/ios/icons/AstryxIconSurfaceView.h
    platform/ios/symbols/AstryxSymbolSurfaceView.h
    platform/ios/vector/AstryxVectorImage.h
    platform/ios/vector/AstryxVectorSurfaceView.h
    platform/ios/pdf/AstryxPdfDocumentView.h
    platform/ios/web/AstryxWebContentView.h
    platform/ios/navigation/AstryxStackHostSurfaceView.h
    platform/ios/navigation/AstryxStackScreenSurfaceView.h
    platform/ios/navigation/AstryxHeaderSlotSurfaceView.h
    platform/ios/navigation/AstryxTabsHostSurfaceView.h
    platform/ios/navigation/AstryxTabScreenSurfaceView.h
    platform/ios/navigation/AstryxTabAccessorySurfaceView.h
    platform/ios/seam/AstryxAccessibilitySettingsModule.h
    platform/ios/seam/AstryxActionSheetModule.h
    platform/ios/seam/AstryxAppearanceModule.h
    platform/ios/seam/AstryxAudioModule.h
    platform/ios/seam/AstryxAudioRecorderModule.h
    platform/ios/seam/AstryxAuthSessionModule.h
    platform/ios/seam/AstryxBackModule.h
    platform/ios/seam/AstryxBarcodeModule.h
    platform/ios/seam/AstryxCameraViewHost.h
    platform/ios/seam/AstryxClientIdentityModule.h
    platform/ios/seam/AstryxClipboardModule.h
    platform/ios/seam/AstryxCrashReportsModule.h
    platform/ios/seam/AstryxCryptoModule.h
    platform/ios/seam/AstryxDailyMetricsModule.h
    platform/ios/seam/AstryxDatePickerHost.h
    platform/ios/seam/AstryxDatePickerModule.h
    platform/ios/seam/AstryxDragItemHost.h
    platform/ios/seam/AstryxDragSnapHost.h
    platform/ios/seam/AstryxDropZoneHost.h
    platform/ios/seam/AstryxFilePickerModule.h
    platform/ios/seam/AstryxFilesModule.h
    platform/ios/seam/AstryxFrameRecorderModule.h
    platform/ios/seam/AstryxGestureOwnerViewHost.h
    platform/ios/seam/AstryxGestureRootViewHost.h
    platform/ios/seam/AstryxGlassContainerViewHost.h
    platform/ios/seam/AstryxGlassViewHost.h
    platform/ios/seam/AstryxHapticsModule.h
    platform/ios/seam/AstryxHeaderSlotHost.h
    platform/ios/seam/AstryxIconViewHost.h
    platform/ios/seam/AstryxIconsModule.h
    platform/ios/seam/AstryxImageMarkupModule.h
    platform/ios/seam/AstryxImageViewHost.h
    platform/ios/seam/AstryxImagesModule.h
    platform/ios/seam/AstryxKeyboardDockHost.h
    platform/ios/seam/AstryxLaunchModule.h
    platform/ios/seam/AstryxMaterialViewHost.h
    platform/ios/seam/AstryxModalHostHost.h
    platform/ios/seam/AstryxNativeButtonHost.h
    platform/ios/seam/AstryxNativeSliderHost.h
    platform/ios/seam/AstryxNativeTextFieldHost.h
    platform/ios/seam/AstryxNetworkModule.h
    platform/ios/seam/AstryxPageSnapshotsModule.h
    platform/ios/seam/AstryxPanZoomViewHost.h
    platform/ios/seam/AstryxPasteControlHost.h
    platform/ios/seam/AstryxPdfModuleModule.h
    platform/ios/seam/AstryxPdfViewHost.h
    platform/ios/seam/AstryxPermissionsModule.h
    platform/ios/seam/AstryxPhotoLibraryModule.h
    platform/ios/seam/AstryxPhotoThumbnailViewHost.h
    platform/ios/seam/AstryxPinchScaleViewHost.h
    platform/ios/seam/AstryxPlatformInfoModule.h
    platform/ios/seam/AstryxPresentationHostHost.h
    platform/ios/seam/AstryxSafeAreaModule.h
    platform/ios/seam/AstryxSafeAreaProviderHost.h
    platform/ios/seam/AstryxSafeAreaViewHost.h
    platform/ios/seam/AstryxScreenCaptureModule.h
    platform/ios/seam/AstryxScrollEdgeViewHost.h
    platform/ios/seam/AstryxSeam.h
    platform/ios/seam/AstryxSeamColor.h
    platform/ios/seam/AstryxSeamTypes.h
    platform/ios/seam/AstryxSecureStorageModule.h
    platform/ios/seam/AstryxSegmentedControlHost.h
    platform/ios/seam/AstryxSelectableTextHost.h
    platform/ios/seam/AstryxStackHostHost.h
    platform/ios/seam/AstryxStackScreenHost.h
    platform/ios/seam/AstryxStorageModule.h
    platform/ios/seam/AstryxSwipeRowHost.h
    platform/ios/seam/AstryxSymbolViewHost.h
    platform/ios/seam/AstryxSystemMenuHost.h
    platform/ios/seam/AstryxTabAccessoryHost.h
    platform/ios/seam/AstryxTabScreenHost.h
    platform/ios/seam/AstryxTabsHostHost.h
    platform/ios/seam/AstryxTouchShieldViewHost.h
    platform/ios/seam/AstryxVectorInfoModule.h
    platform/ios/seam/AstryxVectorViewHost.h
    platform/ios/seam/AstryxVideoViewHost.h
    platform/ios/seam/AstryxWebBundlesModule.h
    platform/ios/seam/AstryxWebDataModule.h
    platform/ios/seam/AstryxWebSessionsModule.h
    platform/ios/seam/AstryxWebViewHost.h
    platform/ios/seam/AstryxWebViewInfoModule.h
    platform/ios/seam/AstryxWindowStatusBarHost.h
    platform/ios/seam/AstryxZoomPagerHost.h
  ]
  # A capability's public headers (its engine-neutral views, which another engine creates) are in the list too; each
  # subspec publishes its own.
  core_public_headers = public_headers.reject { |header| capability_dirs.any? { |dir| header.start_with?("#{dir}/") } }
  core_headers = Dir.glob(File.join(__dir__, 'platform/ios/**/*.h')).map { |f| f.sub("#{__dir__}/", '') }.reject { |f| f.start_with?('platform/ios/Tests/') || f.start_with?('platform/ios/HostedTests/') || capability_dirs.any? { |dir| f.start_with?("#{dir}/") } }
  # C++ shared with Android (platform/common/cpp/): the safe-area view's shadow node and state, private like the rest.
  common_headers = Dir.glob(File.join(__dir__, 'platform/common/cpp/**/*.h')).map { |f| f.sub("#{__dir__}/", '') }.reject { |f| f.include?('/tests/') }

  s.subspec 'Core' do |core|
    # Everything under ios/ but the capability folders and the XCTest sources. Two Swift files: the file picker's
    # presenter (ios/filePicker/AstryxFilePickerPresenter.swift: PHPicker, UTType); AstryxFilePicker.mm imports the
    # generated AstryxPlatform-Swift.h.
    core.source_files = ['platform/ios/*.{h,m,mm,cpp,swift}'] + core_dirs.map { |dir| "platform/ios/#{dir}/**/*.{h,m,mm,cpp,swift}" } + ['platform/common/cpp/**/*.{h,cpp}']
    core.public_header_files = core_public_headers
    core.private_header_files = core_headers - core_public_headers + common_headers
    # The edge rule's plain-program tests (scripts/safe-area-test-native-cpp.sh) are not part of the pod.
    core.exclude_files = 'platform/common/cpp/**/tests/**/*'
    # The pod's own privacy manifest (required-reason APIs: file timestamps in the file picker's size read and the cache
    # files' used-at marks, disk space in storage's getInfo; ios/PrivacyInfo.xcprivacy names each use), as React Native's
    # pods ship theirs: a resource bundle named <pod>_privacy; platform/scripts/check-privacy-manifest.mjs (P8) holds it to the
    # code. AstryxPlatform_publicSuffix, when the package carries the file: the Public Suffix List (ICANN and private
    # sections), read by ios/network/AstryxPublicSuffix.mm (without it every name is its own public suffix).
    public_suffix = 'platform/resources/public-suffix.txt'
    core.resource_bundles = {'AstryxPlatform_privacy' => ['platform/ios/PrivacyInfo.xcprivacy']}.merge(File.exist?(File.join(__dir__, public_suffix)) ? {'AstryxPlatform_publicSuffix' => [public_suffix]} : {})
    # The file picker: PHPickerViewController and UTType. Storage and files: the Keychain (Security). Permissions:
    # AVFoundation's authorization status (no capture). Network: Network.framework. Accessibility settings: the
    # Accessibility framework's Show Borders and Reduce Bright Effects (their iOS 26.1 / 26.4 symbols are weak-linked by
    # availability and compiled only with an SDK that declares them). Crash reports (off unless the app declares them) and
    # daily metrics (one subscriber of the platform's own; kept on the device): MetricKit's crash diagnostics and daily
    # payloads, one subscriber per feature.
    # Not linked, loaded on first use (dlopen) and reached by name, so an app does not pay for them at launch (dyld loads
    # every linked framework before main): WebKit (a project's web data stores, ios/network/AstryxProjectNetworking.mm;
    # the web capability links it) and PencilKit (image markup, ios/imageMarkup/AstryxPencilKitBridge.mm). Their headers
    # are not imported and no Swift file imports them: Clang modules and Swift autolink an imported framework.
    core.frameworks = 'AVFoundation', 'ImageIO', 'PhotosUI', 'UniformTypeIdentifiers', 'Security', 'Network', 'LocalAuthentication', 'Accessibility', 'MetricKit'
    # The app shell (ios/app: AstryxAppDelegate, AstryxSceneDelegate): React Native's factory and the app's generated
    # dependency provider (the pod React Native's codegen writes into the app's build folder; every 0.88 app has it).
    core.dependency 'React-RCTAppDelegate'
    core.dependency 'ReactAppDependencyProvider'
  end

  # Each capability (declarations/<capability>.json): its sources (headers private; its tests excluded), its frameworks
  # (`ios.frameworks`), its privacy manifest when its sources call a required-reason API (ios/<capability>/
  # PrivacyInfo.xcprivacy, the `AstryxPlatform_<capability>_privacy` bundle; check-privacy-manifest P8), Core.
  capability_declarations.each do |decl|
    dir = decl['capability']
    s.subspec dir.capitalize do |cap|
      cap.source_files = "platform/ios/#{dir}/**/*.{h,m,mm,swift}"
      cap.exclude_files = "platform/ios/#{dir}/tests/**/*"
      cap_public_headers = public_headers.select { |header| header.start_with?("platform/ios/#{dir}/") }
      cap.public_header_files = cap_public_headers unless cap_public_headers.empty?
      cap.private_header_files = Dir.glob(File.join(__dir__, "platform/ios/#{dir}/**/*.h")).map { |f| f.sub("#{__dir__}/", '') }.reject { |f| f.start_with?("platform/ios/#{dir}/tests/") } - cap_public_headers
      frameworks = Array(decl.dig('ios', 'frameworks'))
      cap.frameworks = frameworks unless frameworks.empty?
      privacy = "platform/ios/#{dir}/PrivacyInfo.xcprivacy"
      cap.resource_bundles = {"AstryxPlatform_#{dir}_privacy" => [privacy]} if File.exist?(File.join(__dir__, privacy))
      cap.dependency 'AstryxPlatform/Core'
      # The one pod a capability imports beyond install_modules_dependencies' set: the project host's React Native factory
      # (RCTReactNativeFactory, RCTDefaultReactNativeFactoryDelegate). With React Native's core built from source (the
      # Podfile helper's default) a pod's headers reach only the targets that depend on it; the prebuilt core carried them all.
      cap.dependency 'React-RCTAppDelegate' if dir == 'preview'
    end
  end

  install_modules_dependencies(s)

  # Test seams (functions a test calls to stand in for an app's configuration, e.g. AstryxWebSetPrivateHardeningForTesting)
  # are compiled only when the pods are installed for the XCTest targets (ASTRYX_POD_TESTS=1: scripts/ios-unit-tests.sh).
  # An app's pod install never defines ASTRYX_TEST_SEAMS, so its binary has no override path. ASTRYX_POD_TESTS is for the
  # test pods only: never set it for an app build (it compiles the seams back in).
  # (platform/scripts/check-release-test-seams.sh checks the built library).
  if ENV['ASTRYX_POD_TESTS'] == '1'
    # After install_modules_dependencies, which sets this spec's pod_target_xcconfig: merged into it, never replacing it.
    current = s.attributes_hash['pod_target_xcconfig'] || {}
    defines = [current['GCC_PREPROCESSOR_DEFINITIONS'] || '$(inherited)', 'ASTRYX_TEST_SEAMS=1'].join(' ')
    s.pod_target_xcconfig = current.merge('GCC_PREPROCESSOR_DEFINITIONS' => defines)
  end

  # The XCTest target of the security-critical pure functions (ios/Tests; the Android twins are the JVM tests). Built only
  # when an app's Podfile asks for it (`:testspecs => ['Tests']`, scripts/ios-unit-tests.sh), never into an app.
  # The XCTest sources are not in the npm tarball: the test spec exists only in this repository's checkout.
  if File.directory?(File.join(__dir__, 'platform', 'ios', 'Tests'))
  s.test_spec 'Tests' do |test|
    # Core's XCTests (ios/Tests: the security-critical pure functions, and the Swift bridge, which also exercises the
    # controls capability's Swift class) and the Preview capability's (ios/preview/tests); media's tests are a plain
    # program (scripts/media-test-native-ios.sh).
    test.source_files = 'platform/ios/Tests/**/*.{h,m,mm}', 'platform/ios/preview/tests/**/*.{h,m,mm}', 'platform/ios/web/tests/**/*.{h,m,mm}', 'platform/ios/pdf/tests/**/*.{h,m,mm}'
    # The Preview tests that need a window scene run hosted (HostedTests below).
    test.exclude_files = 'platform/ios/preview/tests/hosted/**/*', 'platform/ios/web/tests/hosted/**/*', 'platform/ios/pdf/tests/hosted/**/*'
    test.dependency 'AstryxPlatform/Preview'
    test.dependency 'AstryxPlatform/Controls'
    # The web capability's lifetime rule (ios/web/tests: AstryxWebData's shared-store view count and pending mark).
    test.dependency 'AstryxPlatform/Web'
    # The navigation hosts' icon loader (ios/Tests/AstryxNavigationIconSecurityTests.mm: the Preview boundary of bar
    # item and tab icons).
    test.dependency 'AstryxPlatform/Navigation'
    # The view-recycling tests (ios/Tests/AstryxViewRecyclingTests.mm) mount the controls capability's swipe row.
    test.dependency 'AstryxPlatform/Controls'
    # The pdf capability's page renderer (ios/pdf/tests: AstryxPdfModule's renders, their cancellation and the clear generation).
    test.dependency 'AstryxPlatform/Pdf'
    test.requires_app_host = false
    test.frameworks = 'XCTest'
    # Test vectors both platforms' tests read (platform/test-vectors/*.json; Android: a JVM test resource). Tests only.
    test.resources = 'platform/test-vectors/*.json'
    # AstryxHTTPCacheTests reads a URL cache's database (Cache.db) to prove what is committed to disk.
    test.libraries = 'sqlite3'
    # React Native's post-install gives every pod's Release build -DNDEBUG, which the prebuilt core is built with; a
    # test that constructs a Fabric Props (a view's codegen'd props) needs the same, or React's headers declare the
    # debug-description virtuals the prebuilt core lacks and the test bundle fails to link.
    test.pod_target_xcconfig = {'OTHER_CPLUSPLUSFLAGS[config=Release]' => '$(inherited) -DNDEBUG', 'OTHER_CFLAGS[config=Release]' => '$(inherited) -DNDEBUG'}
  end
  # XCTests that need a real app window (ios/HostedTests: the modal host's hand-down presents controllers), hosted in
  # CocoaPods' generated app. Built only on request, like `Tests`.
  s.test_spec 'HostedTests' do |test|
test.source_files = 'platform/ios/HostedTests/**/*.{h,m,mm}', 'platform/ios/preview/tests/hosted/**/*.{h,m,mm}', 'platform/ios/web/tests/hosted/**/*.{h,m,mm}', 'platform/ios/navigation/tests/hosted/**/*.{h,m,mm}', 'platform/ios/controls/tests/hosted/**/*.{h,m,mm}', 'platform/ios/microphone/tests/hosted/**/*.{h,m,mm}', 'platform/ios/photos/tests/hosted/**/*.{h,m,mm}', 'platform/ios/pdf/tests/hosted/**/*.{h,m,mm}', 'platform/ios/camera/tests/hosted/**/*.{h,m,mm}'
    # The Preview window tests (HostedTests/AstryxSceneWindowsTests.mm, preview/tests/hosted/
    # AstryxPreviewConsentWindowTests.mm) need a window scene and the Preview capability's consent sheet.
    test.dependency 'AstryxPlatform/Preview'
    # The inert page snapshot on real pages (web/tests/hosted/AstryxPageSnapshotsHostedTests.mm: WebKit needs an app process).
    test.dependency 'AstryxPlatform/Web'
    # The tabs host never rebuilds its tabs inside a mount transaction (navigation/tests/hosted/AstryxTabsMountTransactionTests.mm).
    test.dependency 'AstryxPlatform/Navigation'
    # The paste control's size rule in a window (controls/tests/hosted/AstryxPasteControlSizeTests.mm: UIKit validates it on screen).
    test.dependency 'AstryxPlatform/Controls'
    # The audio recorder's file writer in an app process (microphone/tests/hosted/AstryxAudioRecorderHostedTests.mm: AAC
    # written and read back; the live input only where the host already holds the record permission).
    test.dependency 'AstryxPlatform/Microphone'
    # The photo library on a seeded simulator library (photos/tests/hosted/AstryxPhotoLibraryHostedTests.mm: PhotoKit needs an app process).
    test.dependency 'AstryxPlatform/Photos'
    # The PDF view's find on a fixture document (pdf/tests/hosted/AstryxPdfFindHostedTests.mm: PDFView selects only in a window).
    test.dependency 'AstryxPlatform/Pdf'
    # The camera view's seam and gestures without a camera (camera/tests/hosted/AstryxCameraViewHostedTests.mm).
    test.dependency 'AstryxPlatform/Camera'
    test.requires_app_host = true
    test.frameworks = 'XCTest'
    # The modal host's owner-gone tests (HostedTests/AstryxModalOwnerGoneTests.mm) construct React Native's modal props:
    # the same Release -DNDEBUG as `Tests` (React's headers must match the prebuilt core).
    test.pod_target_xcconfig = {'OTHER_CPLUSPLUSFLAGS[config=Release]' => '$(inherited) -DNDEBUG', 'OTHER_CFLAGS[config=Release]' => '$(inherited) -DNDEBUG'}
  end
  end
end
