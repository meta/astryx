#!/usr/bin/env bash
# Copyright (c) Meta Platforms, Inc. and affiliates.

# Export a React Native app with a generated Astryx shell as a hermetic Android
# Gradle project for a prototype distribution service whose build machines run
# only `./gradlew assembleRelease` in the prototype folder, with Maven (through
# the service's mirror) but no Node, Metro, NDK or React Native Gradle plugin.
#
# This machine does the React Native work once: the app's install (pnpm when the ref has a pnpm-lock.yaml, else npm ci), the generated shell
# (platform/shell/cli.js --platform android), a Release arm64-v8a build (Metro +
# Hermes bytecode, codegen, every autolinked module). The export keeps what that
# build made and the remote builder cannot:
#   app/libs/app-classes.jar     the app module's compiled Kotlin/Java (MainActivity, MainApplication,
#                                autolinking's PackageList and entry point, BuildConfig), without its R class
#   app/libs/<module>.aar        every autolinked React Native module, as built here
#   app/src/main/jniLibs/        the app's own native libraries (libappmodules.so, codegen) for arm64-v8a
#   app/src/main/assets/         the Hermes bundle and fonts; res/ the shell's resources and the bundle's images
#   app/build.gradle.kts         every other runtime dependency (react-android, hermes-android, AndroidX …)
#                                pinned to the exact version this build resolved, non-transitive, from Maven
# The remote builder signs the APK; the export carries no key.
#
# Usage:
#   hermetic-android.sh --name <project-name> --application-id <id> --out <dir> (--app-dir <dir> | --repo <dir>) [options]
# Source, one of:
#   --app-dir <dir>        an app already built: see below
#   --repo <dir>           a git repository: export --app at --ref from its committed files (git archive of the app,
#                          packages/ and scripts/, the app's install (pnpm or npm ci by lockfile), then the app's scripts/android.sh Release build)
# Options:
#   --app <path>           with --repo: the app folder in the repository (default: the folder the repository's `.doc-app` file names)
#   --ref <git-ref>        with --repo: commit to export (default: HEAD)
#   --version-code <n>     Android versionCode, e.g. the build number (default: 1)
#   --display-name <name>  launcher label (default: Astryx)
#   --work <dir>           scratch directory (default: a new temporary directory)
#   --reuse-build          reuse an existing reference build in --work (skip the install and the app build)
# --app-dir <dir>: <dir> holds package.json and android/ (the generated shell) with a Release build for --application-id
# and --version-code, arm64-v8a at least: in android/, ./gradlew -PastryxApplicationId=<id> -PastryxVersionCode=<n>
# -PreactNativeArchitectures=arm64-v8a :app:assembleRelease. No git, npm or pnpm needed.
#   --verify               build the export alone the way the remote builder does and compare its APK
#                          with the reference APK (native libraries, assets, package, versionCode)
#   --workers <1-4>        Gradle workers (default: 4)
# Metro's transform workers for the Release bundle: METRO_MAX_WORKERS, else ASTRYX_SLOT_MAX_WORKERS, else 8.
# --out is the prototype folder; the remote builder expects it to be named <project-name>. Only the export's own
# entries in it are replaced. JAVA_HOME (JDK 17) and ANDROID_HOME (or ANDROID_SDK_ROOT) select the toolchain; runs on
# macOS or Linux.
set -euo pipefail

REPO=''
APP_REL=''
APP_DIR='' REF=HEAD NAME='' APP_ID='' OUT='' VERSION_CODE=1 DISPLAY_NAME=Astryx WORK='' REUSE=0 VERIFY=0 WORKERS=4

usage() { sed -n '4,/^set -euo/p' "$0" | sed '$d' | sed 's/^# \{0,1\}//'; }
die() { printf 'hermetic-android-export: %s\n' "$*" >&2; exit 1; }

