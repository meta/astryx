// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Who may use a system (KeyChain) identity (AstryxClientIdentity.useSystemIdentity,
// version 3).
//
// KeyChain grants belong to the app's UID, not to a runtime: once the person picked a certificate for the app, any code
// in the app can read it. So the platform decides which runtimes may adopt one, and never from a JavaScript argument:
// - the app's own runtime (`app`): yes (its JavaScript is the app's);
// - a Preview project: only when the app lists the project's bundle URL in its manifest
//   (`<meta-data android:name="org.astryx.platform.identity.systemIdentityProjects" android:value="URL[,URL…]"/>`,
//   compared as StorageNamespace.projectKey, the same key the project's namespace is made from), and then only after
//   an Astryx consent dialog that names the project and the hosts;
// - an unbound runtime: never.
// A namespace that is not allowed finds no system identity at all (AstryxIdentityStore.systemAlias), so a record left by
// an earlier, allowed configuration is never presented.
package org.astryx.platform.identity

import android.content.Context
import org.astryx.platform.AstryxPlatformInitializer
import org.astryx.platform.storage.StorageNamespace

internal object AstryxSystemIdentityPolicy {
  const val PROJECTS_META_DATA = "org.astryx.platform.identity.systemIdentityProjects"

  /** The app's allow-list: project bundle URLs from the manifest meta-data (comma separated), read once. */
  @Volatile private var projects: List<String>? = null

  fun projectUrls(context: Context): List<String> =
      projects
          ?: runCatching {
                val app = context.applicationContext
                val info = app.packageManager.getApplicationInfo(app.packageName, 0)
                val debuggable = (info.flags and android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
                // Through the initializer's reader: the pre-rename name is read for one minor with a warning.
                parse(AstryxPlatformInitializer.appMetaData(app, PROJECTS_META_DATA), allowLoopbackHttp = debuggable || AstryxAppRuntimeIdentity.isEmulator) { dropped ->
                  android.util.Log.w("AstryxClientIdentity", "$PROJECTS_META_DATA: ignored a non-https or loopback entry ($dropped)")
                }
              }
              .getOrDefault(emptyList())
              .also { projects = it }

  /**
   * Comma-separated URLs, trimmed, empties dropped, and only ones a bundle cannot be spoofed under (JVM-tested): https
   * with a host that is not loopback (another app on the phone could serve 127.0.0.1, anyone on the path an http URL).
   * http(s) on a loopback host only when `allowLoopbackHttp` (a debuggable app, or an emulator: development only).
   */
  fun parse(value: String?, allowLoopbackHttp: Boolean = false, onDropped: (String) -> Unit = {}): List<String> =
      (value?.split(',')?.map { it.trim() }?.filter { it.isNotEmpty() } ?: emptyList()).filter { url ->
        val ok = acceptable(url, allowLoopbackHttp)
        if (!ok) onDropped(url)
        ok
      }

  /**
   * One allow-list entry's rule, parsed with java.net.URI (a real parser; android.net.Uri is not available to JVM tests):
   * an entry with user info (`https://x@127.0.0.1/…`) or without a host is refused outright.
   */
  internal fun acceptable(url: String, allowLoopbackHttp: Boolean): Boolean {
    val uri = runCatching { java.net.URI(url) }.getOrNull() ?: return false
    if (uri.rawUserInfo != null || uri.rawAuthority?.contains('@') == true) return false
    val scheme = uri.scheme?.lowercase() ?: return false
    val host = uri.host?.lowercase()?.trim('[', ']') ?: return false
    val loopback = host == "localhost" || host.endsWith(".localhost") || host.startsWith("127.") || host == "::1" || host == "0:0:0:0:0:0:0:1" || host == "0.0.0.0"
    return when {
      loopback -> allowLoopbackHttp && (scheme == "http" || scheme == "https")
      else -> scheme == "https"
    }
  }

  /**
   * Whether a re-adoption of an alias this namespace adopted before may skip the consent dialog (JVM-tested): the app's
   * runtime always (no consent there); a project only when the requested hosts are within hosts it was consented for
   * under that alias — new hosts need a new consent.
   */
  fun silentAllowed(isApp: Boolean, consentedHostLists: List<List<String>>, requested: List<String>): Boolean {
    if (consentedHostLists.isEmpty()) return false
    if (isApp) return true
    return consentedHostLists.any { consented -> requested.all { it.lowercase() in consented.map(String::lowercase) } }
  }

  /** The allow-listed URL whose namespace is `namespace`, or null (JVM-tested through `namespaceFor`). */
  fun projectFor(namespace: String, urls: List<String>, namespaceFor: (String) -> String = StorageNamespace::forBundleUrl): String? =
      urls.firstOrNull { namespaceFor(it) == namespace }

  /** Whether `namespace` may adopt and present system identities. */
  fun allowed(context: Context, namespace: String): Boolean = decide(namespace, projectUrls(context)) != Decision.REFUSED

  enum class Decision { APP, PROJECT_WITH_CONSENT, REFUSED }

  /** The rule itself (JVM-tested): app yes; unbound never; a project only when allow-listed (then with consent). */
  fun decide(namespace: String, urls: List<String>, namespaceFor: (String) -> String = StorageNamespace::forBundleUrl): Decision =
      when {
        namespace == StorageNamespace.APP -> Decision.APP
        StorageNamespace.isUnbound(namespace) -> Decision.REFUSED
        projectFor(namespace, urls, namespaceFor) != null -> Decision.PROJECT_WITH_CONSENT
        else -> Decision.REFUSED
      }

  /** A system identity's hosts: exact names only (no wildcards: the device's certificate goes to named servers only). */
  fun exactHostsOnly(hosts: List<String>): Boolean = hosts.isNotEmpty() && hosts.none { it.contains('*') }
}
