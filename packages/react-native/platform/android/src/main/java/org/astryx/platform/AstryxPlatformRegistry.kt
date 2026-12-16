// Copyright (c) Meta Platforms, Inc. and affiliates.

package org.astryx.platform

import android.os.Looper
import android.os.Handler
import android.content.Context
import android.util.Log
import com.facebook.react.bridge.ReactContext
import java.security.PrivateKey
import java.security.cert.X509Certificate
import java.util.concurrent.CopyOnWriteArrayList
import javax.net.ssl.SSLSocketFactory
import javax.net.ssl.X509TrustManager

/**
 * AstryxPlatformRegistry: the one place the platform's packages meet without depending on each other. Core
 * (`@astryxdesign/react-native/native`) owns it; a capability (`web`, `preview`,
 * `media`, …) registers a handler of a [Kind] when its ReactPackage is created, and core or another package
 * reads it through the typed readers below. A capability never imports another capability.
 *
 * Kinds:
 * - [Kind.NAMESPACE_CLEARER] (many): clears one runtime namespace's data in the registering package's stores. Core's
 *   storage registers its own; `AstryxStorage.clearProjectData` / `AstryxPreviewHost.clearProjectData` run every one
 *   ([clearNamespace]).
 * - [Kind.CLIENT_CERTIFICATE_PROVIDER] (one): the key and chain a namespace presents to a host (mutual TLS), and the TLS
 *   sockets that present them. Registered at startup where the build carries one; the web view, networking and file
 *   downloads read it, and a Preview project's data clear (`AstryxPreviewHost.clearProjectData`) removes the project's
 *   certificates through it ([ClientCertificateProvider.removeAll]). None registered: no certificate is ever presented
 *   and there is nothing to remove.
 * - [Kind.EXTERNAL_LINK_HANDLER] (one): opens a link a Preview project's page sends outside the app, behind the project's
 *   Linking gate. The Preview package registers it; the web view reads it (none registered: links from a project
 *   runtime are dropped, failing closed).
 * - [Kind.COMPONENT_REVISION] (many): a native component and its behaviour revision, registered by the package that owns
 *   it; AstryxPlatformInfo reports them beside core's own (W2).
 * - [Kind.CONTRACT_FEATURE] (many): a named contract feature (platform/contracts/features.json) the registering package
 *   implements; AstryxPlatformInfo's `contractFeatures` constant reports them beside core's own.
 * - [Kind.CAPABILITY_POLICY] (one): the Preview boundary's decision per capability and namespace, and its consent sheet
 *   (W2b). None registered = everything allowed (the app runtime, an app without the Preview package).
 *
 * A single-valued kind replaced by a different handler logs a warning (with the registering stack): last one wins, but two
 * packages claiming one seam is a setup mistake to see.
 *
 * Threading: registration and reads are safe from any thread; handlers run on the caller's thread unless their own
 * contract says otherwise ([CapabilityPolicy.requestConsent] completes on the main thread).
 *
 * Public: the host contract's seam for cross-capability needs (README "Under the hood"); its types below are public with it.
 */
public object AstryxPlatformRegistry {
  private const val TAG = "AstryxPlatformRegistry"

  /** A seam of the registry: what a handler of type [T] is registered as. */
  public class Kind<T : Any> private constructor(internal val name: String, internal val isMultiple: Boolean) {
    public companion object {
      @JvmField public val NAMESPACE_CLEARER: Kind<NamespaceClearer> = Kind("namespaceClearer", true)
      @JvmField public val CLIENT_CERTIFICATE_PROVIDER: Kind<ClientCertificateProvider> = Kind("clientCertificateProvider", false)
      @JvmField public val EXTERNAL_LINK_HANDLER: Kind<ExternalLinkHandler> = Kind("externalLinkHandler", false)
      @JvmField public val CAPABILITY_POLICY: Kind<CapabilityPolicy> = Kind("capabilityPolicy", false)
      @JvmField public val COMPONENT_REVISION: Kind<ComponentRevision> = Kind("componentRevision", true)
      @JvmField public val CONTRACT_FEATURE: Kind<ContractFeature> = Kind("contractFeature", true)
    }
  }

