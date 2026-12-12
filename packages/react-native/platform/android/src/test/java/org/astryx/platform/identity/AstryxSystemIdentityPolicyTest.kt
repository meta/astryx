// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of who may use a system (KeyChain) identity (AstryxSystemIdentityPolicy) and of the emulator rule that
// gates createKey's `simulator: true` (AstryxAppRuntimeIdentity.isEmulatorFrom).
package org.astryx.platform.identity

import org.astryx.platform.identity.AstryxSystemIdentityPolicy.Decision
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class AstryxSystemIdentityPolicyTest {
  // The namespace rule stand-in (StorageNamespace.forBundleUrl needs android.net.Uri): a fixed map.
  private val ns = mapOf("http://localhost:8098/index.bundle" to "preview-aaaa", "https://example.com/app.bundle" to "preview-bbbb")
  private val namespaceFor = { url: String -> ns[url] ?: "preview-other" }

  @Test
  fun theAppsRuntimeMayAProjectOnlyWhenListedAnUnboundOneNever() {
    val urls = listOf("http://localhost:8098/index.bundle")
    assertEquals(Decision.APP, AstryxSystemIdentityPolicy.decide("app", urls, namespaceFor))
    assertEquals(Decision.PROJECT_WITH_CONSENT, AstryxSystemIdentityPolicy.decide("preview-aaaa", urls, namespaceFor))
    assertEquals(Decision.REFUSED, AstryxSystemIdentityPolicy.decide("preview-bbbb", urls, namespaceFor))
    assertEquals(Decision.REFUSED, AstryxSystemIdentityPolicy.decide("preview-aaaa", emptyList(), namespaceFor))
    assertEquals(Decision.REFUSED, AstryxSystemIdentityPolicy.decide("unbound-1234", urls, namespaceFor))
    assertEquals(Decision.REFUSED, AstryxSystemIdentityPolicy.decide("unbound-1234", listOf("x"), { "unbound-1234" }))
  }

  @Test
  fun theAllowListIsCommaSeparatedAndNamesTheProjectForTheConsentDialog() {
    assertEquals(listOf("https://a.example.com/x", "https://b.example.com/y"), AstryxSystemIdentityPolicy.parse(" https://a.example.com/x , ,https://b.example.com/y "))
    assertEquals(emptyList<String>(), AstryxSystemIdentityPolicy.parse(null))
    val urls = AstryxSystemIdentityPolicy.parse("https://example.com/app.bundle,http://localhost:8098/index.bundle", allowLoopbackHttp = true)
    assertEquals("http://localhost:8098/index.bundle", AstryxSystemIdentityPolicy.projectFor("preview-aaaa", urls, namespaceFor))
    assertNull(AstryxSystemIdentityPolicy.projectFor("preview-zzzz", urls, namespaceFor))
  }

  @Test
  fun theAllowListTakesOnlyUrlsABundleCannotBeSpoofedUnder() {
    val dropped = ArrayList<String>()
    val urls = AstryxSystemIdentityPolicy.parse("https://projects.example.com/app.bundle, http://projects.example.com/a.bundle, http://localhost:8131/index.bundle, https://127.0.0.1/x, http://[::1]:8081/y, ftp://example.com/z", false) { dropped.add(it) }
    assertEquals(listOf("https://projects.example.com/app.bundle"), urls)
    assertEquals(5, dropped.size)
    // User info in the authority hides a loopback host from a hand parser: refused outright.
    assertEquals(emptyList<String>(), AstryxSystemIdentityPolicy.parse("https://x@127.0.0.1/a.bundle,https://user:pw@projects.example.com/b.bundle", true))
    assertEquals(emptyList<String>(), AstryxSystemIdentityPolicy.parse("https:///nohost,not a url", true))
    // Loopback http only for a debuggable app or an emulator (development).
    assertEquals(
        listOf("http://localhost:8131/index.bundle", "https://127.0.0.1/x", "http://[::1]:8081/y"),
        AstryxSystemIdentityPolicy.parse("http://localhost:8131/index.bundle,https://127.0.0.1/x,http://[::1]:8081/y,http://lan.example.com/a", true))
  }

  @Test
  fun aSilentReadoptionNeedsHostsWithinAnEarlierConsent() {
    val consented = listOf(listOf("www.example.com"), listOf("api.example.com", "cdn.example.com"))
    assertTrue(AstryxSystemIdentityPolicy.silentAllowed(false, consented, listOf("www.example.com")))
    assertTrue(AstryxSystemIdentityPolicy.silentAllowed(false, consented, listOf("CDN.example.com", "api.example.com")))
    // New hosts (or a mix across two consents) need a new consent dialog.
    assertFalse(AstryxSystemIdentityPolicy.silentAllowed(false, consented, listOf("www.example.com", "api.example.com")))
    assertFalse(AstryxSystemIdentityPolicy.silentAllowed(false, consented, listOf("evil.example.org")))
    // Never adopted here: the picker (and consent) first.
    assertFalse(AstryxSystemIdentityPolicy.silentAllowed(false, emptyList(), listOf("www.example.com")))
    assertFalse(AstryxSystemIdentityPolicy.silentAllowed(true, emptyList(), listOf("www.example.com")))
    // The app's own runtime has no consent step: any hosts once adopted.
    assertTrue(AstryxSystemIdentityPolicy.silentAllowed(true, consented, listOf("other.example.com")))
  }

  @Test
  fun aServerKeyTypeAcceptsTheMatchingAlgorithmOnly() {
    assertTrue(AstryxIdentityKeyManager.keyTypeAccepts("EC", "EC"))
    assertTrue(AstryxIdentityKeyManager.keyTypeAccepts("ECDSA", "EC"))
    assertTrue(AstryxIdentityKeyManager.keyTypeAccepts("EC_EC", "EC"))
    assertTrue(AstryxIdentityKeyManager.keyTypeAccepts("RSA", "RSA"))
    assertFalse(AstryxIdentityKeyManager.keyTypeAccepts("RSA", "EC"))
    assertFalse(AstryxIdentityKeyManager.keyTypeAccepts("EC", "RSA"))
  }

  @Test
  fun aSystemIdentityGoesToExactHostsOnly() {
    assertTrue(AstryxSystemIdentityPolicy.exactHostsOnly(listOf("www.example.com", "api.example.com")))
    assertFalse(AstryxSystemIdentityPolicy.exactHostsOnly(listOf("www.example.com", "*.example.com")))
    assertFalse(AstryxSystemIdentityPolicy.exactHostsOnly(emptyList()))
  }

  @Test
  fun anEmulatorNeedsTheQemuPropertyAndEmulatorHardwareNotBuildStrings() {
    assertTrue(AstryxAppRuntimeIdentity.isEmulatorFrom("1", null, "ranchu"))
    assertTrue(AstryxAppRuntimeIdentity.isEmulatorFrom(null, "1", "goldfish"))
    // A ROM can say "ranchu" or "generic" in Build strings; without the kernel's qemu property it is a device.
    assertFalse(AstryxAppRuntimeIdentity.isEmulatorFrom(null, null, "ranchu"))
    assertFalse(AstryxAppRuntimeIdentity.isEmulatorFrom("0", "0", "goldfish"))
    // The property alone (an odd image) is not enough either.
    assertFalse(AstryxAppRuntimeIdentity.isEmulatorFrom("1", "1", "qcom"))
  }
}
