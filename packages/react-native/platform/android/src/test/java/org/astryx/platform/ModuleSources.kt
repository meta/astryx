// Copyright (c) Meta Platforms, Inc. and affiliates.

// Test support: where this module's sources are, for the tests that read them (the public API surface, the served
// components), from Gradle (`astryx.moduleDir`, set by android/build.gradle) or an IDE (walk up from the working
// directory to the module's own build.gradle).
package org.astryx.platform

import java.io.File

internal object ModuleSources {
  /** `platform/android`: the Gradle module directory. */
  val moduleDir: File by lazy {
    System.getProperty("astryx.moduleDir")?.let { File(it) }?.takeIf { File(it, "build.gradle").exists() }
        ?: generateSequence(File(System.getProperty("user.dir") ?: ".").absoluteFile) { it.parentFile }
            .firstOrNull { File(it, "build.gradle").exists() && File(it, "src/main/AndroidManifest.xml").exists() && File(it, "../src/specs").exists() }
        ?: error("The module directory was not found from ${System.getProperty("user.dir")}; run the tests from Gradle or set -Dastryx.moduleDir")
  }

  /** `platform/src/specs`: core's native specs, with a folder per capability. */
  val specsDir: File get() = File(moduleDir, "../src/specs").canonicalFile

  /**
   * Every Kotlin source of the module's main code: `src/<source set>/java/` and below (tests excluded).
   */
  fun kotlinSources(): List<File> =
      ((File(moduleDir, "src").listFiles() ?: emptyArray())
          .filter { it.isDirectory && it.name != "test" }
          .flatMap { set -> File(set, "java").walkTopDown().filter { it.isFile && it.extension == "kt" }.toList() })
          .sortedBy { it.relativeTo(moduleDir).path }

  /** Every Java source of the module's main code (the few bridges and helpers Kotlin cannot express), tests excluded. */
  fun javaSources(): List<File> =
      (File(moduleDir, "src").listFiles() ?: emptyArray())
          .filter { it.isDirectory && it.name != "test" }
          .flatMap { set -> File(set, "java").walkTopDown().filter { it.isFile && it.extension == "java" }.toList() }
          .sortedBy { it.relativeTo(moduleDir).path }

  /** The `Platforms:` header of a spec (`Platforms: iOS, Android.`): the platform names, lower-cased. */
  /** A test-only native piece (the header's `Stability: dev-only`, contracts.json `devOnly`): never in a Preview table. */
  fun isDevOnly(spec: File): Boolean = Regex("""Stability:\s*dev-only\b""").containsMatchIn(spec.readText())

  fun platformsOf(spec: File): Set<String> {
    val match = Regex("""Platforms:\s*([A-Za-z, ]+)""").find(spec.readText()) ?: return emptySet()
    return match.groupValues[1].split(',').map { it.trim().lowercase() }.filter { it.isNotEmpty() }.toSet()
  }
}
