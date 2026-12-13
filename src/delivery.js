// Shared by the Gatsby pages and the offline Node contract tests.
function acceptPayment(frame, configuredUrl, onSuccess) {
  let origin;
  let completed = false;
  try {
    const url = new URL(configuredUrl);
    if (url.protocol === 'https:' && frame && new URL(frame.src).origin === url.origin) {
      origin = url.origin;
    }
  } catch {
    // An unconfigured preview must not trust messages from any parent or sibling frame.
  }
  return (event) => {
    if (completed || !origin || event.origin !== origin
      || !frame.contentWindow || event.source !== frame.contentWindow) return;
    const { data } = event;
    if (data?.type !== 'payment' || data.action !== 'success' || !data.payload) return;
    const { finalAmount, currency } = data.payload;
    if (!Number.isFinite(finalAmount) || finalAmount < 0
      || typeof currency !== 'string' || !/^[A-Za-z]{3}$/.test(currency)) return;
    completed = true;
    onSuccess({ finalAmount, currency });
  };
}

function escapeQuery(value) {
  return encodeURIComponent(value).replace(/[!'()*]/g, (character) => (
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`
  ));
}

function buildQuery(params) {
  const parts = [];
  Object.keys(params).sort().forEach((key) => {
    const name = escapeQuery(key);
    const values = Array.isArray(params[key]) ? params[key] : [params[key]];
    values.forEach((value) => {
      if (value === undefined) return;
      parts.push(value === null ? name : `${name}=${escapeQuery(value)}`);
    });
  });
  return parts.join('&');
}

function validIntroId(id) {
  return typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id);
}

function apiAddress(api, id, action) {
  const url = new URL(api);
  if (!validIntroId(id) || url.protocol !== 'https:' || url.username || url.password
    || !['get-signed-upload-url', 'notify-upload-finished'].includes(action)) {
    throw new Error('Invalid upload settings');
  }
  return new URL(`/api/intro/${action}/${id}`, url.origin).href;
}

function readUploadPassword(browser) {
  try {
    const key = 'uploadVideoPassword';
    const password = browser.localStorage.getItem(key);
    browser.localStorage.removeItem(key);
    return password && password !== 'null' ? password : '';
  } catch {
    return '';
  }
}

async function uploadVideo(request, api, id, password, file) {
  const options = {
    cache: 'no-store',
    credentials: 'omit',
    redirect: 'error',
    referrerPolicy: 'no-referrer',
  };
  async function callApi(method, action) {
    const response = await request(apiAddress(api, id, action), {
      ...options,
      method,
      headers: { secret: password },
    });
    if (!response.ok) {
      const error = new Error('Upload request failed');
      error.unauthorized = response.status === 401 || response.status === 403;
      throw error;
    }
    return response.json();
  }
  const { uploadPath } = await callApi('GET', 'get-signed-upload-url');
  const target = new URL(uploadPath);
  if (target.username || target.password || target.hash
    || target.origin !== 'https://kassellabs.us-east-1.linodeobjects.com'
    || target.pathname !== `/custom-intro/${id}.mp4`) {
    throw new Error('Invalid upload destination');
  }
  const headers = {
    'Content-Type': target.searchParams.get('Content-Type') || 'application/octet-stream',
  };
  const acl = target.searchParams.get('x-amz-acl');
  if (acl) headers['X-AMZ-ACL'] = acl;
  const saved = await request(uploadPath, {
    ...options, method: 'PUT', headers, body: file,
  });
  if (!saved.ok) throw new Error('Video upload failed');
  const result = await callApi('POST', 'notify-upload-finished');
  if (result?.finished !== true) throw new Error('Upload confirmation failed');
}

module.exports = {
  acceptPayment, apiAddress, buildQuery, readUploadPassword, uploadVideo, validIntroId,
};
