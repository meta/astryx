// Copyright (c) Meta Platforms, Inc. and affiliates.

// JVM unit tests of core's Preview boundary seam (AstryxCapabilityGate over AstryxPlatformRegistry's capability
// policy): what the capabilities (permissions, clipboard, identity, networking, web, camera) rely on.
package org.astryx.platform

import com.facebook.react.bridge.ReactContext
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Test

class AstryxCapabilityGateTest {
  private class FakePolicy(private val decision: CapabilityDecision) : CapabilityPolicy {
    val reported = ArrayList<String>()

    override fun decide(capability: String, namespace: String): CapabilityDecision = decision

    override fun requestConsent(capability: String, namespace: String, origin: String, displayName: String, completion: (granted: Boolean) -> Unit) = completion(false)

    override fun check(context: ReactContext, capability: String, namespace: String, request: ConsentRequest, ask: Boolean, proceed: () -> Unit, deny: (blocked: Boolean) -> Unit) {}

    override fun blockReason(capability: String, namespace: String): String = "origin-not-trusted"

    override fun reportDenied(capability: String, namespace: String, blocked: Boolean) {
      reported += "$capability/$namespace/$blocked"
    }
  }

  private var registration: AstryxPlatformRegistry.Registration? = null

  @After
  fun tearDown() {
    registration?.remove()
  }

  @Test
  fun noPolicyAllowsEverythingAndTheAppIsNeverGated() {
    assertEquals(true, AstryxCapabilityGate.permitsWithoutAsking("preview-0123456789abcdef", PreviewCapability.CAMERA))
    assertEquals("not-allowed", AstryxCapabilityGate.blockReason("preview-0123456789abcdef", PreviewCapability.SIGN_IN))
    val policy = FakePolicy(CapabilityDecision.DENY)
    registration = AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CAPABILITY_POLICY, policy)
    assertEquals(true, AstryxCapabilityGate.permitsWithoutAsking("app", PreviewCapability.CAMERA))
    AstryxCapabilityGate.reportDenied("app", PreviewCapability.CAMERA, PreviewDenial.BLOCKED)
    assertEquals(emptyList<String>(), policy.reported)
  }

  @Test
  fun aProjectAsksTheRegisteredPolicy() {
    val ns = "preview-0123456789abcdef"
    val policy = FakePolicy(CapabilityDecision.ASK)
    registration = AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CAPABILITY_POLICY, policy)
    // The default permitsWithoutAsking: only ALLOW passes without a sheet.
    assertEquals(false, AstryxCapabilityGate.permitsWithoutAsking(ns, PreviewCapability.CAMERA))
    assertEquals("origin-not-trusted", AstryxCapabilityGate.blockReason(ns, PreviewCapability.SIGN_IN))
    AstryxCapabilityGate.reportDenied(ns, PreviewCapability.NETWORK, PreviewDenial.BLOCKED)
    AstryxCapabilityGate.reportDenied(ns, PreviewCapability.CAMERA, PreviewDenial.CONSENT_REFUSED)
    assertEquals(listOf("network/$ns/true", "camera/$ns/false"), policy.reported)
    registration?.remove()
    registration = AstryxPlatformRegistry.register(AstryxPlatformRegistry.Kind.CAPABILITY_POLICY, FakePolicy(CapabilityDecision.ALLOW))
    assertEquals(true, AstryxCapabilityGate.permitsWithoutAsking(ns, PreviewCapability.CAMERA))
  }

  @Test
  fun tokensMatchTheOtherPlatforms() {
    assertEquals(16, PreviewCapability.entries.size)
    assertEquals(PreviewCapability.CLIENT_IDENTITY, PreviewCapability.of("client-identity"))
    assertEquals("create a device certificate key", PreviewCapability.CLIENT_IDENTITY.action)
    assertEquals("Art ifacts", AstryxCapabilityGate.sheetName("Art\nifacts\""))
  }
}
