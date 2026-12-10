// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the icon view's Preview boundary rule (AstryxIconSource; iOS: AstryxIconCache mayLoadURI:inNamespace:).
package org.astryx.platform.icons

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxIconSourceTest {
  private val files = listOf("file:///data/user/0/app/cache/close.png", "/data/user/0/app/files/close.png", "FILE:///data/x.png")
  private val packaged = listOf("asset:/icons/close.png", "data:image/png;base64,iVBORw0KGgo=", "assets_icons_close")
  private val local = files + packaged
  private val remote =
      listOf(
          "http://10.0.2.2:8081/assets/icons/close.png?platform=android&hash=abc",
          "https://cdn.example.com/close.png",
          "HTTP://10.0.2.2:8081/assets/close.png",
          "Https://cdn.example.com/close.png",
      )

  @Test
  fun appRuntimeDrawsEveryMask() {
    (local + remote).forEach { assertTrue(it, AstryxIconSource.mayLoad(it, isAppRuntime = true)) }
  }

  @Test
  fun projectRuntimeDrawsNoRemoteMask() {
    remote.forEach { assertFalse(it, AstryxIconSource.mayLoad(it, isAppRuntime = false) { true }) }
  }

  @Test
  fun projectRuntimeDrawsPackagedMasksAndOnlyFilesItMayRead() {
    packaged.forEach { assertTrue(it, AstryxIconSource.mayLoad(it, isAppRuntime = false)) }
    // A file goes through the project file rule (isAllowedLocalUri), as a file: URI; refused when it says no.
    files.forEach { assertFalse(it, AstryxIconSource.mayLoad(it, isAppRuntime = false) { false }) }
    val asked = mutableListOf<String>()
    files.forEach { assertTrue(it, AstryxIconSource.mayLoad(it, isAppRuntime = false) { uri -> asked += uri; true }) }
    assertTrue(asked.all { it.startsWith("file:", ignoreCase = true) })
  }

  @Test
  fun everyUriTheCacheFetchesIsRemoteHere() {
    // AstryxIconCache fetches exactly the URIs its isRemote accepts (lower-case http:// or https://); each is refused.
    listOf("http://h/a.png", "https://h/a.png").forEach { assertTrue(it, AstryxIconSource.isRemote(it)) }
  }
}
