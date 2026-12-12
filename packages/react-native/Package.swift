// swift-tools-version: 6.0
// Copyright (c) Meta Platforms, Inc. and affiliates.

// The Swift package of @astryxdesign/react-native's native platform (platform/), for React Native's Swift Package
// Manager integration (`npx react-native spm`, React Native 0.88). It describes the same sources as
// AstryxPlatform.podspec, which stays the primary path for 0.1.x: one target per subspec — Core is `AstryxPlatform`,
// the product React Native's autolinking links; each capability is `AstryxPlatform-<Capability>`, a product the app
// adds beside it (platform/README.md, "Swift Package Manager") — so an app links exactly the capabilities it opts in.
// Each Swift source is a target of its own (SwiftPM compiles one language per target); the Objective-C++ beside it
// reaches those classes by name.
//
// React Native resolves a library's own manifest through `<app>/ios/build/generated/autolinking/libs/AstryxPlatform`,
// so the two React packages below are relative to that link (the layout `npx react-native spm scaffold` emits):
// `../../../../xcframeworks` is the app's prebuilt React Native, `../../../ios` its codegen output (React-GeneratedCode;
// its ReactAppHeaders product carries this package's generated specs, <react/renderer/components/AstryxPlatformSpec/…>
// and <AstryxPlatformSpec/AstryxPlatformSpec.h>). Headers between targets: a capability imports Core's public headers as
// <AstryxPlatform/…> from platform/include/AstryxPlatform/, one forwarder per header of the podspec's public list.
//
// The data block below follows platform/declarations/ and the folders.

import Foundation
import PackageDescription

// BEGIN GENERATED (from platform/declarations/ and the folders)
/// The shipped capabilities (declarations/<capability>.json without `status: "reserved"`): a target and a product each.
let capabilities: [String] = ["camera", "controls", "media", "microphone", "navigation", "pdf", "photos", "web"]
/// Core's folders holding headers (platform/ios outside the capabilities' folders and the XCTest sources', platform/common/cpp): the
/// sources import each other by bare name, which CocoaPods resolves through header maps and SwiftPM through these search paths.
let coreHeaderSearchPaths: [String] = ["common/cpp/AstryxControls", "common/cpp/AstryxMotion", "common/cpp/AstryxNavigation", "common/cpp/AstryxSafeArea", "ios", "ios/accessibilitySettings", "ios/actionSheet", "ios/app", "ios/appearance", "ios/clipboard", "ios/crash", "ios/crypto", "ios/dailyMetrics", "ios/dragdrop", "ios/filePicker", "ios/files", "ios/haptics", "ios/icons", "ios/identity", "ios/imageMarkup", "ios/images", "ios/keyboard", "ios/material", "ios/menu", "ios/modal", "ios/network", "ios/permissions", "ios/presentation", "ios/safeArea", "ios/scrollView", "ios/seam", "ios/selectableText", "ios/storage", "ios/symbols", "ios/testing", "ios/vector"]
/// Core's frameworks (declarations/core.json, the podspec's Core subspec).
let coreFrameworks: [String] = ["AVFoundation", "ImageIO", "PhotosUI", "UniformTypeIdentifiers", "Security", "Network", "LocalAuthentication", "Accessibility", "MetricKit"]
/// Each capability's frameworks (declarations/<capability>.json `ios.frameworks`; none for a capability absent here).
let capabilityFrameworks: [String: [String]] = ["camera": ["AVFoundation", "ImageIO", "Vision"], "media": ["AVFoundation", "AVKit", "ImageIO", "MediaPlayer"], "microphone": ["AVFoundation"], "pdf": ["PDFKit"], "photos": ["AVFoundation", "ImageIO", "Photos", "PhotosUI", "UniformTypeIdentifiers"], "web": ["WebKit"]]
/// The capabilities whose folder carries a privacy manifest (PrivacyInfo.xcprivacy), shipped as that target's resource.
let capabilityPrivacyManifests: [String] = ["pdf"]
/// The shared C++ folders (platform/common/cpp/…, compiled into Core) whose headers a capability's sources import by bare name:
/// its target's header search paths (relative to platform/), as the podspec's header map resolves them.
let capabilityCommonHeaderSearchPaths: [String: [String]] = ["controls": ["common/cpp/AstryxControls", "common/cpp/AstryxMotion"], "navigation": ["common/cpp/AstryxNavigation"]]
/// Swift sources, relative to platform/ (core) or to the capability's folder: each set is a target of its own, left out of the
/// Objective-C++ target beside it (SwiftPM compiles one language per target; the Objective-C side reaches these classes by name).
let coreSwiftSources: [String] = ["ios/filePicker/AstryxFilePickerPresenter.swift", "ios/imageMarkup/AstryxImageMarkupPresenter.swift"]
let capabilitySwiftSources: [String: [String]] = ["controls": ["AstryxDatePickerView.swift"]]
/// Test folders (relative to platform/, or to the capability's folder), left out of the shipped targets.
let coreTestFolders: [String] = ["common/cpp/AstryxControls/tests", "common/cpp/AstryxMotion/tests", "common/cpp/AstryxSafeArea/tests", "ios/HostedTests", "ios/Tests"]
let capabilityTestFolders: [String: [String]] = ["camera": ["tests"], "controls": ["tests"], "media": ["tests"], "microphone": ["tests"], "navigation": ["tests"], "pdf": ["tests"], "photos": ["tests"], "web": ["tests"]]
// END GENERATED

