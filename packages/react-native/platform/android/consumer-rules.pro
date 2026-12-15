# Copyright (c) Meta Platforms, Inc. and affiliates.
#
# R8/ProGuard rules this library hands to every app that minifies (consumerProguardFiles in build.gradle). Each keeps a
# member the platform reaches by reflection, so an app with minify on behaves as one without.
#
# The app's HTTP cache clear (network/AstryxAppCaches.kt; docs/architecture/http-cache-policy.md): React Native's fetch
# client (NetworkingModule's private `client`) for its cache, and OkHttp's internal journal rebuild (the cache's
# DiskLruCache), so a sign-out leaves no cached URL's key behind.
-keepclassmembers class com.facebook.react.modules.network.NetworkingModule { okhttp3.OkHttpClient client; }
-keepclassmembers class okhttp3.Cache { *** getCache$okhttp(); }
-keepclassmembers class okhttp3.internal.cache.DiskLruCache { void rebuildJournal$okhttp(); }

# The project host's per-project networking (network/AstryxProjectNetworking.kt: `scope`, `scopeWebSocket`, `canScope`):
# a project's NetworkingModule and WebSocketModule get the project's cookie store, upload guard and local-URI guard
# through React Native's private fields. Without these an app that minifies refuses every Preview project (canScope
# fails closed).
-keepclassmembers class com.facebook.react.modules.network.NetworkingModule { *** cookieHandler; *** requestBodyHandlers; *** uriHandlers; }
-keepclassmembers class com.facebook.react.modules.network.ForwardingCookieHandler { *** cookieManager; }
-keepclassmembers class com.facebook.react.modules.websocket.WebSocketModule { *** cookieHandler; }

# The project host's other reflective reads. Fresco's private pipeline factory method (preview/AstryxProjectImages.kt:
# a project's own image pipeline; Fresco keeps only @DoNotStrip members), the app's generated PackageList by its name
# (preview/AstryxPreviewHostView.kt: the project gets the app's autolinked packages), and react-native-screens'
# fragment factory by its name (app/AstryxReactActivity.kt: fragment restoration; the library keeps only its fragments'
# names). A rule naming a class an app lacks keeps nothing.
-keepclassmembers class com.facebook.imagepipeline.core.ImagePipelineFactory { *** createImagePipeline(...); }
-keep class com.facebook.react.PackageList { public <init>(...); public *** getPackages(); }
-keep class com.swmansion.rnscreens.fragment.restoration.RNScreensFragmentFactory { <init>(); }

# The app-lifecycle host's root back gate (app/AstryxAppLifecycleHost.kt): React Native's ReactActivity back callback by
# its field name, which an app's own React Native activity extends (AstryxAppLifecycleTest pins the name). In an app
# that runs only the generated shell's activity nothing reads it.
-keepclassmembers class com.facebook.react.ReactActivity { androidx.activity.OnBackPressedCallback mBackPressedCallback; }

# The app-lifecycle host's launch-module selection (app/AstryxAppLifecycleHost.kt selectLaunchModule): React Native's
# ReactActivityDelegate module field by its name (AstryxAppLifecycleTest pins it). In an app that runs only the generated
# shell's activity nothing reads it.
-keepclassmembers class com.facebook.react.ReactActivityDelegate { java.lang.String mMainComponentName; }
