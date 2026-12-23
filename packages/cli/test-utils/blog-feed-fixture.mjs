// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file A pinned copy of the blog feed, and a fetch that serves it in place of
 * the network.
 *
 * The CLI reads the blog from the published feed on the Astryx site, and the
 * site's address is not configurable. A test that runs a blog command uses
 * `pinnedBlogFetch` as the process's fetch: it answers the feed and each
 * post's plaintext from this file, and fails every other request as an
 * unreachable network does. So a blog command gives the same result on every
 * run, and no run reaches the network.
 *
 * @input none
 * @output `BLOG_FEED_URL`, `BLOG_POST_SLUGS`, `BLOG_FEED`, `BLOG_POST_TEXTS` and
 *   `pinnedBlogFetch`
 * @position packages/cli/test-utils; used in the test process
 *   (text-json-parity.test.mjs) and, through door-network.mjs, in the
 *   processes the door-conformance tests start
 */

import {SITE_ORIGIN, SITE_URL} from '../api/blog/_site.mjs';

/** Where the CLI reads the feed. */
export const BLOG_FEED_URL = `${SITE_URL}/rss.xml`;

/** The pinned feed's posts, in its order. */
export const BLOG_POST_SLUGS = ['how-astryx-works', 'introducing-astryx'];

/** The blog feed, as the site publishes it. */
export const BLOG_FEED = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Astryx Blog</title>
    <link>${SITE_URL}/blog</link>
    <item>
      <title>How Astryx works</title>
      <link>${SITE_URL}/blog/how-astryx-works</link>
      <guid isPermaLink="true">${SITE_URL}/blog/how-astryx-works</guid>
      <description>Under the hood &amp; more</description>
      <category>engineering</category>
      <author>team</author>
      <pubDate>Mon, 29 Jun 2026 00:00:00 GMT</pubDate>
      <atom:link rel="alternate" type="text/plain" href="${SITE_URL}/blog/how-astryx-works.txt" />
    </item>
    <item>
      <title>Introducing Astryx</title>
      <link>${SITE_URL}/blog/introducing-astryx</link>
      <guid isPermaLink="true">${SITE_URL}/blog/introducing-astryx</guid>
      <description>The launch</description>
      <category>update</category>
      <author>team</author>
      <pubDate>Thu, 18 Jun 2026 00:00:00 GMT</pubDate>
      <atom:link rel="alternate" type="text/plain" href="${SITE_URL}/blog/introducing-astryx.txt" />
    </item>
  </channel>
</rss>
`;

/** Each post's plaintext, by its path on the site. */
export const BLOG_POST_TEXTS = {
  '/blog/how-astryx-works.txt': '# How Astryx works\n\nThe body of the post.\n',
  '/blog/introducing-astryx.txt': '# Introducing Astryx\n\nThe launch.\n',
};

/**
 * Serves the pinned feed and post texts. Every other request, the blog host's
 * other paths included, fails as fetch fails when the network is unreachable.
 * @param {string | URL | Request} input
 * @returns {Promise<Response>}
 */
export async function pinnedBlogFetch(input) {
  const url = new URL(input instanceof Request ? input.url : String(input));
  if (url.href === BLOG_FEED_URL) {
    return new Response(BLOG_FEED, {
      headers: {'content-type': 'application/rss+xml; charset=utf-8'},
    });
  }
  const text =
    url.origin === SITE_ORIGIN && url.search === ''
      ? BLOG_POST_TEXTS[
          /** @type {keyof typeof BLOG_POST_TEXTS} */ (url.pathname)
        ]
      : undefined;
  if (text != null) {
    return new Response(text, {
      headers: {'content-type': 'text/plain; charset=utf-8'},
    });
  }
  // Node's fetch fails so when it cannot reach a host.
  throw new TypeError('fetch failed', {
    cause: Object.assign(new Error(`getaddrinfo ENOTFOUND ${url.hostname}`), {
      code: 'ENOTFOUND',
      hostname: url.hostname,
    }),
  });
}
