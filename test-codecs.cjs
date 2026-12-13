const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { createRequire } = require('node:module');

const plugin = createRequire(require.resolve('gatsby-plugin-sharp/process-file'));
const sharp = require('sharp');

test('the locked Gatsby plugins use the local codecs and the same Sharp runtime', () => {
  const lock = require('./package-lock.json');
  for (const name of ['imagemin-mozjpeg', 'imagemin-pngquant']) {
    assert.equal(plugin.resolve(name), require.resolve('./tools/sharp-codecs/index.cjs'));
  }
  assert.equal(plugin.resolve('sharp'), require.resolve('sharp'));
  for (const name of ['mozjpeg', 'pngquant-bin', 'bin-build', 'decompress']) {
    assert.ok(
      !Object.keys(lock.packages).some((key) => key.endsWith('node_modules/' + name)),
      name,
    );
  }
});

for (const format of ['png', 'jpg']) {
  test('Gatsby generates ' + format + ' thumbnails without external tools', async (t) => {
    const dir = await mkdtemp(join(tmpdir(), 'gatsby-codec-'));
    t.after(() => rm(dir, { recursive: true, force: true }));
    const { processFile } = require('gatsby-plugin-sharp/process-file');
    const input = join(dir, 'input.' + format);
    const outputPath = join(dir, 'output.' + format);
    const png = format === 'png';
    const source = sharp({
      create: {
        width: 64,
        height: 48,
        channels: png ? 4 : 3,
        background: { r: 31, g: 123, b: 213, alpha: png ? 0.5 : 1 },
      },
    });
    await source.withMetadata().toFile(input);
    const args = { width: 32, height: 24, quality: 75, toFormat: format, jpegProgressive: true };
    await Promise.all(
      processFile(input, [{ outputPath, args }], {
        defaultQuality: 75,
        stripMetadata: true,
        failOnError: true,
        useMozJpeg: true,
      }),
    );
    const rendered = sharp(outputPath);
    const meta = await rendered.metadata();
    assert.equal(meta.format, png ? 'png' : 'jpeg');
    assert.equal(meta.width, 32);
    assert.equal(meta.height, 24);
    assert.equal(meta.exif, undefined);
    if (png) assert.equal(meta.hasAlpha, true);
    else assert.equal(meta.isProgressive, true);
    const pixel = await rendered.raw().toBuffer();
    const expected = png ? [31, 123, 213, 128] : [31, 123, 213];
    assert.ok(expected.every((value, i) => Math.abs(pixel[i] - value) < 6));
  });
}
