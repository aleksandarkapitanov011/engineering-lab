/** Encode a local material map as a mipmapped Basis Universal KTX2 texture. */
import { readFileSync, writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { encodeToKTX2 } from 'ktx2-encoder';

const [input, output, role] = process.argv.slice(2);
if (!input || !output?.endsWith('.ktx2') || !['color', 'normal', 'linear'].includes(role)) {
  throw new Error('Usage: <input.png> <output.ktx2> color|normal|linear');
}
const bytes = await encodeToKTX2(readFileSync(input), {
  isUASTC: true, generateMipmap: true, isNormalMap: role === 'normal',
  isPerceptual: role === 'color', isSetKTX2SRGBTransferFunc: role === 'color',
  imageDecoder: async buffer => {
    const { data, info } = await sharp(buffer).toColourspace('srgb').ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    if (info.width % 4 || info.height % 4) throw new Error('Use dimensions divisible by four for glTF.');
    return { data: new Uint8Array(data), width: info.width, height: info.height };
  },
});
if (!Buffer.from(bytes).subarray(0, 12).equals(Buffer.from('ab4b5458203230bb0d0a1a0a', 'hex'))) throw new Error('Invalid KTX2');
writeFileSync(output, bytes, { flag: 'wx' });
console.log(output, bytes.length, 'bytes');
