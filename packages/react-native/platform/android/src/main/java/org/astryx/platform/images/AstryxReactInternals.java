// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Java because these React Native classes are Kotlin `internal` (public to Java, hidden
// from Kotlin). Package-private: the one caller is AstryxImagePipeline.imageNetworkFetcher (Kotlin `internal`, which
// the project host's source set of this module reaches); nothing here is host API.
package org.astryx.platform.images;

import com.facebook.imagepipeline.producers.NetworkFetcher;
import com.facebook.react.modules.fresco.ReactOkHttpNetworkFetcher;
import okhttp3.OkHttpClient;

final class AstryxReactInternals {
  private AstryxReactInternals() {}

  /** React Native's image network fetcher (honours an image source's `headers`) over `client`. */
  static NetworkFetcher<?> imageNetworkFetcher(OkHttpClient client) {
    return new ReactOkHttpNetworkFetcher(client);
  }
}
