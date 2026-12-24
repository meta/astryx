// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file convertFiles.ts
 * @input The files that a person chose
 * @output Exports `convertFiles`, which reports a growing icon library, and
 *   the reason for each file that it leaves out
 * @position TopoIcon playground upload; loaded by useUpload.ts with the first
 *   upload. It reads the files on the page, where DOMParser is, and converts
 *   them in workers. No file leaves the browser.
 */

import {strokeWidthIn} from './outline';
import {groupFiles, type IconFiles, type PickedFile} from './pickFiles';
import {LIMITS, readSvg, RefusedSvg, type SvgDrawing} from './readSvg';
import type {IconJob, IconResult} from './convertIcon';
import {
  addIcon,
  emptyLibrary,
  finishLibrary,
  snapshot,
  type UploadedLibrary,
} from './uploadedLibrary';

export interface FileNote {
  path: string;
  /** Goes after "because". */
  reason: string;
}

export interface UploadProgress {
  status: 'converting' | 'done' | 'cancelled' | 'failed';
  /** Icons that are ready or refused, of all icons. */
  done: number;
  total: number;
  /** The icons that are ready, or null before the first one. */
  library: UploadedLibrary | null;
  /** Files that are not converted. */
  refused: FileNote[];
  /** Icons that show, but whose corners cannot change. */
  fixedCorners: string[];
  /** Files that are not SVG files. */
  otherFiles: number;
  /** SVG files past the limit. */
  leftOut: number;
}

const MOST_WORKERS = 4;
/** One icon may take this long, in ms. Then its worker is replaced. */
const TIME_LIMIT = 15_000;
/** The page draws new icons this often, in ms. */
const SHOW_EVERY = 400;
/** The page stops reading files this often, in ms, so it stays usable. */
const SLICE = 12;
const USUAL_STROKE = 2;

const pause = (): Promise<void> => new Promise(done => setTimeout(done));

const NOT_JOINED = 'its shapes could not be joined into one outline';

async function readFile({file}: PickedFile): Promise<SvgDrawing> {
  if (file.size > LIMITS.fileBytes) {
    throw new RefusedSvg(`it is larger than ${LIMITS.fileBytes / 1024} KB`);
  }
  return readSvg(await file.text());
}

type ReadIcon = Omit<IconJob, 'usualWidth'> & {files: IconFiles};

/** Reads every file before the first conversion, to learn the usual stroke width. */
async function readIcons(
  icons: readonly IconFiles[],
  refused: FileNote[],
  signal: AbortSignal,
): Promise<ReadIcon[]> {
  const read = async (file: PickedFile | null): Promise<SvgDrawing | null> => {
    try {
      return file && (await readFile(file));
    } catch (error) {
      refused.push({
        path: file?.path ?? '',
        reason:
          error instanceof RefusedSvg
            ? error.message
            : 'the browser could not read it',
      });
      return null;
    }
  };
  const ready: ReadIcon[] = [];
  let since = performance.now();
  for (const files of icons) {
    if (signal.aborted) {
      break;
    }
    const outline = await read(files.outline);
    const filled = await read(files.filled);
    // A filled drawing alone is an icon too.
    const first = outline ?? filled;
    if (first) {
      ready.push({
        name: files.name,
        outline: first,
        filled: outline && filled,
        files,
      });
    }
    if (performance.now() - since > SLICE) {
      await pause();
      since = performance.now();
    }
  }
  return ready;
}

function usualWidthOf(icons: readonly ReadIcon[]): number {
  const widths = icons
    .flatMap(({outline}) => strokeWidthIn(outline) ?? [])
    .sort((a, b) => a - b);
  return widths[widths.length >> 1] ?? USUAL_STROKE;
}

