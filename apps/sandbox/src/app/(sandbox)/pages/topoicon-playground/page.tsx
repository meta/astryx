// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @position Sandbox page: TopoIcon playground. Sliders and switches change
 *   the size, weight, corners, line ends, fill, second colour and pixel grid
 *   of every icon in one of three open icon libraries at once, with the Lab
 *   TopoIcon code. A person can add SVG files of their own, which stay in the
 *   browser.
 */

import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {VStack} from '@astryxdesign/core/VStack';
import {loadLibrary, type LoadedLibrary} from './libraries';
import type {LibraryId, ShownLibraryId} from './libraryInfo';
import {Playground} from './Playground';
import {UploadPanel} from './upload/UploadPanel';
import {useUpload} from './upload/useUpload';

const FIRST_LIBRARY: LibraryId = 'lucide';
const UPLOADED_LICENSE =
  'These are your files. They keep the licence that they came with.';

export default function TopoIconPlaygroundPage() {
  const [loaded, setLoaded] = useState<LoadedLibrary | null>(null);
  const [wanted, setWanted] = useState<{id: LibraryId}>({id: FIRST_LIBRARY});
  const [failed, setFailed] = useState<LibraryId | null>(null);

  const upload = useUpload();
  const [prefersUploaded, setPrefersUploaded] = useState(false);
  const uploaded = upload.progress?.library ?? null;
  const start = (files: Parameters<typeof upload.start>[0]) => {
    setPrefersUploaded(true);
    upload.start(files);
  };
  const changeLibrary = (id: ShownLibraryId) => {
    setPrefersUploaded(id === 'uploaded');
    if (id !== 'uploaded') {
      setWanted({id});
    }
  };

  // The icon data is fetched only here, so no other page pays for it. The
  // library on screen stays until the next one is ready.
  useEffect(() => {
    let isCurrent = true;
    loadLibrary(wanted.id).then(
      next => {
        if (isCurrent) {
          setLoaded(next);
          setFailed(null);
        }
      },
      () => {
        if (isCurrent) {
          setFailed(wanted.id);
        }
      },
    );
    return () => {
      isCurrent = false;
    };
  }, [wanted]);

  return (
    <VStack>
      {failed && (
        <Banner
          status="error"
          container="section"
          title="The icons did not load"
          description="Check the connection and try again."
          endContent={
            <Button label="Try again" onClick={() => setWanted({id: failed})} />
          }
        />
      )}
      {loaded ? (
        <Playground
          {...(prefersUploaded && uploaded
            ? {
                libraryId: 'uploaded',
                library: uploaded,
                license: UPLOADED_LICENSE,
              }
            : {
                libraryId: loaded.id,
                library: loaded.library,
                license: loaded.license,
              })}
          hasUploaded={uploaded !== null}
          uploadPanel={<UploadPanel upload={{...upload, start}} />}
          onLibraryChange={changeLibrary}
        />
      ) : (
        !failed && (
          <Center height="50dvh">
            <Spinner label="Loading the TopoIcon playground" />
          </Center>
        )
      )}
    </VStack>
  );
}
