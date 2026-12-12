// Copyright (c) Meta Platforms, Inc. and affiliates.

// Autolinking (the library carries the native platform in ./platform): iOS links ./AstryxPlatform.podspec (the
// CLI reads a podspec at the package root; its sources are under platform/ios; autolinking links its Core subspec and the
// Podfile helper adds capability subspecs) or, in an app React Native integrated with Swift Package Manager (`npx
// react-native spm`, React Native 0.88), ./Package.swift (the same sources, one target per subspec; the autolinker links
// its `AstryxPlatform` product, named by package.json `swiftpmConfig.name`, and platform/plugin/swiftpm.js adds the
// capability products). Neither needs an iOS entry here. Android links the Gradle module in platform/android (core;
// capability source sets by `astryxCapabilities`) and its C++ (platform/android/src/main/jni/CMakeLists.txt: the codegen
// output plus the hand-written shadow nodes in platform/common/cpp: the safe-area view's and the navigation screens'). The
// Gradle project name derives from the package name.
//
// `componentDescriptors` is the list autolinking would derive from the specs (every `codegenNativeComponent` under
// platform/src/specs that is not `interfaceOnly`, the CLI's own rule) plus the hand-written descriptors of the
// interfaceOnly specs that have one on Android. Derived here, so a capability's new view needs no edit; naming the list
// at all is what a custom `cmakeListsPath` requires.
const fs = require('fs');
const path = require('path');

/** Interface-only specs whose shadow node core writes by hand for Android too (platform/common/cpp). */
const HAND_WRITTEN_DESCRIPTORS = [
  'AstryxSafeAreaViewComponentDescriptor',
  'AstryxStackScreenComponentDescriptor',
  'AstryxTabScreenComponentDescriptor',
  'AstryxTabAccessoryComponentDescriptor',
  'AstryxHeaderSlotComponentDescriptor',
];

function specFiles(dir) {
  return fs.readdirSync(dir, {withFileTypes: true}).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return specFiles(full);
    return /\.(js|jsx|ts|tsx)$/.test(entry.name) ? [full] : [];
  });
}

/** The CLI's rule (@react-native-community/cli-config-android, extractComponentDescriptors). */
const CODEGEN_NATIVE_COMPONENT = /codegenNativeComponent(<.*>)?\s*\(\s*["'`](\w+)["'`](,?[\s\S]+interfaceOnly:\s*(\w+))?/m;

function componentDescriptors() {
  const derived = specFiles(path.join(__dirname, 'platform/src/specs'))
    .sort()
    .map(file => fs.readFileSync(file, 'utf8').match(CODEGEN_NATIVE_COMPONENT))
    .filter(match => match && match[2] && match[4] !== 'true')
    .map(match => `${match[2]}ComponentDescriptor`);
  return [...new Set([...derived, ...HAND_WRITTEN_DESCRIPTORS])];
}

module.exports = {
  dependency: {
    platforms: {
      android: {
        sourceDir: './platform/android',
        packageImportPath: 'import org.astryx.platform.AstryxPlatformPackage;',
        packageInstance: 'new AstryxPlatformPackage()',
        cmakeListsPath: 'src/main/jni/CMakeLists.txt',
        componentDescriptors: componentDescriptors(),
      },
    },
  },
};
