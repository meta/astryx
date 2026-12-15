// Copyright (c) Meta Platforms, Inc. and affiliates.

// LIBRARY ADDITION: everyday icon names core 0.7.17 does not define (core's `IconName` union stops at 29 names; gap
// wave 2, driven by the Showcase gap ledgers in docs/showcase/gaps/). Read by icon-sources.mjs, which renders each
// one into every theme's mask set and writes src/icons/generated/additionIconNames.ts.
//
// Source: Lucide (lucide-react, ISC; the Feather-derived glyphs MIT), the same icon source every published Astryx theme
// registry uses for core's names (`<name>IconRegistry` in each @astryxdesign/theme-* package imports lucide-react). Each
// glyph is rendered by react-dom/server with the lucide-react version the doc app's lockfile resolves and the theme
// registries' own element props (`size: '1em'`, `aria-hidden`), so it matches how core's names are drawn for those
// themes. Notices: src/icons/generated/LICENSE.lucide-react beside the generated glyph table.
//
// Names follow core's naming style (camelCase nouns; `moreVertical` beside core's `moreHorizontal`). Concepts core
// already names are NOT added again: filter is core `funnel`, mic is core `microphone`, more (horizontal) is core
// `moreHorizontal`. The platform symbol for each name is in src/platform/capabilities/symbolNames.ts.
//
// Order is the public order of ADDITION_ICON_NAMES (grouped: actions, communication, places, media; then gap wave 3's
// social, media and maps groups). An entry's optional `props` are passed to the Lucide element after the registries'
// own: a filled variant is the outline glyph with `fill: 'currentColor'` (Lucide ships outlines only; the platforms'
// filled symbols, `heart.fill` and Material's FILL axis, are the same shape filled).
export const ICON_ADDITIONS = [
  {name: 'plus', lucide: 'Plus'},
  {name: 'compose', lucide: 'SquarePen'},
  {name: 'reply', lucide: 'Reply'},
  {name: 'send', lucide: 'Send'},
  {name: 'share', lucide: 'Share'},
  {name: 'trash', lucide: 'Trash2'},
  // M3: "Archive project" drew an outlined square (`stop`); SF Symbol archivebox, Material archive.
  {name: 'archive', lucide: 'Archive'},
  {name: 'pin', lucide: 'Pin'},
  {name: 'bookmark', lucide: 'Bookmark'},
  {name: 'heart', lucide: 'Heart'},
  {name: 'bell', lucide: 'Bell'},
  {name: 'moreVertical', lucide: 'EllipsisVertical'},
  {name: 'phone', lucide: 'Phone'},
  {name: 'video', lucide: 'Video'},
  {name: 'camera', lucide: 'Camera'},
  {name: 'photo', lucide: 'Image'},
  {name: 'person', lucide: 'User'},
  {name: 'home', lucide: 'House'},
  {name: 'location', lucide: 'Navigation'},
  {name: 'directions', lucide: 'CornerUpRight'},
  {name: 'layers', lucide: 'Layers'},
  {name: 'play', lucide: 'Play'},
  {name: 'pause', lucide: 'Pause'},
  {name: 'next', lucide: 'SkipForward'},
  {name: 'previous', lucide: 'SkipBack'},
  {name: 'shuffle', lucide: 'Shuffle'},
  {name: 'repeat', lucide: 'Repeat'},
  // Gap wave 3 — social (Photo feed): comment, create (a square plus), grid, tag, and the filled pair for Like and Save.
  {name: 'comment', lucide: 'MessageCircle'},
  {name: 'create', lucide: 'SquarePlus'},
  {name: 'grid', lucide: 'Grid3x3'},
  {name: 'tag', lucide: 'Tag'},
  {name: 'heartFill', lucide: 'Heart', props: {fill: 'currentColor'}},
  {name: 'bookmarkFill', lucide: 'Bookmark', props: {fill: 'currentColor'}},
  // Gap wave 3 — media (Music): the queue, lyrics, audio output (AirPlay-style) and volume ends.
  {name: 'queue', lucide: 'ListMusic'},
  {name: 'lyrics', lucide: 'MessageSquareQuote'},
  {name: 'audioOutput', lucide: 'Airplay'},
  {name: 'speaker', lucide: 'Volume1'},
  {name: 'speakerWave', lucide: 'Volume2'},
  // Gap wave 3 — maps (Maps): turn arrows and travel modes.
  {name: 'turnLeft', lucide: 'CornerUpLeft'},
  {name: 'turnRight', lucide: 'CornerUpRight'},
  {name: 'walk', lucide: 'Footprints'},
  {name: 'car', lucide: 'Car'},
  {name: 'transit', lucide: 'TramFront'},
  // Gap wave 4 — feedback (AI assistant's Good / Bad, Social feed's Like): thumbs up and down with their filled pairs.
  {name: 'thumbsUp', lucide: 'ThumbsUp'},
  {name: 'thumbsUpFill', lucide: 'ThumbsUp', props: {fill: 'currentColor'}},
  {name: 'thumbsDown', lucide: 'ThumbsDown'},
  {name: 'thumbsDownFill', lucide: 'ThumbsDown', props: {fill: 'currentColor'}},
  // FileInput (native pickers): a document glyph for a chosen file that is not media, and the folder of the Choose File
  // source.
  {name: 'file', lucide: 'File'},
  {name: 'folder', lucide: 'Folder'},
  // QR scanner (the host app's scan screen on the shared camera view): the torch toggle and the no-camera state.
  {name: 'flashlight', lucide: 'Flashlight'},
  {name: 'flashlightOff', lucide: 'FlashlightOff'},
  {name: 'cameraOff', lucide: 'CameraOff'},
  // Media playback (the media patterns' IconButtons): skip back and forward by an interval (iOS gobackward / goforward).
  {name: 'seekBack', lucide: 'RotateCcw'},
  {name: 'seekForward', lucide: 'RotateCw'},
  // VideoPlayer (stage 2): picture in picture and fullscreen.
  {name: 'pictureInPicture', lucide: 'PictureInPicture2'},
  {name: 'enterFullscreen', lucide: 'Maximize'},
  {name: 'exitFullscreen', lucide: 'Minimize'},
  // Document file kinds (FileTypeArt's glyphs) and the places and actions a
  // file library uses: a text document, a sheet, a film, audio, a site, a canvas; lock, link, download, eye, settings
  // and people.
  {name: 'fileText', lucide: 'FileText'},
  {name: 'table', lucide: 'Table'},
  {name: 'film', lucide: 'Film'},
  {name: 'audioLines', lucide: 'AudioLines'},
  {name: 'globe', lucide: 'Globe'},
  {name: 'shapes', lucide: 'Shapes'},
  {name: 'lock', lucide: 'Lock'},
  {name: 'link', lucide: 'Link'},
  {name: 'download', lucide: 'Download'},
  {name: 'eye', lucide: 'Eye'},
  {name: 'settings', lucide: 'Settings'},
  {name: 'users', lucide: 'Users'},
  // Astryx demo-board twin (GAPS foundation/templates: the core's 41 icon names, AstryxKit's SF Symbols): charts, mail and
  // inbox, commerce (cart, bag, card, wallet, banknote, truck, map pin), the star pair, sparkle, flag, bolt, undo/refresh/
  // history, a diagram, attachments and reactions (paperclip, smiley, at sign), and minus, list and a forward arrow.
  {name: 'chart', lucide: 'ChartColumn'},
  {name: 'inbox', lucide: 'Inbox'},
  {name: 'cart', lucide: 'ShoppingCart'},
  {name: 'bag', lucide: 'ShoppingBag'},
  {name: 'star', lucide: 'Star'},
  {name: 'starFill', lucide: 'Star', props: {fill: 'currentColor'}},
  {name: 'mail', lucide: 'Mail'},
  {name: 'sparkle', lucide: 'Sparkles'},
  {name: 'flag', lucide: 'Flag'},
  {name: 'bolt', lucide: 'Zap'},
  {name: 'undo', lucide: 'Undo2'},
  {name: 'refresh', lucide: 'RefreshCw'},
  {name: 'history', lucide: 'History'},
  {name: 'creditCard', lucide: 'CreditCard'},
  {name: 'wallet', lucide: 'Wallet'},
  {name: 'banknote', lucide: 'Banknote'},
  {name: 'truck', lucide: 'Truck'},
  {name: 'mapPin', lucide: 'MapPin'},
  {name: 'diagram', lucide: 'Workflow'},
  {name: 'paperclip', lucide: 'Paperclip'},
  {name: 'smiley', lucide: 'Smile'},
  {name: 'atSign', lucide: 'AtSign'},
  {name: 'minus', lucide: 'Minus'},
  {name: 'list', lucide: 'List'},
  {name: 'arrowRight', lucide: 'ArrowRight'},
  // Android's Back (Material's arrow_back, the top app bar's navigation icon); mirrors in right-to-left layout.
  {name: 'arrowLeft', lucide: 'ArrowLeft'},
  // Document kind glyphs: the rest of the Lucide glyphs a web `KIND_ICON` table (and a native reference app's `kindGlyph`) names a
  // platform kind by: DOC, EXCALIDRAW, ELEMENT, SITE, SHEET, ARCHIVE, PDF and DATA. Lucide's own names, in camelCase:
  // `fileTypeCorner` is the glyph Lucide called `file-type-2` (lucide-react keeps `FileType2` as an alias of it); `table2`
  // is Lucide's second table (a header row and a first column), not `table`. The kinds' other glyphs were already here:
  // fileText, photo (Lucide `Image`), shapes, film, audioLines, globe, folder, file.
  {name: 'notebookText', lucide: 'NotebookText'},
  {name: 'penTool', lucide: 'PenTool'},
  {name: 'component', lucide: 'Component'},
  {name: 'layoutTemplate', lucide: 'LayoutTemplate'},
  {name: 'sheet', lucide: 'Sheet'},
  {name: 'fileArchive', lucide: 'FileArchive'},
  {name: 'fileTypeCorner', lucide: 'FileTypeCorner'},
  {name: 'table2', lucide: 'Table2'},
  // PasteButton's fallback with `display="iconAndLabel"`: the paste glyph beside the word, as the system paste control draws it.
  {name: 'paste', lucide: 'ClipboardPaste'},
];

/** The element props the published theme registries give every Lucide icon (e.g. theme-y2k src/icons.tsx). */
export const THEME_REGISTRY_ICON_PROPS = {size: '1em', 'aria-hidden': true};
