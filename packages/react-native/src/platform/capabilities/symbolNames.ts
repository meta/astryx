// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * Platform symbol names for Astryx's built-in icon names, the vocabulary every Symbols engine reads (the role of
 * upstream `NATIVE_ICON_DEFAULTS` in `@astryxdesign/native`, which this source-only package cannot depend on; the
 * names here were chosen against the SF Symbols and Material Symbols catalogs and are checked on the simulator, not
 * against upstream's table). `ios` is an SF Symbol name with the iOS version that introduced it; `android` a Material
 * Symbols name. `null` means no faithful platform glyph: Icon keeps the theme's mask for that name.
 */
import type {BuiltinIconName} from '../../icons/registry';

export interface PlatformSymbolName {
  readonly ios: {readonly name: string; readonly minIOS: number} | null;
  readonly android: string | null;
}

const sf = (name: string, minIOS = 13) => ({name, minIOS});

export const SYMBOL_NAMES: Readonly<
  Record<BuiltinIconName, PlatformSymbolName>
> = {
  close: {ios: sf('xmark'), android: 'close'},
  chevronDown: {ios: sf('chevron.down'), android: 'expand_more'},
  chevronLeft: {ios: sf('chevron.left'), android: 'chevron_left'},
  chevronRight: {ios: sf('chevron.right'), android: 'chevron_right'},
  chevronsLeft: {
    ios: sf('chevron.left.2'),
    android: 'keyboard_double_arrow_left',
  },
  chevronsRight: {
    ios: sf('chevron.right.2'),
    android: 'keyboard_double_arrow_right',
  },
  check: {ios: sf('checkmark'), android: 'check'},
  success: {ios: sf('checkmark.circle.fill'), android: 'check_circle'},
  error: {ios: sf('exclamationmark.circle.fill'), android: 'error'},
  warning: {ios: sf('exclamationmark.triangle.fill'), android: 'warning'},
  info: {ios: sf('info.circle.fill'), android: 'info'},
  calendar: {ios: sf('calendar'), android: 'calendar_today'},
  clock: {ios: sf('clock'), android: 'schedule'},
  externalLink: {ios: sf('arrow.up.right.square'), android: 'open_in_new'},
  menu: {ios: sf('line.3.horizontal', 15), android: 'menu'},
  moreHorizontal: {ios: sf('ellipsis'), android: 'more_horiz'},
  search: {ios: sf('magnifyingglass'), android: 'search'},
  upload: {ios: sf('square.and.arrow.up'), android: 'upload'},
  arrowUp: {ios: sf('arrow.up'), android: 'arrow_upward'},
  arrowDown: {ios: sf('arrow.down'), android: 'arrow_downward'},
  arrowsUpDown: {ios: sf('arrow.up.arrow.down'), android: 'swap_vert'},
  funnel: {ios: sf('line.3.horizontal.decrease', 15), android: 'filter_list'},
  eyeSlash: {ios: sf('eye.slash'), android: 'visibility_off'},
  viewColumns: {ios: sf('rectangle.split.3x1'), android: 'view_column'},
  copy: {ios: sf('doc.on.doc'), android: 'content_copy'},
  // No double check mark in SF Symbols: the mask stays (Material has done_all).
  checkDouble: {ios: null, android: 'done_all'},
  wrench: {ios: sf('wrench.adjustable', 16), android: 'build'},
  // The masks draw an outlined square: `stop`, not the solid `stop.fill` (M2: read as a missing symbol in a menu).
  stop: {ios: sf('stop'), android: 'stop'},
  microphone: {ios: sf('mic'), android: 'mic'},
  // SF Symbols has no six-dot grip (the system reorder control's three lines are `menu` here): the mask stays on iOS.
  drag: {ios: null, android: 'drag_indicator'},
  // LIBRARY ADDITION names (icons/generated/additionIconNames.ts; core defines none of them, so upstream's table has no
  // entry either). Chosen against the SF Symbols and Material Symbols catalogs like the rows above; not yet checked on a
  // simulator. Media glyphs use the filled forms the system media controls use.
  plus: {ios: sf('plus'), android: 'add'},
  compose: {ios: sf('square.and.pencil'), android: 'edit_square'},
  reply: {ios: sf('arrowshape.turn.up.left'), android: 'reply'},
  send: {ios: sf('paperplane'), android: 'send'},
  share: {ios: sf('square.and.arrow.up'), android: 'share'},
  trash: {ios: sf('trash'), android: 'delete'},
  archive: {ios: sf('archivebox'), android: 'archive'},
  pin: {ios: sf('pin'), android: 'push_pin'},
  bookmark: {ios: sf('bookmark'), android: 'bookmark'},
  heart: {ios: sf('heart'), android: 'favorite'},
  bell: {ios: sf('bell'), android: 'notifications'},
  // SF Symbols has no vertical ellipsis glyph (iOS uses the horizontal one): the mask stays.
  moreVertical: {ios: null, android: 'more_vert'},
  phone: {ios: sf('phone'), android: 'call'},
  video: {ios: sf('video'), android: 'videocam'},
  camera: {ios: sf('camera'), android: 'photo_camera'},
  photo: {ios: sf('photo'), android: 'image'},
  person: {ios: sf('person'), android: 'person'},
  home: {ios: sf('house'), android: 'home'},
  location: {ios: sf('location'), android: 'near_me'},
  directions: {
    ios: sf('arrow.triangle.turn.up.right.diamond', 14),
    android: 'directions',
  },
  layers: {ios: sf('square.3.layers.3d', 15), android: 'layers'},
  play: {ios: sf('play.fill'), android: 'play_arrow'},
  pause: {ios: sf('pause.fill'), android: 'pause'},
  next: {ios: sf('forward.end.fill'), android: 'skip_next'},
  previous: {ios: sf('backward.end.fill'), android: 'skip_previous'},
  shuffle: {ios: sf('shuffle'), android: 'shuffle'},
  repeat: {ios: sf('repeat'), android: 'repeat'},
  // Gap wave 3 (checked against macOS's system symbol catalog with `NSImage(systemSymbolName:)`; the Material names are
  // catalog names). A filled pair (`heartFill`, `bookmarkFill`) is the SF `.fill` symbol; Material Symbols draws fill as
  // its FILL axis on the same name, which this table cannot say, so the Android name repeats the outline's.
  comment: {ios: sf('bubble.right'), android: 'chat_bubble'},
  create: {ios: sf('plus.square'), android: 'add_box'},
  grid: {ios: sf('square.grid.3x3', 14), android: 'grid_on'},
  tag: {ios: sf('tag'), android: 'sell'},
  heartFill: {ios: sf('heart.fill'), android: 'favorite'},
  bookmarkFill: {ios: sf('bookmark.fill'), android: 'bookmark'},
  queue: {ios: sf('list.bullet'), android: 'queue_music'},
  lyrics: {ios: sf('quote.bubble', 14), android: 'lyrics'},
  audioOutput: {ios: sf('airplayaudio'), android: 'cast'},
  speaker: {ios: sf('speaker.wave.1.fill', 14), android: 'volume_down'},
  speakerWave: {ios: sf('speaker.wave.3.fill', 14), android: 'volume_up'},
  // Turn arrows name a physical direction: they never mirror in right-to-left.
  turnLeft: {ios: sf('arrow.turn.up.left'), android: 'turn_left'},
  turnRight: {ios: sf('arrow.turn.up.right'), android: 'turn_right'},
  walk: {ios: sf('figure.walk'), android: 'directions_walk'},
  car: {ios: sf('car'), android: 'directions_car'},
  transit: {ios: sf('tram'), android: 'directions_transit'},
  // Gap wave 4: feedback thumbs and their filled pairs (the Material name repeats for the filled pair, as above).
  thumbsUp: {ios: sf('hand.thumbsup'), android: 'thumb_up'},
  thumbsUpFill: {ios: sf('hand.thumbsup.fill'), android: 'thumb_up'},
  thumbsDown: {ios: sf('hand.thumbsdown'), android: 'thumb_down'},
  thumbsDownFill: {ios: sf('hand.thumbsdown.fill'), android: 'thumb_down'},
  // FileInput: a chosen document and the Choose File source.
  file: {ios: sf('doc'), android: 'draft'},
  folder: {ios: sf('folder'), android: 'folder'},
  // The QR scanner: the torch toggle and the no-camera state.
  flashlight: {ios: sf('flashlight.on.fill', 14), android: 'flashlight_on'},
  flashlightOff: {
    ios: sf('flashlight.off.fill', 14),
    android: 'flashlight_off',
  },
  cameraOff: {ios: sf('video.slash'), android: 'no_photography'},
  seekBack: {ios: sf('gobackward'), android: 'replay'},
  seekForward: {ios: sf('goforward'), android: 'forward_media'},
  pictureInPicture: {ios: sf('pip.enter'), android: 'picture_in_picture_alt'},
  enterFullscreen: {
    ios: sf('arrow.up.left.and.arrow.down.right'),
    android: 'fullscreen',
  },
  exitFullscreen: {
    ios: sf('arrow.down.right.and.arrow.up.left'),
    android: 'fullscreen_exit',
  },
  // File kinds (FileTypeArt) and a file library's places and actions (gap gap-art-file-type-art).
  fileText: {ios: sf('doc.text'), android: 'description'},
  table: {ios: sf('tablecells'), android: 'table_chart'},
  film: {ios: sf('film'), android: 'movie'},
  audioLines: {ios: sf('waveform'), android: 'graphic_eq'},
  globe: {ios: sf('globe'), android: 'public'},
  shapes: {ios: sf('square.on.circle'), android: 'category'},
  lock: {ios: sf('lock'), android: 'lock'},
  link: {ios: sf('link'), android: 'link'},
  download: {ios: sf('arrow.down.to.line'), android: 'download'},
  eye: {ios: sf('eye'), android: 'visibility'},
  settings: {ios: sf('gearshape'), android: 'settings'},
  users: {ios: sf('person.2'), android: 'group'},
  // Demo-board twin names (Material Symbols draws `starFill` as `star` with FILL, like the pairs above).
  chart: {ios: sf('chart.bar'), android: 'bar_chart'},
  inbox: {ios: sf('tray'), android: 'inbox'},
  cart: {ios: sf('cart'), android: 'shopping_cart'},
  bag: {ios: sf('bag'), android: 'shopping_bag'},
  star: {ios: sf('star'), android: 'star'},
  starFill: {ios: sf('star.fill'), android: 'star'},
  mail: {ios: sf('envelope'), android: 'mail'},
  sparkle: {ios: sf('sparkles'), android: 'auto_awesome'},
  flag: {ios: sf('flag'), android: 'flag'},
  bolt: {ios: sf('bolt'), android: 'bolt'},
  undo: {ios: sf('arrow.uturn.backward'), android: 'undo'},
  refresh: {ios: sf('arrow.clockwise'), android: 'refresh'},
  history: {ios: sf('clock.arrow.circlepath'), android: 'history'},
  creditCard: {ios: sf('creditcard'), android: 'credit_card'},
  wallet: {ios: sf('wallet.pass', 15), android: 'account_balance_wallet'},
  banknote: {ios: sf('banknote'), android: 'payments'},
  truck: {ios: sf('box.truck', 16), android: 'local_shipping'},
  mapPin: {ios: sf('mappin.and.ellipse'), android: 'location_on'},
  diagram: {ios: sf('flowchart', 16), android: 'account_tree'},
  paperclip: {ios: sf('paperclip'), android: 'attach_file'},
  smiley: {ios: sf('face.smiling', 15), android: 'mood'},
  atSign: {ios: sf('at'), android: 'alternate_email'},
  minus: {ios: sf('minus'), android: 'remove'},
  list: {ios: sf('list.bullet'), android: 'list'},
  arrowRight: {ios: sf('arrow.right'), android: 'arrow_forward'},
  arrowLeft: {ios: sf('arrow.left'), android: 'arrow_back'},
  // File kind glyphs (the web's KIND_ICON): a notebook, a pen nib, a component, a page layout, a sheet, a zipped
  // file, a typed file and a table with a header row and a first column.
  notebookText: {ios: sf('text.book.closed', 14), android: 'menu_book'},
  penTool: {ios: sf('pencil.tip', 14), android: 'ink_pen'},
  component: {ios: sf('puzzlepiece', 14), android: 'widgets'},
  layoutTemplate: {ios: sf('rectangle.3.group', 16), android: 'dashboard'},
  sheet: {ios: sf('rectangle.split.3x3', 14), android: 'grid_on'},
  fileArchive: {ios: sf('doc.zipper', 14), android: 'folder_zip'},
  fileTypeCorner: {ios: null, android: 'text_snippet'},
  table2: {ios: sf('tablecells'), android: 'table'},
  // PasteButton's fallback glyph (the system paste control draws doc.on.clipboard beside its word).
  paste: {ios: sf('doc.on.clipboard'), android: 'content_paste'},
};

/** The platform names of an icon, or `undefined` for a name that is not built in (namespaced keys keep masks). */
export function platformSymbolName(
  icon: string,
): PlatformSymbolName | undefined {
  return Object.prototype.hasOwnProperty.call(SYMBOL_NAMES, icon)
    ? SYMBOL_NAMES[icon as BuiltinIconName]
    : undefined;
}
