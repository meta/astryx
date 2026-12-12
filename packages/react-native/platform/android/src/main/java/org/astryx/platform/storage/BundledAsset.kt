// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFiles' `readBundledAsset` (version 4) on Android: a file the running bundle
// ships, read and streamed (no size limit: content is never capped) as UTF-8 text or base64.
//
// What React Native's Image.resolveAssetSource gives a `require()`d asset on Android (AssetSourceResolver):
// - a Release build loaded from the APK: a bare resource identifier (`src_preview_bundled_boundaryprobe`): the file is
//   `res/raw/<name>` (non-image assets) or `res/drawable-<density>/<name>` (images) — the file path inside the APK can
//   be obfuscated (`res/EV.jsbundle`), so it is found by resource NAME (Resources.getIdentifier + openRawResource);
// - a bundle loaded from a file (an update): `file://<bundle folder>/raw/<…>` or `…/drawable-<density>/<…>`;
// - Metro in Debug: an http URL, fetched by JavaScript (src/storage/bundledAsset.ts);
// - and an app's own `file:///android_asset/<path>` / `asset:///<path>` source (the APK's packaged assets).
//
// Preview boundary: in a Preview project's runtime (its namespace decided natively, StorageNamespace.of) only files the
// project may read (AstryxProjectNetworking's canonical-path rule: its own AstryxFiles cache, its camera captures) —
// never the host app's resources, packaged assets or files (`not-allowed`, decided before any existence check). Android
// serves an encrypted (sealed) project no asset files (it carries a single-file bundle only), so `astryx-sealed://` has
// nothing to read there (`missing-file`).
package org.astryx.platform.storage

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.io.InputStream
import java.nio.ByteBuffer
import java.nio.charset.CharacterCodingException
import java.nio.charset.CodingErrorAction
import org.astryx.platform.network.AstryxProjectNetworking

internal object BundledAsset {
  /** Where an asset URI is read from, or why it is refused. */
  sealed class Route {
    /** A resource by name: `res/raw`, else `drawable`. */
    data class Resource(val name: String) : Route()

    /** A packaged asset (`AssetManager.open(path)`), path relative to `assets/`. */
    data class PackagedAsset(val path: String) : Route()

    /** A file on disk (canonical path). */
    data class OnDisk(val path: String) : Route()

    /** Refused: `not-allowed`, `invalid-uri` or `missing-file` (a sealed asset Android does not serve). */
    data class Refused(val reason: String) : Route()
  }

  private val RESOURCE_NAME = Regex("^[a-z0-9_]+$")

  /** A relative asset path with no empty, `.` or `..` component. */
  private fun safeRelative(path: String): Boolean {
    if (path.isEmpty() || path.startsWith("/") || path.contains('\u0000')) return false
    return path.split('/').none { it.isEmpty() || it == "." || it == ".." }
  }

  /** The canonical path of a `file:` URI string's path, or null (not decodable / not canonicalizable). */
  private fun canonical(path: String): String? =
      try {
        File(java.net.URLDecoder.decode(path.replace("+", "%2B"), "UTF-8")).canonicalPath
      } catch (error: Exception) {
        null
      }

  /** The folder of the runtime's file bundle (`/…/index.android.bundle` or `file:///…`), canonical; null otherwise. */
  internal fun fileBundleFolder(sourceUrl: String?): String? {
    if (sourceUrl.isNullOrEmpty()) return null
    val path =
        when {
          sourceUrl.startsWith("file://") -> sourceUrl.removePrefix("file://").substringBefore('?').substringBefore('#')
          sourceUrl.startsWith("/") -> sourceUrl
          else -> return null
        }
    return canonical(path)?.let { File(it).parent }
  }

