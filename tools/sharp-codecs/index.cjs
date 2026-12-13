// Gatsby 2's optional JPEG and PNG optimizers accept imagemin plugins.
// Use the Sharp/libvips codecs already installed by the site, without
// additional binary downloads or native compilation during install.
const sharp = require('sharp');

module.exports =
  (options = {}) =>
  async (input) => {
    const image = sharp(input);
    const { format } = await image.metadata();
    if (format === 'png') {
      const range = options.quality;
      const quality = Array.isArray(range) ? Math.round(range[1] * 100) : 100;
      const effort = options.speed ? Math.max(1, 11 - options.speed) : 7;
      if (options.strip === false) image.keepMetadata();
      return image.png({ palette: true, quality, effort }).toBuffer();
    }
    if (format === 'jpeg') {
      const { quality = 80, progressive = true } = options;
      return image.jpeg({ mozjpeg: true, quality, progressive }).toBuffer();
    }
    return input;
  };
