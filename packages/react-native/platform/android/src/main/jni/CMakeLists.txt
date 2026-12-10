# Copyright (c) Meta Platforms, Inc. and affiliates.
#
# Core's C++ for the app's Android build (autolinked through react-native.config.js `cmakeListsPath`): React Native's
# codegen output for the package's specs (what its default codegen CMakeLists builds) plus the hand-written shadow node
# shared with iOS (../../../../common/cpp: the safe-area view and the navigation screens). The target name is the one autolinking links,
# react_codegen_<codegenConfig.name>.

cmake_minimum_required(VERSION 3.13)
set(CMAKE_VERBOSE_MAKEFILE on)

set(LIB_LITERAL AstryxPlatformSpec)
set(LIB_TARGET_NAME react_codegen_${LIB_LITERAL})

set(LIB_ANDROID_DIR ${CMAKE_CURRENT_SOURCE_DIR}/../../..)
set(LIB_COMMON_DIR ${LIB_ANDROID_DIR}/../common/cpp)
set(LIB_GENERATED_JNI_DIR ${LIB_ANDROID_DIR}/build/generated/source/codegen/jni)
set(LIB_GENERATED_COMPONENTS_DIR ${LIB_GENERATED_JNI_DIR}/react/renderer/components/${LIB_LITERAL})

file(GLOB LIB_CUSTOM_SRCS CONFIGURE_DEPENDS ${LIB_COMMON_DIR}/AstryxSafeArea/*.cpp ${LIB_COMMON_DIR}/AstryxNavigation/*.cpp)
file(GLOB LIB_CODEGEN_SRCS CONFIGURE_DEPENDS ${LIB_GENERATED_JNI_DIR}/*.cpp ${LIB_GENERATED_COMPONENTS_DIR}/*.cpp)

add_library(${LIB_TARGET_NAME} OBJECT ${LIB_CUSTOM_SRCS} ${LIB_CODEGEN_SRCS})

# This folder first: its AstryxPlatformSpec.h (the codegen module header plus the custom component descriptors) is the
# one autolinking's generated autolinking.cpp includes.
target_include_directories(
  ${LIB_TARGET_NAME}
  PUBLIC
  ${CMAKE_CURRENT_SOURCE_DIR}
  ${LIB_COMMON_DIR}/AstryxSafeArea
  ${LIB_COMMON_DIR}/AstryxNavigation
  ${LIB_GENERATED_JNI_DIR}
  ${LIB_GENERATED_COMPONENTS_DIR}
)

target_link_libraries(${LIB_TARGET_NAME} fbjni jsi reactnative)

target_compile_reactnative_options(${LIB_TARGET_NAME} PRIVATE)
