// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of the identity host rules (AstryxIdentityStore): which hosts a binding accepts and which a request's
// host matches. The Keystore, TLS and web view paths are emulator evidence (README "SSO in Preview (generic)").
package org.astryx.platform.identity

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.astryx.platform.network.AstryxPublicSuffix
import org.junit.Test

class AstryxIdentityStoreTest {
  @Test
  fun anEmulatorIsTheQemuPropertyAndTheEmulatorsHardwareNotBuildStrings() {
    org.junit.Assert.assertTrue(AstryxAppRuntimeIdentity.isEmulatorFrom("1", null, "ranchu"))
    org.junit.Assert.assertTrue(AstryxAppRuntimeIdentity.isEmulatorFrom(null, "1", "goldfish"))
    org.junit.Assert.assertFalse(AstryxAppRuntimeIdentity.isEmulatorFrom(null, null, "ranchu"))
    org.junit.Assert.assertFalse(AstryxAppRuntimeIdentity.isEmulatorFrom("1", null, "qcom"))
    org.junit.Assert.assertFalse(AstryxAppRuntimeIdentity.isEmulatorFrom("0", "0", "ranchu"))
  }

  @Test
  fun theAppRuntimeBindsExactHostsOnly() {
    org.junit.Assert.assertEquals("*.example.com", AstryxIdentityStore.refusedForNamespace("app", listOf("api.example.com", "*.example.com")))
    org.junit.Assert.assertNull(AstryxIdentityStore.refusedForNamespace("app", listOf("api.example.com")))
    org.junit.Assert.assertNull(AstryxIdentityStore.refusedForNamespace("preview-0123456789abcdef", listOf("*.example.com")))
  }

  @Test
  fun hostMatchesExactNamesAndSubdomainWildcards() {
    val patterns = listOf("api.example.com", "*.corp.example.com")
    assertTrue(AstryxIdentityStore.hostMatches("API.example.com", patterns))
    assertTrue(AstryxIdentityStore.hostMatches("a.corp.example.com", patterns))
    assertTrue(AstryxIdentityStore.hostMatches("b.a.corp.example.com", patterns))
    assertFalse(AstryxIdentityStore.hostMatches("corp.example.com", patterns))
    assertFalse(AstryxIdentityStore.hostMatches("evilcorp.example.com", patterns))
    assertFalse(AstryxIdentityStore.hostMatches("example.com", patterns))
    assertFalse(AstryxIdentityStore.hostMatches("api.example.com.evil.test", patterns))
  }

  @Test
  fun wildcardsOverPublicSuffixesAreRefused() {
    assumeTrue("the package carries the Public Suffix List", AstryxPublicSuffix.hasTable())
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("com"))
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("co.uk"))
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("com.au"))
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("example..com"))
    assertFalse(AstryxIdentityStore.wildcardBaseTooBroad("example.com"))
    assertFalse(AstryxIdentityStore.wildcardBaseTooBroad("example.co.uk"))
    // The package's Public Suffix List, not a two/three-label guess: a wildcard suffix, its exception, a long suffix.
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("test.kawasaki.jp"))
    assertFalse(AstryxIdentityStore.wildcardBaseTooBroad("city.kawasaki.jp"))
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("kawasaki.miyagi.jp"))
    assertTrue(AstryxIdentityStore.wildcardBaseTooBroad("localhost"))
  }

  @Test
  fun validateHostsLowercasesAndNamesTheRefusedEntry() {
    assumeTrue("the package carries the Public Suffix List", AstryxPublicSuffix.hasTable())
    assertEquals(listOf("api.example.com", "*.example.com", "localhost") to null, AstryxIdentityStore.validateHosts(listOf("API.Example.com", "*.example.com", "localhost")))
    val (hosts, refused) = AstryxIdentityStore.validateHosts(listOf("api.example.com", "*.co.uk"))
    assertNull(hosts)
    assertEquals("*.co.uk", refused)
    assertEquals("intranet", AstryxIdentityStore.validateHosts(listOf("intranet")).second)
    assertEquals("a b.com", AstryxIdentityStore.validateHosts(listOf("a b.com")).second)
    assertEquals("*.*.example.com", AstryxIdentityStore.validateHosts(listOf("*.*.example.com")).second)
  }

  @Test
  fun labelsAndAliasesStayInTheirNamespace() {
    assertTrue(AstryxIdentityStore.validLabel("work-1.a_b"))
    assertFalse(AstryxIdentityStore.validLabel("../work"))
    assertFalse(AstryxIdentityStore.validLabel(""))
    assertEquals("astryx.identity.preview-0123456789abcdef.work", AstryxIdentityStore.alias("preview-0123456789abcdef", "work"))
    assertFalse(AstryxIdentityStore.alias("preview-a", "work").startsWith(AstryxIdentityStore.aliasPrefix("preview-ab")))
  }

  @Test
  fun aHostSetsConsentKeyIsTheSameWhereverItIsBuilt() {
    // bindToHosts and useSystemIdentity ask with it; aliasesForHost checks it per connection.
    assertEquals("client-identity:hosts:a.example.com,b.example.com", AstryxIdentityStore.consentKey(listOf(" B.example.com", "a.example.com", "b.example.com"), system = false))
    assertEquals("client-identity:system:client.badssl.com", AstryxIdentityStore.consentKey(listOf("client.badssl.com"), system = true))
  }
}
