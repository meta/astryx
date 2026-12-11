# Copyright (c) Meta Platforms, Inc. and affiliates.

# The Podfile helper of @astryxdesign/react-native (native capabilities opted in per app).
#
#   require File.join(File.dirname(`node --print "require.resolve('@astryxdesign/react-native/package.json')"`), 'platform', 'scripts', 'podfile', 'astryx_platform')
#   target 'App' do
#     config = use_native_modules!   # first: it declares the pod's path
#     astryx_capabilities(%w[camera pdf])                        # React's core builds from source; `prebuilt_core: true` links the prebuilt core
#   end
#
# React Native's autolinking links the pod's default subspec, `AstryxPlatform/Core`; this adds one subspec per listed
# capability (`AstryxPlatform/Camera`, …) from the same package, and nothing else. The config plugin writes the call from
# the app's `capabilities` (and `ios.prebuiltCore`). Host declarations (purpose strings, background modes) are the app's: the package's
# declarations/<capability>.json lists them.

require 'json'

# React Native's core (React, the pods from React-Core to React-RCTFabric) **builds from source by default**: React
# Native 0.88's prebuilt Release core is compiled with assertions on (no NS_BLOCK_ASSERTIONS), so RCTViewComponentView's
# `#ifndef NS_BLOCK_ASSERTIONS` checks in mountChildComponentView/unmountChildComponentView run in Release and walk
# `-[UIView subviews]` for every child — O(n²) on the main thread in RCTMountingManager's transaction — and the watchdog
# kills any Release app unmounting a long list (0x8BADF00D): a chat thread, a long feed, not one app's quirk. Built
# from source, Release compiles the core with the Release configuration's ENABLE_NS_ASSERTIONS=NO and those checks are
# gone. The cost is a clean build compiling React's ~690 sources (about two minutes on a 16-core Mac) and any
# precompiled framework modules building from source too; `astryx_capabilities(…, prebuilt_core: true)` is the opt-in for an app
# that takes the prebuilt core for build speed (its Release build keeps the assertions). The choice is applied when
# `astryx_capabilities` runs — before `use_react_native!`, which reads the variable (React Native leaves it '0' or turns
# anything else into '1') — unless the developer set the variable for this `pod install` (`RCT_USE_PREBUILT_RNCORE=1
# pod install`, or `0`): that value, recorded when this file loads, wins either way; an empty value counts as unset. A
# template Podfile's own `ENV['RCT_USE_PREBUILT_RNCORE'] ||= …` default line comes after this require (the config plugin
# keeps it so), which is how a developer's value is told from the template's default. The prebuilt third-party dependencies
# (`RCT_USE_RN_DEP`) are never touched.
ASTRYX_RNCORE_ENV_AT_LOAD = ENV['RCT_USE_PREBUILT_RNCORE'].to_s.dup.freeze

# The React Native core choice for `prebuilt_core:` (see above): `false` (the default) builds the core from source,
# `true` keeps React Native's prebuilt core.
def astryx_react_native_core(prebuilt_core)
  raise "astryx_capabilities: prebuilt_core must be true or false (got #{prebuilt_core.inspect})" unless [true, false].include?(prebuilt_core)
  if defined?(ReactNativeCoreUtils) && ReactNativeCoreUtils.class_variable_defined?(:@@react_native_version) && !ReactNativeCoreUtils.class_variable_get(:@@react_native_version).to_s.empty?
    raise 'astryx_capabilities: call it before use_react_native!, which reads RCT_USE_PREBUILT_RNCORE'
  end
  unless ASTRYX_RNCORE_ENV_AT_LOAD.empty?
    Pod::UI.puts "[astryx] React Native core: RCT_USE_PREBUILT_RNCORE=#{ASTRYX_RNCORE_ENV_AT_LOAD} was set for this pod install and wins over prebuilt_core: #{prebuilt_core}" if defined?(Pod::UI)
    return
  end
  ENV['RCT_USE_PREBUILT_RNCORE'] = prebuilt_core ? '1' : '0'
  if prebuilt_core
    Pod::UI.puts '[astryx] React Native core: prebuilt (prebuilt_core: true; its Release build keeps the assertion-on mount checks)' if defined?(Pod::UI)
  else
    Pod::UI.puts '[astryx] React Native core: built from source (the default; Release compiles out the prebuilt core\'s assertions; prebuilt_core: true opts out)' if defined?(Pod::UI)
  end
