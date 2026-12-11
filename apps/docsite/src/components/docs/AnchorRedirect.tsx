// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file AnchorRedirect.tsx
 * @input A page's moved anchors: each old anchor id to the URL where its
 *   section is now.
 * @output Nothing visible. When the page's URL anchor is a moved one, the
 *   browser goes to the new URL, replacing the history entry.
 * @position Rendered by ReferenceDocView when the docs topic page passes it
 *   the slug's entry in docAnchorRedirects.
 *   A server redirect never receives the anchor, so the page forwards it.
 */

import {useEffect} from 'react';

/** The URL anchor without its `#`, or null when it is not valid percent-encoding. */
function decodedAnchor(hash: string): string | null {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return null;
  }
}

export function AnchorRedirect({
  anchors,
  navigate = url => window.location.replace(url),
}: {
  anchors: Record<string, string>;
  navigate?: (url: string) => void;
}) {
  // Effect: syncs with the browser's location hash.
  useEffect(() => {
    const forward = () => {
      const anchor = decodedAnchor(window.location.hash);
      const target =
        anchor != null && Object.hasOwn(anchors, anchor)
          ? anchors[anchor]
          : null;
      if (target) {
        navigate(target);
      }
    };
    forward();
    window.addEventListener('hashchange', forward);
    return () => window.removeEventListener('hashchange', forward);
  }, [anchors, navigate]);
  return null;
}
