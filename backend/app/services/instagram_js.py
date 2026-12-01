PROFILE_JS = """
(() => {
  const out = { username: '', full_name: '', bio: '', posts_count: 0, followers: '', following: '', website: '' };
  try {
    const metaSpans = Array.from(document.querySelectorAll('header span, section span'));
    for (const s of metaSpans) {
      const t = (s.textContent || '').trim();
      if (t.includes('followers')) out.followers = t.replace(/followers/i, '').trim();
      if (t.includes('following')) out.following = t.replace(/following/i, '').trim();
      if (/^\\d[\\d,\\.]*$/.test(t) && !out.posts_count) out.posts_count = parseInt(t.replace(/,/g, ''), 10) || 0;
    }
    const h1 = document.querySelector('header h1, section h1, header h2, section h2');
    if (h1) out.full_name = h1.textContent?.trim() || '';
    const bioEl = document.querySelector('header span[dir="auto"], section span[dir="auto"]');
    if (bioEl && (bioEl.textContent || '').length < 300) out.bio = bioEl.textContent?.trim() || '';
    const link = document.querySelector('header a[href*="l.instagram"], section a[rel*="nofollow"]');
    if (link) out.website = link.getAttribute('href') || '';
    const title = document.title || '';
    const m = title.match(/\\(@([^)]+)\\)/);
    if (m) out.username = m[1];
  } catch (e) {
    out.error = String(e);
  }
  return out;
})()
"""

POSTS_JS = """
(() => {
  const seen = new Set();
  const posts = [];
  const root = document.querySelector('main') || document;
  const links = Array.from(root.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]'));
  for (const a of links) {
    const href = a.getAttribute('href') || '';
    const isReel = href.includes('/reel/');
    const isPost = href.includes('/p/');
    if (!isReel && !isPost) continue;
    const match = href.match(isReel ? /\\/reel\\/([^\\/\\?]+)/ : /\\/p\\/([^\\/\\?]+)/);
    if (!match) continue;
    const shortcode = match[1];
    const url = isReel
      ? `https://www.instagram.com/reel/${shortcode}/`
      : `https://www.instagram.com/p/${shortcode}/`;
    if (seen.has(url)) continue;
    seen.add(url);
    const img = a.querySelector('img');
    posts.push({
      url,
      shortcode,
      type: isReel ? 'reel' : 'post',
      caption: img?.getAttribute('alt') || '',
      imageUrl: img?.getAttribute('src') || '',
    });
  }
  return posts;
})()
"""

SCROLL_PROFILE_JS = """
(() => {
  const step = Math.max(window.innerHeight * 0.9, 1000);
  const main = document.querySelector('main');
  const postLinks = Array.from(
    document.querySelectorAll('a[href*="/p/"], a[href*="/reel/"]')
  );
  const last = postLinks[postLinks.length - 1];
  const targets = [];

  if (last) {
    last.scrollIntoView({ behavior: 'instant', block: 'end' });
    targets.push('scrollIntoView');
  }

  if (main && main.scrollHeight > main.clientHeight + 20) {
    main.scrollTop += step;
    targets.push('main');
  }

  window.scrollBy(0, step);
  document.documentElement.scrollTop += step;
  if (document.body) document.body.scrollTop += step;
  targets.push('window');

  return {
    targets,
    postLinkCount: postLinks.length,
    mainScrollTop: main ? main.scrollTop : null,
    windowY: window.scrollY,
  };
})()
"""

FIRST_POST_JS = """
(() => {
  const a = document.querySelector('a[href*="/p/"], a[href*="/reel/"]');
  return a ? a.href : null;
})()
"""

PREPARE_MEDIA_JS = """
(() => {
  const video = document.querySelector('video');
  if (video) {
    video.muted = true;
    const playPromise = video.play();
    if (playPromise && playPromise.catch) playPromise.catch(() => {});
    return { type: 'video', ready: video.readyState, paused: video.paused };
  }
  const img = document.querySelector('img[src*="cdninstagram"], img[src*="fbcdn"]');
  return { type: img ? 'image' : 'none', ready: true, paused: false };
})()
"""