  /** Undoes one [register] call. */
  public fun interface Registration {
    public fun remove()
  }

  private val handlers = HashMap<Kind<*>, CopyOnWriteArrayList<Any>>()

  /**
   * Registers [handler] for [kind]. A single-valued kind keeps the latest registration (the previous one is replaced);
   * a multiple kind keeps every one in registration order. Registering the same handler twice has no extra effect.
   */
  public fun <T : Any> register(kind: Kind<T>, handler: T): Registration {
    val list = synchronized(handlers) { handlers.getOrPut(kind) { CopyOnWriteArrayList() } }
    synchronized(list) {
      if (!kind.isMultiple) {
        val previous = list.lastOrNull()
        // A single-valued kind has one owner (the core identity store, the Preview package, the W2b policy): a second,
        // different handler replacing it is almost always two packages claiming the same seam. Last one still wins; the
        // warning (with the registering call's stack) says who replaced whom.
        if (previous != null && previous !== handler) {
          Log.w(TAG, "${kind.name}: ${handler.javaClass.name} replaces ${previous.javaClass.name} (last registration wins)", Throwable("registered here"))
        }
        list.clear()
      }
      if (!list.contains(handler)) list.add(handler)
    }
    return Registration { list.remove(handler) }
  }

  private fun <T : Any> all(kind: Kind<T>): List<T> {
    val list = synchronized(handlers) { handlers[kind] } ?: return emptyList()
    @Suppress("UNCHECKED_CAST")
    return list.toList() as List<T>
  }

  private fun <T : Any> one(kind: Kind<T>): T? = all(kind).lastOrNull()

  public fun namespaceClearers(): List<NamespaceClearer> = all(Kind.NAMESPACE_CLEARER)

  /**
   * Each registered native component's behaviour revision, keyed by the codegen component name (`AstryxCameraView`, as
   * AstryxPlatform.isRegistered reads); the latest registration of a name wins.
   */
  public fun componentRevisions(): Map<String, Int> = all(Kind.COMPONENT_REVISION).associate { it.name to it.revision }

  /** Every registered named contract feature as `<Contract>.<feature>`, sorted, each once. */
  public fun contractFeatures(): List<String> = all(Kind.CONTRACT_FEATURE).map { "${it.contract}.${it.feature}" }.distinct().sorted()

  /** Runs every registered clearer for [namespace]; one that throws does not stop the others. */
  public fun clearNamespace(context: Context, namespace: String) {
    for (clearer in namespaceClearers()) runCatching { clearer.clear(context, namespace) }
  }

  public fun clientCertificateProvider(): ClientCertificateProvider? = one(Kind.CLIENT_CERTIFICATE_PROVIDER)

  public fun externalLinkHandler(): ExternalLinkHandler? = one(Kind.EXTERNAL_LINK_HANDLER)

  public fun capabilityPolicy(): CapabilityPolicy? = one(Kind.CAPABILITY_POLICY)
}

/** A native component's behaviour revision (the latest number in its spec's version history). */
public data class ComponentRevision(public val name: String, public val revision: Int)

/**
 * A named contract feature (`AstryxStackHost` + `pop-start`): a behaviour the contract gained after its revision-1
 * baseline (platform/contracts/features.json), which JavaScript asks for by name; contract revisions stay at 1.
 */
public data class ContractFeature(public val contract: String, public val feature: String)

/** Clears [namespace]'s data in one package's stores. */
public fun interface NamespaceClearer {
  public fun clear(context: Context, namespace: String)
}

/** A private key and its certificate chain, presented for mutual TLS. */
public class ClientCertificate(public val privateKey: PrivateKey, public val chain: Array<X509Certificate>)

/**
 * The client certificates a namespace presents (mutual TLS). [certificateFor] is the one required answer; every other
 * member has the default of a provider with no certificates, so a provider implements only what it serves.
 */
