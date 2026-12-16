// Copyright (c) Meta Platforms, Inc. and affiliates.

// This source code is licensed under the MIT license found in the
// LICENSE file in the root directory of this source tree.
// Hermes lib/config/libhermesvm-config.h.in at the tag React Native ships (hermes-v260318099.0.4), filled in with
// the values of React Native's iOS hermes-engine (64-bit, mobile build, Hades, 4 MB segments: model _s22_p8_rel).
// Static Hermes unit C compiles against it (unit.mjs); a model that differs from the linked VM fails at link time.
#ifndef LIBHERMESVM_CONFIG_H
#define LIBHERMESVM_CONFIG_H

#pragma once

#ifndef HERMESVM_COMPRESSED_POINTERS
/* #undef HERMESVM_COMPRESSED_POINTERS */
#endif
#ifndef HERMESVM_BOXED_DOUBLES
/* #undef HERMESVM_BOXED_DOUBLES */
#endif
#ifndef HERMESVM_CONTIGUOUS_HEAP
/* #undef HERMESVM_CONTIGUOUS_HEAP */
#endif
#ifndef HERMESVM_LOG_HEAP_SEGMENT_SIZE
#define HERMESVM_LOG_HEAP_SEGMENT_SIZE 22
#endif
#ifndef HERMES_IS_MOBILE_BUILD
#define HERMES_IS_MOBILE_BUILD
#endif

// GC kind constants.
#define _HERMESVM_GCVALUE_HADES 0
#define _HERMESVM_GCVALUE_MALLOC 1
#define _HERMESVM_GCVALUE_RUNTIME 2

#ifndef HERMESVM_GCKIND
#define HERMESVM_GCKIND _HERMESVM_GCVALUE_HADES
#endif

#ifndef HERMESVM_ALLOW_JIT
#define HERMESVM_ALLOW_JIT 0
#endif

#ifndef HERMESVM_SANITIZE_HANDLES
#define HERMESVM_SANITIZE_HANDLES 0
#endif

/// The value of `sizeof(void *)` as an integer for used by the preprocessor.
#define HERMESVM_SIZEOF_VOID_P   8

// The model changes depending on whether we are compiling with or without
// asserts. If the library is compiled with asserts, its model will have a _dbg
// suffix, while if the client code, which includes this same config file, is
// compiled without, its model will have a _rel suffix.
#ifdef NDEBUG
#define HERMESVM_MODEL _s22_p8_rel
#else
#define HERMESVM_MODEL _s22_p8_dbg
#endif

#endif
