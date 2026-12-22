// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. Java because React Native declares NetworkingModule.RequestBodyHandler `internal`
// (visible to Java as a public interface, not to Kotlin). See AstryxProjectNetworking.kt: a namespaced runtime's request
// body that names a local file it may not read (`{uri}` or a FormData part's `uri`) fails before the file is opened.
package org.astryx.platform.network;

import android.content.Context;
import androidx.annotation.Nullable;
import com.facebook.react.bridge.ReadableArray;
import com.facebook.react.bridge.ReadableMap;
import com.facebook.react.bridge.ReadableType;
import com.facebook.react.modules.network.NetworkingModule;
import okhttp3.RequestBody;

final class AstryxUploadGuard implements NetworkingModule.RequestBodyHandler {
  private final Context context;
  private final String namespace;

  AstryxUploadGuard(Context context, String namespace) {
    this.context = context;
    this.namespace = namespace;
  }

  private boolean refused(@Nullable String uri) {
    return uri != null && !AstryxProjectNetworking.INSTANCE.isAllowedLocalUri(context, namespace, uri);
  }

  private static @Nullable String uriOf(ReadableMap map) {
    return map.hasKey("uri") && map.getType("uri") == ReadableType.String ? map.getString("uri") : null;
  }

  @Override
  public boolean supports(ReadableMap map) {
    if (refused(uriOf(map))) return true;
    if (map.hasKey("formData") && map.getType("formData") == ReadableType.Array) {
      ReadableArray parts = map.getArray("formData");
      if (parts != null) {
        for (int i = 0; i < parts.size(); i++) {
          if (parts.getType(i) == ReadableType.Map) {
            ReadableMap part = parts.getMap(i);
            if (part != null && refused(uriOf(part))) return true;
          }
        }
      }
    }
    return false;
  }

  @Override
  public RequestBody toRequestBody(ReadableMap map, @Nullable String contentType) {
    // NetworkingModule.sendRequest reports this as the request's error.
    throw new SecurityException("This project may not read that local file");
  }
}
