#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Hermetic iOS export of an app with a generated shell (package.json `astryx.shell`): one small .xcodeproj that a build
# machine running only `xcodebuild -project <name>.xcodeproj -scheme <name>` (no Node, CocoaPods, workspace or network)
# turns into the app. This machine does the React Native work once (shell generation, pod install, a Release device
# build: Metro + Hermes bytecode, codegen, every pod); the export keeps what the final link and bundle need:
#   Prebuilt/lib/libAstryxRNPrebuilt.a   the app's static pods + its generated AppDelegate (with @main) and
#                                        SceneDelegate (one-line subclasses of the platform's shell classes), stripped
#   Prebuilt/Frameworks/*.framework      the dynamic frameworks the app embeds (device arm64)
#   Prebuilt/Resources/                  main.jsbundle (Hermes bytecode), assets/, fonts, pod bundles
#   App/                                 Info.plist, asset catalog, launch screen, privacy manifest, strings, and one
#                                        comment-only Swift file that keeps Swift linking on
#   <name>.xcodeproj                     one app target, one shared scheme, both named <name>
#
# Usage (normally through platform/shell/hermetic.js, which reads the module name from the manifest):
#   hermetic-ios.sh --app <app dir> --module <shell name> --name <project name> --bundle-id <id> --out <dir>
#       [--display-name <name>] [--build N] [--dd <derived data>] [--work <dir>] [--skip-build] [--verify] [--jobs 1-4]
#   --module      the generated project's name (astryx.shell.name); the delegates were compiled in that Swift module
#   --name        the export's project, scheme and product name (a distribution service may require it to match the
#                 export folder's name)
#   --dd          derived data for the device build (default <work>/dd); with --skip-build an existing device build there
#   --skip-build  package an existing Release device build in --dd instead of building
#   --verify      build the export the way the remote builder does and compare its bundle with the reference app's
# DEVELOPER_DIR selects Xcode: build with the remote builder's Xcode, because the static library holds Swift objects.
# The app's node_modules must be installed. Exit codes: 0 exported, 1 a failure, 2 a usage error.
set -euo pipefail

APP_ROOT='' MODULE='' NAME='' BUNDLE_ID='' OUT='' DISPLAY_NAME='' BUILD_NUMBER=1 DDARG='' WORK='' SKIP_BUILD=0 VERIFY=0 JOBS=4

usage() { sed -n '4,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; }
die() { printf 'hermetic-ios: %s\n' "$*" >&2; exit 1; }
usage_error() { usage >&2; printf 'hermetic-ios: %s\n' "$*" >&2; exit 2; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --app) APP_ROOT="$2"; shift 2 ;;
    --module) MODULE="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --bundle-id) BUNDLE_ID="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --display-name) DISPLAY_NAME="$2"; shift 2 ;;
    --build) BUILD_NUMBER="$2"; shift 2 ;;
    --dd) DDARG="$2"; shift 2 ;;
    --work) WORK="$2"; shift 2 ;;
    --skip-build) SKIP_BUILD=1; shift ;;
    --verify) VERIFY=1; shift ;;
    --jobs) JOBS="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) usage_error "unknown argument: $1" ;;
  esac
done
[[ -n "$APP_ROOT" && -n "$MODULE" && -n "$NAME" && -n "$BUNDLE_ID" && -n "$OUT" ]] || usage_error '--app, --module, --name, --bundle-id and --out are required'
[[ "$MODULE" =~ ^[A-Za-z][A-Za-z0-9_]*$ ]] || usage_error "--module must be a Swift identifier: $MODULE"
[[ "$NAME" =~ ^[A-Za-z0-9_]+$ ]] || usage_error "--name must be letters, digits and underscores: $NAME"
[[ "$BUNDLE_ID" =~ ^[A-Za-z0-9.-]+$ ]] || usage_error "invalid --bundle-id: $BUNDLE_ID"
[[ "$BUILD_NUMBER" =~ ^[0-9]+(\.[0-9]+){0,2}$ ]] || usage_error "invalid --build: $BUILD_NUMBER"
[[ "$JOBS" =~ ^[1-4]$ ]] || usage_error '--jobs must be between 1 and 4'
for tool in xcodebuild xcrun ditto plutil /usr/libexec/PlistBuddy; do
  command -v "$tool" >/dev/null || die "missing tool: $tool"
done

APP_ROOT="$(cd "$APP_ROOT" && pwd)"
IOS="$APP_ROOT/ios"
if git -C "$APP_ROOT" rev-parse --verify HEAD >/dev/null 2>&1; then
  SHA="$(git -C "$APP_ROOT" rev-parse HEAD)"
  git -C "$APP_ROOT" diff --quiet HEAD -- . || SHA="$SHA-dirty"
else
  SHA=unversioned
fi
SHORT="${SHA:0:8}"; [[ "$SHA" != unversioned ]] || SHORT=unversioned
if [[ -z "$WORK" ]]; then WORK="$(mktemp -d "${TMPDIR:-/tmp}/hermetic-ios.XXXXXX")"; fi
mkdir -p "$WORK"
WORK="$(cd "$WORK" && pwd)"
DD="${DDARG:-$WORK/dd}"
XCODE_VERSION="$(xcodebuild -version | tr '\n' ' ' | sed 's/ *$//')"
printf 'Exporting %s (%s, build %s) as %s with %s\nScratch: %s\n' "$MODULE" "$SHORT" "$BUILD_NUMBER" "$NAME" "$XCODE_VERSION" "$WORK"

