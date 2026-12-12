// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. A process-start hook (a content provider the system creates before the app's first
// activity, as AndroidX Startup does): ephemeral web profiles an earlier process could not delete
// (AstryxEmbedSession.kt) are swept once the main thread is idle — before any page could show, and whether or not this
// run ever opens a web view. It starts WebView only when the pending mark says such a profile may exist. From web view
// revision 7 the same hook runs AstryxWebData's start sweep (a shared store a process left with a view open under the
// policy). It serves no data.
package org.astryx.platform.web

import android.content.ContentProvider
import android.content.ContentValues
import android.database.Cursor
import android.net.Uri

/** Public: a manifest component (a ContentProvider the system instantiates by name before Application.onCreate). */
public class AstryxWebStartup : ContentProvider() {
  override fun onCreate(): Boolean {
    context?.let {
      AstryxEphemeralProfiles.sweepAtStartIfNeeded(it)
      // Web view revision 7: a runtime whose process ended with a shared-store web view open under AstryxWebData's policy.
      AstryxWebDataStore.sweepAtStartIfNeeded(it)
    }
    return true
  }

  override fun query(uri: Uri, projection: Array<out String>?, selection: String?, selectionArgs: Array<out String>?, sortOrder: String?): Cursor? = null

  override fun getType(uri: Uri): String? = null

  override fun insert(uri: Uri, values: ContentValues?): Uri? = null

  override fun delete(uri: Uri, selection: String?, selectionArgs: Array<out String>?): Int = 0

  override fun update(uri: Uri, values: ContentValues?, selection: String?, selectionArgs: Array<out String>?): Int = 0
}

