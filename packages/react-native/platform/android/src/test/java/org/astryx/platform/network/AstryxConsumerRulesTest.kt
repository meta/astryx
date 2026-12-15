// Copyright (c) Meta Platforms, Inc. and affiliates.

// The library's consumer R8 rules (platform/android/consumer-rules.pro) against the members the platform reaches by
// reflection: the project host's per-project networking (AstryxProjectNetworking: scope, scopeWebSocket, canScope), a
// project's own image pipeline, the app's PackageList and react-native-screens' fragment factory.
// Each field exists in the React Native this module builds with, and the rules keep it, so an app that minifies does
// not refuse every hosted project (canScope fails closed). The cache clear's members: AstryxAppCachesTest.
package org.astryx.platform.network

import com.facebook.react.modules.network.ForwardingCookieHandler
import com.facebook.react.modules.network.NetworkingModule
import com.facebook.react.modules.websocket.WebSocketModule
import java.io.File
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxConsumerRulesTest {
  private val rules = File(File(System.getProperty("astryx.moduleDir") ?: "."), "consumer-rules.pro").readText()

  private val projectHostFields: Map<Class<*>, List<String>> =
      mapOf(
          NetworkingModule::class.java to listOf("cookieHandler", "requestBodyHandlers", "uriHandlers"),
          ForwardingCookieHandler::class.java to listOf("cookieManager"),
          WebSocketModule::class.java to listOf("cookieHandler"),
      )

  @Test
  fun eachFieldTheProjectHostScopesExistsAndIsKept() {
    for ((type, names) in projectHostFields) {
      val rule = rules.lines().firstOrNull { it.startsWith("-keepclassmembers class ${type.name} {") && names.all { name -> it.contains("*** $name;") } }
      assertNotNull("consumer-rules.pro keeps ${names.joinToString()} of ${type.name}", rule)
      for (name in names) assertNotNull("${type.name}.$name exists", type.getDeclaredField(name))
    }
    assertTrue("the host's own precondition holds in this React Native", AstryxProjectNetworking.canScope())
  }

  @Test
  fun theOtherReflectiveReadsAreKept() {
    // Fresco's private factory method (a project's own image pipeline) exists in the Fresco this module builds with.
    assertNotNull(com.facebook.imagepipeline.core.ImagePipelineFactory::class.java.getDeclaredMethod("createImagePipeline"))
    for (rule in listOf(
        "-keepclassmembers class com.facebook.imagepipeline.core.ImagePipelineFactory { *** createImagePipeline(...); }",
        // Looked up by name: the class name is kept too (an app's own reference alone lets R8 rename it).
        "-keep class com.facebook.react.PackageList { public <init>(...); public *** getPackages(); }",
        "-keep class com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory { <init>(); }",
    )) assertTrue("consumer-rules.pro has: $rule", rules.lines().contains(rule))
  }

  @Test
  fun theBuildHandsTheRulesToEveryApp() {
    assertTrue(File(File(System.getProperty("astryx.moduleDir") ?: "."), "build.gradle").readText().contains("consumerProguardFiles 'consumer-rules.pro'"))
  }
}
