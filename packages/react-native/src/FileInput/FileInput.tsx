// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * FileInput — a field for files, picked with the platform's own pickers (core FileInput).
 * @input label, value (file records) + onChange(files), accept, isMultiple, maxSize, maxFiles, maxDuration, onPickFailure, mode, placeholder,
 *   description, isLabelHidden, labelTooltip, isOptional/isRequired, isLoading, isDisabled + disabledMessage, status,
 *   statusVariant; id/isHidden on the trigger
 * @output the field column: label block, the trigger (input box or dashed dropzone) with the upload glyph and the
 *   action's words (a spinner while picked items are still being copied), the chosen files as a list (thumbnail or kind glyph, name, size and kind, remove), the status (the
 *   caller's, else the last pick's rejections, else the first rule the value breaks)
 * @position forms that take attachments
 * RN/system control: the platform's file picker (`useFilePicker` over the platform package's AstryxFilePicker: iOS
 *   PHPickerViewController, UIImagePickerController and UIDocumentPickerViewController; Android's Photo Picker and
 *   ACTION_OPEN_DOCUMENT; the picker presents over this surface). When the app links the photos capability the photo
 *   source is the Astryx photo grid instead (a sheet over AstryxPhotoLibrary and PhotoThumbnail: access
 *   asked on first open, selection order, preselection of the field's grid items, limited / off / restricted notices,
 *   export on confirm with progress and Cancel); without it, the system photo picker, which needs no permission. One
 *   applicable source opens at once; several open a
 *   source menu: iOS the system UIMenu pulled down from the trigger (SystemMenu host, as Safari's file input), else
 *   AlertDialog actions list (the system action sheet through its host, Material's modal bottom sheet on Android). Without the picker
 *   (Jest, the web, no platform package, the platform off) the trigger is announced unavailable and says so under it;
 *   files an app passes in still list.
 * Rules: core's — a picked file `accept` does not match or larger than `maxSize` is rejected and named in one error
 *   status; a multiple field adds picks to what it holds up to `maxFiles`; a single field's pick replaces its file.
 * Accessibility: the trigger is one element, role button, named label + required + error, valued by the chosen names;
 *   a pick and a removal are announced; removing a file moves focus to the trigger.
 * Composition: B07 FieldShell + LabelBlock + the field control box table; B04 Tooltip; B03 IconButton per row.
 */
import React from 'react';
import {Image, Text as RNText, View} from 'react-native';
import {AstryxFiles} from '../../platform/src/storage/files';
import type {
  PhotoAccess,
  PhotoAsset,
  PhotoMediaType,
  PhotoThumbnailProps,
} from '../../platform/src/index';
import type {HostInstance} from 'react-native';
import {AlertDialog} from '../AlertDialog/AlertDialog';
import type {RNBaseProps} from '../contract/base';
import type {DescribedMenu} from '../DropdownMenu/internal/describeMenu';
import {useSystemMenuBinding} from '../DropdownMenu/internal/systemMenuBinding';
import {
  FIELD_ICON_SLOT,
  FIELD_STATUS_ICONS,
  useFieldStyles,
} from '../Field/Field.styles';
import {fieldAccessibility} from '../Field/internal/fieldA11y';
import {FieldShell} from '../Field/internal/FieldShell';
import {
  formatCountMessage,
  formatMessage,
  useStrings,
  type Strings,
} from '../i18n/strings';
import {Icon} from '../Icon/Icon';
import {IconButton} from '../IconButton/IconButton';
import {
  announcePolite,
  composeLabel,
  setAccessibilityFocus,
  useTargetAudit,
} from '../internal/a11y';
import {baseTargetProps} from '../internal/base';
import {useControlledWarning} from '../internal/controlled';
import {useFormOptionality} from '../internal/formLayout';
import {useFormInteraction} from '../internal/interaction';
import {SlotSizeContext} from '../internal/size';
import {SurroundingText} from '../internal/surroundingText';
import {useTooltipTrigger} from '../internal/tooltip';
import {usePlatformEnabled} from '../platform/capabilities/context';
import {optionalCapability} from '../platform/capabilities/optional';
import {useFilePicker} from '../platform/capabilities/useFilePicker';
import type {FilePickerSource} from '../platform/capabilities/types';
import {useHitSlop} from '../platform/hitTarget';
import {Pressable} from '../platform/Pressable';
import {usePressFeedback} from '../platform/usePressFeedback';
import {ProgressBar} from '../ProgressBar/ProgressBar';
import {Button} from '../Button/Button';
import {Spinner} from '../Spinner/Spinner';
import {useAstryx} from '../theme/useAstryx';
import {textRamp} from '../theme/typography';
import {Tooltip} from '../Tooltip/Tooltip';
import type {
  FileInputCoreProps,
  FileInputFile,
  FileInputPickFailure,
} from './FileInput.contract';
import {
  FILE_INPUT_ICON,
  FILE_INPUT_ICON_SLOT,
  FILE_KIND_ICONS,
  FILE_REMOVE_ICON,
  FILE_SOURCE_ICONS,
  useFileInputStyles,
  usePhotoGridStyles,
} from './FileInput.styles';
import {PhotoGrid, type PhotoGridForm} from './internal/PhotoGrid';
import {
  accessStep,
  durationBound,
  exportFormat,
  formatDuration,
  isTooLong,
  itemsToWrite,
  photoSourceForm,
  preselection,
  readableName,
  recordFromExport,
  selectionLimit,
  valueAfterGridPick,
} from './internal/photoGridModel';
import {planAccept, sourceLabel, sourcesFor} from './internal/accept';
import {
  applyPick,
  fileKind,
  fileVisual,
  firstViolation,
  formatBytes,
  toFileInputFile,
} from './internal/validate';
import {useInspectable} from '../platform/inspect/InspectProvider';
import {withInspectRef} from '../platform/inspect/registry';
import {screenReaderElementProps} from '../internal/screenReaderElement';

export type FileInputProps = FileInputCoreProps & RNBaseProps;

const DECORATIVE = {
  accessibilityElementsHidden: true,
  importantForAccessibility: 'no-hide-descendants',
} as const;

export function FileInput(props: FileInputProps): React.JSX.Element {
  const {
    label,
    value,
    onChange,
    accept,
    isMultiple = false,
    maxSize,
    maxFiles,
    isLabelHidden = false,
    description,
    isOptional = false,
    isRequired = false,
    isDisabled = false,
    disabledMessage,
    isLoading: isLoadingProp = false,
    placeholder,
    mode = 'input',
    status: statusProp,
    statusVariant: statusVariantProp = 'attached',
    labelTooltip,
    maxDuration,
    onPickFailure,
    ...base
  } = props;
  useInspectable('FileInput', base);
  const s = useFileInputStyles();
  const grid_ = usePhotoGridStyles();
  const field = useFieldStyles();
  const a = useAstryx();
  const strings = useStrings();
  const form = useFormInteraction();
  const picker = useFilePicker();
  const isPlatformEnabled = usePlatformEnabled();
  // The photo grid needs the app's photos capability (its photo library and thumbnail view); else the system picker.
  const photos = React.useMemo(
    () => (isPlatformEnabled ? optionalCapability('photos') : null),
    [isPlatformEnabled],
  );
  const photoForm = photoSourceForm(photos);
  const bound = durationBound(maxDuration);
  const [grid, setGrid] = React.useState<{
    form: PhotoGridForm;
    access: PhotoAccess;
    selection: readonly string[];
  } | null>(null);
  // A grid pick being written (an iCloud original downloading, a video re-encoding): its progress and its Cancel.
  const [writing, setWriting] = React.useState<{
    fraction: number;
    abort: () => void;
  } | null>(null);
  // The picker has closed and the chosen items are still being copied (a long iOS video): busy until the pick settles.
  const [isCopying, setCopying] = React.useState(false);
  const isLoading = isLoadingProp || isCopying || writing !== null;
  useControlledWarning('FileInput', {
    value,
    onChange,
    valueName: 'value',
    onChangeName: 'onChange',
  });
  const ref = React.useRef<HostInstance>(null);
  const hitSlop = useHitSlop(ref);
  useTargetAudit(ref, {
    component: 'FileInput',
    part: 'trigger',
    ...(hitSlop ? {hitSlop} : null),
  });
  const feedback = usePressFeedback(a.tokens.radius.element);

  const plan = React.useMemo(() => planAccept(accept), [accept]);
  const sources = sourcesFor(picker.sources, plan);
  const canPick = picker.isAvailable && sources.length > 0;
  const isBlocked = isDisabled || isLoading || !canPick;
  // Long press: the disabled reason when disabled; without a picker, why nothing opens.
  const trigger = useTooltipTrigger(
    isDisabled
      ? disabledMessage
      : !canPick
        ? strings.filePickerUnavailable
        : undefined,
    ref,
  );

  const [pickError, setPickError] = React.useState<string | undefined>(
    undefined,
  );
  const [isMenuOpen, setMenuOpen] = React.useState(false);
  const picking = React.useRef(false);
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const latest = React.useRef({value, onChange, onPickFailure});
  latest.current = {value, onChange, onPickFailure};
  const reportFailure = (failure: FileInputPickFailure) =>
    latest.current.onPickFailure?.(failure);
  const rules = {accept, maxSize, maxFiles, isMultiple};

  const pick = (source: FilePickerSource) => {
    if (source === 'photos' && photoForm === 'grid' && photos !== null) {
      openGrid();
      return;
    }
    pickSystem(source);
  };

  const mediaTypes: PhotoMediaType[] =
    plan.media === 'images'
      ? ['image']
      : plan.media === 'videos'
        ? ['video']
        : ['image', 'video'];
  /** Opening the photo source asks for access only now (first use), then shows the grid or why it cannot. */
  const openGrid = () => {
    if (picking.current || photos === null) {
      return;
    }
    picking.current = true;
    const library = photos.AstryxPhotoLibrary;
    void (async () => {
      let state = await library.getAccess();
      if (state.ok && accessStep(state.access) === 'ask') {
        state = await library.requestAccess();
      }
      picking.current = false;
      if (!mounted.current) {
        return;
      }
      if (!state.ok) {
        // The library cannot answer (torn down, an error): the system picker still picks.
        pickSystem('photos');
        return;
      }
      const step = accessStep(state.access);
      if (step === 'ask') {
        return;
      }
      const sheet: PhotoGridForm = step === 'grid' ? 'grid' : step;
      if (sheet !== 'grid') {
        reportFailure({
          source: 'photos',
          reason: sheet === 'off' ? 'denied' : 'restricted',
        });
      }
      setGrid({
        form: sheet,
        access: state.access,
        selection: preselection(latest.current.value),
      });
    })();
  };

  /** The grid's confirm: write the new items (progress, Cancel keeps nothing), then core's rules, then onChange. */
  const confirmGrid = (
    selection: readonly string[],
    assets: ReadonlyMap<string, PhotoAsset>,
  ) => {
    setGrid(null);
    if (photos === null) {
      return;
    }
    const current = latest.current.value;
    const toWrite = itemsToWrite(current, selection);
    const finish = (
      written: ReadonlyMap<string, FileInputFile>,
      errors: string[],
    ) => {
      // Core's rules on the new records: a type `accept` refuses or a size over maxSize is named and left out.
      const fresh = [...written.values()];
      const outcome = applyPick(
        [],
        fresh,
        {accept, maxSize, isMultiple: true},
        strings,
      );
      const accepted = new Map(
        outcome.added
          .filter(file => file.assetId !== undefined)
          .map(file => [file.assetId as string, file]),
      );
      const next = valueAfterGridPick(
        latest.current.value,
        selection,
        accepted,
        isMultiple,
      );
      const error =
        composeLabel(strings, [...errors, outcome.error]) || undefined;
      form.markInteracted();
      setPickError(error);
      const before = latest.current.value;
      if (
        next.length !== before.length ||
        next.some((file, index) => before[index] !== file)
      ) {
        latest.current.onChange(next);
        if (error === undefined && outcome.added.length > 0) {
          const [first] = outcome.added;
          announcePolite(
            outcome.added.length === 1 && first
              ? formatMessage(strings.fileAdded, {name: first.name})
              : formatCountMessage(
                  strings,
                  strings.filesAdded,
                  outcome.added.length,
                ),
          );
        }
      }
    };
    if (toWrite.length === 0) {
      finish(new Map(), []);
      return;
    }
    let aborted = false;
    const listeners = new Set<() => void>();
    const signal = {
      get aborted() {
        return aborted;
      },
      addEventListener: (_: 'abort', listener: () => void) =>
        void listeners.add(listener),
      removeEventListener: (_: 'abort', listener: () => void) =>
        void listeners.delete(listener),
    };
    setWriting({
      fraction: 0,
      abort: () => {
        aborted = true;
        listeners.forEach(listener => listener());
      },
    });
    void photos.AstryxPhotoLibrary.exportAssets(toWrite, {
      format: exportFormat(accept),
      signal,
      onProgress: event =>
        mounted.current &&
        setWriting(w =>
          w === null
            ? w
            : {
                ...w,
                fraction:
                  (event.index + event.fraction) / Math.max(1, event.count),
              },
        ),
    }).then(async result => {
      if (!mounted.current) {
        return;
      }
      const files = result.files ?? [];
      // The person's own file names (a binary without asset-info keeps the kind-and-date names).
      const stored = new Map<string, string>();
      if (result.ok || result.reason !== 'cancelled') {
        const infos = await Promise.all(
          files.map(file => photos.AstryxPhotoLibrary.getAssetInfo(file.id)),
        );
        infos.forEach((info, index) => {
          const file = files[index];
          if (info.ok && file !== undefined) {
            stored.set(file.id, info.name);
          }
        });
      }
      if (!mounted.current) {
        return;
      }
      setWriting(null);
      if (!result.ok && result.reason === 'cancelled') {
        // Cancel keeps nothing from this pick: the files already written are removed.
        for (const file of files) {
          void AstryxFiles.remove(file.name);
        }
        return;
      }
      const written = new Map<string, FileInputFile>();
      for (const file of files) {
        const asset = assets.get(file.id);
        if (asset) {
          written.set(
            file.id,
            recordFromExport(strings, asset, file, stored.get(file.id)),
          );
        }
      }
      const errors: string[] = [];
      for (const failure of result.failures ?? []) {
        const asset = assets.get(failure.id);
        const name = asset
          ? asset.mediaType === 'video'
            ? strings.videoKind
            : strings.photoKind
          : failure.id;
        const reason =
          failure.reason === 'download-failed' ? 'download-failed' : 'error';
        reportFailure({source: 'photos', reason});
        errors.push(
          formatMessage(
            reason === 'download-failed'
              ? strings.photoNotDownloaded
              : strings.filePickerFailed,
            {name},
          ),
        );
      }
      if (!result.ok && files.length === 0 && errors.length === 0) {
        reportFailure({
          source: 'photos',
          reason: result.reason === 'denied' ? 'denied' : 'error',
        });
        errors.push(strings.filePickerFailed);
      }
      finish(written, errors);
    });
  };

  const pickSystem = (source: FilePickerSource) => {
    if (picking.current) {
      return;
    }
    const held = latest.current.value.length;
    const room =
      isMultiple && maxFiles !== undefined
        ? Math.max(0, maxFiles - held)
        : undefined;
    if (room === 0) {
      setPickError(
        formatCountMessage(strings, strings.tooManyFiles, maxFiles ?? 0),
      );
      return;
    }
    picking.current = true;
    const request = {
      source,
      isMultiple,
      limit: isMultiple ? (room ?? 0) : 1,
      media: plan.media ?? 'all',
      ...(accept !== undefined ? {accept} : null),
    } as const;
    picker
      .pick(request, {onLoading: () => mounted.current && setCopying(true)})
      .then(result => {
        picking.current = false;
        if (!mounted.current) {
          return;
        }
        setCopying(false);
        if (result.ok) {
          // A video longer than maxDuration (the system picker has no duration filter) is named and left out.
          const tooLong: string[] = [];
          const records = result.files
            .map(file => readableName(strings, source, toFileInputFile(file)))
            .filter(file => {
              if (!isTooLong(file.duration, bound) || bound === undefined) {
                return true;
              }
              tooLong.push(
                formatMessage(strings.fileTooLong, {
                  name: file.name,
                  duration: formatDuration(bound),
                }),
              );
              return false;
            });
          const picked = applyPick(
            latest.current.value,
            records,
            rules,
            strings,
          );
          const outcome =
            tooLong.length > 0
              ? {
                  ...picked,
                  error: composeLabel(strings, [...tooLong, picked.error]),
                }
              : picked;
          form.markInteracted();
          setPickError(outcome.error);
          if (outcome.added.length > 0) {
            latest.current.onChange(outcome.value);
            // A rejection is announced by the error status FieldShell mounts; only a clean pick is announced here.
            if (outcome.error === undefined) {
              const [first] = outcome.added;
              announcePolite(
                outcome.added.length === 1 && first
                  ? formatMessage(strings.fileAdded, {name: first.name})
                  : formatCountMessage(
                      strings,
                      strings.filesAdded,
                      outcome.added.length,
                    ),
              );
            }
          }
        } else if (result.reason !== 'cancelled' && result.reason !== 'busy') {
          reportFailure({
            source,
            reason:
              result.reason === 'permission-denied'
                ? 'denied'
                : result.reason === 'restricted' ||
                    result.reason === 'unsupported-source' ||
                    result.reason === 'no-window'
                  ? result.reason
                  : 'error',
          });
          setPickError(
            result.reason === 'permission-denied' ||
              result.reason === 'restricted'
              ? strings.cameraAccessDenied
              : strings.filePickerFailed,
          );
        }
      });
  };

  // Several sources: a menu. iOS draws it as the system UIMenu pulled down from the trigger when a host is provided.
  const hasMenu = sources.length > 1;
  const described: DescribedMenu | null = hasMenu
    ? {
        description: {
          title: label,
          children: sources.map(source => ({
            type: 'action' as const,
            id: source,
            title: sourceLabel(strings, source),
            icon: FILE_SOURCE_ICONS[source],
          })),
        },
        handlers: new Map<string, () => void>(
          sources.map(source => [source, () => pick(source)]),
        ),
        hasCheckable: false,
      }
    : null;
  const system = useSystemMenuBinding({
    described,
    trigger: 'tap',
    isDisabled: isBlocked || base.isHidden === true,
    wanted: isMenuOpen,
    setOpen: setMenuOpen,
  });
  const activate = () => {
    if (isBlocked) {
      return;
    }
    const [only] = sources;
    if (!hasMenu && only !== undefined) {
      pick(only);
    } else {
      setMenuOpen(true);
    }
  };

  const violation = firstViolation(value, rules, strings);
  const derivedError = pickError ?? violation;
  const status =
    statusProp ??
    (derivedError !== undefined
      ? {type: 'error' as const, message: derivedError}
      : undefined);
  // A dropzone has no attached placement (core resolves it to detached from its next minor release; done here now).
  const statusVariant =
    mode === 'dropzone' && statusVariantProp === 'attached'
      ? 'detached'
      : statusVariantProp;
  const optionality = useFormOptionality(isRequired, isOptional);
  const a11y = fieldAccessibility(strings, {
    label,
    isRequired: optionality.isRequired,
    status,
    description,
    disabledMessage,
    isDisabled,
  });
  const shown = isMultiple ? value : value.slice(0, 1);
  const names = composeLabel(
    strings,
    shown.map(file => file.name),
  );
  const empty =
    placeholder ?? (isMultiple ? strings.chooseFiles : strings.chooseFile);
  // With a picker the trigger names its action and the list holds the files; without one it shows the names (core).
  const words =
    shown.length === 0
      ? empty
      : canPick
        ? isMultiple
          ? strings.addMoreFiles
          : strings.replaceFile
        : names;
  const hint = composeLabel(strings, [
    a11y.accessibilityHint,
    !canPick && strings.filePickerUnavailable,
  ]);
  const remove = (file: FileInputFile) => {
    form.markInteracted();
    setPickError(undefined);
    latest.current.onChange(
      latest.current.value.filter(entry => entry !== file),
    );
    announcePolite(formatMessage(strings.fileRemoved, {name: file.name}));
    setAccessibilityFocus(ref.current);
  };
  const hidden = base.isHidden !== undefined ? {isHidden: base.isHidden} : null;
  const baseProps = baseTargetProps(base);
  const isDropzone = mode === 'dropzone';
  const ink = isBlocked && !isLoading ? s.disabledWords.color : s.icon.color;

  const statusIcon = status ? (
    <SurroundingText color={field.statusIcon[status.type].color}>
      <Icon icon={FIELD_STATUS_ICONS[status.type]} />
    </SurroundingText>
  ) : null;

  const control = (
    <Pressable
      {...baseProps}
      ref={withInspectRef(baseProps, ref)}
      hitSlop={hitSlop}
      onPress={activate}
      onLongPress={trigger.onLongPress}
      onPressOut={trigger.onPressOut}
      {...(!isBlocked && feedback.androidRipple
        ? {android_ripple: feedback.androidRipple}
        : null)}
      accessible
      accessibilityRole="button"
      accessibilityLabel={a11y.accessibilityLabel}
      accessibilityHint={hint}
      accessibilityValue={{text: names}}
      accessibilityState={{
        disabled: isBlocked,
        busy: isLoading,
        ...(hasMenu ? {expanded: isMenuOpen} : null),
      }}
      style={[
        field.box,
        field.boxSize.md,
        isDropzone && s.dropzone,
        isDisabled && field.boxDisabled,
        !isDisabled && status !== undefined && field.boxStatus[status.type],
        baseProps.style,
      ]}>
      {state => (
        <>
          <SlotSizeContext.Provider value={FILE_INPUT_ICON_SLOT[mode]}>
            <View {...DECORATIVE}>
              <SurroundingText color={ink}>
                <Icon icon={FILE_INPUT_ICON} />
              </SurroundingText>
            </View>
          </SlotSizeContext.Provider>
          <RNText
            {...DECORATIVE}
            style={[
              s.placeholder,
              !isDropzone && s.wordsInput,
              shown.length > 0 && s.chosen,
              isBlocked && !isLoading && s.disabledWords,
            ]}
            numberOfLines={isDropzone ? 2 : 1}
            ellipsizeMode="tail"
            {...textRamp('body')}>
            {words}
          </RNText>
          <SlotSizeContext.Provider value={FIELD_ICON_SLOT}>
            {isLoading ? (
              <View {...DECORATIVE}>
                <Spinner size="sm" shade="subtle" />
              </View>
            ) : null}
            {statusIcon !== null && status !== undefined ? (
              statusVariant === 'tooltip' && status.message ? (
                <Tooltip content={status.message} touchTrigger="always">
                  <View style={field.statusTarget}>{statusIcon}</View>
                </Tooltip>
              ) : (
                <View {...DECORATIVE}>{statusIcon}</View>
              )
            ) : null}
          </SlotSizeContext.Provider>
          {isBlocked ? null : feedback.overlay(state)}
        </>
      )}
    </Pressable>
  );

  return (
    <FieldShell
      label={label}
      isLabelHidden={isLabelHidden}
      isDisabled={isDisabled}
      isOptional={isOptional}
      isRequired={isRequired}
      labelTooltip={labelTooltip}
      description={description}
      exposure="control"
      status={status}
      statusVariant={statusVariant}
      overlapSize={null}
      rootProps={baseTargetProps({...hidden})}>
      {system.wrap(control, {
        testID: base.id !== undefined ? `${base.id}-system-menu` : undefined,
      })}
      {canPick ? null : (
        <RNText {...DECORATIVE} style={s.note} {...textRamp('supporting')}>
          {strings.filePickerUnavailable}
        </RNText>
      )}
      {writing !== null ? (
        <View
          style={grid_.progress}
          {...(base.id !== undefined ? {testID: `${base.id}-writing`} : null)}>
          <View style={grid_.progressBar}>
            <ProgressBar
              label={strings.photosAdding}
              isLabelHidden
              value={Math.round(writing.fraction * 100)}
              max={100}
            />
          </View>
          <Button
            label={strings.cancel}
            variant="ghost"
            size="sm"
            onClick={writing.abort}
          />
        </View>
      ) : null}
      {shown.length > 0 ? (
        <View
          style={s.files}
          {...(base.id !== undefined ? {testID: `${base.id}-files`} : null)}>
          {shown.map((file, index) => (
            <FileRow
              key={`${file.uri ?? file.name}-${index}`}
              file={file}
              isFirst={index === 0}
              isDisabled={isDisabled}
              strings={strings}
              onRemove={() => remove(file)}
              Thumbnail={
                photoForm === 'grid' ? photos?.PhotoThumbnail : undefined
              }
            />
          ))}
        </View>
      ) : null}
      {photos !== null && photoForm === 'grid' ? (
        <PhotoGrid
          isOpen={grid !== null}
          form={grid?.form ?? 'grid'}
          access={grid?.access ?? 'full'}
          photos={photos}
          label={label}
          mediaTypes={mediaTypes}
          isMultiple={isMultiple}
          limit={selectionLimit(value, isMultiple, maxFiles)}
          maxDuration={bound}
          initialSelection={grid?.selection ?? []}
          onConfirm={confirmGrid}
          onCancel={() => setGrid(null)}
          onSystemPicker={() => {
            setGrid(null);
            pickSystem('photos');
          }}
          id={base.id}
        />
      ) : null}
      {hasMenu ? (
        <AlertDialog
          isOpen={isMenuOpen && !system.isSystem}
          onOpenChange={setMenuOpen}
          actions={sources.map(source => ({
            label: sourceLabel(strings, source),
            onClick: () => pick(source),
          }))}
          {...(base.id !== undefined ? {id: `${base.id}-sources`} : null)}
        />
      ) : null}
    </FieldShell>
  );
}

interface FileRowProps {
  /** The photos capability's thumbnail view, when the app links it: a grid item's row draws its asset natively. */
  readonly Thumbnail?: React.ComponentType<PhotoThumbnailProps> | undefined;
  readonly file: FileInputFile;
  readonly isFirst: boolean;
  readonly isDisabled: boolean;
  readonly strings: Strings;
  readonly onRemove: () => void;
}

/** One chosen file: the image itself (or a kind glyph), its name, size and kind, and Remove. */
function FileRow({
  file,
  isFirst,
  isDisabled,
  strings,
  onRemove,
  Thumbnail,
}: FileRowProps): React.JSX.Element {
  const s = useFileInputStyles();
  const visual = fileVisual(file);
  const size = formatBytes(file.size, strings);
  const kind = fileKind(file);
  const length =
    visual === 'video' && file.duration !== undefined && file.duration > 0
      ? formatDuration(file.duration)
      : undefined;
  const detail = [size, kind, length]
    .filter((part): part is string => part !== undefined)
    .join(' · ');
  return (
    <>
      {isFirst ? null : <View {...DECORATIVE} style={s.separator} />}
      <View style={s.fileRow}>
        <View {...DECORATIVE} style={s.thumb}>
          {Thumbnail !== undefined && file.assetId !== undefined ? (
            <Thumbnail assetId={file.assetId} style={s.thumbImage} />
          ) : visual === 'video' && file.posterUri !== undefined ? (
            <Image
              source={{uri: file.posterUri}}
              style={s.thumbImage}
              resizeMode="cover"
            />
          ) : visual === 'image' && file.uri !== undefined ? (
            <Image
              source={{uri: file.uri}}
              style={s.thumbImage}
              resizeMode="cover"
            />
          ) : (
            <SurroundingText
              color={isDisabled ? s.fileDisabled.color : s.glyph.color}>
              <Icon icon={FILE_KIND_ICONS[visual]} />
            </SurroundingText>
          )}
        </View>
        <View
          style={s.fileText}
          {...screenReaderElementProps()}
          accessibilityLabel={composeLabel(strings, [
            file.name,
            size,
            kind,
            length,
          ])}>
          <RNText
            style={[s.fileName, isDisabled && s.fileDisabled]}
            numberOfLines={1}
            ellipsizeMode="middle"
            {...textRamp('body')}>
            {file.name}
          </RNText>
          <RNText
            style={[s.fileSize, isDisabled && s.fileDisabled]}
            numberOfLines={1}
            {...textRamp('supporting')}>
            {detail}
          </RNText>
        </View>
        {isDisabled ? null : (
          <View style={s.removeSlot}>
            <IconButton
              label={composeLabel(strings, [strings.remove, file.name])}
              icon={FILE_REMOVE_ICON}
              variant="ghost"
              size="sm"
              onClick={onRemove}
            />
          </View>
        )}
      </View>
    </>
  );
}
