// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The photos capability's pure rules on Android (JVM-tested in PhotoPagesTest): the page
// cursor, the access a set of grants means on each API level and the permissions a request asks for, an export's
// bounded size and its cache file name. AstryxPhotoLibraryModule and AstryxPhotoThumbnailView call these; nothing here
// touches Android.
package org.astryx.platform.photos

import java.security.MessageDigest
import kotlin.math.max
import kotlin.math.roundToInt

internal object PhotoPages {
  const val READ_MEDIA_IMAGES: String = "android.permission.READ_MEDIA_IMAGES"
  const val READ_MEDIA_VIDEO: String = "android.permission.READ_MEDIA_VIDEO"
  const val READ_MEDIA_VISUAL_USER_SELECTED: String = "android.permission.READ_MEDIA_VISUAL_USER_SELECTED"
  const val READ_EXTERNAL_STORAGE: String = "android.permission.READ_EXTERNAL_STORAGE"

  /**
   * A page's anchor: the last row's sort key (DATE_TAKEN, null when the item has none; DATE_ADDED; _ID). The next page is
   * every row strictly after it in the list's order — a keyset, so an item added or removed between pages shifts nothing.
   */
  data class Anchor(val taken: Long?, val added: Long, val id: Long)

  /** The cursor naming an anchor: `k:<taken or n>:<added>:<id>`. */
  fun cursorOf(anchor: Anchor): String = "k:${anchor.taken ?: "n"}:${anchor.added}:${anchor.id}"

  /** The anchor a cursor names; null for '' (the newest) — and [Invalid] for anything this module did not answer. */
  sealed class Parsed {
    object Newest : Parsed()
    object Invalid : Parsed()
    data class After(val anchor: Anchor) : Parsed()
  }

  fun parse(cursor: String): Parsed {
    if (cursor.isEmpty()) return Parsed.Newest
    val parts = cursor.split(':')
    if (parts.size != 4 || parts[0] != "k") return Parsed.Invalid
    val taken = if (parts[1] == "n") null else parts[1].toLongOrNull() ?: return Parsed.Invalid
    val added = parts[2].toLongOrNull() ?: return Parsed.Invalid
    val id = parts[3].toLongOrNull() ?: return Parsed.Invalid
    return Parsed.After(Anchor(taken, added, id))
  }

  /**
   * The list's order: newest date taken first — SQLite sorts NULL below every value, so items without a date taken come
   * after every dated item in DESC — then date added, then _ID.
   */
  const val ORDER: String = "datetaken DESC, date_added DESC, _id DESC"

  /**
   * The rows strictly after `anchor` in [ORDER], as a selection with its arguments (added to the media-type selection
   * with AND).
   */
  fun after(anchor: Anchor): Pair<String, List<String>> =
      if (anchor.taken != null) {
        Pair(
            "(datetaken IS NULL OR datetaken < ? OR (datetaken = ? AND (date_added < ? OR (date_added = ? AND _id < ?))))",
            listOf(anchor.taken.toString(), anchor.taken.toString(), anchor.added.toString(), anchor.added.toString(), anchor.id.toString()))
      } else {
        Pair("(datetaken IS NULL AND (date_added < ? OR (date_added = ? AND _id < ?)))", listOf(anchor.added.toString(), anchor.added.toString(), anchor.id.toString()))
      }

  /** The next page's cursor: the query asks for one row more than the page, so `rows > pageSize` means there is more. */
  fun nextCursor(last: Anchor?, pageSize: Int, rows: Int): String = if (rows > pageSize && last != null) cursorOf(last) else ""

  /** The permissions a read asks for on this API level. */
  fun readPermissions(sdk: Int): List<String> =
      when {
        sdk >= 34 -> listOf(READ_MEDIA_IMAGES, READ_MEDIA_VIDEO, READ_MEDIA_VISUAL_USER_SELECTED)
        sdk >= 33 -> listOf(READ_MEDIA_IMAGES, READ_MEDIA_VIDEO)
        else -> listOf(READ_EXTERNAL_STORAGE)
      }

