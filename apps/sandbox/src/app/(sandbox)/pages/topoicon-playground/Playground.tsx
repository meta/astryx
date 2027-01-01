// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

/**
 * @file Playground.tsx
 * @input An open icon library and a callback that asks for another one
 * @output Exports `Playground`: the large icon, controls, samples and icon grid
 * @position TopoIcon playground; the body of page.tsx once a library is loaded
 */

import {
  memo,
  useCallback,
  useDeferredValue,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import * as stylex from '@stylexjs/stylex';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Center} from '@astryxdesign/core/Center';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Grid} from '@astryxdesign/core/Grid';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {ToggleButton} from '@astryxdesign/core/ToggleButton';
import {VStack} from '@astryxdesign/core/VStack';
import {
  borderVars,
  colorVars,
  radiusVars,
  spacingVars,
  textSizeVars,
} from '@astryxdesign/core/theme/tokens.stylex';
import {Controls, DEFAULT_VIEW, PRESETS, type View} from './Controls';
import {
  boxScale,
  buildIcon,
  centrelines,
  hasStyle,
  sharpestSetting,
  strokeWidthOf,
  type IconLibrary,
  type Settings,
} from './engine';
import {IconDrawing, LargeDrawing} from './IconDrawing';
import {
  FALLBACK_ICON,
  LIBRARY_LABEL,
  sameIcon,
  type ShownLibraryId,
} from './libraryInfo';

const WIDE = '@media (min-width: 1100px)';
const SAMPLE_SIZE = 16;

const styles = stylex.create({
  stage: {
    position: 'sticky',
    top: 0,
    zIndex: 2,
    backgroundColor: colorVars['--color-background-surface'],
    borderBlockEndWidth: borderVars['--border-width'],
    borderBlockEndStyle: 'solid',
    borderBlockEndColor: colorVars['--color-border'],
  },
  inner: {
    boxSizing: 'border-box',
    width: '100%',
    maxWidth: 1200,
    marginInline: 'auto',
    paddingInline: spacingVars['--spacing-4'],
  },
  stageRow: {
    columnGap: {
      default: spacingVars['--spacing-4'],
      [WIDE]: spacingVars['--spacing-10'],
    },
  },
  stageText: {flexGrow: 1, minWidth: 0},
  actualSize: {
    flexShrink: 0,
    borderRadius: radiusVars['--radius-element'],
    borderWidth: borderVars['--border-width'],
    borderStyle: 'dashed',
    borderColor: colorVars['--color-border-emphasized'],
  },
  /** Next to the large icon a phone has room for a small title only. */
  title: {
    fontSize: {
      default: textSizeVars['--font-size-lg'],
      [WIDE]: textSizeVars['--font-size-2xl'],
    },
  },
  presets: {
    overflowX: 'auto',
    scrollbarWidth: 'none',
    flexWrap: {default: 'nowrap', [WIDE]: 'wrap'},
  },
  preset: {flexShrink: 0},
  body: {
    display: 'grid',
    alignItems: 'start',
    gap: {
      default: spacingVars['--spacing-6'],
      [WIDE]: spacingVars['--spacing-10'],
    },
    gridTemplateColumns: {
      default: 'minmax(0, 1fr)',
      [WIDE]: '320px minmax(0, 1fr)',
    },
  },
  license: {whiteSpace: 'pre-wrap', overflowWrap: 'anywhere'},
  cell: {width: '100%', height: 60, paddingInline: 0, justifyContent: 'center'},
});

// ----------------------------------------------------------------- settings

function useSettings(view: View, size: number): Settings {
  const {style, fillFrom, duotone, isPixel, grid, weight} = view;
  const {isThickenedWhenSmall, sharpness, squareEnds, keepsBox} = view;
  // One object per set of values, so an icon that does not change is not rebuilt.
  return useMemo(
    () => ({
      style,
      fillFrom,
      duotone,
      isPixel,
      grid,
      size,
      isThickenedWhenSmall,
      weight,
      sharpness: sharpness / 100,
      squareEnds: squareEnds / 100,
      keepsBox,
    }),
    [
      style,
      fillFrom,
      duotone,
      isPixel,
      grid,
      size,
      isThickenedWhenSmall,
      weight,
      sharpness,
      squareEnds,
      keepsBox,
    ],
  );
}

// -------------------------------------------------------------------- text

function countLabel(count: number, word: string): string {
  return count ? `${count} ${word}${count > 1 ? 's' : ''}` : '';
}