while [[ $# -gt 0 ]]; do
  case "$1" in
    --ref) REF="$2"; shift 2 ;;
    --repo) REPO="$2"; shift 2 ;;
    --app) APP_REL="$2"; shift 2 ;;
    --name) NAME="$2"; shift 2 ;;
    --application-id) APP_ID="$2"; shift 2 ;;
    --out) OUT="$2"; shift 2 ;;
    --version-code) VERSION_CODE="$2"; shift 2 ;;
    --display-name) DISPLAY_NAME="$2"; shift 2 ;;
    --work) WORK="$2"; shift 2 ;;
    --reuse-build) REUSE=1; shift ;;
    --app-dir) APP_DIR="$2"; shift 2 ;;
    --verify) VERIFY=1; shift ;;
    --workers) WORKERS="$2"; shift 2 ;;
    -h|--help) usage; exit 0 ;;
    *) usage >&2; die "unknown argument: $1" ;;
  esac
done
[[ -n "$NAME" && -n "$APP_ID" && -n "$OUT" ]] || { usage >&2; die '--name, --application-id and --out are required'; }
[[ -n "$APP_DIR" || -n "$REPO" ]] || { usage >&2; die 'one of --app-dir or --repo is required'; }
[[ -z "$APP_DIR" || -z "$REPO" ]] || die '--app-dir and --repo are exclusive'
# The default app folder is the repository's example app, as its root `.doc-app` file names it.
[[ -n "$APP_REL" ]] || APP_REL="$(head -n1 "$(dirname "$0")/../../../../.doc-app" 2>/dev/null || echo app)"
[[ "$APP_REL" =~ ^[A-Za-z0-9_./-]+$ && "$APP_REL" != /* && "$APP_REL" != *..* ]] || die "invalid --app: $APP_REL"
[[ "$NAME" =~ ^[A-Za-z0-9_]+$ ]] || die "--name must be letters, digits and underscores: $NAME"
[[ "$APP_ID" =~ ^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$ ]] || die "invalid --application-id: $APP_ID"
[[ "$VERSION_CODE" =~ ^[1-9][0-9]{0,8}$ ]] || die "--version-code must be a positive integer: $VERSION_CODE"
[[ "$WORKERS" =~ ^[1-4]$ ]] || die '--workers must be between 1 and 4'
[[ "$DISPLAY_NAME" != *[\<\>\&\"\']* ]] || die '--display-name must not contain < > & or quotes'
# Metro's transform workers for the reference build's Release bundle (React Native's bundle task, the shell's react {}
# block): ASTRYX_SLOT_MAX_WORKERS (a shared build machine's bound), else 8, unless METRO_MAX_WORKERS is set. Exported as
# METRO_MAX_WORKERS too, which every generated shell's react {} block reads (refs from before ASTRYX_SLOT_MAX_WORKERS).
export ASTRYX_SLOT_MAX_WORKERS="${ASTRYX_SLOT_MAX_WORKERS:-8}"
export METRO_MAX_WORKERS="${METRO_MAX_WORKERS:-$ASTRYX_SLOT_MAX_WORKERS}"
[[ "$METRO_MAX_WORKERS" =~ ^[1-9][0-9]*$ ]] || die "METRO_MAX_WORKERS / ASTRYX_SLOT_MAX_WORKERS must be a whole number, 1 or more: $METRO_MAX_WORKERS"
printf 'Metro workers: %s\n' "$METRO_MAX_WORKERS"

if [[ -z "${JAVA_HOME:-}" && -x /usr/libexec/java_home ]]; then JAVA_HOME="$(/usr/libexec/java_home -v 17 2>/dev/null || true)"; fi
[[ -n "${JAVA_HOME:-}" && -x "$JAVA_HOME/bin/java" ]] || die 'set JAVA_HOME to a JDK 17 installation'
export JAVA_HOME PATH="$JAVA_HOME/bin:$PATH"
SDK="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
if [[ -z "$SDK" ]]; then
  if [[ "$(uname -s)" == Darwin ]]; then SDK="$HOME/Library/Android/sdk"; else SDK="$HOME/Android/Sdk"; fi
fi
[[ -d "$SDK" ]] || die 'set ANDROID_HOME (or ANDROID_SDK_ROOT) to an installed Android SDK'
export ANDROID_HOME="$SDK"
AAPT2="$(ls -d "$SDK"/build-tools/*/ 2>/dev/null | sort -V | tail -1)aapt2"
TOOLS=(node unzip "$JAVA_HOME/bin/jar" "$AAPT2")
[[ -n "$APP_DIR" ]] || TOOLS+=(git tar)
for tool in "${TOOLS[@]}"; do
  command -v "$tool" >/dev/null || die "missing tool: $tool"
done

if [[ -n "$APP_DIR" ]]; then
  [[ -f "$APP_DIR/package.json" && -d "$APP_DIR/android/app" ]] || die "--app-dir needs package.json and android/app: $APP_DIR"
  APP_DIR="$(cd "$APP_DIR" && pwd)"
  SHA="$(git -C "$APP_DIR" rev-parse HEAD 2>/dev/null || echo unversioned)"
  APP_LABEL="$(basename "$APP_DIR")"
else
  REPO="$(cd "$REPO" && git rev-parse --show-toplevel)" || die "--repo is not a git repository: $REPO"
  SHA="$(git -C "$REPO" rev-parse --verify "$REF^{commit}")"
  APP_LABEL="$APP_REL"
fi
SHORT="${SHA:0:8}"
if [[ -z "$WORK" ]]; then WORK="$(mktemp -d "${TMPDIR:-/tmp}/hermetic-android-export.XXXXXX")"; fi
mkdir -p "$WORK"
WORK="$(cd "$WORK" && pwd)"
SRC="$WORK/src"
APPDIR="${APP_DIR:-$SRC/$APP_REL}"
A="$APPDIR/android"
B="$A/app/build"
printf 'Exporting %s (%s) as %s, versionCode %s\nScratch: %s\n' "$APP_LABEL" "$SHORT" "$APP_ID" "$VERSION_CODE" "$WORK"

# Gradle reads ORG_GRADLE_PROJECT_<name> as the project property <name>: the app's build.gradle takes its id and
# versionCode from astryxApplicationId / astryxVersionCode (what a store export passes).
export ORG_GRADLE_PROJECT_astryxApplicationId="$APP_ID" ORG_GRADLE_PROJECT_astryxVersionCode="$VERSION_CODE"

# 1. Reference build (--repo): the app exactly as its scripts/android.sh builds it (shell generated first), Release,
#    arm64-v8a only, from the files of <ref> (never the working tree).
if [[ -z "$APP_DIR" && "$REUSE" == 0 ]]; then
  rm -rf "$SRC"
  mkdir -p "$SRC"
  # scripts/ holds the Metro config's helper; packages/ the library and platform packages the app installs by path.
  git -C "$REPO" archive "$SHA" "$APP_REL" packages scripts | tar -x -C "$SRC"
  # The app installs with the package manager its lockfile names: pnpm (the version package.json's packageManager
  # pins, through corepack; pnpm's default layout) or, for refs from before the move, npm ci.
  if [[ -f "$APPDIR/pnpm-lock.yaml" ]]; then
    command -v corepack >/dev/null || die 'missing tool: corepack (the app installs with pnpm)'
    (cd "$APPDIR" && corepack pnpm install --frozen-lockfile)
  else
    command -v npm >/dev/null || die 'missing tool: npm'
    (cd "$APPDIR" && npm ci --no-audit --no-fund)
  fi
  [[ -f "$APPDIR/scripts/android.sh" ]] || die "--repo mode builds with $APP_REL/scripts/android.sh, which is missing (build the app yourself and use --app-dir)"
  (cd "$APPDIR" && GRADLE_WORKERS="$WORKERS" ANDROID_ABIS=arm64-v8a bash scripts/android.sh Release build)
fi
REF_APK="$B/outputs/apk/release/app-release.apk"
BUNDLE="$B/generated/assets/react/release/index.android.bundle"
[[ -s "$REF_APK" ]] || die "no reference APK: $REF_APK (build it, or run without --reuse-build)"
[[ -s "$BUNDLE" ]] || die "no Release bundle: $BUNDLE"
BADGE="$("$AAPT2" dump badging "$REF_APK" | sed -n 1p)"
case "$BADGE" in *"name='$APP_ID'"*"versionCode='$VERSION_CODE'"*) ;; *) die "the reference APK is not $APP_ID versionCode $VERSION_CODE ($BADGE)" ;; esac
# The app module's namespace (its R and BuildConfig package), from the generated build file.
NAMESPACE="$(sed -n 's/^[[:space:]]*namespace[[:space:]]*=\{0,1\}[[:space:]]*["'"'"']\([A-Za-z0-9_.]*\)["'"'"'].*/\1/p' "$A"/app/build.gradle* 2>/dev/null | sed -n 1p)"
[[ -n "$NAMESPACE" ]] || die "no namespace in $A/app/build.gradle"