end

# Hermes for Release builds (`hermes:`): `:tuned` (the default) gives Release builds the same Hermes React Native ships,
# built at -O3 + ThinLTO instead of -Os by scripts/hermes/build-hermes-engine.sh (same tag, same JSI ABI and bytecode
# version; one patch, scripts/hermes/patches/, adds the hermes::compileJS export the Preview compile cache uses, so a
# stock or Debug engine just leaves that cache off; measured ~16-27% less JS CPU, +0.8 MB per arm64 slice). `:stock` keeps
# React Native's prebuilt Release engine. Debug builds always keep React Native's stock debug engine: it carries the
# debugger, whose symbols a Debug build links, so the tuned engine is not given through HERMES_ENGINE_TARBALL_PATH (React
# Native uses that one tarball for every configuration). Instead it takes the place of React Native's downloaded Release
# tarball in Pods/hermes-engine-artifacts/, which React Native's own "[Hermes] Replace Hermes for the right
# configuration" build phase extracts when a build switches to Release; hermesc stays React Native's (the tuned build's
# compiler emits the same bytecode). `ASTRYX_HERMES=stock|tuned pod install` wins over the argument; a developer's own
# HERMES_ENGINE_TARBALL_PATH wins over both. The tuned tarball comes from, in order: `ASTRYX_HERMES_ENGINE_TARBALL=<path>`;
# this package's source checkout (vendor/hermes-engine/, which the npm package does not carry); the engine package
# `@astryxdesign/hermes-engine-ios` installed in the app (`create` lists it as an optional dependency), or a registry's
# own name for it (`<scope>/astryx-hermes-engine-ios`) listed in the app's package.json (its package.json `astryxHermes`
# names the tarball, its Hermes version and sha256). Without a tuned tarball for the app's Hermes version
# (none installed, or a React Native bump before the engine package's), Release keeps the stock engine and pod install
# says so.
ASTRYX_HERMES_ENV_AT_LOAD = ENV['ASTRYX_HERMES'].to_s.strip.downcase.dup.freeze
ASTRYX_HERMES_VENDOR_DIR = File.expand_path('../../vendor/hermes-engine', __dir__).freeze
ASTRYX_HERMES_ENGINE_PACKAGE = '@astryxdesign/hermes-engine-ios'.freeze
ASTRYX_HERMES_ENGINE_REGISTRY_BASENAME = 'astryx-hermes-engine-ios'.freeze

