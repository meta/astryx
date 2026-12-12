// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentAnatomyElement[]} */
const anatomy = [
  {
    name: 'Tree list',
    required: true,
    description: 'Container that presents the hierarchical tree.',
  },
  {
    name: 'Header',
    required: false,
    description: 'Caller-provided content that visibly names the tree.',
  },
  {
    name: 'Item',
    required: true,
    description: 'Painted row for one node in the hierarchy.',
  },
  {
    name: 'Chevron',
    required: false,
    description:
      'Expand and collapse control rendered for an Item with children.',
  },
  {
    name: 'Chevron glyph',
    required: false,
    description: 'Directional symbol rendered by Icon inside a Chevron.',
  },
  {
    name: 'Item label',
    required: true,
    description: 'Primary content that identifies an Item.',
  },
  {
    name: 'Item description',
    required: false,
    description: 'Secondary text rendered below an Item label.',
  },
  {
    name: 'Start content',
    required: false,
    description: 'Caller-provided content rendered before an Item label.',
  },
  {
    name: 'End content',
    required: false,
    description: 'Caller-provided content rendered after an Item label.',
  },
  {
    name: 'Guide',
    required: false,
    description: 'Connector line that shows parent-child relationships.',
  },
];

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TreeList',
  displayName: 'Tree List',
  group: 'TreeList',
  category: 'Table & List',
  keywords: ['tree', 'hierarchy', 'nested', 'accordion', 'folder', 'expand', 'collapse', 'treeview', 'outline'],
  playground: {
    defaults: {
      items: [
        {id: '1', label: 'Documents', children: [
          {id: '1a', label: 'Report.pdf'},
          {id: '1b', label: 'Notes.md'},
        ]},
        {id: '2', label: 'Images', children: [
          {id: '2a', label: 'Photo.jpg'},
        ]},
        {id: '3', label: 'README.md'},
      ],
    },
  },
  theming: {
    targets: [
      {className: 'astryx-tree-list', visualProps: ['density', 'variant']},
      {className: 'astryx-tree-list-item', visualProps: ['density'], states: ['selected', 'disabled']},
      {className: 'astryx-tree-list-chevron', states: ['state']},
      {className: 'astryx-tree-list-item-label', states: ['selected']},
      {className: 'astryx-tree-list-guide'},
    ],
    vars: [
      {name: '--tree-list-indent', description: 'Per-level indentation step. Each nesting level indents its rows by this distance, and the guide lines follow it so they stay aligned. Set it on the `tree-list` target to retune the metric (e.g. `var(--spacing-5)` for a wider indent).', default: 'var(--spacing-4)'},
      {name: '--tree-list-row-gap', description: 'Vertical gap between adjacent rows. Default `2px` (var(--spacing-0-5)) gives a subtle separation; set it on the `tree-list` target to widen or close the gap. The connector guides span the gap automatically (the line stays continuous) and do not overhang the last row, so no guide-height tuning is needed.', default: 'var(--spacing-0-5)'},
      {name: '--_tree-indent', description: 'Distance one row is indented, computed per row from --tree-list-indent and the row depth. Set --tree-list-indent to retune indentation; this is the resolved value.', default: '0px', private: true},
      {name: '--_tree-focus-z', description: 'Stacking order of a row while its treeitem has keyboard focus, published by each treeitem so its focused row paints above the guide lines. Not a theming lever.', default: 'auto', private: true},
    ],
  },
  components: [
    {
      name: 'TreeList',
      displayName: 'Tree List',
      description:
        'Tree list container. Accepts items data and rendering configuration. isExpanded in items sets expansion; a row the user toggles keeps the user\'s state.',      props: [
        {
          name: 'items',
          type: 'TreeListItemData[]',
          description:
            'Recursive tree item data. Each item: id, label, description?, startContent?, endContent?, children?, onClick?, href?, target?, isDisabled?, isSelected?, isExpanded?, plus xstyle?, className? and style? applied to that item row. isExpanded sets the row\'s expansion: changing it in items expands or collapses rows the user has not toggled, and a row the user toggled keeps the user\'s state.',
          required: true,
        },
        {
          name: 'density',
          type: "'compact' | 'balanced' | 'spacious'",
          description: 'Spacing density for items.',
          default: "'balanced'",
        },
        {
          name: 'variant',
          type: "'lineGuides' | 'noGuides'",
          description:
            'Visual treatment of the hierarchy guide lines. lineGuides shows connector lines; noGuides hides them, keeping indentation. Orthogonal to density.',
          default: "'lineGuides'",
        },
        {
          name: 'animatedLayout',
          type: 'AnimatedLayout',
          description:
            'The handle from useAnimatedLayout({containerRef}). With it, expanding or collapsing a row glides the rows and content after it, up to that container, on one shared motion role instead of jumping, and the shown rows and the chevron move on the same motion. Without it, content after the tree moves at once; under a finger the rows inside the tree still glide.',
        },
        {
          name: 'header',
          type: 'ReactNode',
          description:
            'Header content, associated with the tree via aria-labelledby.',
          slotElements: [{__element: 'Text', props: {type: 'body'}, children: 'Header'}],
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            'StyleX styles for layout customization. Must be a stylex.create() value.',
        },
      ],
    },
  ],
  usage: {
    anatomy,
    description:
      'An expandable tree structure for displaying hierarchical data with branch connector lines. Use it for file explorers, nested category browsers, or any interface that visualizes parent-child relationships. Under a finger, expanding a row glides the rows below it while its children fade in on the same timing, and a collapse plays it back; pass an `animatedLayout` handle for content after the tree to glide too.',
    accessibility: [
      {
        name: 'Accessible name',
        category: 'Semantics',
        description: 'Name the tree with header, or with aria-label when it has no header. With a header, aria-label is not used.',
      },
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description: 'The tree is one Tab stop, on the selected row or else the first enabled row. Up and Down move between visible rows, and Home and End jump to the first and last. Right expands a row or moves into its first child; Left collapses a row or moves to its parent. Right and Left swap in right-to-left layouts. Typing jumps to the next row whose label starts with the typed text. Enter or Space clicks the first link or button in the row, in this order: a control in startContent, the row\'s own link or onClick, then a control in endContent. A row with none of these toggles. Controls in startContent and endContent, open shadow roots included, are not Tab stops (a control in a closed shadow root, or in a shadow root attached after the content outside it last changed, keeps its own; label and description content, controls under aria-hidden or inert inside the content, media players with their controls, frames, image-map links, and the controls of a disabled row keep theirs): F2 on an enabled row moves focus to the first of those controls, Tab and Shift+Tab move between the row\'s controls, and Escape or F2 moves focus back to the row; during an IME composition in a row field, every key, F2 included, stays with the composition.',
      },
    ],
    bestPractices: [
      {guidance: true, description: 'Provide meaningful labels and icons for each node to make the hierarchy easy to scan.'},
      {guidance: true, description: 'Pre-expand important branches so users see key content immediately.'},
      {guidance: true, description: 'Leaf rows reserve space for a chevron column whenever the tree has any expandable item to line up under; only a fully flat tree (no expandable items at all) renders its rows flush. Rely on this rather than nudging indentation with custom CSS.'},
      {guidance: false, description: 'Nest more than 4–5 levels deep; flatten the structure or use a different pattern.'},
      {guidance: false, description: 'Use a tree for flat, non-hierarchical data; use a List instead.'},
    ],
  },
};

