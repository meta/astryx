// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of AstryxFiles' `readBundledAsset` routes (BundledAsset.kt, version 4): the app's runtime reads res/raw
// by name, packaged assets (file:///android_asset/, asset://) and its file bundle's raw/ and drawable-*/ folders, and
// nothing else on disk (`..` and symlinks resolved first); a Preview project reads only its own cache, never the host
// app's resources, packaged assets or files; strict UTF-8, base64 and a large stream read whole. The iOS twin is
// ios/Tests/AstryxBundledAssetTests.mm.
package org.astryx.platform.storage

import java.io.ByteArrayInputStream
import java.io.File
import java.nio.file.Files
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class BundledAssetRouteTest {
  private val app = StorageNamespace.APP
  private val project = "preview-0123456789abcdef"

  private fun folder(): File = Files.createTempDirectory("astryx-bundled-asset").toFile().canonicalFile

  private fun refused(reason: String) = BundledAsset.Route.Refused(reason)

  @Test
  fun theAppReadsAReleaseResourceByName() {
    // What AssetSourceResolver gives a require()d asset in an Android Release build (a Boundary probe).
    assertEquals(BundledAsset.Route.Resource("src_preview_bundled_boundaryprobe"), BundledAsset.route(app, "src_preview_bundled_boundaryprobe", null, null, null))
    // Not a resource identifier (React Native's are [a-z0-9_]).
    assertEquals(refused("invalid-uri"), BundledAsset.route(app, "../secret", null, null, null))
    assertEquals(refused("invalid-uri"), BundledAsset.route(app, "Data.JSON", null, null, null))
  }

  @Test
  fun theAppReadsItsPackagedAssets() {
    assertEquals(BundledAsset.Route.PackagedAsset("probe/data.json"), BundledAsset.route(app, "file:///android_asset/probe/data.json", null, null, null))
    assertEquals(BundledAsset.Route.PackagedAsset("probe/data.json"), BundledAsset.route(app, "asset:///probe/data.json", null, null, null))
    assertEquals(BundledAsset.Route.PackagedAsset("probe/data.json"), BundledAsset.route(app, "asset:/probe/data.json", null, null, null))
    assertEquals(refused("invalid-uri"), BundledAsset.route(app, "file:///android_asset/../shared_prefs/x.xml", null, null, null))
    assertEquals(refused("invalid-uri"), BundledAsset.route(app, "asset:///a/../../b", null, null, null))
  }

  @Test
  fun theAppReadsOnlyTheAssetFoldersBesideAFileBundle() {
    val update = folder()
    File(update, "raw").mkdirs()
    File(update, "drawable-mdpi").mkdirs()
    val raw = File(update, "raw/data.json").apply { writeText("near") }
    val image = File(update, "drawable-mdpi/icon.png").apply { writeText("png") }
    val beside = File(update, "beside.txt").apply { writeText("beside") }
    val bundleFolder = BundledAsset.fileBundleFolder(File(update, "index.android.bundle").path)
    assertEquals(update.path, bundleFolder)
    assertEquals(update.path, BundledAsset.fileBundleFolder("file://" + File(update, "index.android.bundle").path))
    assertEquals(null, BundledAsset.fileBundleFolder("assets://index.android.bundle"))
    assertEquals(null, BundledAsset.fileBundleFolder("http://10.0.2.2:8081/index.bundle"))
    assertEquals(BundledAsset.Route.OnDisk(raw.path), BundledAsset.route(app, "file://" + raw.path, bundleFolder, null, null))
    assertEquals(BundledAsset.Route.OnDisk(image.path), BundledAsset.route(app, "file://" + image.path, bundleFolder, null, null))
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "file://" + beside.path, bundleFolder, null, null))
    // `..` resolved first; a symlink out of raw/ resolves to its target.
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "file://" + update.path + "/raw/../beside.txt", bundleFolder, null, null))
    val link = File(update, "raw/link.txt").toPath()
    Files.createSymbolicLink(link, beside.toPath())
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "file://$link", bundleFolder, null, null))
    // Without a file bundle (the APK, a server) no file on disk is the bundle's.
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "file://" + raw.path, null, null, null))
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "file:///data/data/x/shared_prefs/a.xml", null, null, null))
    assertEquals(refused("invalid-uri"), BundledAsset.route(app, "file://host/a.json", null, null, null))
    // http is JavaScript's fetch route; content and other schemes are not bundled assets.
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "https://example.com/a.json", null, null, null))
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "content://media/external/1", null, null, null))
  }

  @Test
  fun aProjectCannotReadTheHostAppsAssets() {
    val cache = folder()
    val projectCache = File(cache, "AstryxFiles/$project").apply { mkdirs() }.canonicalPath
    assertEquals(refused("not-allowed"), BundledAsset.route(project, "src_preview_bundled_boundaryprobe", null, projectCache, cache.path))
    assertEquals(refused("not-allowed"), BundledAsset.route(project, "file:///android_asset/probe/data.json", null, projectCache, cache.path))
    assertEquals(refused("not-allowed"), BundledAsset.route(project, "asset:///probe/data.json", null, projectCache, cache.path))
    assertEquals(refused("not-allowed"), BundledAsset.route(project, "file://" + File(cache, "AstryxFiles/app/x.json").path, null, projectCache, cache.path))
    assertEquals(refused("not-allowed"), BundledAsset.route(project, "file://" + File(cache, "AstryxFiles/preview-other/x.json").path, null, projectCache, cache.path))
    // Its own cache only (a sibling folder with the same prefix is not inside it).
    val own = File(projectCache, "own.json")
    assertEquals(BundledAsset.Route.OnDisk(own.path), BundledAsset.route(project, "file://" + own.path, null, projectCache, cache.path))
    assertEquals(refused("not-allowed"), BundledAsset.route(project, "file://" + projectCache + "-x/a.json", null, projectCache, cache.path))
    // Sealed projects carry no asset files on Android; the app runtime has no sealed files.
    assertEquals(refused("missing-file"), BundledAsset.route(project, "astryx-sealed://project/assets/a.json", null, projectCache, cache.path))
    assertEquals(refused("not-allowed"), BundledAsset.route(app, "astryx-sealed://project/assets/a.json", null, null, null))
  }

  @Test
  fun encodingsAndALargeStream() {
    assertEquals(BundledAsset.Result.Ok("{\"probe\":1}", 11), BundledAsset.readEncoded({ ByteArrayInputStream("{\"probe\":1}".toByteArray()) }, base64 = false))
    assertEquals(BundledAsset.Result.Ok("eyJwcm9iZSI6MX0=", 11), BundledAsset.readEncoded({ ByteArrayInputStream("{\"probe\":1}".toByteArray()) }, base64 = true))
    val invalid = BundledAsset.readEncoded({ ByteArrayInputStream(byteArrayOf(0xff.toByte(), 0xfe.toByte(), 0)) }, base64 = false)
    assertTrue(invalid is BundledAsset.Result.Failed && invalid.reason == "invalid-data")
    assertEquals(BundledAsset.Result.Ok("//4A", 3), BundledAsset.readEncoded({ ByteArrayInputStream(byteArrayOf(0xff.toByte(), 0xfe.toByte(), 0)) }, base64 = true))
    // Many read chunks (no size limit).
    val big = ByteArray(5 * 1024 * 1024 + 7) { 'a'.code.toByte() }
    val read = BundledAsset.readEncoded({ ByteArrayInputStream(big) }, base64 = false)
    assertTrue(read is BundledAsset.Result.Ok && read.size == big.size && read.data.length == big.size)
  }
}