/** Gives the jobs to workers, one at a time each. Resolves when all have an answer. */
function runJobs(
  jobs: readonly IconJob[],
  signal: AbortSignal,
  onResult: (index: number, result: IconResult | 'late') => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const running = new Set<Worker>();
    const timers = new Set<ReturnType<typeof setTimeout>>();
    let next = 0;
    const stop = (settle: () => void): void => {
      running.forEach(worker => worker.terminate());
      running.clear();
      timers.forEach(clearTimeout);
      signal.removeEventListener('abort', cancel);
      settle();
    };
    const cancel = (): void => stop(resolve);
    const fail = (): void =>
      stop(() => reject(new Error('The converter did not load')));

    const start = (): void => {
      const worker = new Worker(
        new URL('./convert.worker.ts', import.meta.url),
        {
          type: 'module',
        },
      );
      running.add(worker);
      let timer: ReturnType<typeof setTimeout> | undefined;
      let index = -1;
      const endJob = (): void => {
        if (timer !== undefined) {
          clearTimeout(timer);
          timers.delete(timer);
        }
      };
      const retire = (): void => {
        worker.terminate();
        running.delete(worker);
      };
      const takeJob = (): void => {
        if (next >= jobs.length) {
          retire();
          if (!running.size) {
            stop(resolve);
          }
          return;
        }
        index = next++;
        timer = setTimeout(() => {
          endJob();
          retire();
          onResult(index, 'late');
          start();
        }, TIME_LIMIT);
        timers.add(timer);
        worker.postMessage(jobs[index]);
      };
      worker.onerror = fail;
      worker.onmessage = ({
        data,
      }: MessageEvent<IconResult | 'ready' | 'failed'>) => {
        if (!running.has(worker)) {
          return;
        }
        if (data === 'failed') {
          fail();
          return;
        }
        if (data !== 'ready') {
          endJob();
          onResult(index, data);
        }
        takeJob();
      };
    };

    signal.addEventListener('abort', cancel);
    if (signal.aborted || !jobs.length) {
      cancel();
      return;
    }
    const cores = (navigator.hardwareConcurrency || 2) - 1;
    const count = Math.min(jobs.length, MOST_WORKERS, Math.max(1, cores));
    for (let i = 0; i < count; i++) {
      start();
    }
  });
}

/** Converts files and reports the icons as they are ready. */
export async function convertFiles(
  files: readonly PickedFile[],
  signal: AbortSignal,
  onProgress: (progress: UploadProgress) => void,
): Promise<void> {
  const {icons, otherFiles, leftOut} = groupFiles(files);
  const refused: FileNote[] = [];
  const fixedCorners: string[] = [];
  let library = emptyLibrary();
  let done = 0;
  const report = (status: UploadProgress['status']): void =>
    onProgress({
      status,
      done,
      total: icons.length,
      library: library.names.length ? snapshot(library) : null,
      refused: [...refused],
      fixedCorners: [...fixedCorners],
      otherFiles,
      leftOut,
    });
  report('converting');
  const read = await readIcons(icons, refused, signal);
  const usualWidth = usualWidthOf(read);
  library = emptyLibrary(usualWidth);
  done = icons.length - read.length;
  let shownAt = -Infinity;
  try {
    await runJobs(
      read.map(({name, outline, filled}) => ({
        name,
        outline,
        filled,
        usualWidth,
      })),
      signal,
      (index, result) => {
        const {files: from, filled} = read[index];
        done++;
        if (result === 'late') {
          refused.push({
            path: from.outline.path,
            reason: 'it took too long to convert',
          });
        } else {
          for (const style of result.failed) {
            const file =
              style === 'filled' && filled ? from.filled : from.outline;
            refused.push({path: file?.path ?? from.name, reason: NOT_JOINED});
          }
          if (result.icon) {
            addIcon(library, result.icon);
            if (!result.icon.strokes.outline) {
              fixedCorners.push(result.icon.name);
            }
          }
        }
        if (performance.now() - shownAt > SHOW_EVERY) {
          shownAt = performance.now();
          report('converting');
        }
      },
    );
  } catch {
    report('failed');
    return;
  }
  library = finishLibrary(library);
  report(signal.aborted ? 'cancelled' : 'done');
}
