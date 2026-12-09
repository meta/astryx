// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @input A click on "Show toast"
 * @output Shows a toast and reports the time from the click to the toast's
 *   card in the document, on the page and as `window.__toastDelays`.
 * @position A raw page, with no sandbox chrome, that measures how long a
 *   first toast takes when the toast viewport loads with the first toast.
 *   It renders no Button, so the viewport's chunk carries the card's Button too.
 */

import {useCallback, useState} from 'react';
import {useToast} from '@astryxdesign/core/Toast';
import {Link} from '@astryxdesign/core/Link';
import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';

declare global {
  interface Window {
    __toastDelays?: number[];
  }
}

export default function ToastFirstLoadPage() {
  const toast = useToast();
  const [delays, setDelays] = useState<number[]>([]);
  const show = useCallback(() => {
    const start = performance.now();
    const count = document.querySelectorAll('[data-toast-id]').length;
    const observer = new MutationObserver(() => {
      if (document.querySelectorAll('[data-toast-id]').length > count) {
        observer.disconnect();
        const delay = Math.round(performance.now() - start);
        const next = [...(window.__toastDelays ?? []), delay];
        window.__toastDelays = next;
        setDelays(next);
      }
    });
    observer.observe(document.body, {childList: true, subtree: true});
    toast({body: `Toast ${count + 1}`, isAutoHide: false});
  }, [toast]);
  return (
    <VStack gap={4} padding={6}>
      <Text>
        Click to show a toast. Each line is the time from the click to the card.
      </Text>
      <Link
        href="#"
        onClick={event => {
          event.preventDefault();
          show();
        }}>
        Show toast
      </Link>
      {delays.map((delay, index) => (
        <Text key={index}>
          Toast {index + 1}: {delay} ms
        </Text>
      ))}
    </VStack>
  );
}
