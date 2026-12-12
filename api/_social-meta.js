'use strict';

class MetaError extends Error {
  constructor(code, retryable, uncertain = false) {
    super(code ? 'Meta returned error ' + code + '.' : 'Meta could not confirm the request.');
    this.retryable = retryable;
    this.uncertain = uncertain;
  }
}

async function graph(config, token, path, fields, options = {}) {
  const url = new URL(path, 'https://graph.facebook.com/' + config.version + '/');
  let body;
  if (options.post) body = new URLSearchParams(fields);
  else for (const [key, value] of Object.entries(fields || {})) url.searchParams.set(key, value);
  let response;
  try {
    response = await fetch(url, {
      method: options.post ? 'POST' : 'GET',
      headers: { Authorization: 'Bearer ' + token },
      body,
      redirect: 'error',
      signal: AbortSignal.timeout(12000),
    });
  } catch { throw new MetaError(null, true, !!options.publishes); }
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.error) {
    const retryable = response.status === 429 || response.status >= 500 || !!data?.error?.is_transient;
    throw new MetaError(data?.error?.code, retryable, !!options.publishes && (retryable || !data));
  }
  return data;
}

async function progressMeta(config, platform, item, stage, assetUrl, saveStage) {
  const { account, token } = config[platform];
  const post = (path, fields, publishes = false) => graph(config, token, path, fields, { post: true, publishes });
  const get = (path, fields) => graph(config, token, path, fields);
  const update = (phase, fields = {}) => saveStage({ ...stage, phase, ...fields });
  const { kind, caption } = item;
  if (stage.phase === 'waiting') {
    if (platform === 'instagram') {
      const fields = kind === 'reel' ? { media_type: 'REELS', video_url: assetUrl, share_to_feed: 'true' }
        : kind === 'story' ? { media_type: 'STORIES', image_url: assetUrl } : { image_url: assetUrl };
      if (kind !== 'story' && caption) fields.caption = caption;
      const created = await post(account + '/media', fields);
      if (!created.id) throw new MetaError(null, true);
      await update('container', { remote: created.id });
      return;
    }
    if (kind === 'reel') {
      const created = await post(account + '/video_reels', { upload_phase: 'start' });
      if (!created.video_id || !created.upload_url) throw new MetaError(null, true);
      const upload = new URL(created.upload_url);
      if (upload.origin !== 'https://rupload.facebook.com') throw new Error('Facebook returned an invalid upload URL.');
      await update('upload', { remote: created.video_id, upload: upload.href });
      return;
    }
    if (kind === 'story') {
      const photo = await post(account + '/photos', { url: assetUrl, published: 'false' });
      if (!photo.id) throw new MetaError(null, true);
      await update('container', { remote: photo.id });
      return;
    }
    await update('sending');
    const photo = await post(account + '/photos', { url: assetUrl, caption: caption || '' }, true);
    if (!photo.post_id && !photo.id) throw new MetaError(null, false, true);
    await update('published', { remote: photo.post_id || photo.id });
    return;
  }

  if (platform === 'instagram') {
    const container = await get(stage.remote, { fields: 'status_code' });
    if (container.status_code === 'PUBLISHED') { await update('published'); return; }
    if (container.status_code === 'ERROR' || container.status_code === 'EXPIRED') {
      await update('failed', { message: 'Instagram could not process this media.' });
      return;
    }
    if (stage.phase === 'sending' || stage.phase === 'review') {
      await update('review', { message: 'Instagram has not confirmed publishing. Check the account before resending.' });
      return;
    }
    if (container.status_code !== 'FINISHED') return;
    await update('sending');
    const published = await post(account + '/media_publish', { creation_id: stage.remote }, true);
    if (!published.id) throw new MetaError(null, false, true);
    await update('published', { remote: published.id });
    return;
  }

  if (kind === 'story' && stage.phase === 'container') {
    await update('sending');
    const published = await post(account + '/photo_stories', { photo_id: stage.remote }, true);
    if (!published.success && !published.post_id) throw new MetaError(null, false, true);
    await update('published', { remote: published.post_id || stage.remote });
    return;
  }
  if (kind === 'reel' && stage.phase === 'upload') {
    const response = await fetch(stage.upload, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(19000),
      headers: { Authorization: 'OAuth ' + token, file_url: assetUrl },
    }).catch(() => null);
    const result = response?.ok && await response.json().catch(() => null);
    if (!result?.success) throw new MetaError(null, !response || response.status >= 500 || response.status === 429);
    await update('ready', { upload: undefined });
    return;
  }
  if (kind === 'reel' && stage.phase === 'ready') {
    await update('sending');
    const result = await post(account + '/video_reels', {
      upload_phase: 'finish', video_id: stage.remote, video_state: 'PUBLISHED', description: caption || '',
    }, true);
    if (!result.success) throw new MetaError(null, false, true);
    await update('confirm');
    return;
  }
  if (kind === 'reel' && ['confirm', 'sending', 'review'].includes(stage.phase)) {
    const status = (await get(stage.remote, { fields: 'status' })).status || {};
    if (status.publishing_phase?.publish_status === 'published') { await update('published'); return; }
    if (status.video_status === 'error' || status.publishing_phase?.status === 'error') {
      await update('failed', { message: 'Facebook could not process this reel.' });
      return;
    }
    if (stage.phase === 'sending') await update('review', { message: 'Facebook has not confirmed publishing. Check the Page before resending.' });
    return;
  }
  await update('review', { message: 'Facebook has not confirmed publishing. Check the Page before resending.' });
}

