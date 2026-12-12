// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A picked photo's or video's details for the file picker (feature `media-details`): the
// pixel size as shown (EXIF orientation or the video's rotation applied), the length in seconds (0 for an image) and
// the date taken
// (EXIF DateTimeOriginal, or the video's creation date). Read from a content grant; null when nothing could be read.
package org.astryx.platform

import android.content.ContentResolver
import android.graphics.BitmapFactory
import android.media.ExifInterface
import android.media.MediaMetadataRetriever
import android.net.Uri
import java.text.SimpleDateFormat
import java.util.Locale
import java.util.TimeZone

internal data class MediaDetails(val width: Double, val height: Double, val duration: Double, val creationDate: Double?) {
  internal companion object {
    fun read(resolver: ContentResolver, uri: Uri, type: String): MediaDetails? =
        try {
          when {
            type.startsWith("image/") -> image(resolver, uri)
            type.startsWith("video/") -> video(resolver, uri)
            else -> null
          }
        } catch (_: Exception) {
          null
        }

    private fun image(resolver: ContentResolver, uri: Uri): MediaDetails? {
      val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
      resolver.openInputStream(uri)?.use { BitmapFactory.decodeStream(it, null, bounds) } ?: return null
      if (bounds.outWidth <= 0 || bounds.outHeight <= 0) return null
      var turned = false
      var taken: Double? = null
      resolver.openInputStream(uri)?.use {
        val exif = ExifInterface(it)
        val orientation = exif.getAttributeInt(ExifInterface.TAG_ORIENTATION, ExifInterface.ORIENTATION_NORMAL)
        turned = orientation in QUARTER_TURNS
        taken = exifDate(exif.getAttribute(ExifInterface.TAG_DATETIME_ORIGINAL) ?: exif.getAttribute(ExifInterface.TAG_DATETIME))
      }
      val w = bounds.outWidth.toDouble()
      val h = bounds.outHeight.toDouble()
      return MediaDetails(if (turned) h else w, if (turned) w else h, 0.0, taken)
    }

    private fun video(resolver: ContentResolver, uri: Uri): MediaDetails? {
      val retriever = MediaMetadataRetriever()
      return try {
        resolver.openFileDescriptor(uri, "r")?.use { retriever.setDataSource(it.fileDescriptor) } ?: return null
        val w = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_WIDTH)?.toDoubleOrNull() ?: 0.0
        val h = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_HEIGHT)?.toDoubleOrNull() ?: 0.0
        val rotation = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_VIDEO_ROTATION)?.toIntOrNull() ?: 0
        val millis = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)?.toDoubleOrNull() ?: 0.0
        val turned = rotation == 90 || rotation == 270
        MediaDetails(if (turned) h else w, if (turned) w else h, millis / 1000.0, videoDate(retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DATE)))
      } finally {
        retriever.release()
      }
    }

    private val QUARTER_TURNS = setOf(ExifInterface.ORIENTATION_ROTATE_90, ExifInterface.ORIENTATION_ROTATE_270, ExifInterface.ORIENTATION_TRANSPOSE, ExifInterface.ORIENTATION_TRANSVERSE)

    /** EXIF's `yyyy:MM:dd HH:mm:ss` (the camera's local time, read in the device's zone), as milliseconds since 1970. */
    fun exifDate(text: String?): Double? = parse(text, "yyyy:MM:dd HH:mm:ss", TimeZone.getDefault())

    /** MediaMetadataRetriever's date (`20261103T140509.000Z`, UTC), as milliseconds since 1970. */
    fun videoDate(text: String?): Double? = parse(text?.substringBefore('.')?.removeSuffix("Z"), "yyyyMMdd'T'HHmmss", TimeZone.getTimeZone("UTC"))

    private fun parse(text: String?, pattern: String, zone: TimeZone): Double? {
      if (text.isNullOrBlank()) return null
      return try {
        SimpleDateFormat(pattern, Locale.ROOT).apply { timeZone = zone; isLenient = false }.parse(text.trim())?.time?.toDouble()?.takeIf { it > 0 }
      } catch (_: Exception) {
        null
      }
    }
  }
}
