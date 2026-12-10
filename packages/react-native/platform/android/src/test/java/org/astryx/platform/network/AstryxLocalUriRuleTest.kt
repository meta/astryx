// Copyright (c) Meta Platforms, Inc. and affiliates.

// The S1 file-read guard's path rule (AstryxProjectNetworking.isAllowedLocalUri): a Preview project reads its own
// AstryxFiles cache, a camera capture in the app's cache folder and the app's packaged assets, nothing else.
package org.astryx.platform.network

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxLocalUriRuleTest {
  private val project = "/data/user/0/app/cache/astryx-files/preview-0123456789abcdef"
  private val appCache = "/data/user/0/app/cache"
  // A capture's name: astryx-camera-<a random UUID>.jpg (built here, so no literal UUID sits in the source).
  private val capture = "astryx-camera-${java.util.UUID(0L, 1L)}.jpg"

  @Test
  fun aProjectReadsItsOwnCacheAndCameraCapturesOnly() {
    assertTrue(AstryxProjectNetworking.canonicalPathAllowed("$project/a.pdf", project, appCache))
    assertTrue(AstryxProjectNetworking.canonicalPathAllowed("$project/sub/a.pdf", "$project/", appCache))
    // The folder itself, a sibling sharing its prefix, another project's and the app's files are not its own.
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed(project, project, appCache))
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed("${project}x/a.pdf", project, appCache))
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed("/data/user/0/app/cache/astryx-files/preview-ffffffffffffffff/a.pdf", project, appCache))
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed("/data/user/0/app/files/secret.db", project, appCache))
    // A camera capture directly in the app's cache folder; not in a subfolder, not another name.
    assertTrue(AstryxProjectNetworking.canonicalPathAllowed("$appCache/$capture", project, appCache))
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed("$appCache/x/$capture", project, appCache))
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed("$appCache/photo.jpg", project, appCache))
    // Unknown roots allow nothing.
    assertFalse(AstryxProjectNetworking.canonicalPathAllowed("$project/a.pdf", null, null))
  }

  @Test
  fun packagedAssetsWithoutAParentStep() {
    assertTrue(AstryxProjectNetworking.assetPathAllowed("/android_asset/sample.pdf"))
    assertFalse(AstryxProjectNetworking.assetPathAllowed("/android_asset/../databases/app.db"))
    assertFalse(AstryxProjectNetworking.assetPathAllowed("/android_asset/x/.."))
    assertFalse(AstryxProjectNetworking.assetPathAllowed("/data/android_asset/sample.pdf"))
  }
}
