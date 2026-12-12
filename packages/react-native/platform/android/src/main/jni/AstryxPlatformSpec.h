// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The header autolinking's generated autolinking.cpp includes for this library
// (`#include <AstryxPlatformSpec.h>`, this folder being first on the include path; see CMakeLists.txt): React Native's
// codegen module header of the same name, then the component descriptors core writes by hand (the safe-area view's
// shared shadow node, common/cpp/AstryxSafeArea; the navigation screens', common/cpp/AstryxNavigation), which
// react-native.config.js lists in `componentDescriptors`.
#pragma once

#include_next <AstryxPlatformSpec.h>

#include <AstryxSafeAreaViewShadowNode.h>
#include <AstryxStackScreenShadowNode.h>
#include <AstryxTabShadowNodes.h>
#include <AstryxHeaderSlotShadowNode.h>