# 2. What the remote builder needs from Gradle: the runtime classpath's external modules at their resolved versions,
#    the autolinked library projects (their release AARs built), and the app's manifest placeholders.
cat > "$WORK/export-info.init.gradle" <<'EOF'
gradle.projectsEvaluated {
  // Included builds (React Native's Gradle plugin) have no :app.
  if (rootProject.findProject(':app') == null) return
  def app = rootProject.project(':app')
  def libs = rootProject.subprojects.findAll { it.path != ':app' && it.plugins.hasPlugin('com.android.library') }
  app.tasks.register('astryxExportInfo') {
    libs.each { p -> dependsOn(p.tasks.named('bundleReleaseAar')) }
    doLast {
      app.configurations.getByName('releaseRuntimeClasspath').incoming.resolutionResult.allComponents.each { c ->
        if (c.id instanceof org.gradle.api.artifacts.component.ModuleComponentIdentifier) {
          println "ASTRYXDEP ${c.id.group}:${c.id.module}:${c.id.version}"
        }
      }
      libs.each { p -> println "ASTRYXMOD ${p.name}|${p.layout.buildDirectory.get().asFile}" }
      app.android.defaultConfig.manifestPlaceholders.each { k, v -> println "ASTRYXPH ${k}=${v}" }
      def agp = app.plugins.findPlugin('com.android.application').class.classLoader.loadClass('com.android.Version')
      println "ASTRYXAGP ${agp.getField('ANDROID_GRADLE_PLUGIN_VERSION').get(null)}"
    }
  }
}
EOF
(cd "$A" && sh ./gradlew --offline --no-daemon --console=plain --no-configuration-cache --max-workers="$WORKERS" \
  -I "$WORK/export-info.init.gradle" -PreactNativeArchitectures=arm64-v8a :app:astryxExportInfo \
  > "$WORK/export-info.log" 2>&1) || die "gradle failed ($WORK/export-info.log)"
