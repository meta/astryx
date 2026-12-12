// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Where a namespace's client identities live on Android, and how its requests find the
// one bound to a host (the counterpart of ios/identity/AstryxClientIdentityStore.mm). Used by
// AstryxClientIdentityModule, the project's TLS key manager (AstryxIdentityKeyManager.kt), the project's web views and
// AstryxProjectData.clear.
//
// - Key and certificate chain: the Android Keystore entry `astryx.identity.<namespace>.<label>`.
// - Record: `<noBackupFilesDir>/AstryxIdentity/<namespace>/<label>.json` — {hardware, hasCertificate, hosts}.
// - A namespace only ever builds aliases and directories from its own name, so it never reaches another's identities.
// - A request asks for the namespace's identity by host: the first label (sorted) whose `hosts` match (exact name, or
//   `*.suffix` for subdomains) and that has a certificate is presented; with no match, nothing is.
package org.astryx.platform.identity

import android.content.Context
import android.util.AtomicFile
import android.util.Log
import java.io.File
import java.security.KeyStore
import java.security.PrivateKey
import java.security.cert.X509Certificate
import java.util.concurrent.CopyOnWriteArrayList
import org.json.JSONObject
import org.astryx.platform.network.AstryxPublicSuffix
import org.astryx.platform.storage.StorageNamespace

internal object AstryxIdentityStore {
  private const val TAG = "AstryxIdentity"

  fun validLabel(label: String?): Boolean = label != null && label.length in 1..64 && label.all { (it.isLetterOrDigit() && it.code < 128) || it in "._-" }

  fun aliasPrefix(namespace: String) = "astryx.identity.$namespace."

  fun alias(namespace: String, label: String) = aliasPrefix(namespace) + label

  fun directory(context: Context, namespace: String) = File(File(context.applicationContext.noBackupFilesDir, "AstryxIdentity"), namespace)

  private fun recordFile(context: Context, namespace: String, label: String) = File(directory(context, namespace), "$label.json")