/** One line about what happens to the chosen icon. */
function describe(
  library: IconLibrary,
  libraryId: ShownLibraryId,
  icon: string,
  view: View,
  settings: Settings,
): string {
  const {base} = buildIcon(library, icon, settings);
  const limit = sharpestSetting(library, icon, base);
  if (Math.max(settings.sharpness, settings.squareEnds) > limit) {
    return `Corners stop at ${Math.round(limit * 100)}% sharper, to keep every part`;
  }
  if (view.style === 'filled') {
    const match = library.shapes.fills[icon];
    if (!match) {
      return 'No drawn filled version';
    }
    const source = base === 'filled' ? 'Drawn fill' : 'Filled by morph';
    return match.overlap === undefined
      ? source
      : `${source}, morph match ${Math.round(match.overlap * 100)}%`;
  }
  if (view.hasCentrelines) {
    const {d, nodes} = centrelines(library, icon);
    if (!d && !nodes.length) {
      return 'No strokes found';
    }
    const count = (test: (degree: number) => boolean): number =>
      nodes.filter(node => test(node.degree)).length;
    const parts = [
      countLabel(
        count(d => d === 1),
        'end',
      ),
      countLabel(
        count(d => d === 2),
        'bend',
      ),
      countLabel(
        count(d => d > 2),
        'junction',
      ),
      countLabel(
        count(d => d === 0),
        'dot',
      ),
    ];
    return parts.filter(Boolean).join(', ') || 'Closed loop, no ends';
  }
  const scale = boxScale(library, icon, settings);
  if (scale < 0.9995) {
    return `Scaled to ${(scale * 100).toFixed(1)}% to keep its size`;
  }
  return view.isPixel
    ? `${view.grid} × ${view.grid} cells`
    : `${LIBRARY_LABEL[libraryId]} icon on a 24 unit grid`;
}

function svgText(
  library: IconLibrary,
  icon: string,
  settings: Settings,
): string {
  const {ink, accent, wash} = buildIcon(library, icon, settings);
  const path = (d: string, extra: string): string =>
    d && `<path fill="currentColor"${extra} fill-rule="evenodd" d="${d}"/>`;
  const {size, isPixel} = settings;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24"${isPixel ? ' shape-rendering="crispEdges"' : ''}>`,
    path(wash, ' opacity=".3"'),
    path(ink, ''),
    path(accent, ' opacity=".5"'),
    '</svg>',
  ].join('');
}

// ----------------------------------------------------------------- samples

function Samples({
  renderIcon,
}: {
  renderIcon: (lucideName: string) => ReactNode;
}) {
  const [person, setPerson] = useState('');
  return (
    <VStack gap={3}>
      <Heading level={2}>{`In Astryx components, at ${SAMPLE_SIZE}px`}</Heading>
      <Card>
        <Grid columns={{minWidth: 260, repeat: 'fit'}} gap={4} align="end">
          <HStack gap={2} wrap="wrap">
            <Button label="Send" variant="primary" icon={renderIcon('mail')} />
            <Button label="New folder" icon={renderIcon('folder-plus')} />
            <Button
              label="Favourite"
              variant="ghost"
              icon={renderIcon('heart')}
            />
          </HStack>
          <TextInput
            label="Find a person"
            placeholder="Name or email"
            startIcon={renderIcon('search')}
            value={person}
            onChange={setPerson}
            width="100%"
          />
        </Grid>
      </Card>
    </VStack>
  );
}

function IconCellContent({
  library,
  name,
  settings,
  isChosen,
  onChoose,
}: {
  library: IconLibrary;
  name: string;
  settings: Settings;
  isChosen: boolean;
  onChoose: (name: string) => void;
}) {
  return (
    <ToggleButton
      label={name}
      isIconOnly
      size="lg"
      isPressed={isChosen}
      onPressedChange={() => onChoose(name)}
      xstyle={styles.cell}
      icon={
        <IconDrawing
          library={library}
          name={name}
          settings={settings}
          size={settings.size}
        />
      }
    />
  );
}

/** A library that grows keeps its model, so the icons that it has are not drawn again. */
const IconCell = memo(
  IconCellContent,
  (a, b) =>
    a.library.model === b.library.model &&
    a.name === b.name &&
    a.settings === b.settings &&
    a.isChosen === b.isChosen &&
    a.onChoose === b.onChoose,
);

function CopyButton({getText}: {getText: () => string}) {
  const [label, setLabel] = useState('Copy SVG');
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(getText());
      setLabel('Copied');
    } catch {
      setLabel('Copy blocked');
    }
    setTimeout(() => setLabel('Copy SVG'), 1500);
  };
  return <Button label={label} variant="primary" onClick={copy} />;
}

// -------------------------------------------------------------------- body

