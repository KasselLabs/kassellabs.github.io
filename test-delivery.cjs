const test = require('node:test');
const assert = require('node:assert/strict');
const {
  acceptPayment,
  apiAddress,
  buildQuery,
  readUploadPassword,
  uploadVideo,
  validIntroId,
} = require('./src/delivery');

const checkout = 'https://payments.example.invalid/';
const api = 'https://api.example.invalid';
const frame = { src: checkout + '?app=custom-video', contentWindow: {} };
const payment = (amount = 15, currency = 'USD') => ({
  source: frame.contentWindow,
  origin: new URL(checkout).origin,
  data: {
    type: 'payment',
    action: 'success',
    payload: { finalAmount: amount, currency, details: 'not used' },
  },
});

test('accept the embedded checkout once, passing only totals including zero', () => {
  const totals = [];
  const receive = acceptPayment(frame, checkout, (item) => totals.push(item));
  receive(payment(0, 'brl'));
  receive(payment(40));
  assert.deepEqual(totals, [{ finalAmount: 0, currency: 'brl' }]);
});
test('only the mounted checkout window, exact origin and success payload qualify', () => {
  const totals = [];
  const receive = acceptPayment(frame, checkout, (item) => totals.push(item));
  for (const event of [
    { ...payment(), source: {} },
    { ...payment(), source: null },
    { ...payment(), origin: 'null' },
    { ...payment(), origin: checkout.slice(0, -1) + '.invalid' },
    { ...payment(), data: null },
    { ...payment(), data: { type: 'payment', action: 'success' } },
    { ...payment(), data: { ...payment().data, action: 'failure' } },
    { ...payment(), data: { ...payment().data, type: 'other' } },
    payment(-1),
    payment('20'),
    payment(Infinity),
    payment(NaN),
    payment(null),
    payment(5, 'USD!'),
    payment(5, null),
    payment(4, ['USD']),
  ])
    receive(event);
  for (const other of [
    null,
    { ...frame, src: 'https://other.example.invalid/' },
    { ...frame, contentWindow: null },
    { ...frame, src: 'invalid' },
  ]) {
    acceptPayment(other, checkout, (item) => totals.push(item))(payment());
  }
  for (const configured of [undefined, '', 'invalid', 'https://other.example.invalid/']) {
    acceptPayment(frame, configured, (item) => totals.push(item))(payment());
  }
  assert.deepEqual(totals, []);
  receive(payment());
  assert.deepEqual(totals, [{ finalAmount: 15, currency: 'USD' }]);
});
test('keep checkout parameters and order links deterministic', () => {
  assert.equal(
    buildQuery({ code: 'a-_9', app: 'custom-video', embed: true, amount: 0, fixedAmount: 'true' }),
    'amount=0&app=custom-video&code=a-_9&embed=true&fixedAmount=true',
  );
  assert.equal(
    buildQuery({ z: 'a b&=+/?!', a: undefined, b: ['yes', 'no'], n: null }),
    'b=yes&b=no&n&z=a%20b%26%3D%2B%2F%3F%21',
  );
});
test('use the current intro as one path component under the configured API', () => {
  assert.equal(validIntroId('sample-_V3l9-A'), true);
  for (const id of ['.', '..', 'a/b', 'a?b', 'a#b', '%25', '', null, undefined])
    assert.equal(validIntroId(id), false);
  assert.equal(
    apiAddress(api + '/', 'sample-_V3l9-A', 'get-signed-upload-url'),
    api + '/api/intro/get-signed-upload-url/sample-_V3l9-A',
  );
  assert.throws(() => apiAddress(api, 'a/b', 'get-signed-upload-url'));
  assert.throws(() => apiAddress('http://example.invalid', 'demo', 'get-signed-upload-url'));
});
test('an existing staff password is consumed once and storage errors allow manual sign-in', () => {
  const store = new Map([
    ['uploadVideoPassword', 'fixture'],
    ['other', 'saved'],
  ]);
  const browser = {
    localStorage: { getItem: (k) => store.get(k), removeItem: (k) => store.delete(k) },
  };
  assert.equal(readUploadPassword(browser), 'fixture');
  assert.equal(readUploadPassword(browser), '');
  assert.deepEqual([...store], [['other', 'saved']]);
  assert.equal(
    readUploadPassword({
      get localStorage() {
        throw new Error('disabled');
      },
    }),
    '',
  );
});
const id = 'sample-_V3l9-A';
const target = 'https://kassellabs.us-east-1.linodeobjects.com/custom-intro/' + id + '.mp4';
const signed = target + '?Content-Type=application%2Foctet-stream&x-amz-acl=public-read&sig=sample';
const file = { type: 'video/mp4' };
const mockUpload = (badStep = -1, url = signed) => {
  const calls = [];
  const request = async (endpoint, options) => {
    calls.push({ endpoint, ...options });
    return {
      ok: calls.length !== badStep,
      status: calls.length === badStep ? 403 : 200,
      json: async () => ({ uploadPath: url, finished: true }),
    };
  };
  return { calls, start: () => uploadVideo(request, api, id, 'fixture', file) };
};
test('only the API receives staff authorization, never the file store, URL or referrer', async () => {
  const { calls, start } = mockUpload();
  await start();
  assert.deepEqual(
    calls.map((call) => call.method),
    ['GET', 'PUT', 'POST'],
  );
  assert.deepEqual(
    calls.map((call) => call.endpoint),
    [
      api + '/api/intro/get-signed-upload-url/' + id,
      signed,
      api + '/api/intro/notify-upload-finished/' + id,
    ],
  );
  for (const call of calls) {
    assert.equal(call.redirect, 'error');
    assert.equal(call.cache, 'no-store');
    assert.equal(call.referrerPolicy, 'no-referrer');
    assert.equal(call.credentials, 'omit');
    assert.ok(!call.endpoint.includes('fixture'));
  }
  assert.equal(calls[0].headers.secret, 'fixture');
  assert.equal(calls[2].headers.secret, 'fixture');
  assert.deepEqual(calls[1].headers, {
    'Content-Type': 'application/octet-stream',
    'X-AMZ-ACL': 'public-read',
  });
  assert.equal(calls[1].body, file);
});
test('reject untrusted, insecure or mismatched storage destinations before sending the file', async () => {
  for (const url of [
    '',
    signed.replace('https:', 'http:'),
    signed.replace('com/', 'com.invalid/'),
    signed.replace(id, 'other'),
    signed.replace('https://', 'https://staff@'),
  ]) {
    const { calls, start } = mockUpload(-1, url);
    await assert.rejects(start);
    assert.equal(calls.length, 1);
  }
});
test('stop on upstream errors, retaining password on storage-only denial', async () => {
  for (const step of [1, 2, 3]) {
    const { calls, start } = mockUpload(step);
    await assert.rejects(start, (error) => Boolean(error.unauthorized) === (step !== 2));
    assert.equal(calls.length, step);
  }
  await assert.rejects(
    () =>
      uploadVideo(
        async () => {
          throw new Error('offline');
        },
        api,
        id,
        'fixture',
        file,
      ),
    /offline/,
  );
});

test('private upload headers include the bare route, directory and static HTML', () => {
  const { headers } = require('./vercel.json');
  for (const path of ['/upload-video', '/upload-video/', '/upload-video/index.html']) {
    const matched = headers.filter((rule) => new RegExp('^' + rule.source + '$').test(path));
    const policy = new Map(
      matched.flatMap((rule) => rule.headers.map(({ key, value }) => [key.toLowerCase(), value]))
    );
    assert.equal(policy.get('cache-control'), 'private, no-store', path);
    assert.equal(policy.get('referrer-policy'), 'no-referrer', path);
    assert.equal(policy.get('x-content-type-options'), 'nosniff', path);
  }
});
