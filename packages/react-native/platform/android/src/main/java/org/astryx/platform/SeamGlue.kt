// Copyright (c) Meta Platforms, Inc. and affiliates.

// The React Native side of the engine-neutral seam for native modules (platform/seam/README.md). A module's work lives
// behind its generated `org.astryx.platform.seam.<Name>Module` interface; its TurboModule methods decode React Native's
// request maps into the seam's records, call that implementation and encode the records it settles back into the same
// maps, keys and value types as the module always resolved. These helpers carry a React Native promise across the seam.
package org.astryx.platform

import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.ReadableType
import com.facebook.react.bridge.WritableMap
import org.astryx.platform.seam.AstryxSeamPromise
import org.astryx.platform.storage.failure

internal object SeamGlue {
  /** A seam promise settling a React Native promise: `resolve` with the encoded value, `reject` as a rejection. */
  fun <T> promise(promise: Promise, encode: (T) -> Any?): AstryxSeamPromise<T> =
      object : AstryxSeamPromise<T> {
        override fun resolve(value: T) = promise.resolve(encode(value))

        override fun reject(code: String, message: String) = promise.reject(code, message)
      }

  /**
   * A seam promise for a module whose errors are data (R5): `reject(code, message)` resolves
   * `{status: 'error', reason: code, message}`, the map such a module resolves when its work throws.
   */
  fun <T> resultPromise(promise: Promise, encode: (T) -> WritableMap): AstryxSeamPromise<T> =
      object : AstryxSeamPromise<T> {
        override fun resolve(value: T) = promise.resolve(encode(value))

        override fun reject(code: String, message: String) = promise.resolve(failure(code, message))
      }
}

/** A boolean key of a request, or null when absent, null or not a boolean. */
internal fun ReadableMap.booleanOrNull(key: String): Boolean? =
    if (hasKey(key) && !isNull(key) && getType(key) == ReadableType.Boolean) getBoolean(key) else null
