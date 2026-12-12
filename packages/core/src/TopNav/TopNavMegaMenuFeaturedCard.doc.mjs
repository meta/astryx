// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @type {import('@astryxdesign/cli/authoring').ComponentDoc} */

export const docs = {
  name: 'TopNavMegaMenuFeaturedCard',
  subComponentOf: 'TopNav',
  displayName: 'Top Nav Mega Menu Featured Card',
  description: 'Standard featured card for the TopNavMegaMenu featured slot. Provides a consistent card with optional image, title, description, and CTA link.',
  props: [
    {
      name: 'title',
      type: 'string',
      description: 'Card title.',
      required: true,
    },
    {
      name: 'description',
      type: 'string',
      description: 'Description text below the title.',
    },
    {
      name: 'image',
      type: 'string',
      description: 'Optional image URL displayed above the body.',
    },
    {
      name: 'imageAlt',
      type: 'string',
      description: 'Alt text for the image. When omitted, the image is explicitly decorative (alt="", role="presentation", aria-hidden), usually correct since the card already has a visible title. Provide it only when the image conveys information beyond the title and description.',
    },
    {
      name: 'linkLabel',
      type: 'string',
      description: 'CTA link text. The link renders only when linkHref is also set.',
    },
    {
      name: 'linkHref',
      type: 'string',
      description: 'CTA link URL. The link renders only when linkLabel is also set.',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: 'Custom content rendered below the standard body.',
    },
  ],
};

export const docsZh = {
  name: 'TopNavMegaMenuFeaturedCard',
  displayName: 'Top Nav Mega Menu Featured Card',
  description: '超级菜单 featured 插槽的标准特色卡片。提供带可选图片、标题、描述和 CTA 链接的一致卡片。',
  props: [
    {
      name: 'title',
      type: 'string',
      description: '卡片标题。',
      required: true,
    },
    {
      name: 'description',
      type: 'string',
      description: '标题下方的描述文本。',
    },
    {
      name: 'image',
      type: 'string',
      description: '正文上方显示的可选图片 URL。',
    },
    {
      name: 'imageAlt',
      type: 'string',
      description: '图片的替代文本。省略时图片会被显式标记为装饰性（alt=""、role="presentation"、aria-hidden）——由于卡片已有可见标题，这通常是正确的。仅当图片传达标题和描述之外的信息时才提供。',
    },
    {
      name: 'linkLabel',
      type: 'string',
      description: 'CTA 链接文本。仅在同时设置 linkHref 时渲染链接。',
    },
    {
      name: 'linkHref',
      type: 'string',
      description: 'CTA 链接 URL。仅在同时设置 linkLabel 时渲染链接。',
    },
    {
      name: 'children',
      type: 'ReactNode',
      description: '标准正文下方渲染的自定义内容。',
    },
  ],
};

export const docsDense = {
  name: 'TopNavMegaMenuFeaturedCard',
  displayName: 'Top Nav Mega Menu Featured Card',
  description: 'Standard featured card for mega menu featured slot. Optional image, title, description, CTA link.',
  propDescriptions: {
    title: 'Card title.',
    description: 'Description below title.',
    image: 'Image URL above body.',
    imageAlt: 'Image alt text. Omitted → explicitly decorative (hidden from screen readers); usually correct since card has visible title.',
    linkLabel: 'CTA link text; renders only with linkHref.',
    linkHref: 'CTA link URL; renders only with linkLabel.',
    children: 'Custom content below standard body.',
  },
};