grep '^ASTRYXDEP ' "$WORK/export-info.log" | sed 's/^ASTRYXDEP //' | LC_ALL=C sort -u > "$WORK/deps.txt"
grep '^ASTRYXMOD ' "$WORK/export-info.log" | sed 's/^ASTRYXMOD //' | LC_ALL=C sort -u > "$WORK/modules.txt"
grep '^ASTRYXPH ' "$WORK/export-info.log" | sed 's/^ASTRYXPH //' > "$WORK/placeholders.txt" || true
[[ -s "$WORK/deps.txt" ]] || die "no dependencies listed ($WORK/export-info.log)"
[[ -s "$WORK/modules.txt" ]] || die "no autolinked modules listed ($WORK/export-info.log)"
grep -q '^com.facebook.react:react-android:' "$WORK/deps.txt" || die 'react-android is not on the runtime classpath'

# 3. Fresh export directory. Only the export's own top-level entries are replaced.
mkdir -p "$OUT"
OUT="$(cd "$OUT" && pwd)"
[[ "$(basename "$OUT")" == "$NAME" ]] || printf 'warning: --out folder %s is not named %s; the remote builder expects them to match\n' "$(basename "$OUT")" "$NAME" >&2
rm -rf "$OUT/app" "$OUT/gradle" "$OUT/gradlew" "$OUT/gradlew.bat" "$OUT/settings.gradle.kts" "$OUT/build.gradle.kts" \
  "$OUT/gradle.properties" "$OUT/PROTOTYPE_README.md"
JNI="$OUT/app/src/main/jniLibs/arm64-v8a"
mkdir -p "$OUT/gradle/wrapper" "$OUT/app/libs" "$JNI" "$OUT/app/src/main/assets" "$OUT/app/src/main/res/values"
cp "$A/gradle/wrapper/gradle-wrapper.jar" "$A/gradle/wrapper/gradle-wrapper.properties" "$OUT/gradle/wrapper/"
cp "$A/gradlew" "$A/gradlew.bat" "$OUT/"
# The remote builder runs ./gradlew, so the exported wrapper is executable even when the app's copy lost its bit.
chmod 0755 "$OUT/gradlew"