  /** What the app's grants mean: the spec's access name, and whether a request would show the system prompt. */
  data class Access(val access: String, val canAsk: Boolean)

  /**
   * The access on `sdk` for the granted set: full (every media read granted), limited (Android 14+: only the person's
   * selection, READ_MEDIA_VISUAL_USER_SELECTED), else not granted — `denied` once asked (the prompt may still show while
   * the system offers a rationale), `undetermined` never asked.
   */
  fun access(sdk: Int, granted: Set<String>, rationale: Boolean, askedBefore: Boolean): Access {
    val full =
        when {
          sdk >= 33 -> READ_MEDIA_IMAGES in granted || READ_MEDIA_VIDEO in granted
          else -> READ_EXTERNAL_STORAGE in granted
        }
    if (full) return Access("full", canAsk = false)
    if (sdk >= 34 && READ_MEDIA_VISUAL_USER_SELECTED in granted) return Access("limited", canAsk = false)
    if (!askedBefore) return Access("undetermined", canAsk = true)
    return Access("denied", canAsk = rationale)
  }

  /** An image bounded to `maxPixels` on its longest side (0 = full size), aspect kept, never upscaled. */
  fun boundedSize(width: Int, height: Int, maxPixels: Int): Pair<Int, Int> {
    val longest = max(width, height)
    if (maxPixels <= 0 || longest <= maxPixels || longest <= 0) return Pair(width, height)
    val scale = maxPixels.toDouble() / longest
    return Pair(max(1, (width * scale).roundToInt()), max(1, (height * scale).roundToInt()))
  }

  /** The cache file name: `photo-<sha256 hex>.<ext>` of the asset, its last change and the export's options. */
  fun exportName(id: String, modified: Long, format: String, maxPixels: Int, quality: Double, extension: String): String {
    val digest = MessageDigest.getInstance("SHA-256").digest("$id|$modified|$format|$maxPixels|${"%.3f".format(java.util.Locale.ROOT, quality)}".toByteArray(Charsets.UTF_8))
    return "photo-" + digest.joinToString("") { "%02x".format(it) } + "." + extension
  }

  /** A file extension for a MIME type MediaStore reports (the stored file's own type). */
  fun extensionFor(mimeType: String, video: Boolean): String =
      when (mimeType.lowercase()) {
        "image/jpeg", "image/jpg" -> "jpg"
        "image/png" -> "png"
        "image/heic" -> "heic"
        "image/heif" -> "heif"
        "image/webp" -> "webp"
        "image/gif" -> "gif"
        "image/avif" -> "avif"
        "video/mp4" -> "mp4"
        "video/3gpp" -> "3gp"
        "video/webm" -> "webm"
        "video/quicktime" -> "mov"
        "video/x-matroska" -> "mkv"
        else -> if (video) "mp4" else "jpg"
      }

  /** One bucket (an Android album): its id, display name and how many of the read rows it holds. */
  data class Bucket(val id: Long, val title: String, val count: Int)

  /**
   * The buckets of rows read newest first ([ORDER]): each bucket once, in the order of its newest row (so buckets sort by
   * their newest item), titled by that row's name, counting every row; a row without a bucket counts in none.
   */
  fun buckets(rows: Sequence<Pair<Long?, String?>>): List<Bucket> {
    val found = LinkedHashMap<Long, Bucket>()
    for ((id, title) in rows) {
      if (id == null) continue
      val held = found[id]
      found[id] = if (held == null) Bucket(id, title ?: "", 1) else held.copy(count = held.count + 1)
    }
    return found.values.toList()
  }

  /** Progress of one asset, 0–1, from bytes copied (an unknown total reports 0 until the end). */
  fun fraction(copied: Long, total: Long): Double = if (total <= 0) 0.0 else (copied.toDouble() / total).coerceIn(0.0, 0.99)
}