# The package.json path of an installed package, resolved through Node from `from` (the app's ios/ folder: Node walks up
# to the app's node_modules, hoisted or pnpm's): `open` (the package's open name), else a registry's own name for it
# (`<scope>/<base>`) that the nearest package.json above `from` (the app's) lists in its dependencies, devDependencies or
# optionalDependencies (names sorted; the first that resolves). '' when none is installed. A scoped name the app does not
# list is never looked for, so no registry scope is named here.
def astryx_installed_package_json(open, base, from)
  require 'open3'
  script = <<~'JS'
    const fs = require('fs'), path = require('path');
    const [open, base, from] = process.argv.slice(1);
    const resolve = name => { try { return require.resolve(name + '/package.json', {paths: [from]}); } catch (e) { return null; } };
    let found = resolve(open);
    for (let dir = path.resolve(from); !found; ) {
      const file = path.join(dir, 'package.json');
      if (fs.existsSync(file)) {
        let json = {};
        try { json = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) {}
        const names = [...new Set(['dependencies', 'devDependencies', 'optionalDependencies'].flatMap(key => Object.keys(json[key] || {})))]
          .filter(name => /^@[^/]+\//.test(name) && name.endsWith('/' + base)).sort();
        for (const name of names) if (!found) found = resolve(name);
        break;
      }
      const up = path.dirname(dir);
      if (up === dir) break;
      dir = up;
    }
    process.stdout.write(found || '');
  JS
  out, status = Open3.capture2('node', '-e', script, open, base, from.to_s, err: File::NULL)
  status.success? ? out.strip : ''
rescue StandardError
  ''
end

def astryx_hermes_log(message)
  Pod::UI.puts "[astryx] Hermes: #{message}" if defined?(Pod::UI)
end

# The Hermes version React Native's hermes-engine podspec uses (its version.properties), or nil.
def astryx_hermes_version
  root = defined?(Pod::Config) ? Pod::Config.instance.installation_root.to_s : Dir.pwd
  package = Pod::Executable.execute_command('node', ['-p', 'require.resolve("react-native/package.json", {paths: [process.argv[1]]})', root]).strip
  properties = File.join(File.dirname(package), 'sdks', 'hermes-engine', 'version.properties')
  File.read(properties)[/^HERMES_VERSION_NAME=(.+)$/, 1]&.strip
rescue StandardError
  nil
end

# The installed engine package's tuned tarball for Hermes `version`, resolved through Node from `from` (the app's ios/
# folder): `ASTRYX_HERMES_ENGINE_PACKAGE`, else a registry's own name for it (`<scope>/astryx-hermes-engine-ios`) that the
# app's package.json lists (astryx_installed_package_json). Returns `[tarball, label, sha256]`, or `[nil, why]` (`why` nil
# when no such package is installed). The package's package.json `astryxHermes` record names the tarball (beside it, with
# its `.json` recipe record), the Hermes version it was built from and its sha256; a version other than React Native's
# is not used (a React Native bump before the engine package's: stock, said so).
def astryx_hermes_package_tarball(version, from)
  resolved = astryx_installed_package_json(ASTRYX_HERMES_ENGINE_PACKAGE, ASTRYX_HERMES_ENGINE_REGISTRY_BASENAME, from)
  return [nil, nil] if resolved.empty? || !File.file?(resolved)
  manifest = JSON.parse(File.read(resolved)) rescue nil
  label = "#{manifest.is_a?(Hash) && manifest['name'].is_a?(String) ? manifest['name'] : ASTRYX_HERMES_ENGINE_PACKAGE}@#{manifest.is_a?(Hash) ? manifest['version'] : '?'}"
  record = manifest.is_a?(Hash) ? manifest['astryxHermes'] : nil
  return [nil, "#{label} has no astryxHermes record in its package.json"] unless record.is_a?(Hash) && record['tarball'].is_a?(String) && record['sha256'].is_a?(String)
  return [nil, "#{label} carries Hermes #{record['hermesVersion']}, React Native uses #{version}"] unless record['hermesVersion'].to_s == version.to_s
  return [nil, "#{label} names a tarball outside its folder (#{record['tarball']})"] if record['tarball'].include?('/') || record['tarball'].start_with?('.')
  tarball = File.join(File.dirname(resolved), record['tarball'])
  return [nil, "#{label} is missing #{record['tarball']}"] unless File.file?(tarball)
  [tarball, label, record['sha256']]
end

# React Native's replace phase extracts a configuration's tarball only when the configuration differs from the last
# build's; a value that is neither Debug nor Release makes the next build of either extract its tarball again.
def astryx_hermes_reset_last_build(pods_root)
  engine = File.join(pods_root, 'hermes-engine')
  File.write(File.join(engine, '.last_build_configuration'), 'astryx-hermes-changed') if File.directory?(engine)
end

# Every framework slice in a tuned tarball must declare the same minimum OS as React Native's stock slices (its .json
# record's `minimumOS`, written by build-hermes-engine.sh): App Store Connect refuses an app whose embedded
# hermesvm.framework has no MinimumOSVersion (errors 90530 + 90360). Fails pod install loudly rather than ship that.
ASTRYX_HERMES_PLIST_KEYS = %w[CFBundleExecutable CFBundleIdentifier CFBundleInfoDictionaryVersion CFBundlePackageType CFBundleShortVersionString CFBundleVersion].freeze
def astryx_hermes_check_plists(tuned, record)
  require 'tmpdir'
  minimum = record && record['minimumOS']
  raise "astryx_capabilities: #{File.basename(tuned)}.json has no minimumOS record; repackage it with scripts/hermes/build-hermes-engine.sh (or ASTRYX_HERMES=stock pod install)" unless minimum.is_a?(Hash)
  Dir.mktmpdir('astryx-hermes-plist') do |dir|
    ok = system('tar', '-xzf', tuned, '-C', dir, '--include', '*hermesvm.framework/Info.plist', '--include', '*hermesvm.framework/Versions/1/Resources/Info.plist')
    raise "astryx_capabilities: could not read the Info.plists in #{tuned}" unless ok
    plists = Dir.glob(File.join(dir, '**', 'Info.plist'))
    problems = []
    slices = plists.map do |plist|
      slice = plist[%r{/([^/]+)/hermesvm\.framework/}, 1]
      key, platform = case slice
                      when 'macosx' then ['LSMinimumSystemVersion', 'macos']
                      when /maccatalyst\z/ then ['LSMinimumSystemVersion', 'maccatalyst']
                      when /\Axros-/ then ['MinimumOSVersion', 'xros']
                      when /\Atvos-/ then ['MinimumOSVersion', 'tvos']
                      when /\Aios-/ then ['MinimumOSVersion', 'ios']
                      else [nil, nil]
                      end
      if key.nil?
        problems << "#{slice}: unknown slice"
        next slice
      end
      data = JSON.parse(IO.popen(['plutil', '-convert', 'json', '-o', '-', plist], &:read))
      problems << "#{slice}: #{key} is #{data[key].inspect}, stock is #{minimum[platform].inspect}" unless minimum[platform] && data[key] == minimum[platform]
      missing = ASTRYX_HERMES_PLIST_KEYS - data.keys
      problems << "#{slice}: Info.plist lacks #{missing.join(', ')}" unless missing.empty?
      slice
    end
    problems << "found #{slices.length} hermesvm.framework Info.plists, expected 8" unless slices.length == 8
    raise "astryx_capabilities: #{tuned} has framework Info.plists App Store Connect refuses (#{problems.join('; ')}); repackage it with scripts/hermes/build-hermes-engine.sh --from-pkg, or ASTRYX_HERMES=stock pod install" unless problems.empty?
  end
end

def astryx_hermes_engine(hermes)
  require 'digest'
  require 'fileutils'
  choice = ASTRYX_HERMES_ENV_AT_LOAD.empty? ? hermes.to_s : ASTRYX_HERMES_ENV_AT_LOAD
  raise "astryx_capabilities: hermes must be :tuned or :stock (got #{choice.inspect})" unless %w[tuned stock].include?(choice)
  if ENV.key?('HERMES_ENGINE_TARBALL_PATH')
    astryx_hermes_log "HERMES_ENGINE_TARBALL_PATH is set for this pod install and wins (React Native uses it for every configuration)"
    return
  end
  pods_root = Pod::Config.instance.project_pods_root.to_s
  artifacts = File.join(pods_root, 'hermes-engine-artifacts')
  marker = File.join(artifacts, '.astryx-hermes-release')
  version = astryx_hermes_version
  release = version && File.join(artifacts, "hermes-ios-#{version.downcase}-release.tar.gz")
  tuned = nil
  source = nil
  expected = nil
  why = nil
  if choice == 'tuned'
    vendored = version && File.join(ASTRYX_HERMES_VENDOR_DIR, "hermes-ios-#{version}-o3-thinlto-release.tar.gz")
    if !ENV['ASTRYX_HERMES_ENGINE_TARBALL'].to_s.empty?
      tuned = ENV['ASTRYX_HERMES_ENGINE_TARBALL']
      source = 'ASTRYX_HERMES_ENGINE_TARBALL'
      why = "#{tuned} does not exist" unless File.exist?(tuned)
    elsif vendored && File.exist?(vendored)
      tuned = vendored
      source = 'the source checkout'
    elsif version
      tuned, source, expected = astryx_hermes_package_tarball(version, Pod::Config.instance.installation_root)
      why = source unless tuned
      why ||= "#{ASTRYX_HERMES_ENGINE_PACKAGE} is not installed (apps from astryx-react-native create list it as an optional dependency; add it, or a registry's <scope>/#{ASTRYX_HERMES_ENGINE_REGISTRY_BASENAME}, to package.json and install)"
    end
  end
  if choice == 'tuned' && (tuned.nil? || !File.exist?(tuned))
    astryx_hermes_log "no tuned engine for Hermes #{version || '(unknown version)'}#{why ? ": #{why}" : ''}; Release keeps React Native's stock engine"
    choice = 'stock'
  end
  if choice == 'tuned'
    sha = Digest::SHA256.file(tuned).hexdigest
    raise "astryx_capabilities: #{tuned} does not match the sha256 #{source} records (#{expected[0, 12]}…); reinstall it, or ASTRYX_HERMES=stock pod install" if expected && expected != sha
    record = File.exist?("#{tuned}.json") ? JSON.parse(File.read("#{tuned}.json")) : nil
    recorded = record && record['sha256']
    raise "astryx_capabilities: #{tuned} does not match the sha256 in #{File.basename(tuned)}.json" if recorded && recorded != sha
    astryx_hermes_check_plists(tuned, record)
    current = File.exist?(release) && File.exist?(marker) && File.read(marker).strip == sha && Digest::SHA256.file(release).hexdigest == sha
    unless current
      FileUtils.mkdir_p(artifacts)
      FileUtils.cp(tuned, release)
      File.write(marker, sha)
      astryx_hermes_reset_last_build(pods_root)
    end
    astryx_hermes_log "Release builds use the tuned -O3 + ThinLTO engine (Hermes #{version}, sha256 #{sha[0, 12]}, from #{source}); Debug keeps the stock debug engine; ASTRYX_HERMES=stock pod install (or hermes: :stock) opts out"
  else
    if File.exist?(marker)
      # Ours is in React Native's place: remove it so React Native fetches its own Release tarball again (from its cache).
      FileUtils.rm_f([release, marker].compact)
      astryx_hermes_reset_last_build(pods_root)
    end
    astryx_hermes_log "Release builds use React Native's stock engine#{choice == 'stock' && hermes.to_s == 'stock' ? ' (hermes: :stock)' : ''}"
  end
end

# Static Hermes for Release builds (`static_hermes:`, platform README "Static Hermes"): it makes an iOS Release build
# compile part of its JavaScript — Metro's prelude and polyfills, React, React Native's renderer and the scheduler — to
# native code with Static Hermes (`shermes` from the same Hermes tag as the engine, stock or tuned: both export that
# tag's Static Hermes runtime ABI) and link it into the app; every other module stays Hermes bytecode. The app's build
# phase (scripts/hermes/static-hermes/xcode.sh, named by the generated shell) does the split and compile per build; this
# step only makes a READY compiler available, and never starts a source build unless asked:
# - `true` (the default): on when a prebuilt shermes for the app's Hermes version is at hand, looked for in this order
#   (the same order as the tuned engine: the variable, the source checkout, the installed package): `ASTRYX_SHERMES_DIR`
#   (a folder with bin/shermes, include/, shermes.json), the repository's vendored build
#   (vendor/hermes-engine/shermes-macos-<version>.tar.gz, from scripts/hermes/build-shermes.sh --package; not in the npm
#   package), the shermes package `@astryxdesign/shermes-macos` installed in the app (or a registry's own name for it,
#   `<scope>/astryx-shermes-macos`, listed in the app's package.json; its package.json `astryxShermes` names the tarball,
#   its Hermes version and sha256), or a per-user cache entry an earlier install unpacked or built
#   (~/Library/Caches/astryx/shermes, `ASTRYX_SHERMES_CACHE`). Otherwise off ("no prebuilt shermes"): Release keeps plain
#   bytecode. A tarball (vendored or packaged) is unpacked into the cache by build-shermes.sh --from-package, offline.
# - `:build` (or `ASTRYX_STATIC_HERMES=build pod install`): the same, and without a prebuilt one it builds shermes from
#   the Hermes source tag into the cache once (git, cmake, ninja; ~3-6 min).
# - `false` (or `ASTRYX_STATIC_HERMES=0 pod install`): off; Release builds bundle exactly as React Native does.
# The variable wins over the option. When on, shermes, the tag's headers and the VM's configuration header are copied
# into Pods/AstryxStaticHermes/ with the config.json the phase reads (so a build of this Pods folder elsewhere needs no
# network or cmake); when off that folder is removed. A build of an enabled install still opts out with
# `ASTRYX_STATIC_HERMES=0` in its environment, and the app falls back to bytecode at launch by itself (the unit's key or
# the bundle's hash not matching, or `-AstryxStaticHermes NO`). Debug builds are never affected.
ASTRYX_STATIC_HERMES_ENV_AT_LOAD = ENV['ASTRYX_STATIC_HERMES'].to_s.strip.downcase.dup.freeze
ASTRYX_STATIC_HERMES_SCRIPTS = File.expand_path('../hermes', __dir__).freeze

def astryx_static_hermes_log(message)
  Pod::UI.puts "[astryx] Static Hermes: #{message}" if defined?(Pod::UI)
end

# React Native's Hermes V1 tag (sdks/.hermesv1version), or nil.
def astryx_hermes_tag
  root = defined?(Pod::Config) ? Pod::Config.instance.installation_root.to_s : Dir.pwd
  package = Pod::Executable.execute_command('node', ['-p', 'require.resolve("react-native/package.json", {paths: [process.argv[1]]})', root]).strip
  File.read(File.join(File.dirname(package), 'sdks', '.hermesv1version')).strip
rescue StandardError
  nil
end

# The mode: the variable (0/false/off/no, build, 1/true/on/yes) over the option (true, false, :build).
def astryx_static_hermes_mode(option, env_value = ASTRYX_STATIC_HERMES_ENV_AT_LOAD)
  raise "astryx_capabilities: static_hermes must be true, false or :build (got #{option.inspect})" unless [true, false, :build].include?(option)
  case env_value
  when '' then option
  when '0', 'false', 'off', 'no' then false
  when 'build' then :build
  when '1', 'true', 'on', 'yes' then true
  else raise "ASTRYX_STATIC_HERMES=#{env_value}: use 0, 1 or build"
  end
end

ASTRYX_SHERMES_PACKAGE = '@astryxdesign/shermes-macos'.freeze
ASTRYX_SHERMES_REGISTRY_BASENAME = 'astryx-shermes-macos'.freeze

# The installed shermes package's tarball for Hermes `version`, resolved through Node from `from` (the app's ios/ folder:
# Node walks up to the app's node_modules, hoisted or pnpm's): `ASTRYX_SHERMES_PACKAGE`, else a registry's own name for
# it (`<scope>/astryx-shermes-macos`) that the app's package.json lists (astryx_installed_package_json). Returns
# `[tarball, label, sha256]`, or `[nil, why]` (`why` nil when no such package is installed). Its package.json `astryxShermes` record names the tarball
# (beside it, with its `.json` build record), the Hermes version it was built from and its sha256; another Hermes
# version than React Native's is not used (said so).
def astryx_shermes_package_tarball(version, from)
  resolved = astryx_installed_package_json(ASTRYX_SHERMES_PACKAGE, ASTRYX_SHERMES_REGISTRY_BASENAME, from)
  return [nil, nil] if resolved.empty? || !File.file?(resolved)
  manifest = JSON.parse(File.read(resolved)) rescue nil
  label = "#{manifest.is_a?(Hash) && manifest['name'].is_a?(String) ? manifest['name'] : ASTRYX_SHERMES_PACKAGE}@#{manifest.is_a?(Hash) ? manifest['version'] : '?'}"
  record = manifest.is_a?(Hash) ? manifest['astryxShermes'] : nil
  return [nil, "#{label} has no astryxShermes record in its package.json"] unless record.is_a?(Hash) && record['tarball'].is_a?(String) && record['sha256'].is_a?(String)
  return [nil, "#{label} carries Hermes #{record['hermesVersion']}, React Native uses #{version}"] unless record['hermesVersion'].to_s == version.to_s
  return [nil, "#{label} names a tarball outside its folder (#{record['tarball']})"] if record['tarball'].include?('/') || record['tarball'].start_with?('.')
  tarball = File.join(File.dirname(resolved), record['tarball'])
  return [nil, "#{label} is missing #{record['tarball']} or its .json record"] unless File.file?(tarball) && File.file?("#{tarball}.json")
  [tarball, label, record['sha256']]
end

# Where a ready shermes for Hermes `version` (tag `tag`) is, without building or fetching anything, in this order:
# {kind: :dir, path:, from:} (ASTRYX_SHERMES_DIR), {kind: :package, path:, from:} (the vendored tarball, then the
# installed shermes package's (with `sha256:` its package.json records): unpacked by build-shermes.sh --from-package,
# offline), {kind: :dir, path:, from:} (a cache entry), {kind: :build} (none, and the mode allows a source build) or
# {kind: :off, reason:}. `app` is the folder Node resolves the package from (the app's ios/ folder; nil skips the
# package).
def astryx_static_hermes_source(mode, version, tag, env: ENV, vendor_dir: ASTRYX_HERMES_VENDOR_DIR, app: (defined?(Pod::Config) ? Pod::Config.instance.installation_root : nil))
  dir = env['ASTRYX_SHERMES_DIR'].to_s
  return {kind: :dir, path: dir, from: 'ASTRYX_SHERMES_DIR'} unless dir.empty?
  return {kind: :off, reason: "React Native's Hermes version or tag is unknown"} if version.nil? || tag.nil?
  vendored = File.join(vendor_dir, "shermes-macos-#{version}.tar.gz")
  return {kind: :package, path: vendored, from: 'the source checkout'} if File.file?(vendored) && File.file?("#{vendored}.json")
  why = nil
  if app
    tarball, label, sha = astryx_shermes_package_tarball(version, app)
    return {kind: :package, path: tarball, from: label, sha256: sha} if tarball
    why = label
  end
  cache = env['ASTRYX_SHERMES_CACHE'].to_s
  cache = File.join(Dir.home, 'Library', 'Caches', 'astryx', 'shermes') if cache.empty?
  entry = Dir.glob(File.join(cache, "#{version}-*", 'shermes.json')).sort.map { |file| File.dirname(file) }.find do |folder|
    record = JSON.parse(File.read(File.join(folder, 'shermes.json'))) rescue {}
    record['hermesVersion'] == version && record['hermesTag'] == tag &&
      File.executable?(File.join(folder, 'bin', 'shermes')) && File.directory?(File.join(folder, 'include'))
  end
  return {kind: :dir, path: entry, from: 'the cache'} if entry
  return {kind: :build} if mode == :build
  {kind: :off, reason: "no prebuilt shermes for Hermes #{version}#{why ? " (#{why})" : ''} (install #{ASTRYX_SHERMES_PACKAGE}, or static_hermes: :build or ASTRYX_STATIC_HERMES=build builds it from source)"}
end

def astryx_static_hermes(option)
  require 'fileutils'
  require 'open3'
  mode = astryx_static_hermes_mode(option)
  out = File.join(Pod::Config.instance.project_pods_root.to_s, 'AstryxStaticHermes')
  off = lambda do |message|
    FileUtils.rm_rf(out)
    astryx_static_hermes_log "off: #{message}; Release keeps plain bytecode"
  end
  unless mode
    FileUtils.rm_rf(out)
    astryx_static_hermes_log "off#{ASTRYX_STATIC_HERMES_ENV_AT_LOAD.empty? ? ' (static_hermes: false)' : " (ASTRYX_STATIC_HERMES=#{ASTRYX_STATIC_HERMES_ENV_AT_LOAD})"}; Release builds bundle as React Native does"
    return
  end
  version = astryx_hermes_version
  tag = astryx_hermes_tag
  source = astryx_static_hermes_source(mode, version, tag)
  return off.call(source[:reason]) if source[:kind] == :off
  dir = source[:path]
  if source[:kind] == :package && source[:sha256]
    require 'digest'
    have = Digest::SHA256.file(source[:path]).hexdigest
    return off.call("#{source[:path]} does not match the sha256 #{source[:from]} records (#{source[:sha256][0, 12]}…); reinstall it") unless have == source[:sha256]
  end
  if source[:kind] != :dir
    args = source[:kind] == :package ? ['--from-package', source[:path]] : ['--tag', tag, '--version', version]
    astryx_static_hermes_log "building shermes from #{tag} (static_hermes: :build); ~3-6 min once per machine" if source[:kind] == :build
    stdout, stderr, status = Open3.capture3('bash', File.join(ASTRYX_STATIC_HERMES_SCRIPTS, 'build-shermes.sh'), *args)
    return off.call("shermes could not be #{source[:kind] == :package ? 'unpacked' : 'built'} (#{stderr.strip.split("\n").last})") unless status.success?
    dir = stdout.strip.split("\n").last.to_s
  end
  record_file = File.join(dir, 'shermes.json')
  record = File.exist?(record_file) ? JSON.parse(File.read(record_file)) : {}
  return off.call("#{dir} has no bin/shermes and include/") unless File.executable?(File.join(dir, 'bin', 'shermes')) && File.directory?(File.join(dir, 'include'))
  if version && record['hermesVersion'] && record['hermesVersion'] != version
    return off.call("shermes in #{dir} is Hermes #{record['hermesVersion']}, the app's engine is #{version}")
  end
  config = {
    'enabled' => true,
    'hermesVersion' => record['hermesVersion'] || version,
    'hermesTag' => record['hermesTag'] || tag,
    'hermesCommit' => record['hermesCommit'],
    'sha256' => record['sha256'],
    'shermes' => 'bin/shermes',
    'include' => 'include',
    'config' => 'config',
    'rules' => 's1',
  }
  current = File.join(out, 'config.json')
  unless File.exist?(current) && JSON.parse(File.read(current)) == config && File.executable?(File.join(out, 'bin', 'shermes'))
    FileUtils.rm_rf(out)
    FileUtils.mkdir_p(File.join(out, 'bin'))
    FileUtils.mkdir_p(File.join(out, 'config'))
    FileUtils.cp(File.join(dir, 'bin', 'shermes'), File.join(out, 'bin', 'shermes'))
    FileUtils.chmod(0o755, File.join(out, 'bin', 'shermes'))
    FileUtils.cp_r(File.join(dir, 'include'), File.join(out, 'include'))
    FileUtils.cp(File.join(ASTRYX_STATIC_HERMES_SCRIPTS, 'static-hermes', 'libhermesvm-config.h'), File.join(out, 'config', 'libhermesvm-config.h'))
    File.write(current, JSON.pretty_generate(config) + "\n")
  end
  astryx_static_hermes_log "on for Release builds (shermes #{config['hermesVersion']} #{config['hermesCommit'].to_s[0, 12]}, rules s1#{source[:from] ? ", from #{source[:from]}" : ''}); static_hermes: false (or ASTRYX_STATIC_HERMES=0 pod install) opts out"
end

# The capabilities, from the package's declarations/<capability>.json (one source). A declaration with
# `status: "reserved"` (a name held for a later release, no subspec) is accepted and adds no pod.
ASTRYX_DECLARATIONS = Dir.glob(File.join(__dir__, '..', '..', 'declarations', '*.json')).map { |file| JSON.parse(File.read(file)) }.select { |decl| decl['capability'] && decl['capability'] != 'core' }.freeze
ASTRYX_RESERVED_CAPABILITIES = ASTRYX_DECLARATIONS.select { |decl| decl['status'] == 'reserved' }.map { |decl| decl['capability'] }.sort.freeze
ASTRYX_CAPABILITIES = ASTRYX_DECLARATIONS.map { |decl| decl['capability'] }.sort.freeze

def astryx_capabilities(capabilities, prebuilt_core: false, hermes: :tuned, static_hermes: true)
  unless current_target_definition.dependencies.any? { |dependency| dependency.root_name == 'AstryxPlatform' }
    raise 'astryx_capabilities: call it after use_native_modules! (autolinking declares the AstryxPlatform pod first)'
  end
  astryx_react_native_core(prebuilt_core)
  astryx_hermes_engine(hermes)
  astryx_static_hermes(static_hermes)
  names = Array(capabilities).map { |name| name.to_s.strip.downcase }.reject(&:empty?).uniq
  unknown = names - ASTRYX_CAPABILITIES
  raise "astryx_capabilities: unknown #{unknown.join(', ')} (the capabilities are #{ASTRYX_CAPABILITIES.join(', ')})" unless unknown.empty?
  # The same path React Native's autolinking declared for the pod (call this after `use_native_modules!`), so CocoaPods
  # sees one source; this package's own folder when autolinking has not declared it.
  autolinked = current_target_definition.dependencies.find { |dependency| dependency.root_name == 'AstryxPlatform' && dependency.external_source }
  path = autolinked ? autolinked.external_source[:path] : File.expand_path('../../..', __dir__)
  linked = names - ASTRYX_RESERVED_CAPABILITIES
  linked.sort.each do |name|
    pod "AstryxPlatform/#{name.capitalize}", :path => path
  end
  reserved = names & ASTRYX_RESERVED_CAPABILITIES
  Pod::UI.puts "[astryx] capabilities: #{linked.empty? ? '(core only)' : linked.sort.join(', ')}#{reserved.empty? ? '' : " (reserved, nothing linked: #{reserved.sort.join(', ')})"}"
end

# The name canary.1 shipped (renamed with the one package): read until 0.8.0.
def astryx_platform_capabilities(capabilities)
  Pod::UI.warn '[astryx] astryx_platform_capabilities is deprecated: call astryx_capabilities. Removed in 0.8.0.'
  astryx_capabilities(capabilities)
end