export function Playground({
  libraryId,
  library,
  license,
  hasUploaded,
  uploadPanel,
  onLibraryChange,
}: {
  libraryId: ShownLibraryId;
  library: IconLibrary;
  /** The licence text of the icons. */
  license: string;
  hasUploaded: boolean;
  uploadPanel: ReactNode;
  onLibraryChange: (id: ShownLibraryId) => void;
}) {
  const [view, setView] = useState(DEFAULT_VIEW);
  // The chosen icon, under the name that its library gives it.
  const [chosen, setChosen] = useState<{
    name: string;
    from: ShownLibraryId;
  }>({name: FALLBACK_ICON, from: libraryId});
  const nameHere = (name: string, from: ShownLibraryId): string =>
    sameIcon(name, from, libraryId, library.names);
  const icon = nameHere(chosen.name, chosen.from);
  const hasDrawnDuotone = library.names.some(name =>
    hasStyle(library, name, 'duotone'),
  );
  // The library's own choice of areas, where the library makes one.
  const shown: View =
    view.duotone === 'drawn' && !hasDrawnDuotone
      ? {...view, duotone: 'body'}
      : view;
  const settings = useSettings(shown, shown.size);
  const sampleSettings = useSettings(shown, SAMPLE_SIZE);
  // The large icon follows a slider at once. The many small ones catch up.
  const gridSettings = useDeferredValue(settings);
  const laterSamples = useDeferredValue(sampleSettings);
  const change = (part: Partial<View>) =>
    setView(current => ({...current, ...part}));
  const choose = useCallback(
    (name: string) => setChosen({name, from: libraryId}),
    [libraryId],
  );

  const sizeText = `Actual size, ${view.size}px`;
  const title = 'TopoIcon playground';
  return (
    <VStack>
      <VStack as="header" xstyle={styles.stage}>
        <HStack
          align="center"
          paddingBlock={3}
          xstyle={[styles.inner, styles.stageRow]}>
          <LargeDrawing
            library={library}
            name={icon}
            settings={settings}
            hasOriginal={view.hasOriginal}
            hasCentrelines={view.hasCentrelines}
          />
          <VStack gap={2} xstyle={styles.stageText}>
            <Heading level={1} xstyle={styles.title}>
              {title}
            </Heading>
            <HStack gap={3} align="center">
              <Center width={56} height={56} xstyle={styles.actualSize}>
                <IconDrawing
                  library={library}
                  name={icon}
                  settings={settings}
                  size={view.size}
                />
              </Center>
              <VStack gap={0.5}>
                <Text type="large" weight="semibold">
                  {icon}
                </Text>
                <Text type="supporting" color="secondary">
                  {sizeText}
                </Text>
              </VStack>
            </HStack>
            <Text type="supporting" color="secondary">
              {describe(library, libraryId, icon, shown, settings)}
            </Text>
            <HStack gap={2} wrap="wrap">
              <CopyButton getText={() => svgText(library, icon, settings)} />
              <Button label="Reset" onClick={() => setView(DEFAULT_VIEW)} />
            </HStack>
          </VStack>
        </HStack>
      </VStack>
      <VStack xstyle={styles.inner} paddingBlockEnd={10}>
        <HStack
          gap={2}
          paddingBlock={4}
          xstyle={styles.presets}
          role="group"
          aria-label="Presets">
          {Object.entries(PRESETS).map(([label, preset]) => (
            <Button
              key={label}
              label={label}
              xstyle={styles.preset}
              onClick={() =>
                setView(current => ({
                  ...DEFAULT_VIEW,
                  size: current.size,
                  hasCentrelines: current.hasCentrelines,
                  hasOriginal: current.hasOriginal,
                  ...preset,
                }))
              }
            />
          ))}
        </HStack>
        <VStack xstyle={styles.body}>
          <Controls
            hasDrawnDuotone={hasDrawnDuotone}
            libraryId={libraryId}
            hasUploaded={hasUploaded}
            uploadPanel={uploadPanel}
            drawnWidth={strokeWidthOf(library, icon)}
            view={shown}
            onChange={change}
            onLibraryChange={onLibraryChange}
          />
          <VStack gap={6}>
            <Samples
              renderIcon={lucideName => (
                <IconDrawing
                  library={library}
                  name={nameHere(lucideName, 'lucide')}
                  settings={laterSamples}
                  size={SAMPLE_SIZE}
                />
              )}
            />
            <VStack gap={3}>
              <Heading level={2}>
                {`${library.names.length} icons at ${view.size}px`}
              </Heading>
              <Grid columns={{minWidth: 60}} gap={1}>
                {library.names.map(name => (
                  <IconCell
                    key={name}
                    library={library}
                    name={name}
                    settings={gridSettings}
                    isChosen={name === icon}
                    onChoose={choose}
                  />
                ))}
              </Grid>
            </VStack>
            <Text type="supporting" color="secondary" as="p" display="block">
              Every axis runs the TopoIcon code in Astryx Lab, except the choice
              of areas for the second colour, which this page makes. At extreme
              weights a few badge icons, such as user-plus, can close a gap.
            </Text>
            <Collapsible
              trigger={`Licence of the ${LIBRARY_LABEL[libraryId]} icons`}
              defaultIsOpen={false}>
              <Text type="supporting" display="block" xstyle={styles.license}>
                {license}
              </Text>
            </Collapsible>
          </VStack>
        </VStack>
      </VStack>
    </VStack>
  );
}