/// The capability's target and product name: `AstryxPlatform/Camera` in the podspec is `AstryxPlatform-Camera` here.
func capabilityTarget(_ capability: String) -> String {
    "AstryxPlatform-" + capability.prefix(1).uppercased() + capability.dropFirst()
}

/// React Native's headers, from the app's prebuilt packages: React, every other React Native namespace, the third-party
/// namespaces (folly, glog, boost), and the app's generated code.
let react: [Target.Dependency] = [
    .product(name: "ReactHeaders", package: "ReactNative"),
    .product(name: "ReactNativeHeaders", package: "ReactNative"),
    .product(name: "ReactNativeDependenciesHeaders", package: "ReactNative"),
    .product(name: "ReactAppHeaders", package: "React-GeneratedCode"),
]

/// The configuration defines the prebuilt React Native is built with: Fabric C++ must see the same NDEBUG, or a Release
/// link fails on the debug-only parts of the shadow node layout.
let configurationDefines: [CXXSetting] = [
    .define("DEBUG", .when(configuration: .debug)),
    .define("NDEBUG", .when(configuration: .release)),
]

func linked(_ frameworks: [String]) -> [LinkerSetting] {
    (["UIKit", "Foundation", "CoreGraphics"] + frameworks).map { .linkedFramework($0) }
}

var products: [Product] = [
    .library(name: "AstryxPlatform", targets: ["AstryxPlatform"] + (coreSwiftSources.isEmpty ? [] : ["AstryxPlatform-Swift"])),
]
/// Core's privacy manifest: a resource, so it leaves the source folders it sits in (`sources` claims every file under them).
let corePrivacyManifest = "ios/PrivacyInfo.xcprivacy"
/// The Public Suffix List: a core resource when the package carries it (without it every name is its own public suffix).
let publicSuffixTable = "resources/public-suffix.txt"
/// Only what exists under the package: the npm tarball ships no test folder (package.json `files`), the repository does,
/// and SwiftPM warns on an exclude it cannot find and refuses a target whose path is missing. The one read of the file
/// system in this manifest, over folders this package either ships or does not.
let packageRoot = Context.packageDirectory
func existing(_ paths: [String], under base: String) -> [String] {
    paths.filter { FileManager.default.fileExists(atPath: "\(packageRoot)/\(base)/\($0)") }
}
/// What no target of core takes from platform/: the capabilities' folders, the test folders, the privacy manifest (Xcode
/// treats every PrivacyInfo.xcprivacy under a target's path as its resource, whatever `sources` says).
let coreExclusions = capabilities.map { "ios/\($0)" } + existing(coreTestFolders, under: "platform") + [corePrivacyManifest]
/// The folder core's Swift sources share, when they share one (today `platform/ios/filePicker`): the target's path, so the
/// rest of the tree stays out of Xcode's resource scan; else platform/ with core's exclusions.
let coreSwiftFolders = Set(coreSwiftSources.map { $0.split(separator: "/").dropLast().joined(separator: "/") })
let coreSwiftTarget: Target? = coreSwiftSources.isEmpty ? nil
    : coreSwiftFolders.count == 1
        ? .target(name: "AstryxPlatform-Swift", path: "platform/\(coreSwiftFolders.first!)", sources: coreSwiftSources.map { String($0.split(separator: "/").last!) })
        : .target(name: "AstryxPlatform-Swift", path: "platform", exclude: coreExclusions, sources: coreSwiftSources)

