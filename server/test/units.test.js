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

test('page tags: values are escaped and JSON-LD cannot break out of its script tag', async () => {
  const { fillTemplate } = await import('../src/render.js');
  const tpl = '<html><head><title>x</title><meta name="description" content="x"></head><body><div id="root"></div></body></html>';
  const out = fillTemplate(tpl, { site: 'S', title: 'A "quoted" <b>title</b>', ogTitle: 'T', desc: 'd & <i>', url: 'https://e.com/a/x', image: 'https://e.com/i.png',
    type: 'article', robots: 'index, follow', extra: '', ld: { headline: '</script><script>alert(1)</script>' }, body: '<h1>B</h1>' });
  assert.ok(out.includes('<title>A &quot;quoted&quot; &lt;b&gt;title&lt;/b&gt;</title>'));
  assert.ok(out.includes('content="d &amp; &lt;i&gt;"'));
  assert.ok(!out.includes('</script><script>alert(1)'), 'JSON-LD must escape <');
  assert.ok(out.includes('<link rel="canonical" href="https://e.com/a/x">'));
  assert.ok(out.includes('<noscript><div class="wrap page"><h1>B</h1></div></noscript>'));
});

test('Google Analytics tags only when a measurement id is set', async () => {
  const { fillTemplate } = await import('../src/render.js');
  const { gaScript } = await import('../src/routes/seo.js');
  const tpl = '<html><head><title>x</title></head><body><div id="root"></div></body></html>';
  const pg = { site: 'S', title: 't', ogTitle: 't', desc: '', url: 'https://e.com/', image: 'https://e.com/i.png', type: 'website', robots: 'index', extra: '', ld: null, body: '' };
  assert.ok(!fillTemplate(tpl, pg, '').includes('googletagmanager'));
  const on = fillTemplate(tpl, pg, 'G-ABC123');
  assert.ok(on.includes('<script src="/ga.js"></script>'));
  assert.ok(on.includes('https://www.googletagmanager.com/gtag/js?id=G-ABC123'));
  const js = gaScript('G-ABC123');
  assert.ok(js.includes('"G-ABC123"') && js.includes('send_page_view:false') && js.includes("'consent','default'"));
});

test('owner name and bio settings are accepted, too long is refused', () => {
  assert.ok(v.settingsInput.safeParse({ owner_name: 'பிரதீஷ்', owner_bio: 'தொழில்நுட்ப எழுத்தாளர்' }).success);
  assert.ok(!v.settingsInput.safeParse({ owner_name: 'x'.repeat(81) }).success);
});
