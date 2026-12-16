process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'x';
process.env.HASH_SALT = 'x';

import test from 'node:test';
import assert from 'node:assert/strict';

const { cleanHtml, readMinutes } = await import('../src/sanitize.js');
const { isIdle } = await import('../src/auth.js');
const v = await import('../src/validate.js');

test('script tags and event handlers are removed', () => {
  const out = cleanHtml('<p onclick="x()">hi</p><script>alert(1)</script><img src=x onerror=alert(1)>');
  assert.ok(!/script|onclick|onerror/i.test(out), out);
  assert.ok(out.includes('<p>hi</p>'));
});
test('javascript: links are dropped, normal links get safe rel', () => {
  assert.ok(!/javascript:/i.test(cleanHtml('<a href="javascript:alert(1)">x</a>')));
  assert.match(cleanHtml('<a href="https://a.com">x</a>'), /rel="noopener noreferrer nofollow"/);
});
test('iframes and styles are removed', () => {
  assert.ok(!/iframe|style/.test(cleanHtml('<iframe src="https://evil"></iframe><p style="x:y">a</p>')));
});
test('Tamil text and basic formatting survive', () => {
  assert.equal(cleanHtml('<h2>தலைப்பு</h2><p><strong>உரை</strong></p>'), '<h2>தலைப்பு</h2><p><strong>உரை</strong></p>');
});
test('read time is at least 1 minute', () => assert.equal(readMinutes('<p>சில சொற்கள்</p>'), 1));

test('idle timeout works', () => {
  const now = Date.now();
  assert.equal(isIdle(new Date(now - 30 * 60_000).toISOString(), now, 60), false);
  assert.equal(isIdle(new Date(now - 61 * 60_000).toISOString(), now, 60), true);
  assert.equal(isIdle(new Date(now - 61 * 60_000).toISOString(), now, 120), false);
});

test('political categories are rejected', () => {
  const base = { slug: 'x-news', name_ta: 'செய்தி', color: '#e4232b', sort: 1, show_in_menu: true, description: '' };
  assert.equal(v.categoryInput.safeParse(base).success, true);
  assert.equal(v.categoryInput.safeParse({ ...base, slug: 'politics' }).success, false);
  assert.equal(v.categoryInput.safeParse({ ...base, name_ta: 'அரசியல்' }).success, false);
});
test('bad post input is rejected', () => {
  assert.equal(v.postInput.safeParse({ title: 'ab', category_id: 'nope' }).success, false);
  assert.equal(v.postInput.safeParse({ title: 'நல்ல தலைப்பு', category_id: crypto.randomUUID(), cover_url: 'javascript:alert(1)' }).success, false);
});
test('publisher id format', () => {
  assert.equal(v.settingsInput.safeParse({ publisher_id: 'pub-1234567890123456' }).success, true);
  assert.equal(v.settingsInput.safeParse({ publisher_id: '<script>' }).success, false);
});

test('user input needs a strong password and a valid role', () => {
  assert.ok(v.userInput.safeParse({ email: 'A@b.com', password: 'a-long-enough-pass', role: 'writer' }).success);
  assert.ok(!v.userInput.safeParse({ email: 'a@b.com', password: 'short', role: 'writer' }).success);
  assert.ok(!v.userInput.safeParse({ email: 'a@b.com', password: 'a-long-enough-pass', role: 'root' }).success);
});

test('settings links must be https', () => {
  assert.ok(v.settingsInput.safeParse({ youtube_url: 'https://www.youtube.com/@x' }).success);
  assert.ok(v.settingsInput.safeParse({ app_url: '' }).success);
  assert.ok(!v.settingsInput.safeParse({ youtube_url: 'javascript:alert(1)' }).success);
});
