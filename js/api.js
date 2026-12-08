async function fetchPlayerFromApi(rawTag) {
  const cleanTag = rawTag.trim().toUpperCase().replace(/^#/, '');
  if (!cleanTag) {
    showToast(t('toastEnterTag'), 'warning');
    return;
  }

  const cleanBaseUrl = (DEFAULT_PROXY_URL || '').trim().replace(/\/$/, '');
  if (!cleanBaseUrl) {
    showToast(t('toastProxyNotConfigured'), 'warning');
    return;
  }

  const btn = document.getElementById('btnFetchPlayer');
  const btnText = document.getElementById('btnFetchText');
  btn.disabled = true;
  btnText.textContent = t('fetchingBtn');

  try {
    const endpoint = `${cleanBaseUrl}/players/%23${encodeURIComponent(cleanTag)}`;
    const response = await fetch(endpoint, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });

    if (!response.ok) {
      let errDetail = `HTTP ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson.reason || errJson.message) {
          errDetail += `: ${errJson.reason || errJson.message}`;
        }
      } catch (_) {}
      throw new Error(errDetail);
    }

    const data = await response.json();
    processPlayerPayload(data);
    showToast(t('toastLoadedPlayer', data.name, data.tag), 'success');
  } catch (err) {
    console.error(err);
    showToast(t('toastApiError', err.message), 'error');
  } finally {
    btn.disabled = false;
    btnText.textContent = t('fetchBtn');
  }
}
