// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Unit tests of the pinned blog feed's fetch: it answers the pinned feed
 * and post texts, and every other request fails as fetch fails when the
 * network is unreachable, the blog host's other paths included.
 * @input blog-feed-fixture.mjs
 * @output Vitest tests
 * @position packages/cli/test-utils
 */

import {describe, expect, it} from 'vitest';
import {SITE_URL} from '../api/blog/_site.mjs';
import {
  BLOG_FEED,
  BLOG_FEED_URL,
  BLOG_POST_TEXTS,
  pinnedBlogFetch,
} from './blog-feed-fixture.mjs';

/** @param {string} url */
async function failure(url) {
  return pinnedBlogFetch(url).then(
    () => null,
    (/** @type {unknown} */ error) => error,
  );
}

describe('pinnedBlogFetch', () => {
  it('answers the pinned feed and each pinned post text', async () => {
    expect(await (await pinnedBlogFetch(BLOG_FEED_URL)).text()).toBe(BLOG_FEED);
    for (const [pathname, text] of Object.entries(BLOG_POST_TEXTS)) {
      const response = await pinnedBlogFetch(new URL(pathname, SITE_URL));
      expect(response.status).toBe(200);
      expect(await response.text()).toBe(text);
    }
  });

  it('fails any other path on the blog host as an unreachable network does', async () => {
    for (const url of [
      `${SITE_URL}/blog/not-pinned.txt`,
      `${SITE_URL}/`,
      `${SITE_URL}/rss.xml/extra`,
    ]) {
      const error = await failure(url);
      expect(error, url).toBeInstanceOf(TypeError);
      expect(/** @type {TypeError} */ (error).message).toBe('fetch failed');
    }
  });

  it('fails a request to any other host as an unreachable network does', async () => {
    const error = await failure('https://registry.npmjs.org/');
    expect(error).toBeInstanceOf(TypeError);
    expect(/** @type {TypeError} */ (error).message).toBe('fetch failed');
  });
});
