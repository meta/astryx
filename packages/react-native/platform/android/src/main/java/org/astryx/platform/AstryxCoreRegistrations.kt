// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import org.astryx.platform.identity.AstryxIdentityStore

/**
 * What core itself registers with [AstryxPlatformRegistry] (once, from [AstryxPlatformPackage]): the client certificate
 * provider over its identity store, which the web view and project networking read (W2b's consent wraps it there).
 */
internal object AstryxCoreRegistrations {
  @Volatile private var done = false

  fun ensure() {
    if (done) return
    synchronized(this) {
      if (done) return
      AstryxPlatformRegistry.register(
          AstryxPlatformRegistry.Kind.CLIENT_CERTIFICATE_PROVIDER,
          object : ClientCertificateProvider {
            // keyAndChain(context, namespace, alias): Keystore identities, and system (KeyChain) ones where the policy allows.
            override fun certificateFor(context: android.content.Context, namespace: String, host: String): ClientCertificate? =
                AstryxIdentityStore.aliasForHost(context.applicationContext, namespace, host)
                    ?.let { AstryxIdentityStore.keyAndChain(context.applicationContext, namespace, it) }
                    ?.let { (key, chain) -> ClientCertificate(key, chain) }

            override fun mayPresentAt(context: android.content.Context, host: String): Boolean =
                AstryxIdentityStore.hostMatches(host, AstryxIdentityStore.boundHostPatterns(context.applicationContext))
          })
      done = true
    }
  }
}
