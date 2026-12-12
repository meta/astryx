// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM tests of the modules' engine-neutral work (the Astryx*Work classes): every module that adopts its native seam keeps
// its work in a file of its own with no React Native in it, the class implements the generated seam interface, and the
// React Native module constructs it over its AstryxReactModuleHost. Then the work itself, driven through a plain host
// with no engine behind it: what a runtime that is not the app's gets, and the host interface's defaults.
package org.astryx.platform

import android.app.Activity
import android.content.Context
import android.content.ContextWrapper
import java.io.File
import org.astryx.platform.appearance.AstryxAppearanceWork
import org.astryx.platform.crypto.AstryxCryptoWork
import org.astryx.platform.icons.AstryxIconsWork
import org.astryx.platform.safeArea.AstryxSafeAreaWork
import org.astryx.platform.seam.AstryxBackSeamRootBackRequest
import org.astryx.platform.seam.AstryxIconsSeamPrefetchRequest
import org.astryx.platform.seam.AstryxIconsSeamPrefetchResult
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.storage.StorageSpace
import org.astryx.platform.vector.AstryxVectorInfoWork
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class EngineNeutralWorkTest {
  /** One module that adopts its seam: the work class, the seam interface it implements, and the React Native module's file. */
  private data class Row(val work: String, val seam: String, val module: String)

  private val rows =
      listOf(
          Row("camera/java/org/astryx/platform/camera/AstryxBarcodeWork", "AstryxBarcodeModule", "camera/java/org/astryx/platform/camera/AstryxBarcodeModule"),
          Row("controls/java/org/astryx/platform/controls/AstryxDatePickerWork", "AstryxDatePickerModule", "controls/java/org/astryx/platform/controls/AstryxDatePickerModule"),
          Row("main/java/org/astryx/platform/appearance/AstryxAppearanceWork", "AstryxAppearanceModule", "main/java/org/astryx/platform/appearance/AstryxAppearanceModule"),
          Row("main/java/org/astryx/platform/AstryxBackWork", "AstryxBackModule", "main/java/org/astryx/platform/AstryxBackModule"),
          Row("main/java/org/astryx/platform/AstryxClipboardWork", "AstryxClipboardModule", "main/java/org/astryx/platform/AstryxClipboardModule"),
          Row("main/java/org/astryx/platform/AstryxFilePickerWork", "AstryxFilePickerModule", "main/java/org/astryx/platform/AstryxFilePickerModule"),
          Row("main/java/org/astryx/platform/AstryxHapticsWork", "AstryxHapticsModule", "main/java/org/astryx/platform/AstryxHapticsModule"),
          Row("main/java/org/astryx/platform/AstryxPlatformInfoWork", "AstryxPlatformInfoModule", "main/java/org/astryx/platform/AstryxPlatformInfoModule"),
          Row("main/java/org/astryx/platform/crypto/AstryxCryptoWork", "AstryxCryptoModule", "main/java/org/astryx/platform/crypto/AstryxCryptoModule"),
          Row("main/java/org/astryx/platform/icons/AstryxIconsWork", "AstryxIconsModule", "main/java/org/astryx/platform/icons/AstryxIconsModule"),
          Row("main/java/org/astryx/platform/network/AstryxNetworkWork", "AstryxNetworkModule", "main/java/org/astryx/platform/network/AstryxNetworkModule"),
          Row("main/java/org/astryx/platform/permissions/AstryxPermissionsWork", "AstryxPermissionsModule", "main/java/org/astryx/platform/permissions/AstryxPermissionsModule"),
          Row("main/java/org/astryx/platform/safeArea/AstryxSafeAreaWork", "AstryxSafeAreaModule", "main/java/org/astryx/platform/safeArea/AstryxSafeAreaModule"),
          Row("main/java/org/astryx/platform/screenCapture/AstryxScreenCaptureWork", "AstryxScreenCaptureModule", "main/java/org/astryx/platform/screenCapture/AstryxScreenCaptureModule"),
          Row("main/java/org/astryx/platform/storage/AstryxFilesWork", "AstryxFilesModule", "main/java/org/astryx/platform/storage/AstryxFilesModule"),
          Row("main/java/org/astryx/platform/storage/AstryxSecureStorageWork", "AstryxSecureStorageModule", "main/java/org/astryx/platform/storage/AstryxSecureStorageModule"),
          Row("main/java/org/astryx/platform/storage/AstryxStorageWork", "AstryxStorageModule", "main/java/org/astryx/platform/storage/AstryxStorageModule"),
          Row("main/java/org/astryx/platform/vector/AstryxVectorInfoWork", "AstryxVectorInfoModule", "main/java/org/astryx/platform/vector/AstryxVectorInfoModule"),
          Row("media/java/org/astryx/platform/media/AstryxAudioWork", "AstryxAudioModule", "media/java/org/astryx/platform/media/AstryxAudioModule"),
          Row("microphone/java/org/astryx/platform/microphone/AstryxAudioRecorderWork", "AstryxAudioRecorderModule", "microphone/java/org/astryx/platform/microphone/AstryxAudioRecorderModule"),
          Row("pdf/java/org/astryx/platform/pdf/AstryxPdfModuleWork", "AstryxPdfModuleModule", "pdf/java/org/astryx/platform/pdf/AstryxPdfModule"),
          Row("preview/java/org/astryx/platform/preview/AstryxPreviewChannelWork", "AstryxPreviewChannelModule", "preview/java/org/astryx/platform/preview/AstryxProjectModules"),
          Row("preview/java/org/astryx/platform/preview/AstryxPreviewHostModuleWork", "AstryxPreviewHostModuleModule", "preview/java/org/astryx/platform/preview/AstryxPreviewHostModule"),
          Row("web/java/org/astryx/platform/web/AstryxPageSnapshotsWork", "AstryxPageSnapshotsModule", "web/java/org/astryx/platform/web/AstryxPageSnapshotsModule"),
          Row("web/java/org/astryx/platform/web/AstryxWebBundlesWork", "AstryxWebBundlesModule", "web/java/org/astryx/platform/web/AstryxWebBundles"),
          Row("web/java/org/astryx/platform/web/AstryxWebDataWork", "AstryxWebDataModule", "web/java/org/astryx/platform/web/AstryxWebDataModule"),
          Row("web/java/org/astryx/platform/web/AstryxWebSessionsWork", "AstryxWebSessionsModule", "web/java/org/astryx/platform/web/AstryxWebSessionsModule"),
          Row("web/java/org/astryx/platform/web/AstryxWebViewInfoWork", "AstryxWebViewInfoModule", "web/java/org/astryx/platform/web/AstryxWebViewInfoModule"),
      )
          // A capability's rows apply where the tree carries its source set (the open package's export has no preview).
          .filter { File(ModuleSources.moduleDir, "src/${it.work.substringBefore('/')}").isDirectory }

  private fun source(path: String): String = File(ModuleSources.moduleDir, "src/$path.kt").readText()

  private fun className(path: String): String = path.substringAfter("/java/").replace('/', '.')

  @Test
  fun everyModuleThatAdoptsItsSeamKeepsItsWorkInAReactFreeFile() {
    for (row in rows) {
      val text = source(row.work)
      val name = row.work.substringAfterLast('/')
      assertFalse("$name imports React Native", Regex("""^\s*import\s+com\.facebook\.(react|fbreact)\b""", RegexOption.MULTILINE).containsMatchIn(text))
      val alias = Regex("""^import org\.astryx\.platform\.seam\.${row.seam} as (\w+)$""", RegexOption.MULTILINE).find(text)?.groupValues?.get(1)
      assertTrue("$name imports its seam interface ${row.seam}", alias != null)
      assertTrue("$name implements ${row.seam}", Regex("""internal class $name(\([^)]*\))?\s*:\s*$alias\b""").containsMatchIn(text))
    }
  }

  @Test
  fun everyReactNativeModuleConstructsItsWork() {
    for (row in rows) {
      val name = row.work.substringAfterLast('/')
      assertTrue("${row.module} constructs $name", source(row.module).contains("$name("))
    }
  }

  @Test
  fun everyCompiledWorkClassImplementsItsSeamInterface() {
    var checked = 0
    for (row in rows) {
      // A capability's source set is compiled only when the build lists that capability; core's always is.
      val work = runCatching { Class.forName(className(row.work)) }.getOrNull() ?: if (row.work.startsWith("main/")) error("${row.work} is not compiled") else continue
      val seam = Class.forName("org.astryx.platform.seam.${row.seam}")
      assertTrue("${work.simpleName} implements ${seam.simpleName}", seam.isAssignableFrom(work))
      checked++
    }
    assertTrue(checked >= rows.count { it.work.startsWith("main/") })
  }

  /** A host with no engine behind it: a runtime in `namespace`, no activity. */
  private class PlainHost(override val namespace: String) : AstryxModuleHost {
    override val context: Context = ContextWrapper(null)
    override val runtime: Any = this
    override val currentActivity: Activity? = null
  }

  @Test
  fun theHostDefaultsRefuseAProjectAndLetTheAppThrough() {
    val app = PlainHost(StorageSpace.APP)
    val project = PlainHost(PROJECT)
    assertTrue(app.isApp)
    assertFalse(project.isApp)
    val answers = mutableListOf<String>()
    app.checkCapability(PreviewCapability.CLIPBOARD_READ, proceed = { answers += "app proceeds" }, deny = { answers += "app denied $it" })
    project.checkCapability(PreviewCapability.CLIPBOARD_READ, proceed = { answers += "project proceeds" }, deny = { answers += "project denied ${it.token}" })
    assertEquals(listOf("app proceeds", "project denied blocked"), answers)
    assertNull(app.permissionPrompter())
    assertNull(app.bundleUrl)
    assertNull(app.surfaceActivity(7.0))
    assertEquals(emptyList<Triple<String, Boolean, String>>(), app.compatChecks)
    var cleared: Pair<Boolean, Boolean>? = null
    app.clearNetworkCaches { http, images -> cleared = http to images }
    assertEquals(false to false, cleared)
  }

  @Test
  fun aProjectRuntimeIsRefusedTheAppsBackAndIconsAndAppearance() {
    val project = PlainHost(PROJECT)
    // AstryxBack: a project's runtime changes nothing (no main-thread post, so nothing to run).
    AstryxBackWork(project).setRootBackEnabled(AstryxBackSeamRootBackRequest(enabled = true))
    // AstryxIcons: `not-allowed` at once, nothing fetched.
    var icons: AstryxIconsSeamPrefetchResult? = null
    AstryxIconsWork(project)
        .prefetch(
            AstryxIconsSeamPrefetchRequest(listOf("https://example.com/a.png"), 2.0),
            object : AstryxSeamPromise<AstryxIconsSeamPrefetchResult> {
              override fun resolve(value: AstryxIconsSeamPrefetchResult) {
                icons = value
              }

              override fun reject(code: String, message: String) = error("rejected $code")
            })
    assertEquals("not-allowed", icons?.status)
    // AstryxAppearance: a project reads no run-only override and `system` as its saved choice.
    val appearance = AstryxAppearanceWork(project)
    assertEquals("", appearance.getRunOverride())
    assertEquals("system", appearance.constants().initialOverride)
  }

  @Test
  fun constantOnlyWorkAnswersItsRevisions() {
    val app = PlainHost(StorageSpace.APP)
    assertEquals(1.0, AstryxVectorInfoWork().constants().version, 0.0)
    assertEquals(2, AstryxVectorInfoWork.SCENE_VERSION)
    assertEquals(1.0, AstryxCryptoWork().constants().version, 0.0)
    assertEquals(1.0, AstryxHapticsWork(app).constants().version, 0.0)
    assertTrue(AstryxHapticsWork(app).isSupported())
    assertEquals(1.0, AstryxBackWork(app).constants().version, 0.0)
  }

  @Test
  fun safeAreaMetricsDecodeIntoTheSeamsRecord() {
    val metrics =
        AstryxSafeAreaWork.decode(
            mapOf(
                "insets" to mapOf("top" to 24.0, "right" to 0.0, "bottom" to 16.0, "left" to 0.0),
                "frame" to mapOf("x" to 0.0, "y" to 0.0, "width" to 411.0, "height" to 891.0),
            ))
    assertEquals(24.0, metrics.insets.top, 0.0)
    assertEquals(16.0, metrics.insets.bottom, 0.0)
    assertEquals(411.0, metrics.frame.width, 0.0)
    assertEquals(891.0, metrics.frame.height, 0.0)
  }

  @Test
  fun theStorageSpaceKeepsTheNamespaceRules() {
    val project = PROJECT
    val unbound = StorageSpace.unbound("unregistered:1")
    assertTrue(StorageSpace.isUnbound(unbound))
    assertFalse(StorageSpace.isUnbound(StorageSpace.APP))
    assertEquals(StorageSpace.APP, StorageSpace.bound(StorageSpace.APP))
    assertTrue(runCatching { StorageSpace.bound(unbound) }.exceptionOrNull() is StorageSpace.NoNamespaceException)
    assertNull(StorageSpace.webProfileName(StorageSpace.APP))
    assertEquals("astryx-$project", StorageSpace.webProfileName(project))
    assertEquals("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855", StorageSpace.sha256(""))
  }

  private companion object {
    /** A Preview project's namespace, as StorageSpace.forBundleUrl writes one (`preview-` and 16 hex digits). */
    const val PROJECT = "preview-0123456789abcdef"
  }
}