public fun interface ClientCertificateProvider {
  /** The client certificate [namespace] presents to [host], or null for none. */
  public fun certificateFor(context: Context, namespace: String, host: String): ClientCertificate?

  /**
   * Whether any namespace (the app included) could present a certificate at [host]: some certificate is bound to it.
   * Where none could, no certificate can be presented, so a web view need not serialise its answers there. Default true.
   */
  public fun mayPresentAt(context: Context, host: String): Boolean = true

  /** Whether runtimes of [namespace] present certificates at all (the app's own runtime only when the app opted in). Default false. */
  public fun servesNamespace(context: Context, namespace: String): Boolean = false


  /**
   * The socket factory that presents [namespace]'s certificates by host, with the trust manager it validates servers by;
   * null for none (the platform's default TLS). Default null.
   */
  public fun socketFactory(context: Context, namespace: String): Pair<SSLSocketFactory, X509TrustManager>? = null

  /** Drops [namespace]'s TLS sessions and closes the sockets made with its previous certificates. Default: nothing to drop. */
  public fun invalidateSessions(namespace: String) {}

  /** Calls [listener] with a namespace whose certificates or host bindings changed. Default: never called. */
  public fun addChangeListener(listener: (namespace: String) -> Unit) {}

  /** Removes every certificate of [namespace] (its data is being cleared). Default: nothing to remove. */
  public fun removeAll(context: Context, namespace: String) {}
}

/**
 * Opens [url] outside the app for the runtime of [context] (a Preview project's), behind the project's Linking gate.
 * [done] receives null when the link opened, else a reason code (`not-allowed`, `cancelled`, …) and a message.
 */
public fun interface ExternalLinkHandler {
  public fun openLink(context: ReactContext, url: String, done: (code: String?, message: String?) -> Unit)
}

/** The Preview boundary's answer for one capability in one namespace (W2b). */
public enum class CapabilityDecision { ALLOW, ASK, DENY }

/** The Preview boundary (W2b): a decision per capability and namespace, and the consent sheet naming the origin. */
public interface CapabilityPolicy {
  public fun decide(capability: String, namespace: String): CapabilityDecision

  /** Shows the consent sheet; [completion] runs once, on the main thread, with whether the person allowed it. */
  public fun requestConsent(capability: String, namespace: String, origin: String, displayName: String, completion: (granted: Boolean) -> Unit)

  /**
   * Before a module does something under [capability] for [namespace]'s runtime ([context]): exactly one of [proceed]
   * or [deny] runs, once, on the main thread (`deny(blocked)`: true for a block, false for a refused or unasked consent).
   * [request] is what the sheet adds (a destination origin, a host set); [ask] false never shows a sheet. The default
   * asks [decide] and, for ASK, [requestConsent]; the Preview package's policy overrides it (remembered answers,
   * trusted origins, remembered grants, the host's onPreviewCapabilityDenied). AstryxCapabilityGate calls it.
   */
  public fun check(context: ReactContext, capability: String, namespace: String, request: ConsentRequest, ask: Boolean, proceed: () -> Unit, deny: (blocked: Boolean) -> Unit) {
    val main = Handler(Looper.getMainLooper())
    when (decide(capability, namespace)) {
      CapabilityDecision.ALLOW -> main.post(proceed)
      CapabilityDecision.DENY -> main.post { deny(true) }
      CapabilityDecision.ASK ->
          if (!ask) main.post { deny(false) }
          else main.post { requestConsent(capability, namespace, "", "") { granted -> if (granted) proceed() else deny(false) } }
    }
  }

  /** Whether [namespace] may use [capability] now without being asked (a native path that cannot show a sheet). */
  public fun permitsWithoutAsking(capability: String, namespace: String): Boolean = decide(capability, namespace) == CapabilityDecision.ALLOW

  /**
   * The same for one consent remembered under its own key ([ConsentRequest.rememberKey]: a host set): allowed, or that
   * key granted (or the capability itself), and not blocked. A policy without remembered answers: [permitsWithoutAsking].
   */
  public fun permitsWithoutAsking(capability: String, namespace: String, rememberKey: String): Boolean = permitsWithoutAsking(capability, namespace)

  /** A module's own reason for a block: `origin-not-trusted` when the app's trusted-origin rule blocks it, else `not-allowed`. */
  public fun blockReason(capability: String, namespace: String): String = "not-allowed"

  /** A refusal a native path decided itself (a request the network interceptor failed): the host reports it. */
  public fun reportDenied(capability: String, namespace: String, blocked: Boolean) {}
}