async function caption(config, brief, kind) {
  const result = await fetch('https://api.openai.com/v1/responses', {
    method: 'POST', signal: AbortSignal.timeout(18000), redirect: 'error',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + config.aiKey },
    body: JSON.stringify({
      model: config.aiModel,
      instructions: 'Write a concise Instagram and Facebook caption for Ashtavakra Media, a digital marketing agency in India. Return only the caption. Preserve the brief’s language, avoid unsupported statistics or guarantees, and avoid excessive hashtags.',
      input: `Format: ${kind}\nBrief: ${brief}`,
      max_output_tokens: 320,
      store: false,
    }),
  }).catch(() => null);
  const data = result?.ok && await result.json().catch(() => null);
  const text = data?.output?.flatMap((item) => item.content || []).filter((part) => part.type === 'output_text').map((part) => part.text).join('\n').trim();
  if (!text) throw new Error('The AI service could not draft a caption.');
  return text.slice(0, 2000);
}

async function suggestSlots(config) {
  const { account, token } = config.instagram;
  const result = await graph(config, token, account + '/media', {
    fields: 'timestamp,like_count,comments_count,media_product_type', limit: '50',
  });
  const bins = { post: new Map(), reel: new Map() };
  for (const row of result.data || []) {
    const kind = row.media_product_type === 'REELS' ? 'reel' : row.media_product_type === 'FEED' ? 'post' : null;
    const timestamp = Date.parse(row.timestamp);
    if (!kind || !Number.isFinite(timestamp) || Date.now() - timestamp > 90 * 86400000) continue;
    const localHour = new Date(timestamp + 330 * 60000).getUTCHours();
    const hour = Math.floor(localHour / 2) * 2;
    let bin = bins[kind].get(hour);
    if (!bin) { bin = []; bins[kind].set(hour, bin); }
    bin.push((row.like_count || 0) + (row.comments_count || 0));
  }
  return Object.fromEntries(Object.entries(bins).map(([kind, hours]) => {
    const candidates = [...hours.entries()].filter(([, samples]) => samples.length >= 3).map(([hour, samples]) => {
      samples.sort((a, b) => a - b);
      return { hour, observations: samples.length, engagement: samples[Math.floor(samples.length / 2)] };
    });
    candidates.sort((a, b) => b.engagement - a.engagement || b.observations - a.observations);
    const best = candidates[0];
    return [kind, best ? { time: String(best.hour + 1).padStart(2, '0') + ':00', observations: best.observations } : null];
  }));
}
module.exports = { progressMeta, caption, suggestSlots, MetaError };