# 4. Autolinked modules' AARs; then the native libraries none of the AARs or Maven dependencies carries (the app's own).
MODULES=()
while IFS='|' read -r mod build_dir; do
  aar="$(ls "$build_dir"/outputs/aar/*release.aar 2>/dev/null | sed -n 1p || true)"
  [[ -n "$aar" ]] || die "no release AAR for $mod in $build_dir/outputs/aar"
  cp "$aar" "$OUT/app/libs/$mod.aar"
  MODULES+=("$mod")
done < "$WORK/modules.txt"
CARRIED="$WORK/carried.txt"; : > "$CARRIED"
for f in "$OUT"/app/libs/*.aar; do
  unzip -Z1 "$f" 'jni/arm64-v8a/*.so' 2>/dev/null | sed 's#.*/##' >> "$CARRIED" || true
done
GRADLE_CACHE="${GRADLE_USER_HOME:-$HOME/.gradle}/caches/modules-2/files-2.1"
while IFS= read -r dep; do
  g="${dep%%:*}"; rest="${dep#*:}"; n="${rest%%:*}"; v="${rest#*:}"
  for f in "$GRADLE_CACHE/$g/$n/$v"/*/"$n-$v"*.aar; do
    [[ -f "$f" ]] || continue
    unzip -Z1 "$f" 'jni/arm64-v8a/*.so' 2>/dev/null | sed 's#.*/##' >> "$CARRIED" || true
  done
done < "$WORK/deps.txt"
MERGED="$(ls -d "$B"/intermediates/stripped_native_libs/release/*/out/lib/arm64-v8a 2>/dev/null | sed -n 1p || true)"
[[ -n "$MERGED" ]] || die "no stripped arm64-v8a native libraries under $B/intermediates/stripped_native_libs/release"
for so in "$MERGED"/*.so; do
  base="$(basename "$so")"
  grep -qxF "$base" "$CARRIED" || cp "$so" "$JNI/"
done
[[ -f "$JNI/libappmodules.so" ]] || die 'libappmodules.so missing from the export'

# 5. The app module's classes without its R classes (the export generates R from the same resources and namespace).
CLS="$WORK/classes"; rm -rf "$CLS"; mkdir -p "$CLS"
JAVAC="$(ls -d "$B"/intermediates/javac/release/*/classes 2>/dev/null | sed -n 1p || true)"
[[ -n "$JAVAC" ]] || die "no javac output under $B/intermediates/javac/release"
cp -R "$JAVAC/." "$CLS/"
[[ ! -d "$B/tmp/kotlin-classes/release" ]] || cp -R "$B/tmp/kotlin-classes/release/." "$CLS/"
NSDIR="$CLS/$(printf '%s' "$NAMESPACE" | tr . /)"
[[ -f "$NSDIR/MainActivity.class" && -f "$NSDIR/MainApplication.class" ]] || die "app classes missing from $NSDIR"
find "$NSDIR" -maxdepth 1 \( -name 'R.class' -o -name 'R$*.class' \) -delete
rm -f "$CLS"/META-INF/*.kotlin_module
(cd "$CLS" && "$JAVA_HOME/bin/jar" --create --file "$OUT/app/libs/app-classes.jar" .)

# 6. Resources, assets, manifest.
cp -R "$A/app/src/main/res/." "$OUT/app/src/main/res/"
[[ ! -d "$B/generated/res/react/release" ]] || cp -R "$B/generated/res/react/release/." "$OUT/app/src/main/res/"
RESVALUES="$(ls "$B"/generated/res/resValues/release/values/*.xml 2>/dev/null | sed -n 1p || true)"
if [[ -n "$RESVALUES" ]]; then
  cp "$RESVALUES" "$OUT/app/src/main/res/values/gradle_values.xml"
else
  cat > "$OUT/app/src/main/res/values/gradle_values.xml" <<'EOF'
<?xml version="1.0" encoding="utf-8"?>
<!-- What React Native's Gradle plugin generates: the development server (unused in Release). -->
<resources>
  <integer name="react_native_dev_server_port">8081</integer>
</resources>
EOF
fi
STRINGS="$OUT/app/src/main/res/values/strings.xml"
if grep -q 'name="app_name"' "$STRINGS" 2>/dev/null; then
  sed "s#<string name=\"app_name\">[^<]*</string>#<string name=\"app_name\">$DISPLAY_NAME</string>#" "$STRINGS" > "$STRINGS.tmp" && mv "$STRINGS.tmp" "$STRINGS"
fi
[[ ! -d "$A/app/src/main/assets" ]] || cp -R "$A/app/src/main/assets/." "$OUT/app/src/main/assets/"
cp "$BUNDLE" "$OUT/app/src/main/assets/index.android.bundle"
cp "$A/app/src/main/AndroidManifest.xml" "$OUT/app/src/main/AndroidManifest.xml"

# 7. Gradle project: Android Gradle plugin only (the version the reference build used), Java 17, arm64-v8a.
AGP="$(sed -n 's/^ASTRYXAGP \([0-9][0-9A-Za-z.-]*\)$/\1/p' "$WORK/export-info.log" | sed -n 1p)"
[[ -n "$AGP" ]] || die "could not tell which Android Gradle plugin version the reference build used ($WORK/export-info.log)"
gradle_ext() { sed -n "s/^[[:space:]]*$1[[:space:]]*=[[:space:]]*\"\{0,1\}\([0-9.]*\)\"\{0,1\}.*/\1/p" "$A/build.gradle" | sed -n 1p; }
COMPILE_SDK="$(gradle_ext compileSdkVersion)"; MIN_SDK="$(gradle_ext minSdkVersion)"; TARGET_SDK="$(gradle_ext targetSdkVersion)"
[[ -n "$COMPILE_SDK" && -n "$MIN_SDK" && -n "$TARGET_SDK" ]] || die "could not read the SDK levels from $A/build.gradle"

