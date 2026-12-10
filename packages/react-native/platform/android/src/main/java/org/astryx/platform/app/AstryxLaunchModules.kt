// Copyright (c) Meta Platforms, Inc. and affiliates.

// The launch-module choice of a generated app shell (docs/architecture/app-shell.md §2.4), as pure functions over the
// values AstryxReactActivity reads: the `<application>` meta-data `org.astryx.platform.launchModule` (the
// module the app runs) and `….launchModules` (comma-separated: the modules an intent extra may pick instead, a testing
// profile's shell; a shipped shell has none), and the `AstryxLaunchModule` intent extra.
package org.astryx.platform.app

internal object AstryxLaunchModules {
  const val MODULE_META = "org.astryx.platform.launchModule"
  const val MODULES_META = "org.astryx.platform.launchModules"
  /** The extra names the launch extra goes by (`AstryxLaunchModule` and an app's aliases, comma-separated); absent = the platform's only. */
  const val EXTRAS_META = "org.astryx.platform.launchModuleExtras"
  /** The intent extra that picks a listed module (`adb shell am start … --es AstryxLaunchModule ArtifactsLiveMock`). */
  const val EXTRA = "AstryxLaunchModule"

  /** The extra names to read: the platform's, then the aliases the shell's meta-data lists (in order, no repeats). */
  @JvmStatic fun extraNames(aliases: String?): List<String> = (listOf(EXTRA) + parseList(aliases)).distinct()

  /** The module an intent asked for, whether or not it is listed: the first named extra that is present, else null. */
  @JvmStatic fun requested(aliases: String?, extra: (String) -> String?): String? = extraNames(aliases).firstNotNullOfOrNull { name -> extra(name)?.takeIf { it.isNotBlank() } }

  /** The comma-separated meta-data list as names (blank entries dropped); an absent value is an empty list. */
  @JvmStatic fun parseList(value: String?): List<String> = value?.split(',')?.map { it.trim() }?.filter { it.isNotEmpty() } ?: emptyList()

  /**
   * The module a shell the platform did not write (an app's own MainActivity, which runs its own module) switches to: `requested` when `allowed`
   * lists it, else null (keep the shell's module). Without a list every request is ignored.
   */
  @JvmStatic
  fun chooseForForeignShell(allowed: List<String>, requested: String?): String? = requested?.takeIf { it.isNotBlank() && allowed.contains(it) }

  /**
   * The module to run: `requested` when `allowed` lists it, else `default`. Without a list every request is ignored, so a
   * shipped build's module never changes; null when the shell names no default (one the generator did not write).
   */
  @JvmStatic
  fun choose(default: String?, allowed: List<String>, requested: String?): String? {
    val fallback = default?.takeIf { it.isNotBlank() }
    if (!requested.isNullOrBlank() && allowed.contains(requested)) return requested
    return fallback
  }
}
