// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file page.tsx
 * @position Sandbox page: TopoIcon playground. Sliders and switches change
 *   the size, weight, corners, line ends, fill, second colour and pixel grid
 *   of every icon in one of three open icon libraries at once, with the Lab
 *   TopoIcon code.
 */

import {useEffect, useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Center} from '@astryxdesign/core/Center';
import {Spinner} from '@astryxdesign/core/Spinner';
import {VStack} from '@astryxdesign/core/VStack';
import {loadLibrary, type LoadedLibrary} from './libraries';
import type {LibraryId} from './libraryInfo';
import {Playground} from './Playground';

const FIRST_LIBRARY: LibraryId = 'lucide';

export default function TopoIconPlaygroundPage() {
  const [loaded, setLoaded] = useState<LoadedLibrary | null>(null);
  const [wanted, setWanted] = useState<{id: LibraryId}>({id: FIRST_LIBRARY});
  const [failed, setFailed] = useState<LibraryId | null>(null);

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
          libraryId={loaded.id}
          library={loaded.library}
          license={loaded.license}
          onLibraryChange={id => setWanted({id})}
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
