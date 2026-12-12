// Copyright (c) Meta Platforms, Inc. and affiliates.

// Instrumented: what the client identity and photo library modules resolve with, call by call, in the app's runtime and
// in a Preview project's runtime the app's policy blocks. Each answer is logged as one `M5F-PARITY <call> <json>` line
// (sorted keys; key material, signatures and dates shown only as set or empty), so a run on two revisions can be
// compared line by line, and the test checks the answers' shape. Runs on an emulator:
// `:astryxdesign_react-native:connectedDebugAndroidTest`.
package org.astryx.platform

import android.Manifest
import android.content.ContentValues
import android.graphics.Bitmap
import android.os.Build
import android.provider.MediaStore
import android.util.Base64
import android.util.Log
import androidx.test.platform.app.InstrumentationRegistry
import com.facebook.react.bridge.Callback
import com.facebook.react.bridge.JavaOnlyArray
import com.facebook.react.bridge.JavaOnlyMap
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.PromiseImpl
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.soloader.OpenSourceMergedSoMapping
import com.facebook.soloader.SoLoader
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.astryx.platform.identity.AstryxClientIdentityModule
import org.astryx.platform.photos.AstryxPhotoLibraryModule
import org.astryx.platform.storage.StorageNamespace
import org.astryx.platform.web.NoInstanceReactHost
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

internal class ModuleResultsParityTest {
  private val context = InstrumentationRegistry.getInstrumentation().targetContext
  private lateinit var app: NoInstanceReactHost
  private lateinit var project: NoInstanceReactHost
  private val lines = mutableListOf<String>()

  @Before
  fun setUp() {
    SoLoader.init(context, OpenSourceMergedSoMapping)
    app = NoInstanceReactHost(context)
    project = NoInstanceReactHost(context)
    StorageNamespace.register(app, "app")
    StorageNamespace.register(project, PROJECT)
  }

  @After
  fun tearDown() {
    lines.forEach { Log.i(TAG, it) }
  }

  /**
   * Calls `call` with a recording promise and waits for its answer (a reject is shown as `{rejected: code}`). Values
   * under `masked` keys (ids, dates, cursors that change from run to run) show only whether they are set.
   */
  private fun record(name: String, masked: Set<String> = emptySet(), call: (Promise) -> Unit): Map<String, Any?> {
    val latch = CountDownLatch(1)
    var answer: Map<String, Any?> = emptyMap()
    val promise =
        PromiseImpl(
            Callback { args ->
              answer = (args.firstOrNull() as? ReadableMap)?.toHashMap() ?: mapOf("value" to args.firstOrNull())
              latch.countDown()
            },
            Callback { args ->
              answer = mapOf("rejected" to ((args.firstOrNull() as? ReadableMap)?.toHashMap()?.get("code") ?: "?"))
              latch.countDown()
            },
        )
    call(promise)
    assertTrue("$name answered", latch.await(30, TimeUnit.SECONDS))
    lines.add("$name ${canonical(answer, masked = masked)}")
    return answer
  }

  private fun map(vararg entries: Pair<String, Any?>): JavaOnlyMap =
      JavaOnlyMap().apply {
        for ((key, value) in entries) {
          when (value) {
            null -> putNull(key)
            is String -> putString(key, value)
            is Boolean -> putBoolean(key, value)
            is Double -> putDouble(key, value)
            is Int -> putDouble(key, value.toDouble())
            is ReadableArray -> putArray(key, value)
            is ReadableMap -> putMap(key, value)
            else -> error("unsupported $key")
          }
        }
      }

  private fun strings(vararg values: String): JavaOnlyArray = JavaOnlyArray.of(*values)

