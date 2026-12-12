// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Which local files a Preview project's runtime may read on this device, with no engine
// type: its own AstryxFiles cache, a camera capture in the app's cache folder, the app's packaged assets and resources,
// AstryxFiles' own FileProvider URIs for those files, and `content://` URIs the system handed it this session (a
// picker's result, a document it created). The app's own runtime reads anything. Network URIs are not local (their
// rules are AstryxProjectNetworking's). Used by the modules' engine-neutral work and, through AstryxProjectNetworking,
// by the rest.
package org.astryx.platform.network

import android.content.Context
import android.net.Uri
import java.io.File
import java.io.IOException
import org.astryx.platform.storage.StorageSpace

internal object AstryxProjectFiles {
  /** Whether a canonical path is one a project may read: its own AstryxFiles cache, or a camera capture. */
  private fun allowedPath(context: Context, namespace: String, canonical: String): Boolean =
      canonicalPathAllowed(
          canonical,
          projectCache = runCatching { StorageSpace.filesCacheDir(context, namespace).canonicalPath }.getOrNull(),
          appCache = runCatching { context.cacheDir.canonicalPath }.getOrNull(),
      )

  /**
   * The rule over canonical paths (pure, for the JVM tests): inside the project's AstryxFiles cache (a child, never the
   * folder's sibling with the same prefix), or a camera capture directly in the app's cache folder.
   */
  internal fun canonicalPathAllowed(canonical: String, projectCache: String?, appCache: String?): Boolean {
    if (projectCache != null && canonical.startsWith(projectCache.trimEnd('/') + "/")) return true
    val file = File(canonical)
    return appCache != null && file.parent == appCache && CAMERA_CAPTURE.matches(file.name)
  }

  /** A `file:///android_asset/` path with no parent step (pure, for the JVM tests). */
  internal fun assetPathAllowed(path: String): Boolean = path.startsWith("/android_asset/") && !path.contains("/../") && !path.endsWith("/..")

  /** Whether a project in `namespace` may read `uri` from this device (see the header). Network URIs are not local. */
  fun isAllowedLocalUri(context: Context, namespace: String, uriString: String): Boolean {
    if (namespace == StorageSpace.APP) return true
    val uri = Uri.parse(uriString)
    return when (uri.scheme?.lowercase()) {
      null, "" -> false
      "file" -> {
        val path = uri.path ?: return false
        if (assetPathAllowed(path)) return true
        val canonical = try {
          File(path).canonicalPath
        } catch (error: IOException) {
          return false
        }
        allowedPath(context, namespace, canonical)
      }
      "content" -> {
        val authority = uri.authority ?: return false
        if (authority == "${context.packageName}.astryxfiles") return ownProviderPathAllowed(context, namespace, uri)
        isGranted(namespace, uri)
      }
      "http", "https", "data", "blob" -> true
      // The app's own packaged resources (read-only, like the iOS app package).
      "res", "asset", "android.resource" -> uri.scheme != "android.resource" || uri.authority == null || uri.authority == context.packageName
      else -> false
    }
  }

  private val grants = HashMap<String, MutableSet<String>>()

  /**
   * Records a `content://` URI the system handed a project's runtime this session (a picker's result, a document it
   * created): the only other apps' content it may read. In memory: a relaunch starts with none.
   */
  fun recordGrant(namespace: String, uri: Uri) {
    if (namespace == StorageSpace.APP || uri.scheme != "content") return
    synchronized(grants) { grants.getOrPut(namespace) { HashSet() }.add(uri.toString()) }
  }

  private fun isGranted(namespace: String, uri: Uri): Boolean = synchronized(grants) { grants[namespace]?.contains(uri.toString()) == true }

  /** A URI of AstryxFiles' own FileProvider (res/xml/astryx_files_paths.xml): allowed when its file is one the project may read. */
  private fun ownProviderPathAllowed(context: Context, namespace: String, uri: Uri): Boolean {
    val segments = uri.pathSegments
    if (segments.size < 2) return false
    val root =
        when (segments[0]) {
          "cache" -> context.cacheDir
          "files" -> context.filesDir
          else -> return false
        }
    val canonical = runCatching { File(root, segments.drop(1).joinToString("/")).canonicalPath }.getOrNull() ?: return false
    return allowedPath(context, namespace, canonical)
  }

  /** The camera view's capture files (camera/AstryxCameraView.kt). */
  private val CAMERA_CAPTURE = Regex("^astryx-camera-[0-9a-fA-F-]{36}\\.jpg$")
}
