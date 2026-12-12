// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test of fetchUntrusted's runtime boundary (AstryxNetwork version 5): the module answers `not-allowed` to every
// namespace but the app's (a Preview project's fetch goes through the project's own network policy; this path must not
// be a second door around it) — the rule over the namespace, and the namespaces two hosts in one process resolve to.
package org.astryx.platform.network

import org.astryx.platform.TwoHosts
import org.astryx.platform.storage.StorageNamespace
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxUntrustedFetchBoundaryTest {
  @Test
  fun onlyTheAppsNamespaceMayCallIt() {
    assertTrue(AstryxUntrustedFetchRule.allowsNamespace(StorageNamespace.APP))
    assertFalse(AstryxUntrustedFetchRule.allowsNamespace("preview-0123456789abcdef"))
    assertFalse(AstryxUntrustedFetchRule.allowsNamespace(""))
    assertFalse("case matters: a namespace is exact", AstryxUntrustedFetchRule.allowsNamespace("App"))
  }

  @Test
  fun aPreviewProjectsHostResolvesToItsOwnNamespaceSoTheModuleRefusesIt() {
    val hosts = TwoHosts()
    val project = "preview-0123456789abcdef"
    StorageNamespace.register(hosts.app, StorageNamespace.APP)
    StorageNamespace.register(hosts.project, project)
    assertEquals(StorageNamespace.APP, StorageNamespace.of(hosts.app))
    assertEquals(project, StorageNamespace.of(hosts.project))
    assertTrue(AstryxUntrustedFetchRule.allowsNamespace(StorageNamespace.of(hosts.app)))
    assertFalse(AstryxUntrustedFetchRule.allowsNamespace(StorageNamespace.of(hosts.project)))
  }
}