  @Test
  fun clientIdentityAnswers() {
    val module = AstryxClientIdentityModule(app)
    val label = "m5f-parity"
    lines.add("ci.constants ${canonical(module.constants)}")
    record("ci.remove.before") { module.remove(map("label" to label), it) }
    val created = record("ci.createKey") { module.createKey(map("label" to label, "allowSoftware" to true), it) }
    assertEquals("ok", created["status"])
    record("ci.createKey.exists") { module.createKey(map("label" to label, "allowSoftware" to true), it) }
    record("ci.createKey.invalid") { module.createKey(map("label" to ""), it) }
    record("ci.getInfo") { module.getInfo(map("label" to label), it) }
    record("ci.list") { module.list(map(), it) }
    record("ci.createCsr") { module.createCsr(map("label" to label, "subject" to JavaOnlyArray.of(map("type" to "CN", "value" to "parity"))), it) }
    record("ci.createCsr.nokey") { module.createCsr(map("label" to "m5f-none", "subject" to JavaOnlyArray.of(map("type" to "CN", "value" to "parity"))), it) }
    val digest = Base64.encodeToString(ByteArray(32) { it.toByte() }, Base64.NO_WRAP)
    record("ci.sign.digest") { module.sign(map("label" to label, "data" to digest, "input" to "digest"), it) }
    record("ci.sign.bad") { module.sign(map("label" to label, "data" to "AAAA", "input" to "digest"), it) }
    record("ci.storeCertificate.invalid") { module.storeCertificate(map("label" to label, "certificates" to strings("not a pem")), it) }
    record("ci.bindToHosts") { module.bindToHosts(map("label" to label, "hosts" to strings("api.example.com")), it) }
    record("ci.useSystemIdentity") { module.useSystemIdentity(map("label" to "m5f-system", "hosts" to strings("api.example.com")), it) }
    record("ci.useSystemIdentity.invalid") { module.useSystemIdentity(map("label" to "", "hosts" to strings("api.example.com")), it) }
    record("ci.remove") { module.remove(map("label" to label), it) }
    val missing = record("ci.getInfo.missing") { module.getInfo(map("label" to label), it) }
    assertEquals("missing", missing["status"])
  }