// -------------------------------------------------------
// Auto-generated translations below. Do not edit manually.
// Regenerate with the dense compression protocol.
// See .context/decisions/dense-compression-protocol.md
// -------------------------------------------------------

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'TreeList',
  displayName: 'Tree List',
  group: 'TreeList',
  theming: {
    targets: [
      {className: 'astryx-tree-list', visualProps: ['density', 'variant']},
      {className: 'astryx-tree-list-item', visualProps: ['density'], states: ['selected', 'disabled']},
      {className: 'astryx-tree-list-chevron', states: ['state']},
      {className: 'astryx-tree-list-item-label', states: ['selected']},
      {className: 'astryx-tree-list-guide'},
    ],
    vars: [
      {name: '--tree-list-indent', description: '每级缩进步长。每个嵌套层级的行按此距离缩进，引导线随之对齐。在 `tree-list` 目标上设置以调整该度量（例如用 `var(--spacing-5)` 获得更宽的缩进）。', default: 'var(--spacing-4)'},
      {name: '--tree-list-row-gap', description: '相邻行之间的垂直间距。默认 `2px`（var(--spacing-0-5)）提供细微的分隔；在 `tree-list` 目标上设置以加宽或关闭间距。连接引导线会自动跨越该间距（线保持连续）且不会超出最后一行，因此无需调整引导线高度。', default: 'var(--spacing-0-5)'},
    ],
  },
  components: [
    {
      name: 'TreeList',
      displayName: 'Tree List',
      description:
        '树列表容器。接受 items 数据和渲染配置。items 中的 isExpanded 设置展开状态；用户切换过的行保留用户的状态。',
      props: [
        {
          name: 'items',
          type: 'TreeListItemData[]',
          description:
            '递归树项数据。每项包含：id、label、description?、startContent?、endContent?、children?、onClick?、href?、target?、isDisabled?、isSelected?、isExpanded?，以及作用于该项行的 xstyle?、className? 和 style?。isExpanded 设置该行的展开状态：在 items 中修改它会展开或收起用户未切换过的行，用户切换过的行保留用户的状态。',
          required: true,
        },
        {
          name: 'density',
          type: "'compact' | 'balanced' | 'spacious'",
          description: '项目的间距密度。',
          default: "'balanced'",
        },
        {
          name: 'variant',
          type: "'lineGuides' | 'noGuides'",
          description:
            '层级引导线的视觉呈现。lineGuides 显示连接线；noGuides 隐藏连接线并保留缩进。与 density 正交。',
          default: "'lineGuides'",
        },
        {
          name: 'animatedLayout',
          type: 'AnimatedLayout',
          description:
            'useAnimatedLayout({containerRef}) 返回的句柄。传入后，展开或收起一行时，该行之后直到该容器内的行和内容会以同一个共享动效角色平滑移动，而不是跳动；新显示的行和箭头也使用同一动效。不传时，树之后的内容会立即就位；在手指操作下，树内的行仍会平滑移动。',
        },
        {
          name: 'header',
          type: 'ReactNode',
          description:
            '标题内容，通过 aria-labelledby 与树关联。',
        },
        {
          name: 'xstyle',
          type: 'StyleXStyles',
          description:
            '用于布局自定义的 StyleX 样式。必须是 stylex.create() 值。',
        },
      ],
    },
  ],
  usage: {
    anatomy,
    description:
      'An expandable tree structure for displaying hierarchical data with branch connector lines. Use it for file explorers, nested category browsers, or any interface that visualizes parent-child relationships.',
    accessibility: [
      {
        name: '无障碍名称',
        category: 'Semantics',
        description: '用 header 为树命名；没有 header 时使用 aria-label。有 header 时不使用 aria-label。',
      },
      {
        name: '键盘',
        category: 'Keyboard',
        description: '树只占一个 Tab 停靠点，位于选中的行，否则位于第一个可用行。上下方向键在可见行之间移动，Home 和 End 跳到第一行和最后一行。右方向键展开一行或移入其第一个子项；左方向键收起一行或移到其父项。在从右到左布局中左右方向键互换。输入字符会跳到下一个以所输入文本开头的行。Enter 或 Space 点击该行中的第一个链接或按钮，顺序为：startContent 中的控件、该行自己的链接或 onClick、endContent 中的控件。都没有时切换该行的展开状态。startContent 和 endContent 中的控件（包括开放 shadow root 中的控件）不是 Tab 停靠点（封闭 shadow root 中的控件，或在该 shadow root 之外的内容最后一次变化之后才附加的 shadow root 中的控件，保留自己的 Tab 停靠点；标签和描述中的内容、内容中 aria-hidden 或 inert 下的控件、带控件的媒体播放器、框架、图像映射链接以及禁用行中的控件也保留）：在可用行上按 F2 会把焦点移到这些控件中的第一个，Tab 和 Shift+Tab 在该行的控件之间移动，按 Escape 或 F2 把焦点移回该行；在行内输入框进行输入法组合输入时，所有按键（包括 F2）都留给组合输入。',
      },
    ],
    bestPractices: [
      {guidance: true, description: 'Provide meaningful labels and icons for each node to make the hierarchy easy to scan.'},
      {guidance: true, description: 'Pre-expand important branches so users see key content immediately.'},
      {guidance: true, description: 'Leaf rows reserve space for a chevron column whenever the tree has any expandable item to line up under; only a fully flat tree (no expandable items at all) renders its rows flush. Rely on this rather than nudging indentation with custom CSS.'},
      {guidance: false, description: 'Nest more than 4–5 levels deep; flatten the structure or use a different pattern.'},
      {guidance: false, description: 'Use a tree for flat, non-hierarchical data; use a List instead.'},
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'Data-driven tree list for hierarchical data w/ expand/collapse, branch lines, interactive items. Flat items array w/ recursive children, no composition, no cloneElement.',
  usage: {
    anatomy,
    description:
      'An expandable tree structure for displaying hierarchical data with branch connector lines. Use it for file explorers, nested category browsers, or any interface that visualizes parent-child relationships.',
    accessibility: [
      {
        name: 'Accessible name',
        category: 'Semantics',
        description: 'Name via header, else aria-label (ignored when header is set).',
      },
      {
        name: 'Keyboard',
        category: 'Keyboard',
        description: 'One Tab stop (selected row, else first enabled); Up/Down/Home/End move; Right expands or enters child; Left collapses or goes to parent (swapped in RTL); typing jumps by label; Enter/Space clicks the row\'s first link/button (startContent control, row link/onClick, endContent control), else toggles; slot controls (open shadow roots included; closed shadow roots, shadow roots attached after the content outside them last changed, label, description, aria-hidden/inert, media players with controls, frames, image-map links and disabled rows keep theirs) are not Tab stops: F2 enters them, Tab/Shift+Tab move between them, Escape or F2 returns to the row (not during IME composition).',
      },
    ],
    bestPractices: [
      {guidance: true, description: 'Provide meaningful labels and icons for each node to make the hierarchy easy to scan.'},
      {guidance: true, description: 'Pre-expand important branches so users see key content immediately.'},
      {guidance: true, description: 'Leaf rows reserve space for a chevron column whenever the tree has any expandable item to line up under; only a fully flat tree (no expandable items at all) renders its rows flush. Rely on this rather than nudging indentation with custom CSS.'},
      {guidance: false, description: 'Nest more than 4–5 levels deep; flatten the structure or use a different pattern.'},
      {guidance: false, description: 'Use a tree for flat, non-hierarchical data; use a List instead.'},
    ],
  },
  components: [
    {
      name: 'TreeList',
      displayName: 'Tree List',
      description: 'Tree list container. Accepts items data + rendering config. isExpanded sets expansion; user-toggled rows keep the user state.',
      propDescriptions: {
        items: 'Recursive tree item data: id, label, description?, startContent?, endContent?, children?, onClick?, href?, target?, isDisabled?, isSelected?, isExpanded?, xstyle?/className?/style? on its row. isExpanded changes apply to rows the user has not toggled; toggled rows keep the user state.',
        density: 'Spacing density for items.',
        variant: 'Guide-line treatment: lineGuides shows connectors, noGuides hides them (indent kept). Orthogonal to density.',
        header: 'Header content, linked to tree via aria-labelledby.',
        xstyle: 'StyleX styles for layout. Must be stylex.create() value.',
        animatedLayout: 'handle from useAnimatedLayout({containerRef}); expand/collapse glides the content after the row inside that container on one shared motion role. Omit: content after the tree snaps; under a finger rows inside the tree still glide.',
      },
    },
  ],
};
