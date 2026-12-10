// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM test: two React Native hosts in one process (the app's and a Preview project's) and the per-host rule every
// process-wide table of the platform follows — key by host (AstryxRuntime.hostOf) or by the host's namespace
// (StorageNamespace), never by a JavaScript-chosen id alone. The hosts are TwoHosts' fixture contexts.
package org.astryx.platform

import org.astryx.platform.storage.StorageNamespace
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotEquals
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxRuntimeTwoHostsTest {
  private val hosts = TwoHosts()

  @Test
  fun aViewContextResolvesToItsOwnHost() {
    val appView = hosts.viewContext(hosts.app)
    val projectView = hosts.viewContext(hosts.project)
    assertSame(hosts.app, AstryxRuntime.hostOf(appView))
    assertSame(hosts.project, AstryxRuntime.hostOf(projectView))
    // A host is its own host.
    assertSame(hosts.app, AstryxRuntime.hostOf(hosts.app))
  }

  @Test
  fun twoHostsAreNeverTheSameHost() {
    val appView = hosts.viewContext(hosts.app)
    val projectView = hosts.viewContext(hosts.project)
    assertTrue(AstryxRuntime.sameHost(appView, hosts.app))
    assertTrue(AstryxRuntime.sameHost(hosts.project, projectView))
    assertFalse(AstryxRuntime.sameHost(appView, projectView))
    assertFalse(AstryxRuntime.sameHost(appView, hosts.project))
    // Two view contexts of one host (two surfaces) are the same host.
    assertTrue(AstryxRuntime.sameHost(appView, hosts.viewContext(hosts.app)))
  }

  @Test
  fun eachHostKeepsItsOwnNamespaceAndAViewContextFindsItsHosts() {
    val project = "preview-0123456789abcdef"
    StorageNamespace.register(hosts.app, StorageNamespace.APP)
    StorageNamespace.register(hosts.project, project)
    assertEquals(StorageNamespace.APP, StorageNamespace.of(hosts.app))
    assertEquals(project, StorageNamespace.of(hosts.project))
    // A view's context answers through its host: the project's view is the project's, never `app`.
    assertEquals(StorageNamespace.APP, StorageNamespace.of(hosts.viewContext(hosts.app)))
    assertEquals(project, StorageNamespace.of(hosts.viewContext(hosts.project)))
    assertTrue(StorageNamespace.isApp(hosts.viewContext(hosts.app)))
    assertFalse(StorageNamespace.isApp(hosts.viewContext(hosts.project)))
  }

  @Test
  fun aThirdUnregisteredHostIsUnboundAndNeitherOfTheOthers() {
    StorageNamespace.register(hosts.app, StorageNamespace.APP)
    val stranger = TwoHostsFixtureHost("stranger")
    val namespace = StorageNamespace.of(stranger)
    assertTrue(StorageNamespace.isUnbound(namespace))
    assertNotEquals(StorageNamespace.APP, namespace)
    assertEquals(namespace, StorageNamespace.of(hosts.viewContext(stranger)))
    // Registering the project later never changes the app's answer.
    StorageNamespace.register(hosts.project, "preview-fedcba9876543210")
    assertEquals(StorageNamespace.APP, StorageNamespace.of(hosts.app))
  }
}