  @Test
  fun clientIdentityRefusesABlockedProject() {
    val registration = AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CAPABILITY_POLICY, DenyAll)
    try {
      val module = AstryxClientIdentityModule(project)
      val refused = record("ci.project.createKey") { module.createKey(map("label" to "m5f-parity", "allowSoftware" to true), it) }
      assertEquals("not-allowed", refused["reason"])
      record("ci.project.getInfo") { module.getInfo(map("label" to "m5f-parity"), it) }
      record("ci.project.list") { module.list(map(), it) }
      record("ci.project.bindToHosts") { module.bindToHosts(map("label" to "m5f-parity", "hosts" to strings("api.example.com")), it) }
      record("ci.project.useSystemIdentity") { module.useSystemIdentity(map("label" to "m5f-system", "hosts" to strings("api.example.com")), it) }
    } finally {
      registration.remove()
    }
  }

  @Test
  fun photoLibraryAnswers() {
    val module = AstryxPhotoLibraryModule(app)
    lines.add("ph.constants ${canonical(module.constants)}")
    record("ph.getAccess") { module.getAccess(it) }
    record("ph.listAssets.badPage") { module.listAssets(map("cursor" to "", "pageSize" to 0, "mediaTypes" to strings()), it) }
    record("ph.listAssets") { module.listAssets(map("cursor" to "", "pageSize" to 5, "mediaTypes" to strings("image")), it) }
    record("ph.listAssets.badAlbum") { module.listAssets(map("cursor" to "", "pageSize" to 5, "mediaTypes" to strings(), "albumId" to "not-an-album"), it) }
    record("ph.listAlbums") { module.listAlbums(map("mediaTypes" to strings("image", "video")), it) }
    record("ph.listAlbums.badType") { module.listAlbums(map("mediaTypes" to strings("gif")), it) }
    record("ph.getAssetInfo.unknown") { module.getAssetInfo(map("id" to "content://media/external/images/media/999999999"), it) }
    record("ph.getAssetInfo.bad") { module.getAssetInfo(map("id" to "m5f-none"), it) }
    record("ph.exportAssets.noId") { module.exportAssets(map("requestId" to "", "ids" to strings(), "format" to "jpeg", "maxPixels" to 0, "quality" to 0.8, "allowNetwork" to false), it) }
    record("ph.exportAssets.badFormat") { module.exportAssets(map("requestId" to "r1", "ids" to strings("content://media/external/images/media/1"), "format" to "gif", "maxPixels" to 0, "quality" to 0.8, "allowNetwork" to false), it) }
    record("ph.cancelExport") { module.cancelExport(map("requestId" to "m5f-none"), it) }
    val projectModule = AstryxPhotoLibraryModule(project)
    val refused = record("ph.project.getAccess") { projectModule.getAccess(it) }
    assertEquals("not-allowed", refused["reason"])
    record("ph.project.listAssets") { projectModule.listAssets(map("cursor" to "", "pageSize" to 5, "mediaTypes" to strings()), it) }
    record("ph.project.listAlbums") { projectModule.listAlbums(map("mediaTypes" to strings()), it) }
    record("ph.project.getAssetInfo") { projectModule.getAssetInfo(map("id" to "content://media/external/images/media/1"), it) }
    record("ph.project.exportAssets") { projectModule.exportAssets(map("requestId" to "r2", "ids" to strings("x"), "format" to "jpeg", "maxPixels" to 0, "quality" to 0.8, "allowNetwork" to false), it) }
  }

  @Test
  fun photoLibraryGrantedAnswers() {
    // Reads granted the way the system prompt would; one picture of its own in a folder of its own, removed after.
    val automation = InstrumentationRegistry.getInstrumentation().uiAutomation
    val reads = if (Build.VERSION.SDK_INT >= 33) listOf(Manifest.permission.READ_MEDIA_IMAGES, Manifest.permission.READ_MEDIA_VIDEO) else listOf(Manifest.permission.READ_EXTERNAL_STORAGE)
    reads.forEach { automation.grantRuntimePermission(context.packageName, it) }
    val resolver = context.contentResolver
    val values =
        ContentValues().apply {
          put(MediaStore.MediaColumns.DISPLAY_NAME, "m5f-parity.png")
          put(MediaStore.MediaColumns.MIME_TYPE, "image/png")
          if (Build.VERSION.SDK_INT >= 29) put(MediaStore.MediaColumns.RELATIVE_PATH, "Pictures/M5FParity")
        }
    val picture = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values) ?: error("no picture inserted")
    try {
      resolver.openOutputStream(picture)!!.use { out -> Bitmap.createBitmap(4, 3, Bitmap.Config.ARGB_8888).apply { eraseColor(0xFF3366CC.toInt()) }.compress(Bitmap.CompressFormat.PNG, 100, out) }
      val module = AstryxPhotoLibraryModule(app)
      val volatile = setOf("id", "nextCursor", "creationDate", "uri", "name")
      val access = record("ph.granted.getAccess") { module.getAccess(it) }
      assertEquals("full", access["access"])
      record("ph.granted.listAssets", volatile) { module.listAssets(map("cursor" to "", "pageSize" to 1, "mediaTypes" to strings("image")), it) }
      val albums = record("ph.granted.listAlbums") { module.listAlbums(map("mediaTypes" to strings("image")), it) }
      @Suppress("UNCHECKED_CAST")
      val album = (albums["albums"] as? List<Map<String, Any?>>)?.firstOrNull { it["title"] == "M5FParity" }?.get("id") as? String ?: ""
      record("ph.granted.listAssets.album", volatile) { module.listAssets(map("cursor" to "", "pageSize" to 5, "mediaTypes" to strings(), "albumId" to album), it) }
      record("ph.granted.getAssetInfo", volatile) { module.getAssetInfo(map("id" to picture.toString()), it) }
      record("ph.granted.exportAssets.original", volatile) { module.exportAssets(map("requestId" to "m5f-original", "ids" to strings(picture.toString()), "format" to "original", "maxPixels" to 0, "quality" to 0.8, "allowNetwork" to false), it) }
      record("ph.granted.exportAssets.jpeg", volatile) { module.exportAssets(map("requestId" to "m5f-jpeg", "ids" to strings(picture.toString(), "content://media/external/images/media/999999999"), "format" to "jpeg", "maxPixels" to 2, "quality" to 0.8, "allowNetwork" to false), it) }
      module.invalidate()
    } finally {
      resolver.delete(picture, null, null)
    }
  }

  private object DenyAll : CapabilityPolicy {
    override fun decide(capability: String, namespace: String): CapabilityDecision = CapabilityDecision.DENY

    override fun requestConsent(capability: String, namespace: String, origin: String, displayName: String, completion: (granted: Boolean) -> Unit) = completion(false)
  }

  private companion object {
    const val TAG = "M5F-PARITY"
    const val PROJECT = "preview-0123456789abcdef"
    val VOLATILE = setOf("publicKey", "csr", "signature", "sha256", "notBefore", "notAfter")

    /** JSON with sorted keys; a volatile value shows only whether it is set. */
    fun canonical(value: Any?, key: String? = null, masked: Set<String> = emptySet()): String =
        when {
          (key in VOLATILE || key in masked) && value is String -> if (value.isEmpty()) "\"\"" else "\"<set>\""
          (key in VOLATILE || key in masked) && value is Number -> if (value.toDouble() < 0) "-1" else "\"<set>\""
          value == null -> "null"
          value is Map<*, *> -> value.entries.sortedBy { it.key.toString() }.joinToString(",", "{", "}") { "\"${it.key}\":${canonical(it.value, it.key.toString(), masked)}" }
          value is List<*> -> value.joinToString(",", "[", "]") { canonical(it, masked = masked) }
          value is String -> org.json.JSONObject.quote(value)
          value is Number -> value.toDouble().let { if (it == Math.floor(it) && !it.isInfinite()) it.toLong().toString() else it.toString() }
          else -> value.toString()
        }
  }
}
