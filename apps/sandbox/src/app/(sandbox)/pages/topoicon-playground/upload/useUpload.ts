// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file useUpload.ts
 * @output Exports `useUpload`: the progress of an upload, and callbacks that
 *   start and cancel one
 * @position TopoIcon playground upload; the only link from the page to the
 *   converter, which it loads with the first upload
 */

import {startTransition, useCallback, useEffect, useRef, useState} from 'react';
import type {UploadProgress} from './convertFiles';
import type {PickedFile} from './pickFiles';

const STARTING: UploadProgress = {
  status: 'converting',
  done: 0,
  total: 0,
  library: null,
  refused: [],
  fixedCorners: [],
  otherFiles: 0,
  leftOut: 0,
};

export interface Upload {
  /** Null before the first upload. */
  progress: UploadProgress | null;
  start: (files: PickedFile[] | Promise<PickedFile[]>) => void;
  cancel: () => void;
}

export function useUpload(): Upload {
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const current = useRef<AbortController | null>(null);

  // Stops the workers when the person leaves the page.
  useEffect(() => () => current.current?.abort(), []);

  const start = useCallback<Upload['start']>(async files => {
    current.current?.abort();
    const run = new AbortController();
    current.current = run;
    const isCurrent = (): boolean => current.current === run;
    setProgress(STARTING);
    try {
      const [{convertFiles}, picked] = await Promise.all([
        import('./convertFiles'),
        files,
      ]);
      await convertFiles(picked, run.signal, next => {
        if (isCurrent()) {
          // Many new icons may be slow to draw. A slider does not wait for them.
          startTransition(() => setProgress(next));
        }
      });
    } catch {
      if (isCurrent()) {
        setProgress({...STARTING, status: 'failed'});
      }
    }
  }, []);

  const cancel = useCallback(() => current.current?.abort(), []);

  return {progress, start, cancel};
}