  fun keyStore(): KeyStore = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }

  fun readRecord(context: Context, namespace: String, label: String): JSONObject? =
      runCatching { JSONObject(AtomicFile(recordFile(context, namespace, label)).readFully().toString(Charsets.UTF_8)) }.getOrNull()

  fun writeRecord(context: Context, namespace: String, label: String, record: JSONObject) {
    // No change (a restore re-binding the same hosts): no write and no `changed` (which evicts the namespace's pooled
    // connections and clears every web view's client-certificate answers).
    if (readRecord(context, namespace, label)?.toString() == record.toString()) return
    directory(context, namespace).mkdirs()
    val file = AtomicFile(recordFile(context, namespace, label))
    val stream = file.startWrite()
    try {
      stream.write(record.toString().toByteArray(Charsets.UTF_8))
      file.finishWrite(stream)
    } catch (error: Exception) {
      file.failWrite(stream)
      throw error
    }
    changed(namespace)
  }

  /** The namespace's labels with a Keystore key, sorted. */
  fun labels(namespace: String): List<String> {
    val prefix = aliasPrefix(namespace)
    return runCatching { keyStore().aliases().toList().filter { it.startsWith(prefix) }.map { it.removePrefix(prefix) }.sorted() }.getOrDefault(emptyList())
  }

  /**
   * The namespace's system identities (useSystemIdentity, version 3): labels whose record names a KeyChain alias — a
   * certificate the device's administrator or its user installed, which this app may use but does not own.
   */
  fun systemLabels(context: Context, namespace: String): List<String> =
      if (!AstryxSystemIdentityPolicy.allowed(context, namespace)) emptyList()
      else (directory(context, namespace).listFiles() ?: emptyArray())
          .filter { it.name.endsWith(".json") }
          .map { it.name.removeSuffix(".json") }
          .filter { validLabel(it) && readRecord(context, namespace, it)?.optString("systemAlias").orEmpty().isNotEmpty() }
          .sorted()

  /** Every label of the namespace: Keystore identities and system identities. */
  fun allLabels(context: Context, namespace: String): List<String> = (labels(namespace) + systemLabels(context, namespace)).distinct().sorted()

  /** A system identity's KeyChain alias, or null — always null in a namespace not allowed system identities (policy). */
  fun systemAlias(context: Context, namespace: String, label: String): String? {
    if (!AstryxSystemIdentityPolicy.allowed(context, namespace)) return null
    return readRecord(context, namespace, label)?.optString("systemAlias")?.takeIf { it.isNotEmpty() }
  }

  /** The host lists `namespace` adopted the KeyChain alias `systemAlias` for, one per label (the silent path's consent). */
  fun adoptedHosts(context: Context, namespace: String, systemAlias: String): List<List<String>> =
      systemLabels(context, namespace).mapNotNull { label ->
        val record = readRecord(context, namespace, label)?.takeIf { it.optString("systemAlias") == systemAlias } ?: return@mapNotNull null
        val hosts = record.optJSONArray("hosts") ?: return@mapNotNull emptyList<String>()
        (0 until hosts.length()).map { hosts.getString(it) }
      }

  /** KeyChain lookups cached per alias (2–3 binder calls per handshake otherwise); cleared on any change. */
  private val systemCache = java.util.concurrent.ConcurrentHashMap<String, Pair<PrivateKey, Array<X509Certificate>>>()

  /** A KeyChain alias's key and chain (off the main thread; null without access or certificate). */
  fun systemKeyAndChain(context: Context, systemAlias: String): Pair<PrivateKey, Array<X509Certificate>>? {
    systemCache[systemAlias]?.let { return it }
    return runCatching {
          val key = android.security.KeyChain.getPrivateKey(context.applicationContext, systemAlias) ?: return null
          val chain = android.security.KeyChain.getCertificateChain(context.applicationContext, systemAlias) ?: return null
          if (chain.isEmpty()) null else key to chain
        }
        .getOrNull()
        ?.also { systemCache[systemAlias] = it }
  }

  /** A KeyChain alias's chain only (getInfo/list: no private key access). */
  fun systemChain(context: Context, systemAlias: String): Array<X509Certificate>? =
      systemCache[systemAlias]?.second ?: runCatching { android.security.KeyChain.getCertificateChain(context.applicationContext, systemAlias)?.takeIf { it.isNotEmpty() } }.getOrNull()

  /** Whether `host` matches a binding (`host`, or `*.suffix` for its subdomains). */
  fun hostMatches(host: String, patterns: List<String>): Boolean {
    val name = host.lowercase()
    return patterns.any { raw ->
      val pattern = raw.lowercase()
      if (pattern.startsWith("*.")) name.endsWith(pattern.substring(1)) && name.length > pattern.length - 1 else name == pattern
    }
  }

  /**
   * Whether `*.base` would span more than one site (as iOS): `base` is a public suffix (`co.uk`, `com`, a wildcard
   * suffix such as `test.kawasaki.jp`) by the package's Public Suffix List table (AstryxPublicSuffix; without one every
   * name is a public suffix, so every wildcard is too broad), or has an empty label.
   */
  fun wildcardBaseTooBroad(base: String, table: AstryxPublicSuffix.Table = AstryxPublicSuffix.table()): Boolean =
      base.split('.').any { it.isEmpty() } || AstryxPublicSuffix.isPublicSuffix(base, table)

  /** A binding's host entries, validated and lower-cased; null with the offending entry when one is not allowed. */
  /** The first pattern runtime `namespace` may not bind: the app's own runtime binds exact hosts only (no `*.`). */
  fun refusedForNamespace(namespace: String, hosts: List<String>): String? = if (namespace == StorageNamespace.APP) hosts.firstOrNull { it.startsWith("*.") } else null

  fun validateHosts(hosts: List<String>): Pair<List<String>?, String?> {
    val out = ArrayList<String>()
    for (host in hosts) {
      val name = host.lowercase()
      val bare = if (name.startsWith("*.")) name.substring(2) else name
      val dotted = bare.contains('.') || bare == "localhost"
      val characters = bare.isNotEmpty() && bare.all { it in 'a'..'z' || it in '0'..'9' || it == '.' || it == '-' }
      if (!characters || !dotted || (name.startsWith("*.") && wildcardBaseTooBroad(bare))) return null to host
      out.add(name)
    }
    return out to null
  }

  /** The alias `namespace` presents to `host`, or null (no identity with a certificate bound there). */
  fun aliasForHost(context: Context, namespace: String, host: String?): String? = aliasesForHost(context, namespace, host).firstOrNull()

  /**
   * Every alias of `namespace` with a certificate bound to `host`, in label order (the key manager picks by key type).
   * A Preview project presents one only while its `client-identity` capability is allowed or granted (W2b): the
   * boundary's block, an override or a cleared grant stops it, with no sheet (a connection cannot ask).
   */
  fun aliasesForHost(context: Context, namespace: String, host: String?): List<String> {
    if (host.isNullOrEmpty()) return emptyList()
    return allLabels(context, namespace).filter { label ->
      val record = readRecord(context, namespace, label) ?: return@filter false
      if (!record.optBoolean("hasCertificate", false)) return@filter false
      val hosts = record.optJSONArray("hosts")?.let { array -> (0 until array.length()).map { array.getString(it) } } ?: return@filter false
      if (!hostMatches(host, hosts)) return@filter false
      // The consent that bound these hosts (bindToHosts' or useSystemIdentity's, remembered for that exact host set),
      // or the capability itself; checked per connection, so a block, an override or a cleared answer stops it.
      org.astryx.platform.AstryxCapabilityGate.permitsWithoutAsking(
          namespace, org.astryx.platform.PreviewCapability.CLIENT_IDENTITY, consentKey(hosts, system = record.optString("systemAlias").isNotEmpty()))
    }.map { alias(namespace, it) }
  }

  /**
   * The key a host set's consent is remembered under (JVM-tested; the module asks with the same key): bindToHosts'
   * `client-identity:hosts:<hosts>`, useSystemIdentity's `client-identity:system:<hosts>`, hosts trimmed, lower-cased,
   * de-duplicated and sorted.
   */
  fun consentKey(hosts: List<String>, system: Boolean): String {
    val set = hosts.map { it.trim().lowercase() }.filter { it.isNotEmpty() }.distinct().sorted()
    return (if (system) "client-identity:system:" else "client-identity:hosts:") + set.joinToString(",")
  }

  /**
   * The key and chain behind `alias` (the namespace's own; callers check the prefix), or null: a system identity's from
   * KeyChain, any other from the Keystore.
   */
  fun keyAndChain(context: Context, namespace: String, alias: String): Pair<PrivateKey, Array<X509Certificate>>? {
    systemAlias(context, namespace, alias.removePrefix(aliasPrefix(namespace)))?.let { return systemKeyAndChain(context, it) }
    return keyAndChain(alias)
  }

  /** The key and chain behind a Keystore `alias`, or null. */
  fun keyAndChain(alias: String): Pair<PrivateKey, Array<X509Certificate>>? =
      runCatching {
            val store = keyStore()
            val key = store.getKey(alias, null) as? PrivateKey ?: return null
            val chain = store.getCertificateChain(alias)?.mapNotNull { it as? X509Certificate }?.toTypedArray() ?: return null
            if (chain.isEmpty()) null else key to chain
          }
          .getOrNull()

  fun remove(context: Context, namespace: String, label: String) {
    runCatching { keyStore().deleteEntry(alias(namespace, label)) }
    recordFile(context, namespace, label).delete()
    changed(namespace)
  }

  /** Every identity of `namespace` (AstryxStorage.clearProjectData). */
  fun removeAll(context: Context, namespace: String) {
    for (label in labels(namespace)) runCatching { keyStore().deleteEntry(alias(namespace, label)) }.onFailure { Log.w(TAG, "key $label: ${it.message}") }
    directory(context, namespace).deleteRecursively()
    changed(namespace)
  }

  @Volatile private var boundPatterns: List<String>? = null

  /**
   * Every host pattern any namespace (the app included) bound an identity to — the hosts where some web view could
   * present a certificate (read from the records once per change; a record without a certificate binds nothing).
   */
  fun boundHostPatterns(context: Context): List<String> {
    boundPatterns?.let { return it }
    val root = File(context.applicationContext.noBackupFilesDir, "AstryxIdentity")
    val patterns =
        (root.listFiles() ?: emptyArray()).filter { it.isDirectory }.flatMap { namespaceDir ->
          (namespaceDir.listFiles() ?: emptyArray()).filter { it.name.endsWith(".json") }.flatMap { file ->
            val record = runCatching { JSONObject(AtomicFile(file).readFully().toString(Charsets.UTF_8)) }.getOrNull()
            val presents = record != null && (record.optBoolean("hasCertificate", false) || record.optString("systemAlias").isNotEmpty())
            val hosts = record?.optJSONArray("hosts")
            if (!presents || hosts == null) emptyList() else (0 until hosts.length()).map { hosts.getString(it) }
          }
        }.distinct()
    boundPatterns = patterns
    return patterns
  }

  /** Called when a namespace's identities or bindings change: its clients drop pooled connections (made with the old ones). */
  private val listeners = CopyOnWriteArrayList<(String) -> Unit>()

  fun addListener(listener: (String) -> Unit) {
    listeners.add(listener)
  }

  private fun changed(namespace: String) {
    systemCache.clear()
    boundPatterns = null
    for (listener in listeners) runCatching { listener(namespace) }
  }
}
