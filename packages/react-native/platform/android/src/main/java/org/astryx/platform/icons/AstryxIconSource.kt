// Copyright (c) Meta Platforms, Inc. and affiliates.

// The icon view's Preview boundary rule (pure, JVM-tested in src/test/…/icons/AstryxIconSourceTest.kt; the iOS twin is
// AstryxIconCache's mayLoadURI:inNamespace:): the app's runtime draws any mask; a Preview project's runtime draws a
// drawable name, asset:/ and data:, and a file path or file: only where the project may read that file (the rule every
// other local read takes, AstryxProjectNetworking.isAllowedLocalUri: its own cache, captures and grants). A remote
// (http or https, any letter case) mask is neither fetched nor answered from the shared cache for a project, so a
// project under `network: block` cannot make a request through an icon, never reads a mask the app fetched, and cannot
// draw (or probe) an app file.
package org.astryx.platform.icons

internal object AstryxIconSource {
  /** Wider than AstryxIconCache.isRemote on purpose (any letter case): what a project may not draw is a superset of what is fetched. */
  fun isRemote(uri: String): Boolean = uri.startsWith("http://", ignoreCase = true) || uri.startsWith("https://", ignoreCase = true)

  /** A file path or file: URL (the masks a project may draw only where it may read the file). */
  fun isFile(uri: String): Boolean = uri.startsWith("/") || uri.startsWith("file:", ignoreCase = true)

  /**
   * Whether a view of a runtime may draw `uri`: [isAppRuntime] any mask; a project's runtime no remote mask, and a file
   * only where [mayReadFile] (given a file: URI) allows it.
   */
  fun mayLoad(uri: String, isAppRuntime: Boolean, mayReadFile: (String) -> Boolean = { false }): Boolean =
      when {
        isAppRuntime -> true
        isRemote(uri) -> false
        isFile(uri) -> mayReadFile(if (uri.startsWith("/")) "file://$uri" else uri)
        else -> true
      }
}
