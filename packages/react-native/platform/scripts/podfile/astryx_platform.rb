# Copyright (c) Meta Platforms, Inc. and affiliates.

# The Podfile helper of @astryxdesign/react-native (native capabilities opted in per app).
#
#   require File.join(File.dirname(`node --print "require.resolve('@astryxdesign/react-native/package.json')"`), 'platform', 'scripts', 'podfile', 'astryx_platform')
#   target 'App' do
#     config = use_native_modules!          # first: it declares the pod's path
#     astryx_react_native_core(prebuilt: false)   # optional: React Native's core from source (see below)
#     astryx_capabilities(%w[camera pdf])
#   end
#
# React Native's autolinking links the pod's default subspec, `AstryxPlatform/Core`; astryx_capabilities adds one subspec
# per listed capability (`AstryxPlatform/Camera`, …) from the same package, and nothing else: linking changes no build
# setting (the JavaScript engine, how React Native's core is built). The config plugin and the shell generator write the
# call from the app's `capabilities`, and write astryx_react_native_core only when the app's config sets
# `ios.prebuiltCore`. Host declarations (purpose strings, background modes) are the app's: the package's
# declarations/<capability>.json lists them.

require 'json'

# How React Native's core (React, the pods from React-Core to React-RCTFabric) is built, an explicit app setting:
# `astryx_react_native_core(prebuilt: false)` builds it from source, `prebuilt: true` keeps React Native's prebuilt core,
# and an app that calls neither gets React Native's own default. Why an app may want the source build: React Native
# 0.88's prebuilt Release core is compiled with assertions on (no NS_BLOCK_ASSERTIONS), so RCTViewComponentView's
# `#ifndef NS_BLOCK_ASSERTIONS` checks in mountChildComponentView/unmountChildComponentView run in Release and walk
# `-[UIView subviews]` for every child — O(n²) on the main thread in RCTMountingManager's transaction — and the watchdog
# kills a Release app unmounting a long list (0x8BADF00D): a chat thread, a long feed. Built from source, Release
# compiles the core with the Release configuration's ENABLE_NS_ASSERTIONS=NO and those checks are gone; the cost is a
# clean build compiling React's ~690 sources (about two minutes on a 16-core Mac) and any precompiled framework modules
# building from source too. Call it before `use_react_native!`, which reads the variable (React Native leaves it '0' or
# turns anything else into '1'). A developer's own RCT_USE_PREBUILT_RNCORE for this `pod install`
# (`RCT_USE_PREBUILT_RNCORE=1 pod install`, or `0`), recorded when this file loads, wins either way; an empty value
# counts as unset. A template Podfile's own `ENV['RCT_USE_PREBUILT_RNCORE'] ||= …` default line comes after this require
# (the config plugin keeps it so), which is how a developer's value is told from the template's default. The prebuilt
# third-party dependencies (`RCT_USE_RN_DEP`) are never touched.
ASTRYX_RNCORE_ENV_AT_LOAD = ENV['RCT_USE_PREBUILT_RNCORE'].to_s.dup.freeze

def astryx_react_native_core(prebuilt:)
  raise "astryx_react_native_core: prebuilt must be true or false (got #{prebuilt.inspect})" unless [true, false].include?(prebuilt)
  if defined?(ReactNativeCoreUtils) && ReactNativeCoreUtils.class_variable_defined?(:@@react_native_version) && !ReactNativeCoreUtils.class_variable_get(:@@react_native_version).to_s.empty?
    raise 'astryx_react_native_core: call it before use_react_native!, which reads RCT_USE_PREBUILT_RNCORE'
  end
  unless ASTRYX_RNCORE_ENV_AT_LOAD.empty?
    Pod::UI.puts "[astryx] React Native core: RCT_USE_PREBUILT_RNCORE=#{ASTRYX_RNCORE_ENV_AT_LOAD} was set for this pod install and wins over prebuilt_core: #{prebuilt}" if defined?(Pod::UI)
    return
  end
  ENV['RCT_USE_PREBUILT_RNCORE'] = prebuilt ? '1' : '0'
  if prebuilt
    Pod::UI.puts '[astryx] React Native core: prebuilt (prebuilt_core: true; its Release build keeps the assertion-on mount checks)' if defined?(Pod::UI)
  else
    Pod::UI.puts '[astryx] React Native core: built from source (prebuilt_core: false; Release compiles out the prebuilt core\'s assertions)' if defined?(Pod::UI)
  end
end

# The capabilities, from the package's declarations/<capability>.json (one source). A declaration with
# `status: "reserved"` (a name held for a later release, no subspec) is accepted and adds no pod.
ASTRYX_DECLARATIONS = Dir.glob(File.join(__dir__, '..', '..', 'declarations', '*.json')).map { |file| JSON.parse(File.read(file)) }.select { |decl| decl['capability'] && decl['capability'] != 'core' }.freeze
ASTRYX_RESERVED_CAPABILITIES = ASTRYX_DECLARATIONS.select { |decl| decl['status'] == 'reserved' }.map { |decl| decl['capability'] }.sort.freeze
ASTRYX_CAPABILITIES = ASTRYX_DECLARATIONS.map { |decl| decl['capability'] }.sort.freeze
# `status: "core"` (controls, navigation): part of Core, which every app links; the name is accepted and adds no pod.
ASTRYX_CORE_CAPABILITIES = ASTRYX_DECLARATIONS.select { |decl| decl['status'] == 'core' }.map { |decl| decl['capability'] }.sort.freeze


# The Podfile's capability line: adds the listed capabilities' native code (their subspecs) and changes no build setting.
def astryx_capabilities(capabilities)
  astryx_link_capabilities(capabilities)
end

def astryx_link_capabilities(capabilities)
  unless current_target_definition.dependencies.any? { |dependency| dependency.root_name == 'AstryxPlatform' }
    raise 'astryx_capabilities: call it after use_native_modules! (autolinking declares the AstryxPlatform pod first)'
  end
  names = Array(capabilities).map { |name| name.to_s.strip.downcase }.reject(&:empty?).uniq
  unknown = names - ASTRYX_CAPABILITIES
  raise "astryx_capabilities: unknown #{unknown.join(', ')} (the capabilities are #{ASTRYX_CAPABILITIES.join(', ')})" unless unknown.empty?
  # The same path React Native's autolinking declared for the pod (call this after `use_native_modules!`), so CocoaPods
  # sees one source; this package's own folder when autolinking has not declared it.
  autolinked = current_target_definition.dependencies.find { |dependency| dependency.root_name == 'AstryxPlatform' && dependency.external_source }
  path = autolinked ? autolinked.external_source[:path] : File.expand_path('../../..', __dir__)
  in_core = names & ASTRYX_CORE_CAPABILITIES
  linked = names - ASTRYX_RESERVED_CAPABILITIES - in_core
  linked.sort.each do |name|
    pod "AstryxPlatform/#{name.capitalize}", :path => path
  end
  reserved = names & ASTRYX_RESERVED_CAPABILITIES
  Pod::UI.puts "[astryx] capabilities: #{linked.empty? ? '(core only)' : linked.sort.join(', ')}#{reserved.empty? ? '' : " (reserved, nothing linked: #{reserved.sort.join(', ')})"}"
end