var targets: [Target] = [
    // Core: platform/ios outside the capabilities' folders and the XCTest sources, platform/common/cpp (the C++ shared
    // with Android) without its plain-program tests; its privacy manifest (and the Public Suffix List when the package
    // carries it) as resources.
    .target(
        name: "AstryxPlatform",
        dependencies: react,
        path: "platform",
        exclude: coreExclusions + coreSwiftSources,
        sources: ["ios", "common/cpp"],
        resources: [.copy(corePrivacyManifest)] + existing([publicSuffixTable], under: "platform").map { .copy($0) },
        publicHeadersPath: "include",
        cSettings: coreHeaderSearchPaths.map { .headerSearchPath($0) },
        cxxSettings: configurationDefines + coreHeaderSearchPaths.map { .headerSearchPath($0) },
        linkerSettings: linked(coreFrameworks)
    ),
]
if let coreSwiftTarget {
    targets.append(coreSwiftTarget)
}
for capability in capabilities {
    let name = capabilityTarget(capability)
    let swiftSources = capabilitySwiftSources[capability] ?? []
    let privacyManifest = capabilityPrivacyManifests.contains(capability) ? ["PrivacyInfo.xcprivacy"] : []
    let testFolders = existing(capabilityTestFolders[capability] ?? [], under: "platform/ios/\(capability)")
    // Shared C++ headers the capability includes by bare name: search paths relative to the target's path (platform/ios/<capability>).
    let sharedHeaders: [CXXSetting] = (capabilityCommonHeaderSearchPaths[capability] ?? []).map { .headerSearchPath("../../\($0)") }
    targets.append(
        .target(
            name: name,
            dependencies: ["AstryxPlatform"] + react,
            path: "platform/ios/\(capability)",
            exclude: testFolders + swiftSources + privacyManifest,
            resources: privacyManifest.map { .copy($0) },
            publicHeadersPath: ".",
            cxxSettings: configurationDefines + sharedHeaders,
            linkerSettings: linked(capabilityFrameworks[capability] ?? [])
        ))
    if !swiftSources.isEmpty {
        targets.append(.target(name: "\(name)-Swift", path: "platform/ios/\(capability)", exclude: testFolders + privacyManifest, sources: swiftSources))
    }
    products.append(.library(name: name, targets: [name] + (swiftSources.isEmpty ? [] : ["\(name)-Swift"])))
}

// The XCTests of the podspec's test spec (`Tests`): core's security-critical pure functions and the Swift bridge
// (platform/ios/Tests, which also exercises the controls capability's Swift class), the Preview capability's policy
// (platform/ios/preview/tests). Not part of an app build; run from Xcode against an iOS simulator. In this repository
// only: the npm tarball ships no test folder.
if existing(["ios/Tests", "ios/preview/tests"], under: "platform").count == 2 {
    let testHeaderSearchPaths = { (depth: String) in coreHeaderSearchPaths.map { CXXSetting.headerSearchPath(depth + $0) } }
    let controlsTargets: [Target.Dependency] = [.target(name: capabilityTarget("controls"))] + (capabilitySwiftSources["controls"] == nil ? [] : [.target(name: "\(capabilityTarget("controls"))-Swift")])
    targets.append(
        .testTarget(
            name: "AstryxPlatformTests",
            dependencies: ["AstryxPlatform"] + (coreSwiftSources.isEmpty ? [] : ["AstryxPlatform-Swift"]) + controlsTargets + react,
            path: "platform/ios/Tests",
            cxxSettings: configurationDefines + testHeaderSearchPaths("../../") + [.headerSearchPath("../controls")]
        ))
    targets.append(
        .testTarget(
            name: "AstryxPlatform-PreviewTests",
            dependencies: ["AstryxPlatform", "AstryxPlatform-Preview"] + react,
            path: "platform/ios/preview/tests",
            cxxSettings: configurationDefines + testHeaderSearchPaths("../../../") + [.headerSearchPath("..")]
        ))
}

let package = Package(
    name: "AstryxPlatform",
    platforms: [.iOS("15.1")],
    products: products,
    dependencies: [
        .package(name: "ReactNative", path: "../../../../xcframeworks"),
        .package(name: "React-GeneratedCode", path: "../../../ios"),
    ],
    targets: targets,
    swiftLanguageModes: [.v5],
    cxxLanguageStandard: .cxx20
)
