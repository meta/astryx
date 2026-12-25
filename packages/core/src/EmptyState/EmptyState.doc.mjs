// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'EmptyState',
  displayName: 'Empty State',
  category: 'Content',
  keywords: [
    'emptystate',
    'empty',
    'placeholder',
    'nodata',
    'blank',
    'noresults',
    'illustration',
    'blankslate',
  ],
  props: [
    {
      name: 'title',
      type: 'string',
      description:
        'Primary message rendered as the configured heading level inside the empty state.',
      required: true,
    },
    {
      name: 'description',
      type: 'ReactNode',
      description:
        'Optional secondary text providing additional context below the title. It may include inline links or emphasis; buttons belong in actions.',
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description:
        'Optional icon or illustration displayed above the title; rendered as decorative (aria-hidden="true").',
      slotElements: [{__element: 'Icon', props: {icon: 'check', size: 'sm'}}],
    },
    {
      name: 'actions',
      type: 'ReactNode',
      description:
        'Optional action buttons displayed below the description, laid out horizontally by default and stacked vertically when isCompact is true.',
      slotElements: [
        {__element: 'Button', props: {label: 'Action', variant: 'secondary'}},
      ],
    },
    {
      name: 'headingLevel',
      type: '1 | 2 | 3 | 4 | 5 | 6',
      description:
        'Controls only the rendered HTML heading tag (h1-h6) so the title fits the document outline. This is a semantic change for accessibility and does not change the visual size of the title, which stays fixed regardless of level.',
      default: '3',
    },
    {
      name: 'isCompact',
      type: 'boolean',
      description:
        'Compact variant for constrained content areas: tighter spacing, smaller title and description text, and vertically stacked actions.',
      default: 'false',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        'StyleX styles for layout customization (margins, positioning, sizing). Must be a stylex.create() value, not an inline style object like style={{}}.',
    },
  ],
  playground: {
    defaults: {
      title: 'No results found',
      description: 'Try adjusting your search or filter criteria.',
      actions: {
        __element: 'Button',
        props: {label: 'Clear filters', variant: 'secondary'},
      },
    },
  },
  theming: {
    targets: [
      {className: 'astryx-empty-state', visualProps: ['variant']},
      {className: 'astryx-empty-state-title', visualProps: ['variant']},
      {className: 'astryx-empty-state-description', visualProps: ['variant']},
    ],
  },
  usage: {
    description:
      'EmptyState shows a placeholder when a content area has no data. Use it for empty lists, zero search results, first-time setups, or cleared inboxes. Always include a title and a next step so the user is not stuck.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Include a clear title and a call-to-action button so users know how to proceed.',
      },
      {
        guidance: true,
        description:
          'Use an illustration or icon that reinforces the context of the empty state.',
      },
      {
        guidance: true,
        description:
          'Use the compact variant inside cards or sidebars where space is limited.',
      },
      {
        guidance: false,
        description:
          'Leave an empty state without guidance; always explain what happened and what the user can do next.',
      },
      {
        guidance: false,
        description:
          'Use a generic message like "No data"; be specific about what is empty and why.',
      },
      {
        guidance: false,
        description:
          'Use an EmptyState for error messages that require immediate action; use a Banner instead.',
      },
    ],
    accessibility: [
      {
        name: 'Announcement',
        category: 'Semantics',
        description:
          'EmptyState is not a live region you manage. When its title or description appears or changes after the page has loaded, it is announced once, politely. Text that is present when the page first renders is not announced. Inside a live region of your own (aria-live, role="status" and the like), EmptyState stays silent and lets that region speak.',
      },
    ],
    anatomy: [
      {
        name: 'Container',
        required: true,
        description:
          'The centered root that owns spacing, reading order, and the compact layout variant.',
      },
      {
        name: 'Icon',
        required: false,
        description:
          'A visual cue above the title that reinforces the context, like a search icon for no results.',
      },
      {
        name: 'Title',
        required: true,
        description:
          'Primary message explaining what is empty: "No projects yet" not "No data".',
      },
      {
        name: 'Description',
        required: false,
        description:
          'Additional context explaining why it is empty or what the user can do.',
      },
      {
        name: 'Actions',
        required: false,
        description:
          'One or two buttons guiding the user to a next step, like "Create project" or "Clear filters".',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */
export const docsZh = {
  name: 'EmptyState',
  displayName: 'Empty State',
  props: [
    {
      name: 'title',
      type: 'string',
      description: '在空状态内部按配置的标题级别渲染主要信息。',
      required: true,
    },
    {
      name: 'description',
      type: 'ReactNode',
      description:
        '可选的辅助文本，在标题下方提供额外上下文。可以包含内联链接或强调；按钮应放在 actions 中。',
    },
    {
      name: 'icon',
      type: 'ReactNode',
      description:
        '可选的图标或插图，显示在标题上方；渲染为装饰性元素（aria-hidden="true"）。',
    },
    {
      name: 'actions',
      type: 'ReactNode',
      description:
        '可选的操作按钮，显示在描述下方，默认水平排列，isCompact 为 true 时垂直堆叠。',
    },
    {
      name: 'headingLevel',
      type: '1 | 2 | 3 | 4 | 5 | 6',
      description:
        '仅控制渲染的 HTML 标题标签（h1-h6），使标题适配文档大纲。这是用于无障碍的语义变化，不会改变标题的视觉大小，标题大小始终固定，与级别无关。',
      default: '3',
    },
    {
      name: 'isCompact',
      type: 'boolean',
      description:
        '紧凑变体，适用于空间受限的内容区域：间距更小，标题和描述文字更小，操作按钮垂直堆叠。',
      default: 'false',
    },
    {
      name: 'xstyle',
      type: 'StyleXStyles',
      description:
        '用于布局自定义（外边距、定位、尺寸）的 StyleX 样式。必须是 stylex.create() 的值，而非内联样式对象如 style={{}}。',
    },
  ],
  theming: {
    targets: [
      {className: 'astryx-empty-state', visualProps: ['variant']},
      {className: 'astryx-empty-state-title', visualProps: ['variant']},
      {className: 'astryx-empty-state-description', visualProps: ['variant']},
    ],
  },
  usage: {
    description:
      'EmptyState 在内容区域没有数据时显示占位内容。用于空列表、零搜索结果、首次设置或已清空的收件箱。始终包含标题和下一步操作，避免用户无从下手。',
    bestPractices: [
      {
        guidance: true,
        description: '包含清晰的标题和行动号召按钮，让用户知道如何继续。',
      },
      {guidance: true, description: '使用能强化空状态上下文的插图或图标。'},
      {guidance: true, description: '在空间有限的卡片或侧边栏中使用紧凑变体。'},
      {
        guidance: false,
        description:
          '让空状态缺少指引；始终说明发生了什么以及用户接下来可以做什么。',
      },
      {
        guidance: false,
        description: '使用“无数据”这类笼统信息；具体说明什么是空的以及原因。',
      },
      {
        guidance: false,
        description:
          '将 EmptyState 用于需要立即处理的错误信息；请改用 Banner。',
      },
    ],
    accessibility: [
      {
        name: '播报',
        category: 'Semantics',
        description:
          'EmptyState 不是需要你管理的实时区域。标题或描述在页面加载后出现或变化时，会以礼貌方式播报一次。页面首次渲染时已有的文本不会播报。放在你自己的实时区域（aria-live、role="status" 等）内时，EmptyState 保持静默，由该区域播报。',
      },
    ],
    anatomy: [
      {
        name: 'Container',
        required: true,
        description: '居中的根元素，负责间距、阅读顺序和紧凑布局变体。',
      },
      {
        name: 'Icon',
        required: false,
        description:
          '标题上方用于强化上下文的视觉提示，例如无结果时的搜索图标。',
      },
      {
        name: 'Title',
        required: true,
        description: '说明什么是空的主要信息：写“还没有项目”，而不是“无数据”。',
      },
      {
        name: 'Description',
        required: false,
        description: '补充说明为什么为空或用户可以做什么。',
      },
      {
        name: 'Actions',
        required: false,
        description:
          '一到两个引导用户进行下一步的按钮，例如“创建项目”或“清除筛选”。',
      },
    ],
  },
};

/** @type {import('@astryxdesign/cli/authoring').ComponentTranslationDoc} */
export const docsDense = {
  description:
    'placeholder when a content area has no data: icon, title, description, action buttons',
  usage: {
    description:
      'EmptyState shows a placeholder for empty lists, zero search results, first-time setups. Always include a title and next step.',
    bestPractices: [
      {
        guidance: true,
        description:
          'Include a clear title + call-to-action button so users know how to proceed.',
      },
      {
        guidance: true,
        description:
          'Use an illustration or icon that reinforces the context of the empty state.',
      },
      {
        guidance: true,
        description:
          'Use the compact variant inside cards or sidebars where space is limited.',
      },
      {
        guidance: false,
        description:
          'Leave an empty state without guidance; always explain what happened and what user can do next.',
      },
      {
        guidance: false,
        description:
          'Use a generic message like "No data"; be specific about what is empty and why.',
      },
      {
        guidance: false,
        description:
          'Use an EmptyState for error messages that require immediate action; use a Banner instead.',
      },
    ],
  },
  propDescriptions: {
    title: 'Primary msg rendered as heading (h1-h6) inside empty state.',
    headingLevel:
      'Controls only HTML heading tag (h1-h6) for document outline; does not change visual title size.',
    description:
      'Optional secondary text below title; may hold inline links/emphasis. Buttons go in actions.',
    icon: 'Optional icon/illustration above title; rendered decorative (aria-hidden="true").',
    actions:
      'Optional action buttons below description; horizontal by default, vertical when isCompact.',
    isCompact:
      'Compact variant: tighter spacing, smaller title/description text, vertically stacked actions.',
    xstyle:
      'StyleX styles for layout customization. Must be stylex.create() value.',
  },
};