# 1. Reference build: the generated project, Release, for devices, unsigned (the generated ios/ must exist: hermetic.js
#    writes or checks it first).
[[ -d "$IOS/$MODULE.xcodeproj" && -f "$IOS/Podfile" ]] || die "no generated iOS project at $IOS ($MODULE.xcodeproj, Podfile): run the shell generator first"
if [[ "$SKIP_BUILD" == 0 ]]; then
  command -v pod >/dev/null || die 'missing tool: pod'
  (cd "$IOS" && pod install)
  export NODE_BINARY="${NODE_BINARY:-$(command -v node)}"
  export RCT_NO_LAUNCH_PACKAGER=1
  unset SKIP_BUNDLING
  rm -rf "$DD"
  xcodebuild -workspace "$IOS/$MODULE.xcworkspace" -scheme "$MODULE" -configuration Release \
    -destination 'generic/platform=iOS' -derivedDataPath "$DD" -jobs "$JOBS" CODE_SIGNING_ALLOWED=NO build
fi
DD="$(cd "$DD" && pwd)"
PRODUCTS="$DD/Build/Products/Release-iphoneos"
APP="$PRODUCTS/$MODULE.app"
OBJECTS="$DD/Build/Intermediates.noindex/$MODULE.build/Release-iphoneos/$MODULE.build/Objects-normal/arm64"
PODS_XCCONFIG="$IOS/Pods/Target Support Files/Pods-$MODULE/Pods-$MODULE.release.xcconfig"
[[ -s "$APP/main.jsbundle" ]] || die "reference build has no main.jsbundle: $APP"
for o in AppDelegate SceneDelegate; do [[ -f "$OBJECTS/$o.o" ]] || die "reference build has no $o.o (is ios/ a generated shell?): $OBJECTS"; done
[[ -f "$PODS_XCCONFIG" ]] || die "missing $PODS_XCCONFIG"
MARKETING_VERSION="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleShortVersionString' "$APP/Info.plist")"
DEPLOYMENT_TARGET="$(/usr/libexec/PlistBuddy -c 'Print :MinimumOSVersion' "$APP/Info.plist")"
[[ "$MARKETING_VERSION" =~ ^[0-9A-Za-z.]+$ ]] || die "unexpected CFBundleShortVersionString in the reference app: $MARKETING_VERSION"
[[ "$DEPLOYMENT_TARGET" =~ ^[0-9.]+$ ]] || die "unexpected MinimumOSVersion in the reference app: $DEPLOYMENT_TARGET"

# 2. Fresh export directory. Only the export's own top-level entries are replaced (a caller's own files stay).
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
[[ "$(basename "$OUT")" == "$NAME" ]] || printf 'warning: --out folder %s is not named %s; a remote builder may expect them to match\n' "$(basename "$OUT")" "$NAME" >&2
rm -rf "$OUT/App" "$OUT/Prebuilt" "$OUT/$NAME.xcodeproj"
mkdir -p "$OUT/App" "$OUT/Prebuilt/lib" "$OUT/Prebuilt/Frameworks" "$OUT/Prebuilt/Resources"

