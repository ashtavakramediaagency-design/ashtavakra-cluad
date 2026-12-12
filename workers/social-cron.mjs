export default {
  async scheduled(_event, env) {
    if (!env.SOCIAL_CRON_SECRET) throw new Error('SOCIAL_CRON_SECRET is missing');
    const response = await fetch('https://ashtavakramedia.agency/api/social?mode=dispatch', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + env.SOCIAL_CRON_SECRET },
      redirect: 'error',
      signal: AbortSignal.timeout(115000),
    });
    if (!response.ok) throw new Error('Social dispatcher returned HTTP ' + response.status);
    await response.body?.cancel();
  },
};
