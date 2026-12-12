// Copyright (c) Meta Platforms, Inc. and affiliates.

// Lab code: not a support claim. AstryxFiles' FileProvider (AndroidManifest.xml): its own subclass, so the manifest
// merger never folds it into an app's or another library's androidx FileProvider declaration (each provider class may
// be declared once). Paths: res/xml/astryx_files_paths.xml.
package org.astryx.platform.storage

import androidx.core.content.FileProvider

/** Public: a manifest component (a ContentProvider the system instantiates by name before Application.onCreate). */
public class AstryxFileProvider : FileProvider()