# 3. Static code: every static pod library the app links, plus the generated shell's AppDelegate.o (its @main) and
#    SceneDelegate.o: both subclass the platform's shell classes, whose headers the remote builder does not have.
LIBS=()
while IFS= read -r lib; do LIBS+=("$lib"); done < <(
  grep -E '^OTHER_LDFLAGS' "$PODS_XCCONFIG" | grep -oE -- '-l"[^"]+"' | sed -E 's/^-l"(.*)"$/\1/' |
    while IFS= read -r name; do
      found="$(find "$PRODUCTS" -maxdepth 2 -name "lib$name.a" -print -quit)"
      [[ -n "$found" ]] || { printf 'missing static library lib%s.a\n' "$name" >&2; exit 1; }
      printf '%s\n' "$found"
    done
)
EXPECTED_LIBS="$(grep -E '^OTHER_LDFLAGS' "$PODS_XCCONFIG" | grep -oE -- '-l"[^"]+"' | wc -l | tr -d ' ')"
[[ ${#LIBS[@]} -gt 0 && ${#LIBS[@]} -eq $EXPECTED_LIBS ]] || die "found ${#LIBS[@]} of $EXPECTED_LIBS static pod libraries"
xcrun libtool -static -no_warning_for_no_symbols -o "$OUT/Prebuilt/lib/libAstryxRNPrebuilt.a" \
  "${LIBS[@]}" "$OBJECTS/AppDelegate.o" "$OBJECTS/SceneDelegate.o"
xcrun strip -S "$OUT/Prebuilt/lib/libAstryxRNPrebuilt.a"

# 4. Dynamic frameworks exactly as the reference app embeds them (device slice, no headers).
FRAMEWORK_FLAGS=''
for fw in "$APP/Frameworks/"*.framework; do
  ditto "$fw" "$OUT/Prebuilt/Frameworks/$(basename "$fw")"
  FRAMEWORK_FLAGS+=" -framework $(basename "$fw" .framework)"
done
SYSTEM_FRAMEWORKS="$(grep -E '^OTHER_LDFLAGS' "$PODS_XCCONFIG" | grep -oE -- '-framework "[^"]+"' | sed -E 's/^-framework "(.*)"$/\1/' |
  while IFS= read -r fw; do [[ -d "$OUT/Prebuilt/Frameworks/$fw.framework" ]] || printf ' -framework %s' "$fw"; done)"

# 5. Runtime resources the RN build produced: Hermes bundle, assets, fonts, pod bundles.
ditto "$APP/main.jsbundle" "$OUT/Prebuilt/Resources/main.jsbundle"
[[ ! -d "$APP/assets" ]] || ditto "$APP/assets" "$OUT/Prebuilt/Resources/assets"
for f in "$APP"/*.ttf "$APP"/*.otf "$APP"/*.bundle; do
  [[ -e "$f" ]] || continue
  ditto "$f" "$OUT/Prebuilt/Resources/$(basename "$f")"
done

# 6. App sources compiled remotely: none of the app's own (its delegates are prebuilt, above); one Swift file keeps the
#    target's Swift linking (the prebuilt objects are Swift).
cat > "$OUT/App/AppDelegate.swift" <<'SWIFT'
// The app delegate and scene delegate are prebuilt (Prebuilt/lib/libAstryxRNPrebuilt.a: the generated shell's one-line
// subclasses of the platform's AstryxAppDelegate and AstryxSceneDelegate, with @main). This file only keeps Swift on.
SWIFT
for f in Images.xcassets LaunchScreen.storyboard PrivacyInfo.xcprivacy; do
  ditto "$IOS/$MODULE/$f" "$OUT/App/$f"
done
HAS_STRINGS=0
if [[ -f "$IOS/$MODULE/InfoPlist.xcstrings" ]]; then ditto "$IOS/$MODULE/InfoPlist.xcstrings" "$OUT/App/InfoPlist.xcstrings"; HAS_STRINGS=1; fi
if [[ -f "$IOS/$MODULE/$MODULE.entitlements" ]]; then printf 'warning: %s carries entitlements; the hermetic export does not sign with them (the distribution service signs)\n' "$MODULE" >&2; fi
PLIST="$OUT/App/Info.plist"
cp "$IOS/$MODULE/Info.plist" "$PLIST"
pb() { /usr/libexec/PlistBuddy -c "$1" "$PLIST"; }
pb 'Delete :AstryxMetroPort' 2>/dev/null || true
[[ -z "$DISPLAY_NAME" ]] || pb "Set :CFBundleDisplayName $DISPLAY_NAME"
DISPLAY_NAME="$(/usr/libexec/PlistBuddy -c 'Print :CFBundleDisplayName' "$PLIST" 2>/dev/null || printf %s "$NAME")"
# SceneDelegate was compiled in the reference app's module.
pb "Set :UIApplicationSceneManifest:UISceneConfigurations:UIWindowSceneSessionRoleApplication:0:UISceneDelegateClassName $MODULE.SceneDelegate"
pb "Add :AstryxExportSourceCommit string $SHA"
pb "Set :CFBundleVersion $BUILD_NUMBER"
plutil -lint "$PLIST" >/dev/null

cat > "$OUT/Prebuilt/Prebuilt.xcconfig" <<EOF
// Generated by hermetic-ios.sh (@astryxdesign/react-native) from $SHORT. Do not edit by hand.
LIBRARY_SEARCH_PATHS = \$(inherited) "\$(PROJECT_DIR)/Prebuilt/lib" "\$(TOOLCHAIN_DIR)/usr/lib/swift/\$(PLATFORM_NAME)" /usr/lib/swift
FRAMEWORK_SEARCH_PATHS = \$(inherited) "\$(PROJECT_DIR)/Prebuilt/Frameworks"
OTHER_LDFLAGS = \$(inherited) -ObjC -lc++ -lAstryxRNPrebuilt$FRAMEWORK_FLAGS$SYSTEM_FRAMEWORKS
LD_RUNPATH_SEARCH_PATHS = \$(inherited) /usr/lib/swift @executable_path/Frameworks
ALWAYS_EMBED_SWIFT_STANDARD_LIBRARIES = YES
EOF

cat > "$OUT/Prebuilt/embed.sh" <<'EOF'
#!/bin/sh
# Copies the prebuilt React Native runtime into the app bundle. Runs as a build
# phase; needs nothing beyond macOS and Xcode.
set -eu
SRC="${PROJECT_DIR}/Prebuilt"
RES="${TARGET_BUILD_DIR}/${UNLOCALIZED_RESOURCES_FOLDER_PATH}"
FWK="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}"
mkdir -p "$RES" "$FWK"
ditto "$SRC/Resources" "$RES"
for fw in "$SRC/Frameworks/"*.framework; do
  dest="$FWK/$(basename "$fw")"
  rm -rf "$dest"
  ditto "$fw" "$dest"
  if [ "${CODE_SIGNING_ALLOWED:-NO}" = YES ] && [ -n "${EXPANDED_CODE_SIGN_IDENTITY:-}" ]; then
    codesign --force --sign "$EXPANDED_CODE_SIGN_IDENTITY" --preserve-metadata=identifier,entitlements,flags --timestamp=none "$dest"
  fi
done
EOF
chmod +x "$OUT/Prebuilt/embed.sh"

# 7. The Xcode project: explicit groups (no synchronized folders), one app target, one shared scheme.
PROJ="$OUT/$NAME.xcodeproj"
mkdir -p "$PROJ/xcshareddata/xcschemes"
# The pbxproj needs literal tabs; the source spells them @TAB@ (a source-tree lint refuses literal tabs, TXT2) and sed
# writes them back, so the file Xcode reads is unchanged.
TAB="$(printf '\t')"
sed -e "s/__NAME__/$NAME/g" -e "s/__BUNDLE_ID__/$BUNDLE_ID/g" -e "s/@TAB@/$TAB/g" -e "s/__MARKETING_VERSION__/$MARKETING_VERSION/g" -e "s/__DEPLOYMENT_TARGET__/$DEPLOYMENT_TARGET/g" > "$PROJ/project.pbxproj" <<'EOF'
// !$*UTF8*$!
{
@TAB@archiveVersion = 1;
@TAB@classes = {
@TAB@};
@TAB@objectVersion = 56;
@TAB@objects = {

/* Begin PBXBuildFile section */
@TAB@@TAB@A57A00000000000000000101 /* AppDelegate.swift in Sources */ = {isa = PBXBuildFile; fileRef = A57A00000000000000000201 /* AppDelegate.swift */; };
@TAB@@TAB@A57A00000000000000000102 /* Images.xcassets in Resources */ = {isa = PBXBuildFile; fileRef = A57A00000000000000000202 /* Images.xcassets */; };
@TAB@@TAB@A57A00000000000000000103 /* LaunchScreen.storyboard in Resources */ = {isa = PBXBuildFile; fileRef = A57A00000000000000000203 /* LaunchScreen.storyboard */; };
@TAB@@TAB@A57A00000000000000000104 /* InfoPlist.xcstrings in Resources */ = {isa = PBXBuildFile; fileRef = A57A00000000000000000204 /* InfoPlist.xcstrings */; };
@TAB@@TAB@A57A00000000000000000105 /* PrivacyInfo.xcprivacy in Resources */ = {isa = PBXBuildFile; fileRef = A57A00000000000000000205 /* PrivacyInfo.xcprivacy */; };
/* End PBXBuildFile section */

/* Begin PBXFileReference section */
@TAB@@TAB@A57A00000000000000000201 /* AppDelegate.swift */ = {isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = AppDelegate.swift; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000202 /* Images.xcassets */ = {isa = PBXFileReference; lastKnownFileType = folder.assetcatalog; path = Images.xcassets; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000203 /* LaunchScreen.storyboard */ = {isa = PBXFileReference; lastKnownFileType = file.storyboard; path = LaunchScreen.storyboard; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000204 /* InfoPlist.xcstrings */ = {isa = PBXFileReference; lastKnownFileType = text.json.xcstrings; path = InfoPlist.xcstrings; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000205 /* PrivacyInfo.xcprivacy */ = {isa = PBXFileReference; lastKnownFileType = text.xml; path = PrivacyInfo.xcprivacy; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000206 /* Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = Info.plist; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000207 /* Prebuilt.xcconfig */ = {isa = PBXFileReference; lastKnownFileType = text.xcconfig; path = Prebuilt.xcconfig; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000208 /* embed.sh */ = {isa = PBXFileReference; lastKnownFileType = text.script.sh; path = embed.sh; sourceTree = "<group>"; };
@TAB@@TAB@A57A00000000000000000209 /* __NAME__.app */ = {isa = PBXFileReference; explicitFileType = wrapper.application; includeInIndex = 0; path = __NAME__.app; sourceTree = BUILT_PRODUCTS_DIR; };
/* End PBXFileReference section */

/* Begin PBXFrameworksBuildPhase section */
@TAB@@TAB@A57A00000000000000000301 /* Frameworks */ = {
@TAB@@TAB@@TAB@isa = PBXFrameworksBuildPhase;
@TAB@@TAB@@TAB@buildActionMask = 2147483647;
@TAB@@TAB@@TAB@files = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@runOnlyForDeploymentPostprocessing = 0;
@TAB@@TAB@};
/* End PBXFrameworksBuildPhase section */

/* Begin PBXGroup section */
@TAB@@TAB@A57A00000000000000000401 = {
@TAB@@TAB@@TAB@isa = PBXGroup;
@TAB@@TAB@@TAB@children = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000402 /* App */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000403 /* Prebuilt */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000404 /* Products */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@sourceTree = "<group>";
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000402 /* App */ = {
@TAB@@TAB@@TAB@isa = PBXGroup;
@TAB@@TAB@@TAB@children = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000201 /* AppDelegate.swift */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000202 /* Images.xcassets */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000203 /* LaunchScreen.storyboard */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000204 /* InfoPlist.xcstrings */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000205 /* PrivacyInfo.xcprivacy */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000206 /* Info.plist */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@path = App;
@TAB@@TAB@@TAB@sourceTree = "<group>";
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000403 /* Prebuilt */ = {
@TAB@@TAB@@TAB@isa = PBXGroup;
@TAB@@TAB@@TAB@children = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000207 /* Prebuilt.xcconfig */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000208 /* embed.sh */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@path = Prebuilt;
@TAB@@TAB@@TAB@sourceTree = "<group>";
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000404 /* Products */ = {
@TAB@@TAB@@TAB@isa = PBXGroup;
@TAB@@TAB@@TAB@children = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000209 /* __NAME__.app */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@name = Products;
@TAB@@TAB@@TAB@sourceTree = "<group>";
@TAB@@TAB@};
/* End PBXGroup section */

/* Begin PBXNativeTarget section */
@TAB@@TAB@A57A00000000000000000501 /* __NAME__ */ = {
@TAB@@TAB@@TAB@isa = PBXNativeTarget;
@TAB@@TAB@@TAB@buildConfigurationList = A57A00000000000000000802 /* Build configuration list for PBXNativeTarget "__NAME__" */;
@TAB@@TAB@@TAB@buildPhases = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000601 /* Sources */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000301 /* Frameworks */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000602 /* Resources */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000603 /* Embed prebuilt React Native runtime */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@buildRules = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@dependencies = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@name = __NAME__;
@TAB@@TAB@@TAB@productName = __NAME__;
@TAB@@TAB@@TAB@productReference = A57A00000000000000000209 /* __NAME__.app */;
@TAB@@TAB@@TAB@productType = "com.apple.product-type.application";
@TAB@@TAB@};
/* End PBXNativeTarget section */

/* Begin PBXProject section */
@TAB@@TAB@A57A00000000000000000701 /* Project object */ = {
@TAB@@TAB@@TAB@isa = PBXProject;
@TAB@@TAB@@TAB@attributes = {
@TAB@@TAB@@TAB@@TAB@BuildIndependentTargetsInParallel = 1;
@TAB@@TAB@@TAB@@TAB@LastSwiftUpdateCheck = 2600;
@TAB@@TAB@@TAB@@TAB@LastUpgradeCheck = 2600;
@TAB@@TAB@@TAB@};
@TAB@@TAB@@TAB@buildConfigurationList = A57A00000000000000000801 /* Build configuration list for PBXProject "__NAME__" */;
@TAB@@TAB@@TAB@compatibilityVersion = "Xcode 14.0";
@TAB@@TAB@@TAB@developmentRegion = en;
@TAB@@TAB@@TAB@hasScannedForEncodings = 0;
@TAB@@TAB@@TAB@knownRegions = (
@TAB@@TAB@@TAB@@TAB@en,
@TAB@@TAB@@TAB@@TAB@Base,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@mainGroup = A57A00000000000000000401;
@TAB@@TAB@@TAB@productRefGroup = A57A00000000000000000404 /* Products */;
@TAB@@TAB@@TAB@projectDirPath = "";
@TAB@@TAB@@TAB@projectRoot = "";
@TAB@@TAB@@TAB@targets = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000501 /* __NAME__ */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@};
/* End PBXProject section */

/* Begin PBXResourcesBuildPhase section */
@TAB@@TAB@A57A00000000000000000602 /* Resources */ = {
@TAB@@TAB@@TAB@isa = PBXResourcesBuildPhase;
@TAB@@TAB@@TAB@buildActionMask = 2147483647;
@TAB@@TAB@@TAB@files = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000102 /* Images.xcassets in Resources */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000103 /* LaunchScreen.storyboard in Resources */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000104 /* InfoPlist.xcstrings in Resources */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000105 /* PrivacyInfo.xcprivacy in Resources */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@runOnlyForDeploymentPostprocessing = 0;
@TAB@@TAB@};
/* End PBXResourcesBuildPhase section */

/* Begin PBXShellScriptBuildPhase section */
@TAB@@TAB@A57A00000000000000000603 /* Embed prebuilt React Native runtime */ = {
@TAB@@TAB@@TAB@isa = PBXShellScriptBuildPhase;
@TAB@@TAB@@TAB@alwaysOutOfDate = 1;
@TAB@@TAB@@TAB@buildActionMask = 2147483647;
@TAB@@TAB@@TAB@files = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@inputFileListPaths = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@inputPaths = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@name = "Embed prebuilt React Native runtime";
@TAB@@TAB@@TAB@outputFileListPaths = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@outputPaths = (
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@runOnlyForDeploymentPostprocessing = 0;
@TAB@@TAB@@TAB@shellPath = /bin/sh;
@TAB@@TAB@@TAB@shellScript = "/bin/sh \"${PROJECT_DIR}/Prebuilt/embed.sh\"\n";
@TAB@@TAB@@TAB@showEnvVarsInLog = 0;
@TAB@@TAB@};
/* End PBXShellScriptBuildPhase section */

/* Begin PBXSourcesBuildPhase section */
@TAB@@TAB@A57A00000000000000000601 /* Sources */ = {
@TAB@@TAB@@TAB@isa = PBXSourcesBuildPhase;
@TAB@@TAB@@TAB@buildActionMask = 2147483647;
@TAB@@TAB@@TAB@files = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000101 /* AppDelegate.swift in Sources */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@runOnlyForDeploymentPostprocessing = 0;
@TAB@@TAB@};
/* End PBXSourcesBuildPhase section */

/* Begin XCBuildConfiguration section */
@TAB@@TAB@A57A00000000000000000901 /* Debug */ = {
@TAB@@TAB@@TAB@isa = XCBuildConfiguration;
@TAB@@TAB@@TAB@buildSettings = {
@TAB@@TAB@@TAB@@TAB@ALWAYS_SEARCH_USER_PATHS = NO;
@TAB@@TAB@@TAB@@TAB@CLANG_CXX_LANGUAGE_STANDARD = "c++20";
@TAB@@TAB@@TAB@@TAB@CLANG_CXX_LIBRARY = "libc++";
@TAB@@TAB@@TAB@@TAB@CLANG_ENABLE_MODULES = YES;
@TAB@@TAB@@TAB@@TAB@CLANG_ENABLE_OBJC_ARC = YES;
@TAB@@TAB@@TAB@@TAB@COPY_PHASE_STRIP = NO;
@TAB@@TAB@@TAB@@TAB@DEBUG_INFORMATION_FORMAT = dwarf;
@TAB@@TAB@@TAB@@TAB@ENABLE_STRICT_OBJC_MSGSEND = YES;
@TAB@@TAB@@TAB@@TAB@ENABLE_TESTABILITY = YES;
@TAB@@TAB@@TAB@@TAB@ENABLE_USER_SCRIPT_SANDBOXING = NO;
@TAB@@TAB@@TAB@@TAB@GCC_OPTIMIZATION_LEVEL = 0;
@TAB@@TAB@@TAB@@TAB@IPHONEOS_DEPLOYMENT_TARGET = __DEPLOYMENT_TARGET__;
@TAB@@TAB@@TAB@@TAB@ONLY_ACTIVE_ARCH = YES;
@TAB@@TAB@@TAB@@TAB@SDKROOT = iphoneos;
@TAB@@TAB@@TAB@@TAB@SWIFT_ACTIVE_COMPILATION_CONDITIONS = DEBUG;
@TAB@@TAB@@TAB@@TAB@SWIFT_OPTIMIZATION_LEVEL = "-Onone";
@TAB@@TAB@@TAB@};
@TAB@@TAB@@TAB@name = Debug;
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000902 /* Release */ = {
@TAB@@TAB@@TAB@isa = XCBuildConfiguration;
@TAB@@TAB@@TAB@buildSettings = {
@TAB@@TAB@@TAB@@TAB@ALWAYS_SEARCH_USER_PATHS = NO;
@TAB@@TAB@@TAB@@TAB@CLANG_CXX_LANGUAGE_STANDARD = "c++20";
@TAB@@TAB@@TAB@@TAB@CLANG_CXX_LIBRARY = "libc++";
@TAB@@TAB@@TAB@@TAB@CLANG_ENABLE_MODULES = YES;
@TAB@@TAB@@TAB@@TAB@CLANG_ENABLE_OBJC_ARC = YES;
@TAB@@TAB@@TAB@@TAB@COPY_PHASE_STRIP = YES;
@TAB@@TAB@@TAB@@TAB@DEBUG_INFORMATION_FORMAT = "dwarf-with-dsym";
@TAB@@TAB@@TAB@@TAB@ENABLE_NS_ASSERTIONS = NO;
@TAB@@TAB@@TAB@@TAB@ENABLE_STRICT_OBJC_MSGSEND = YES;
@TAB@@TAB@@TAB@@TAB@ENABLE_USER_SCRIPT_SANDBOXING = NO;
@TAB@@TAB@@TAB@@TAB@IPHONEOS_DEPLOYMENT_TARGET = __DEPLOYMENT_TARGET__;
@TAB@@TAB@@TAB@@TAB@SDKROOT = iphoneos;
@TAB@@TAB@@TAB@@TAB@SWIFT_COMPILATION_MODE = wholemodule;
@TAB@@TAB@@TAB@@TAB@SWIFT_OPTIMIZATION_LEVEL = "-O";
@TAB@@TAB@@TAB@@TAB@VALIDATE_PRODUCT = YES;
@TAB@@TAB@@TAB@};
@TAB@@TAB@@TAB@name = Release;
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000903 /* Debug */ = {
@TAB@@TAB@@TAB@isa = XCBuildConfiguration;
@TAB@@TAB@@TAB@baseConfigurationReference = A57A00000000000000000207 /* Prebuilt.xcconfig */;
@TAB@@TAB@@TAB@buildSettings = {
@TAB@@TAB@@TAB@@TAB@ARCHS = arm64;
@TAB@@TAB@@TAB@@TAB@ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
@TAB@@TAB@@TAB@@TAB@CODE_SIGN_STYLE = Automatic;
@TAB@@TAB@@TAB@@TAB@CURRENT_PROJECT_VERSION = 1;
@TAB@@TAB@@TAB@@TAB@ENABLE_BITCODE = NO;
@TAB@@TAB@@TAB@@TAB@GENERATE_INFOPLIST_FILE = NO;
@TAB@@TAB@@TAB@@TAB@INFOPLIST_FILE = App/Info.plist;
@TAB@@TAB@@TAB@@TAB@MARKETING_VERSION = __MARKETING_VERSION__;
@TAB@@TAB@@TAB@@TAB@PRODUCT_BUNDLE_IDENTIFIER = "__BUNDLE_ID__";
@TAB@@TAB@@TAB@@TAB@PRODUCT_NAME = __NAME__;
@TAB@@TAB@@TAB@@TAB@SUPPORTED_PLATFORMS = iphoneos;
@TAB@@TAB@@TAB@@TAB@SWIFT_VERSION = 5.0;
@TAB@@TAB@@TAB@@TAB@TARGETED_DEVICE_FAMILY = "1,2";
@TAB@@TAB@@TAB@@TAB@VERSIONING_SYSTEM = "apple-generic";
@TAB@@TAB@@TAB@};
@TAB@@TAB@@TAB@name = Debug;
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000904 /* Release */ = {
@TAB@@TAB@@TAB@isa = XCBuildConfiguration;
@TAB@@TAB@@TAB@baseConfigurationReference = A57A00000000000000000207 /* Prebuilt.xcconfig */;
@TAB@@TAB@@TAB@buildSettings = {
@TAB@@TAB@@TAB@@TAB@ARCHS = arm64;
@TAB@@TAB@@TAB@@TAB@ASSETCATALOG_COMPILER_APPICON_NAME = AppIcon;
@TAB@@TAB@@TAB@@TAB@CODE_SIGN_STYLE = Automatic;
@TAB@@TAB@@TAB@@TAB@CURRENT_PROJECT_VERSION = 1;
@TAB@@TAB@@TAB@@TAB@ENABLE_BITCODE = NO;
@TAB@@TAB@@TAB@@TAB@GENERATE_INFOPLIST_FILE = NO;
@TAB@@TAB@@TAB@@TAB@INFOPLIST_FILE = App/Info.plist;
@TAB@@TAB@@TAB@@TAB@MARKETING_VERSION = __MARKETING_VERSION__;
@TAB@@TAB@@TAB@@TAB@PRODUCT_BUNDLE_IDENTIFIER = "__BUNDLE_ID__";
@TAB@@TAB@@TAB@@TAB@PRODUCT_NAME = __NAME__;
@TAB@@TAB@@TAB@@TAB@SUPPORTED_PLATFORMS = iphoneos;
@TAB@@TAB@@TAB@@TAB@SWIFT_VERSION = 5.0;
@TAB@@TAB@@TAB@@TAB@TARGETED_DEVICE_FAMILY = "1,2";
@TAB@@TAB@@TAB@@TAB@VERSIONING_SYSTEM = "apple-generic";
@TAB@@TAB@@TAB@};
@TAB@@TAB@@TAB@name = Release;
@TAB@@TAB@};
/* End XCBuildConfiguration section */

/* Begin XCConfigurationList section */
@TAB@@TAB@A57A00000000000000000801 /* Build configuration list for PBXProject "__NAME__" */ = {
@TAB@@TAB@@TAB@isa = XCConfigurationList;
@TAB@@TAB@@TAB@buildConfigurations = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000901 /* Debug */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000902 /* Release */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@defaultConfigurationIsVisible = 0;
@TAB@@TAB@@TAB@defaultConfigurationName = Release;
@TAB@@TAB@};
@TAB@@TAB@A57A00000000000000000802 /* Build configuration list for PBXNativeTarget "__NAME__" */ = {
@TAB@@TAB@@TAB@isa = XCConfigurationList;
@TAB@@TAB@@TAB@buildConfigurations = (
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000903 /* Debug */,
@TAB@@TAB@@TAB@@TAB@A57A00000000000000000904 /* Release */,
@TAB@@TAB@@TAB@);
@TAB@@TAB@@TAB@defaultConfigurationIsVisible = 0;
@TAB@@TAB@@TAB@defaultConfigurationName = Release;
@TAB@@TAB@};
/* End XCConfigurationList section */
@TAB@};
@TAB@rootObject = A57A00000000000000000701 /* Project object */;
}
EOF

sed -e "s/__NAME__/$NAME/g" > "$PROJ/xcshareddata/xcschemes/$NAME.xcscheme" <<'EOF'
<?xml version="1.0" encoding="UTF-8"?>
<Scheme
   LastUpgradeVersion = "2600"
   version = "1.7">
   <BuildAction
      parallelizeBuildables = "YES"
      buildImplicitDependencies = "YES">
      <BuildActionEntries>
         <BuildActionEntry
            buildForTesting = "YES"
            buildForRunning = "YES"
            buildForProfiling = "YES"
            buildForArchiving = "YES"
            buildForAnalyzing = "YES">
            <BuildableReference
               BuildableIdentifier = "primary"
               BlueprintIdentifier = "A57A00000000000000000501"
               BuildableName = "__NAME__.app"
               BlueprintName = "__NAME__"
               ReferencedContainer = "container:__NAME__.xcodeproj">
            </BuildableReference>
         </BuildActionEntry>
      </BuildActionEntries>
   </BuildAction>
   <TestAction
      buildConfiguration = "Debug"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      shouldUseLaunchSchemeArgsEnv = "YES">
   </TestAction>
   <LaunchAction
      buildConfiguration = "Release"
      selectedDebuggerIdentifier = "Xcode.DebuggerFoundation.Debugger.LLDB"
      selectedLauncherIdentifier = "Xcode.DebuggerFoundation.Launcher.LLDB"
      launchStyle = "0"
      useCustomWorkingDirectory = "NO"
      ignoresPersistentStateOnLaunch = "NO"
      debugDocumentVersioning = "YES"
      debugServiceExtension = "internal"
      allowLocationSimulation = "YES">
      <BuildableProductRunnable
         runnableDebuggingMode = "0">
         <BuildableReference
            BuildableIdentifier = "primary"
            BlueprintIdentifier = "A57A00000000000000000501"
            BuildableName = "__NAME__.app"
            BlueprintName = "__NAME__"
            ReferencedContainer = "container:__NAME__.xcodeproj">
         </BuildableReference>
      </BuildableProductRunnable>
   </LaunchAction>
   <ProfileAction
      buildConfiguration = "Release"
      shouldUseLaunchSchemeArgsEnv = "YES"
      savedToolIdentifier = ""
      useCustomWorkingDirectory = "NO"
      debugDocumentVersioning = "YES">
   </ProfileAction>
   <AnalyzeAction
      buildConfiguration = "Debug">
   </AnalyzeAction>
   <ArchiveAction
      buildConfiguration = "Release"
      revealArchiveInOrganizer = "YES">
   </ArchiveAction>
</Scheme>
EOF
if [[ "$HAS_STRINGS" == 0 ]]; then grep -v "InfoPlist.xcstrings" "$PROJ/project.pbxproj" > "$PROJ/project.pbxproj.tmp" && mv "$PROJ/project.pbxproj.tmp" "$PROJ/project.pbxproj"; fi
plutil -lint "$PROJ/project.pbxproj" >/dev/null

# 8. Manifest: what was exported, from where, and how big it is.
(
  cd "$OUT"
  printf 'source_commit %s\nxcode %s\n' "$SHA" "$XCODE_VERSION"
  printf 'static_libraries'; for l in "${LIBS[@]}"; do printf ' %s' "$(basename "$l")"; done; printf ' AppDelegate.o SceneDelegate.o\n'
  printf 'export_size %s\n' "$(du -sh . | awk '{print $1}')"
  find Prebuilt -type f -size +9M -exec sh -c 'printf "large_file %s %s\n" "$1" "$(du -h "$1" | cut -f1)"' _ {} \;
) > "$OUT/Prebuilt/MANIFEST.txt"
cat "$OUT/Prebuilt/MANIFEST.txt"

# 9. Optional: build the export the way the remote builder does.
if [[ "$VERIFY" == 1 ]]; then
  VDD="$WORK/verify"
  rm -rf "$VDD"
  # Copy first so the verification build cannot write into the export.
  VSRC="$WORK/verify-src/$NAME"
  rm -rf "$WORK/verify-src"; mkdir -p "$(dirname "$VSRC")"; ditto "$OUT" "$VSRC"
  env -i HOME="$HOME" PATH=/usr/bin:/bin:/usr/sbin:/sbin ${DEVELOPER_DIR:+DEVELOPER_DIR="$DEVELOPER_DIR"} \
    xcodebuild -project "$VSRC/$NAME.xcodeproj" -configuration Release -scheme "$NAME" \
    -derivedDataPath "$VDD" -destination generic/platform=iOS -jobs "$JOBS" CODE_SIGNING_ALLOWED=NO \
    "INFOPLIST_KEY_CFBundleDisplayName=$DISPLAY_NAME"
  VAPP="$VDD/Build/Products/Release-iphoneos/$NAME.app"
  # The runtime frameworks the reference app embeds (React.framework only with React Native's prebuilt core: built
  # from source, React is static pod libraries inside libAstryxRNPrebuilt.a).
  # Assets.car and assets/ only when the reference app has them (an app without an icon set or bundled images has neither).
  REQUIRED=("$NAME" main.jsbundle)
  for f in assets Assets.car; do [[ ! -e "$APP/$f" ]] || REQUIRED+=("$f"); done
  for f in "${REQUIRED[@]}" $(cd "$APP" && ls -d Frameworks/*.framework 2>/dev/null); do
    [[ -e "$VAPP/$f" ]] || die "verification: $f missing from $VAPP"
  done
  [[ -e "$VAPP/Frameworks/hermesvm.framework" ]] || die "verification: Frameworks/hermesvm.framework missing from $VAPP"
  # Same bundle contents as the reference app, apart from the executable's name.
  diff <(cd "$APP" && find . | grep -v -e "^./$MODULE\$" -e '_CodeSignature' | sort) \
       <(cd "$VAPP" && find . | grep -v -e "^./$NAME\$" -e '_CodeSignature' | sort) \
    && printf 'verification: bundle layout matches the reference app\n' \
    || printf 'verification: bundle layout differs from the reference app (see above)\n' >&2
  printf 'verification: built %s (%s)\n' "$VAPP" "$(du -sh "$VAPP" | awk '{print $1}')"
fi
printf 'Exported %s to %s\n' "$SHORT" "$OUT"
