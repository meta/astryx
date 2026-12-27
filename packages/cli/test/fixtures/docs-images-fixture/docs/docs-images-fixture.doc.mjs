// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A doc with every form of image: a captioned block with a dark file at
 * 2x, a decorative block, and do and don't items with their own pictures, one
 * with a dark file. The docsite's canary build reads it as a doc the CLI
 * ships, so its browser check can prove each image renders. Its image files
 * sit in ../images and are copied into public/docs-images on canary only.
 */

/** @type {import('../../../../authoring/doctypes/reference/cli-doc.js').CliReferenceDoc} */
export default {
  type: 'generic',
  name: 'docs-images-fixture',
  title: 'Docs images fixture',
  description: 'Every form of docs image, for the browser check.',
  sections: [
    {
      id: 'blocks',
      title: 'Image blocks',
      content: [
        {type: 'prose', text: 'A captioned picture with a dark file at 2x.'},
        {
          type: 'image',
          src: 'docs-images-fixture/chart@2x.png',
          darkSrc: 'docs-images-fixture/chart@2x.dark.png',
          alt: 'A light panel in light mode and a dark panel in dark mode.',
          caption: 'The caption of the chart picture.',
        },
        {type: 'image', src: 'docs-images-fixture/rule.png', decorative: true},
      ],
    },
    {
      id: 'guidance',
      title: 'Guidance',
      content: [
        {
          type: 'list',
          style: 'do',
          items: [
            'A do with no picture.',
            {
              text: 'A do with its own picture.',
              image: {
                src: 'docs-images-fixture/label-do.png',
                darkSrc: 'docs-images-fixture/label-do.dark.png',
                alt: 'A green panel.',
              },
            },
          ],
        },
        {
          type: 'list',
          style: 'dont',
          items: [
            {
              text: "A don't with its own picture.",
              image: {
                src: 'docs-images-fixture/color-dont.png',
                alt: 'A red panel.',
              },
            },
          ],
        },
      ],
    },
  ],
};