cat > "$OUT/settings.gradle.kts" <<EOF
// Generated by the hermetic Android export (platform/shell/hermetic-android.sh) from $SHORT. Do not edit by hand.

pluginManagement {
  repositories {
    google()
    mavenCentral()
    gradlePluginPortal()
  }
}

dependencyResolutionManagement {
  repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
  repositories {
    google()
    mavenCentral()
  }
}

rootProject.name = "$NAME"

include(":app")
EOF
cat > "$OUT/build.gradle.kts" <<EOF
// Generated by the hermetic Android export (platform/shell/hermetic-android.sh) from $SHORT. Do not edit by hand.
plugins {
  id("com.android.application") version "$AGP" apply false
}
EOF
printf 'org.gradle.jvmargs=-Xmx4096m -Dfile.encoding=UTF-8\nandroid.useAndroidX=true\nandroid.nonTransitiveRClass=true\n' > "$OUT/gradle.properties"
PLACEHOLDERS=''
HAS_CLEARTEXT=0
while IFS= read -r line; do
  [[ -n "$line" ]] || continue
  key="${line%%=*}"; value="${line#*=}"
  [[ "$key" == usesCleartextTraffic ]] && HAS_CLEARTEXT=1
  esc="$(printf '%s' "$value" | sed 's/\\/\\\\/g; s/"/\\"/g; s/\$/\\$/g')"
  PLACEHOLDERS+="    manifestPlaceholders[\"$key\"] = \"$esc\""$'\n'
done < "$WORK/placeholders.txt"
if [[ "$HAS_CLEARTEXT" == 0 ]]; then
  PLACEHOLDERS+='    // React Native Gradle plugin placeholder: false in Release.'$'\n''    manifestPlaceholders["usesCleartextTraffic"] = "false"'$'\n'