  /**
   * The route for `uri` in the runtime of `namespace` (pure, for the JVM tests). `fileBundleFolder` is the app runtime's
   * file bundle folder (null when it runs from the APK or a server); `projectCache` and `appCache` are the canonical
   * folders AstryxProjectNetworking.canonicalPathAllowed takes.
   */
  fun route(namespace: String, uri: String, fileBundleFolder: String?, projectCache: String?, appCache: String?): Route {
    if (uri.isEmpty() || uri.contains('\u0000')) return Route.Refused("invalid-uri")
    val app = namespace == StorageNamespace.APP
    val schemeEnd = uri.indexOf(':')
    val scheme = if (schemeEnd > 0 && uri.substring(0, schemeEnd).all { it.isLetterOrDigit() || it == '+' || it == '-' || it == '.' }) uri.substring(0, schemeEnd).lowercase() else null
    if (scheme == null) {
      if (!app) return Route.Refused("not-allowed")
      return if (RESOURCE_NAME.matches(uri)) Route.Resource(uri) else Route.Refused("invalid-uri")
    }
    val rest = uri.substring(schemeEnd + 1)
    return when (scheme) {
      "asset" -> {
        if (!app) return Route.Refused("not-allowed")
        val path = rest.trimStart('/').substringBefore('?').substringBefore('#')
        if (safeRelative(path)) Route.PackagedAsset(path) else Route.Refused("invalid-uri")
      }
      "file" -> {
        val raw =
            when {
              rest.startsWith("///") -> rest.substring(2)
              rest.startsWith("//") -> return Route.Refused("invalid-uri") // a file URL naming a host
              rest.startsWith("/") -> rest
              else -> return Route.Refused("invalid-uri")
            }.substringBefore('?').substringBefore('#')
        if (raw.startsWith("/android_asset/")) {
          if (!app) return Route.Refused("not-allowed")
          val path = raw.removePrefix("/android_asset/")
          return if (safeRelative(path)) Route.PackagedAsset(path) else Route.Refused("invalid-uri")
        }
        val path = canonical(raw) ?: return Route.Refused("invalid-uri")
        if (app) {
          if (fileBundleFolder != null && path.startsWith(fileBundleFolder.trimEnd('/') + "/")) {
            // Only the near-bundle asset folders React Native writes: raw/ and drawable-*/.
            val first = path.removePrefix(fileBundleFolder.trimEnd('/') + "/").substringBefore('/')
            if (first == "raw" || first.startsWith("drawable")) return Route.OnDisk(path)
          }
          return Route.Refused("not-allowed")
        }
        if (AstryxProjectNetworking.canonicalPathAllowed(path, projectCache, appCache)) Route.OnDisk(path) else Route.Refused("not-allowed")
      }
      "astryx-sealed" -> if (app) Route.Refused("not-allowed") else Route.Refused("missing-file")
      else -> Route.Refused("not-allowed")
    }
  }

  /** The whole stream, in 256 KiB chunks (no size limit). */
  fun readAll(stream: InputStream): ByteArray =
      stream.use { input ->
        val out = ByteArrayOutputStream()
        val buffer = ByteArray(256 * 1024)
        while (true) {
          val read = input.read(buffer)
          if (read < 0) break
          out.write(buffer, 0, read)
        }
        out.toByteArray()
      }

  /** The bytes as `utf8` text (strict: invalid UTF-8 throws CharacterCodingException) or `base64` (no wrap). */
  fun encode(bytes: ByteArray, base64: Boolean): String {
    if (base64) return java.util.Base64.getEncoder().encodeToString(bytes)
    val decoder = Charsets.UTF_8.newDecoder().onMalformedInput(CodingErrorAction.REPORT).onUnmappableCharacter(CodingErrorAction.REPORT)
    return decoder.decode(ByteBuffer.wrap(bytes)).toString()
  }

  /** Reads `stream` and encodes it: `Pair(data, size)`, or a reason (`invalid-data`, `io`). */
  fun readEncoded(stream: () -> InputStream, base64: Boolean): Result =
      try {
        val bytes = readAll(stream())
        Result.Ok(encode(bytes, base64), bytes.size)
      } catch (error: CharacterCodingException) {
        Result.Failed("invalid-data", "Not UTF-8 text; read it as base64")
      } catch (error: IOException) {
        Result.Failed("io", error.message ?: "")
      }

  sealed class Result {
    data class Ok(val data: String, val size: Int) : Result()

    data class Failed(val reason: String, val message: String) : Result()
  }
}
