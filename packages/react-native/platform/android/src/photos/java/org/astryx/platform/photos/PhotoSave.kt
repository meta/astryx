// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. The photo library's add-only save rules on Android, as plain functions
// (AstryxPhotoLibraryWork.kt's `saveToLibrary` reads them; PhotoSaveTest runs them on the JVM): the app's opt-in (the
// `<application>` meta-data org.astryx.platform.photos.saveToLibrary, `on`, which the config plugin writes with
// WRITE_EXTERNAL_STORAGE up to API 28 for the photos capability's `photos.saveToLibrary`), whether this API level
// needs the write permission, the media type a file holds, the shared folder it goes to and the name it is saved under;
// and SharedPrompt, the one write-permission prompt concurrent saves wait on together.
package org.astryx.platform.photos

internal object PhotoSave {
  /** The `<application>` meta-data the plugin writes for `photos.saveToLibrary`. */
  const val META = "org.astryx.platform.photos.saveToLibrary"

  const val WRITE_EXTERNAL_STORAGE = "android.permission.WRITE_EXTERNAL_STORAGE"

  /** Whether a meta-data value opts in: `on` (what the plugin writes), or `true` (a boolean resource or value). */
  fun optedIn(value: String?): Boolean = value?.trim()?.lowercase() in setOf("on", "true")

  /** Android 9 (API 28) and older write the shared folders with WRITE_EXTERNAL_STORAGE; Android 10+ through MediaStore with none. */
  fun needsWritePermission(sdk: Int): Boolean = sdk <= 28

  /**
   * Whether the app declared the save: the opt-in, and on API 28 and below WRITE_EXTERNAL_STORAGE in the merged manifest
   * (`requested`: the package's requested permissions).
   */
  fun declared(sdk: Int, optedIn: Boolean, requested: Set<String>): Boolean = optedIn && (!needsWritePermission(sdk) || WRITE_EXTERNAL_STORAGE in requested)

  /**
   * The media type to write: `requested` when it is `image` or `video`; else the file's MIME type (`image/…` or
   * `video/…`); null when neither (`unsupported-type`).
   */
  fun mediaType(requested: String, mimeType: String?): String? =
      when {
        requested == "image" || requested == "video" -> requested
        mimeType == null -> null
        mimeType.lowercase().startsWith("image/") -> "image"
        mimeType.lowercase().startsWith("video/") -> "video"
        else -> null
      }

  /** The MIME type the row is written with: the file's when it matches the media type, else that media type's common one. */
  fun rowMimeType(mediaType: String, mimeType: String?): String =
      mimeType?.lowercase()?.takeIf { it.startsWith("$mediaType/") } ?: if (mediaType == "video") "video/mp4" else "image/jpeg"

  /** The shared folder a saved item goes to: Pictures for an image, Movies for a video (Environment's DIRECTORY_* names). */
  fun directory(mediaType: String): String = if (mediaType == "video") "Movies" else "Pictures"

  /**
   * The name it is saved under: the source's own file name when it has one (without any folder), else
   * `<image|video>-<millis>.<extension>`, the extension from `extension` (the MIME type's, when the platform knows it).
   */
  fun displayName(sourceName: String?, mediaType: String, extension: String?, millis: Long): String {
    val own = sourceName?.substringAfterLast('/')?.trim().orEmpty()
    if (own.isNotEmpty() && own != "." && own != "..") return own
    val ext = extension?.trim()?.trimStart('.')?.takeIf { it.isNotEmpty() } ?: if (mediaType == "video") "mp4" else "jpg"
    return "$mediaType-$millis.$ext"
  }

  /** A free name in a folder for the legacy (API 24–28) write: `name`, else `name (2)`, `name (3)`, … before the extension. */
  fun freeName(name: String, taken: (String) -> Boolean): String {
    if (!taken(name)) return name
    val dot = name.lastIndexOf('.').takeIf { it > 0 } ?: name.length
    val stem = name.substring(0, dot)
    val ext = name.substring(dot)
    var n = 2
    while (taken("$stem ($n)$ext")) n += 1
    return "$stem ($n)$ext"
  }
}

/**
 * One permission prompt that every caller asking while it shows waits on: the first `await` shows it, later ones join,
 * and `settle` answers them all, after which the next `await` shows a new prompt. The save's write permission (API
 * 24–28) goes through it because the engine's prompter may keep one listener per request code (React Native's
 * PermissionAwareActivity does): a second request under the same code would replace the first's listener, and the first
 * save would never settle.
 */
internal class SharedPrompt<T> {
  private val waiting = mutableListOf<(T) -> Unit>()

  /** Adds `waiter` for the prompt's answer; true when no prompt was showing, so the caller shows it now. */
  @Synchronized
  fun await(waiter: (T) -> Unit): Boolean {
    waiting.add(waiter)
    return waiting.size == 1
  }

  /** The prompt answered (or could not show): every waiter gets `answer`, in the order it asked. */
  fun settle(answer: T) {
    val all = synchronized(this) { waiting.toList().also { waiting.clear() } }
    all.forEach { it(answer) }
  }
}