fi
{
  cat <<EOF
// Generated by the hermetic Android export (platform/shell/hermetic-android.sh) from $SHORT. Do not edit by hand.
// The app's compiled classes, autolinked modules, native libraries, bundle and resources, with every other
// runtime dependency at the version the reference build resolved.
plugins {
  id("com.android.application")
}

android {
  namespace = "$NAMESPACE"
  compileSdk = $COMPILE_SDK

  defaultConfig {
    applicationId = "$APP_ID"
    minSdk = $MIN_SDK
    targetSdk = $TARGET_SDK
    versionCode = $VERSION_CODE
    versionName = "1.0"
${PLACEHOLDERS}    ndk { abiFilters += listOf("arm64-v8a") }
  }

  buildTypes { release { isMinifyEnabled = false } }
  // BuildConfig is in app-classes.jar (compiled with the reference build).
  buildFeatures { buildConfig = false }
  lint { checkReleaseBuilds = false }
  packaging { jniLibs { useLegacyPackaging = false } }
  compileOptions {
    sourceCompatibility = JavaVersion.VERSION_17
    targetCompatibility = JavaVersion.VERSION_17
  }
}

dependencies {
  implementation(files("libs/app-classes.jar"))
EOF
  for m in "${MODULES[@]}"; do printf '  implementation(files("libs/%s.aar"))\n' "$m"; done
  sed 's/^\(.*\)$/  implementation("\1") { isTransitive = false }/' "$WORK/deps.txt"
  echo '}'
} > "$OUT/app/build.gradle.kts"

DEP_COUNT="$(wc -l < "$WORK/deps.txt" | tr -d ' ')"
cat > "$OUT/PROTOTYPE_README.md" <<EOF
# $DISPLAY_NAME (React Native app, Android)

Lab app, not an Astryx native support claim. Generated by
the hermetic Android export (\`platform/shell/hermetic-android.sh\` in \`@astryxdesign/react-native\`) from \`$APP_LABEL\` at \`$SHORT\`; do not edit here, re-export instead.

The app's compiled classes, autolinked React Native modules, native libraries (arm64-v8a) and Hermes JavaScript bundle
are prebuilt (\`app/libs\`, \`app/src/main\`); this project only packages them with $DEP_COUNT Maven dependencies pinned
to the versions the reference build resolved. It needs no Node, NDK or React Native Gradle plugin to build:
\`./gradlew assembleRelease\`. Device (arm64-v8a) only; the APK is signed by the build service.

Built with Android Gradle plugin $AGP, compileSdk $COMPILE_SDK, $(sed -n 's/^distributionUrl=.*gradle-\([0-9.]*\)-bin.zip$/Gradle \1/p' "$OUT/gradle/wrapper/gradle-wrapper.properties").
EOF

SIZE="$(du -sh "$OUT" | cut -f1 | tr -d ' ')"
printf 'Exported %s -> %s (%s; %s Maven modules; %s autolinked modules; native: %s)\n' "$SHORT" "$OUT" "$SIZE" "$DEP_COUNT" \
  "${#MODULES[@]}" "$(ls "$JNI" | tr '\n' ' ')"

# 8. Verify: build a copy of the export alone, as the remote builder does, and compare its APK with the reference.
if [[ "$VERIFY" == 1 ]]; then
  V="$WORK/verify/$NAME"
  rm -rf "$WORK/verify"; mkdir -p "$WORK/verify"
  cp -R "$OUT" "$V"
  (cd "$V" && ./gradlew assembleRelease --no-daemon --console=plain --max-workers="$WORKERS" > "$WORK/verify.log" 2>&1) ||
    die "the export does not build ($WORK/verify.log)"
  APK="$(ls "$V"/app/build/outputs/apk/release/*.apk 2>/dev/null | sed -n 1p || true)"
  [[ -s "$APK" ]] || die "the export built no APK ($WORK/verify.log)"
  VB="$("$AAPT2" dump badging "$APK" | sed -n 1p)"
  case "$VB" in *"name='$APP_ID'"*"versionCode='$VERSION_CODE'"*) ;; *) die "export APK identity: $VB" ;; esac
  listing() { unzip -Z1 "$1" | grep -E '^(lib/|assets/)' | grep -v '^assets/dexopt/' | LC_ALL=C sort; }
  listing "$REF_APK" > "$WORK/ref-entries.txt"
  listing "$APK" > "$WORK/export-entries.txt"
  if ! diff -u "$WORK/ref-entries.txt" "$WORK/export-entries.txt" > "$WORK/entries.diff"; then
    die "the export APK's native libraries/assets differ from the reference ($WORK/entries.diff)"
  fi
  cmp -s <(unzip -p "$REF_APK" assets/index.android.bundle) <(unzip -p "$APK" assets/index.android.bundle) ||
    die 'the export APK carries a different JavaScript bundle'
  printf 'Verified: %s (%s) builds alone; %s native libraries and assets match the reference APK.\n' \
    "$(basename "$APK")" "$(du -h "$APK" | cut -f1 | tr -d ' ')" "$(wc -l < "$WORK/export-entries.txt" | tr -d ' ')"
fi
