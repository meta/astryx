// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import java.io.File
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The platform's process-start initializer (install hooks): the plain-http rule and the font-scale finish by default, the meta-data opt-outs. */
class AstryxPlatformInitializerTest {
  private fun steps(vararg pairs: Pair<String, String>) = AstryxPlatformInitializer.steps { key -> pairs.toMap()[key] }

  private val all = listOf(AstryxPlatformInitializer.Step.ACTIVITIES, AstryxPlatformInitializer.Step.APPEARANCE, AstryxPlatformInitializer.Step.CLEARTEXT_POLICY, AstryxPlatformInitializer.Step.FONT_SCALE, AstryxPlatformInitializer.Step.APP_LIFECYCLE)

  @Test
  fun installsThePlainHttpRuleAndTheFontScaleFinishByDefault() {
    assertEquals(all, steps())
    assertEquals(all, steps(AstryxPlatformInitializer.CLEARTEXT_POLICY_KEY to "enabled", AstryxPlatformInitializer.FONT_SCALE_KEY to "enabled"))
  }

  @Test
  fun theMetaDataOptsOut() {
    assertEquals(listOf(AstryxPlatformInitializer.Step.ACTIVITIES, AstryxPlatformInitializer.Step.APPEARANCE, AstryxPlatformInitializer.Step.FONT_SCALE, AstryxPlatformInitializer.Step.APP_LIFECYCLE), steps(AstryxPlatformInitializer.CLEARTEXT_POLICY_KEY to "disabled"))
    assertEquals(listOf(AstryxPlatformInitializer.Step.ACTIVITIES, AstryxPlatformInitializer.Step.APPEARANCE, AstryxPlatformInitializer.Step.FONT_SCALE, AstryxPlatformInitializer.Step.APP_LIFECYCLE), steps(AstryxPlatformInitializer.CLEARTEXT_POLICY_KEY to " Disabled "))
    assertEquals(listOf(AstryxPlatformInitializer.Step.ACTIVITIES, AstryxPlatformInitializer.Step.APPEARANCE, AstryxPlatformInitializer.Step.CLEARTEXT_POLICY, AstryxPlatformInitializer.Step.APP_LIFECYCLE), steps(AstryxPlatformInitializer.FONT_SCALE_KEY to "disabled"))
    assertEquals(listOf(AstryxPlatformInitializer.Step.ACTIVITIES, AstryxPlatformInitializer.Step.APPEARANCE, AstryxPlatformInitializer.Step.APP_LIFECYCLE), steps(AstryxPlatformInitializer.CLEARTEXT_POLICY_KEY to "disabled", AstryxPlatformInitializer.FONT_SCALE_KEY to "disabled"))
  }

  @Test
  fun theAppLifecycleCallbacksAreOnUnlessTheMetaDataSaysDisabled() {
    assertEquals("org.astryx.platform.appLifecycle", AstryxPlatformInitializer.APP_LIFECYCLE_KEY)
    assertEquals(false, steps(AstryxPlatformInitializer.APP_LIFECYCLE_KEY to " Disabled ").contains(AstryxPlatformInitializer.Step.APP_LIFECYCLE))
    assertEquals(true, steps(AstryxPlatformInitializer.APP_LIFECYCLE_KEY to "enabled").contains(AstryxPlatformInitializer.Step.APP_LIFECYCLE))
  }

  @Test
  fun theMemoryHttpCachePolicyRunsRightAfterTheActivitiesAndOnlyWhenSaidSo() {
    val withMemory = listOf(AstryxPlatformInitializer.Step.ACTIVITIES, AstryxPlatformInitializer.Step.APPEARANCE, AstryxPlatformInitializer.Step.HTTP_CACHE, AstryxPlatformInitializer.Step.CLEARTEXT_POLICY, AstryxPlatformInitializer.Step.FONT_SCALE, AstryxPlatformInitializer.Step.APP_LIFECYCLE)
    assertEquals(withMemory, steps(AstryxPlatformInitializer.HTTP_CACHE_KEY to "memory"))
    assertEquals(withMemory, steps(AstryxPlatformInitializer.HTTP_CACHE_KEY to " MEMORY "))
    assertEquals(all, steps(AstryxPlatformInitializer.HTTP_CACHE_KEY to "disk"))
    assertEquals(all, steps(AstryxPlatformInitializer.HTTP_CACHE_KEY to "ephemeral"))
    assertEquals("org.astryx.platform.httpCache", AstryxPlatformInitializer.HTTP_CACHE_KEY)
  }

  @Test
  fun theManifestDeclaresItNotExportedBeforeTheProjectHostInitializer() {
    val manifest = File("src/main/AndroidManifest.xml").readText()
    val provider = Regex("""<provider\s+android:name="org\.astryx\.platform\.AstryxPlatformInitializer"[^>]*>""").find(manifest)?.value
    assertTrue("core declares AstryxPlatformInitializer", provider != null)
    assertTrue(provider!!.contains("""android:exported="false""""))
    assertTrue(provider.contains("""android:authorities="${'$'}{applicationId}."""))
    val order = Regex("""android:initOrder="(\d+)"""").find(provider)?.groupValues?.get(1)?.toInt()
    // The project host package's initializer (its image client needs the rule) declares 50: higher runs first.
    assertTrue("initOrder $order runs before the project host's initializer's 50", order != null && order > 50)
  }
}
