import { Buffer } from 'node:buffer';
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { PNG } from 'pngjs';

const size = 256;
const outputDirectory = path.resolve(import.meta.dirname, '..', 'build');
const source = PNG.sync.read(readFileSync(path.join(outputDirectory, 'lunavex-logo.png')));
const icon = new PNG({ width: size, height: size });

function channelAt(x, y, channel) {
  const safeX = Math.max(0, Math.min(source.width - 1, x));
  const safeY = Math.max(0, Math.min(source.height - 1, y));
  return source.data[(safeY * source.width + safeX) * 4 + channel];
}

for (let y = 0; y < size; y += 1) {
  for (let x = 0; x < size; x += 1) {
    const sourceX = ((x + 0.5) * source.width) / size - 0.5;
    const sourceY = ((y + 0.5) * source.height) / size - 0.5;
    const x0 = Math.floor(sourceX);
    const y0 = Math.floor(sourceY);
    const horizontal = sourceX - x0;
    const vertical = sourceY - y0;
    const target = (y * size + x) * 4;

    for (let channel = 0; channel < 4; channel += 1) {
      const top = channelAt(x0, y0, channel) * (1 - horizontal) + channelAt(x0 + 1, y0, channel) * horizontal;
      const bottom = channelAt(x0, y0 + 1, channel) * (1 - horizontal) + channelAt(x0 + 1, y0 + 1, channel) * horizontal;
      icon.data[target + channel] = Math.round(top * (1 - vertical) + bottom * vertical);
    }
  }
}

const png = PNG.sync.write(icon, { colorType: 6 });
const iconHeader = Buffer.from([0, 0, 1, 0, 1, 0]);
const iconEntry = Buffer.alloc(16);
iconEntry[0] = 0;
iconEntry[1] = 0;
iconEntry.writeUInt16LE(1, 4);
iconEntry.writeUInt16LE(32, 6);
iconEntry.writeUInt32LE(png.length, 8);
iconEntry.writeUInt32LE(22, 12);

writeFileSync(path.join(outputDirectory, 'icon.png'), png);
writeFileSync(path.join(outputDirectory, 'icon.ico'), Buffer.concat([iconHeader, iconEntry, png]));
