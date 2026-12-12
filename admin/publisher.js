(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const timeZone = 'Asia/Kolkata';
  const fallback = { post: '12:30', reel: '19:00', story: '09:00' };
  const targetNames = { instagram: 'Instagram', facebook: 'Facebook' };
  const typeNames = { post: 'Photo post', reel: 'Reel', story: 'Photo story' };
  const kindTypes = { post: 'image/jpeg', reel: 'video/mp4', story: 'image/jpeg' };
  const phaseNames = { waiting: 'Scheduled', container: 'Processing media', upload: 'Uploading', ready: 'Preparing to publish', sending: 'Publishing', confirm: 'Checking publication', published: 'Published', failed: 'Failed', review: 'Needs verification' };
  const stateNames = { scheduled: 'Scheduled', cancelled: 'Cancelled', processing: 'Processing', published: 'Published', failed: 'Check results', expired: 'Expired', review: 'Needs verification' };
  const formatDate = new Intl.DateTimeFormat('en-IN', { timeZone, dateStyle: 'medium', timeStyle: 'short' });
  let current, chosen, pack, pending, busy = false, loaded = false;
  const uploaded = {};
  const note = (text) => { $('publish-note').textContent = text; };
  const kind = () => $('publish-kind').value;
  const action = (action, data = {}) => api('/api/social', JSON.stringify({ action, ...data }), 'application/json');

  async function api(route, body, type) {
    const response = await window.AshtavakraStudio.fetch(route, { method: 'POST', headers: { 'Content-Type': type }, body });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || 'The publishing service is unavailable.');
    return result;
  }
  function disable() {
    const format = kind();
    $('queue-button').disabled = busy || !(format === 'pack' ? pack : chosen) || !current?.media || !['instagram', 'facebook'].some((name) => current?.[name] && $('publish-' + name).checked);
    $('generate-caption').disabled = busy || !current?.ai || !$('publish-brief').value.trim() || format === 'story';
    $('suggest-time').disabled = busy || !current?.instagram || format === 'story';
    $('publish-design').hidden = format === 'reel' || format === 'pack';
    $('publish-upload').hidden = format === 'pack';
    $('publish-design').disabled = busy;
    $('publish-day').disabled = busy || $('next-slot').checked;
    $('publish-file').disabled = busy;
    const packMode = format === 'pack';
    $('time-label').hidden = packMode;
    $('publish-time').disabled = busy || packMode;
    $('pack-times').hidden = !packMode;
    for (const name of Object.keys(fallback)) {
      $('time-' + name).required = packMode;
      $('time-' + name).disabled = busy || !packMode;
    }
    for (const id of ['publish-kind', 'next-slot', 'publish-caption', 'publish-brief']) $(id).disabled = busy;
    for (const name of ['instagram', 'facebook']) $('publish-' + name).disabled = busy || !current?.[name];
  }
  function selectFile(file) {
    if (file && file.type !== kindTypes[kind()]) throw new Error(kind() === 'reel' ? 'Choose an H.264 MP4 reel.' : 'Choose a JPEG photo.');
    if (file?.size > 40 * 1024 * 1024) throw new Error('Choose a file smaller than 40 MB.');
    chosen = file;
    delete uploaded[kind()];
    $('publish-filename').textContent = kind() === 'pack' ? 'One JPEG post, one MP4 reel and one JPEG story prepared from the current reel.'
      : file?.name || (kind() === 'reel' ? 'Select a 9:16 MP4.' : 'Choose a JPEG or use your design.');
    disable();
  }
  function updateFormat() {
    const format = kind();
    selectFile(null);
    $('publish-file').accept = kindTypes[format];
    $('publish-time').value = fallback[format] || '';
    $('caption-label').hidden = $('brief-label').hidden = $('generate-caption').hidden = format === 'story';
    disable();
  }
  function list(items) {
    $('queue-empty').hidden = items.length > 0;
    $('queue-list').replaceChildren(...items.map((item) => {
      const row = document.createElement('li');
      const title = document.createElement('strong');
      title.textContent = typeNames[item.kind] + ' · ' + formatDate.format(item.scheduledAt) + ' IST';
      const state = document.createElement('p');
      state.textContent = stateNames[item.state] + (item.message ? ' · ' + item.message : '');
      row.append(title, state);
      for (const [name, stage] of Object.entries(item.targets)) {
        const platform = document.createElement('p');
        platform.textContent = targetNames[name] + ' · ' + phaseNames[stage.phase] + (stage.message ? ' · ' + stage.message : '');
        row.append(platform);
      }
      if (item.state === 'scheduled') {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = 'Cancel slot';
        button.onclick = async () => {
          button.disabled = true;
          try { await action('cancel', { id: item.id }); await refresh(); }
          catch (error) { note(error.message); button.disabled = false; }
        };
        row.append(button);
      }
      return row;
    }));
  }
  async function refresh() {
    if (pending) return pending;
    pending = (async () => {
      try {
        const { status, items } = await action('status');
        current = status;
        loaded = true;
        const ready = status.enabled && status.media && status.cron && status.lastRun && Date.now() - status.lastRun < 20 * 60000;
        const accounts = ['instagram', 'facebook'].filter((name) => status[name]).map((name) => targetNames[name]);
        $('connections').textContent = [
          accounts.length ? 'Configured accounts: ' + accounts.join(' and ') + '.' : 'Connect your Instagram professional account and Facebook Page in the hosting settings.',
          status.media ? '' : 'Cloudflare R2 media storage needs to be connected.',
          ready ? 'The scheduler is running.' : 'Automatic publishing is inactive.',
          status.ai ? '' : 'The AI caption service needs a connection.',
        ].filter(Boolean).join(' ');
        list(items);
      } catch (error) {
        $('connections').textContent = error.message;
        current = null;
      } finally { pending = null; disable(); }
    })();
    return pending;
  }
  async function inspectFile(file, format) {
    if (file.type === 'image/jpeg') {
      const image = await createImageBitmap(file);
      const aspect = image.width / image.height;
      image.close();
      if (format === 'post' && (aspect < .75 || aspect > 1.92)) throw new Error('Choose a feed photo between 3:4 and 1.91:1, or use your design to fit the canvas.');
      if (format === 'story' && (aspect < .54 || aspect > .59)) throw new Error('Choose a vertical 9:16 story, or use your design to fit the canvas.');
      if (file.size > 8 * 1024 * 1024) throw new Error('Choose a JPEG under 8 MB.');
      return;
    }
    const video = document.createElement('video');
    const url = URL.createObjectURL(file);
    try {
      const timeout = setTimeout(() => video.onerror?.(), 6000);
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = () => { clearTimeout(timeout); resolve(); };
        video.onerror = () => { clearTimeout(timeout); reject(new Error('This browser could not read the MP4.')); };
        video.preload = 'metadata';
        video.src = url;
      });
      const ratio = video.videoWidth / video.videoHeight;
      if (ratio < .54 || ratio > .59 || video.videoWidth < 540) throw new Error('Choose a 9:16 reel at 540 px wide or larger.');
      if (Number.isFinite(video.duration) && (video.duration < 4 || video.duration > 90)) throw new Error('Choose a reel between 4 and 90 seconds.');
    } finally {
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    }
  }
  $('publish-kind').onchange = updateFormat;
  $('next-slot').onchange = disable;
  $('publish-day').min = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10);
  $('publish-day').value = $('publish-day').min;
  $('publish-brief').oninput = disable;
  for (const name of ['instagram', 'facebook']) $('publish-' + name).onchange = disable;
  $('publish-file').onchange = (event) => {
    const file = event.target.files[0];
    event.target.value = '';
    try { if (file) { selectFile(file); note(''); } }
    catch (error) { note(error.message); }
  };
  $('publish-design').onclick = async () => {
    if (!window.AshtavakraStudio.hasDesign()) { note('Add a layer in Design first.'); return; }
    try {
      const format = kind();
      const file = await window.AshtavakraStudio.exportDesign('image/jpeg', true, format);
      if (kind() === format) { selectFile(file); note('Design prepared for publishing.'); }
    } catch (error) { note(error.message); }
  };
  $('generate-caption').onclick = async () => {
    busy = true; disable(); note('Drafting caption…');
    try {
      const result = await action('caption', { kind: kind() === 'pack' ? 'post' : kind(), brief: $('publish-brief').value });
      $('publish-caption').value = result.caption;
      note('Caption drafted. You can edit it before scheduling.');
    } catch (error) { note(error.message); }
    finally { busy = false; disable(); }
  };
  $('suggest-time').onclick = async () => {
    busy = true; disable(); note('Checking recent Instagram engagement…');
    try {
      const { suggestions } = await action('timing');
      if (kind() === 'pack') {
        const available = ['post', 'reel'].filter((name) => suggestions[name]);
        for (const name of available) $('time-' + name).value = suggestions[name].time;
        note(available.length ? 'Applied the time windows with enough Instagram history.' : 'There is limited Instagram history. Choose times for your audience.');
        return;
      }
      const pick = suggestions[kind()];
      if (pick) {
        $('publish-time').value = pick.time;
        note('Suggested from ' + pick.observations + ' recent posts in this time window.');
      } else note('There is limited history for this format. Choose a time for your audience.');
    } catch (error) { note(error.message); }
    finally { busy = false; disable(); }
  };
  $('publish-form').onsubmit = async (event) => {
    event.preventDefault();
    const format = kind();
    const files = format === 'pack' ? pack : chosen && { [format]: chosen };
    if (busy || !files) return;
    busy = true; disable();
    try {
      note('Checking media…');
      for (const [name, file] of Object.entries(files)) {
        if (uploaded[name]?.file === file) continue;
        await inspectFile(file, name);
        note('Uploading media to the publishing queue…');
        const { id } = await api('/api/social?mode=upload', file, file.type);
        uploaded[name] = { id, file };
      }
      const details = format === 'pack'
        ? { mediaIds: Object.fromEntries(Object.keys(files).map((name) => [name, uploaded[name].id])), times: Object.fromEntries(Object.keys(files).map((name) => [name, $('time-' + name).value])) }
        : { kind: format, mediaId: uploaded[format].id, time: $('publish-time').value };
      const { item, items } = await action(format === 'pack' ? 'schedulePack' : 'schedule', {
        ...details, nextFree: $('next-slot').checked, day: $('publish-day').value,
        caption: $('publish-caption').value, brief: $('publish-brief').value,
        targets: ['instagram', 'facebook'].filter((name) => current[name] && $('publish-' + name).checked),
      });
      for (const name of Object.keys(files)) delete uploaded[name];
      if (format === 'pack') {
        pack = null;
        $('publish-kind').querySelector('[value="pack"]').disabled = true;
        $('publish-kind').value = 'post';
        updateFormat();
      } else selectFile(null);
      $('publish-caption').value = $('publish-brief').value = '';
      note(items ? 'Post, reel and story scheduled. The queue shows their times in India.' : 'Scheduled for ' + formatDate.format(item.scheduledAt) + ' IST.');
      await refresh();
    } catch (error) { note(error.message); }
    finally { busy = false; disable(); }
  };
  $('refresh-queue').onclick = refresh;
  document.addEventListener('studio:publisher', () => { if (!loaded) void refresh(); });
  document.addEventListener('studio:reel-ready', (event) => {
    $('publish-kind').value = 'reel';
    updateFormat();
    try { selectFile(event.detail); note('Reel ready to schedule.'); }
    catch (error) { note(error.message); }
  });
  document.addEventListener('studio:pack-ready', (event) => {
    pack = event.detail;
    $('publish-kind').querySelector('[value="pack"]').disabled = false;
    $('publish-kind').value = 'pack';
    updateFormat();
    note('Choose a day, times and accounts for the three items.');
  });
  updateFormat();
})();
