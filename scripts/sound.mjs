import { mkdir, writeFile } from 'node:fs/promises'
await mkdir('public/sounds', { recursive: true })
// Short mechanical foley. Each envelope drives a motor, contact or air noise.
const rate = 24000
let seed = 85
const random = () => (seed = (seed * 16807) % 2147483647) / 1073741824 - 1
const sin = Math.sin,
  pi = Math.PI
for (const [name, duration, base, sweep, grit, pulse] of [
  ['move', 0.36, 76, 34, 0.105, 48],
  ['ratchet', 0.26, 155, -60, 0.62, 23],
  ['cable', 0.62, 282, -130, 0.23, 69],
  ['bump', 0.14, 164, -85, 0.42, 0],
  ['catch', 0.29, 304, 639, 0.08, 0],
  ['miss', 0.32, 185, -147, 0.145, 0],
  ['hover', 0.054, 913, -382, 0.15, 0],
  ['reveal', 0.52, 178, 276, 0.21, 0],
  ['slide', 0.24, 93, 20, 0.97, 0],
  ['grip', 0.107, 236, -136, 0.65, 35],
  ['land', 0.215, 127, -72, 0.35, 0],
  ['press', 0.073, 411, -167, 0.23, 0],
  ['pop', 0.129, 323, 275, 0.17, 0],
  ['motor', 0.25, 87, 108, 0.24, 42],
  ['squeak', 0.21, 844, -536, 0.15, 0],
  ['tick', 0.129, 608, 274, 0.22, 15],
  ['prize', 0.58, 365, 884, 0.14, 9],
  ['shake', 0.54, 115, -69, 0.83, 11],
]) {
  const count = Math.round(duration * rate),
    buf = Buffer.alloc(44 + 2 * count)
  buf.write('RIFF')
  buf.writeUInt32LE(buf.length - 8, 4)
  buf.write('WAVEfmt ', 8)
  buf.writeUInt32LE(16, 16)
  buf.writeUInt16LE(1, 20)
  buf.writeUInt16LE(1, 22)
  buf.writeUInt32LE(rate, 24)
  buf.writeUInt32LE(2 * rate, 28)
  buf.writeUInt16LE(2, 32)
  buf.writeUInt16LE(16, 34)
  buf.write('data', 36)
  buf.writeUInt32LE(2 * count, 40)
  let noise = 0
  for (let i = 0; i < count; i++) {
    const t = i / rate,
      x = i / count,
      ph = 2 * pi * t * (base + sweep * x * 0.5)
    noise = noise * 0.61 + random() * 0.39
    const air = grit * noise,
      hum = (1 - grit) * (0.49 * sin(ph) + 0.24 * sin(2.025 * ph) + 0.09 * sin(ph * 4.1))
    const volume =
      Math.min(1, t * 310) *
      (1 - x) ** (name === 'bump' ? 5 : 1.55) *
      (pulse ? 0.32 + 0.68 * Math.abs(sin(pi * t * pulse)) ** 10 : 1)
    buf.writeInt16LE(Math.round(25800 * volume * (hum + air)), 44 + i * 2)
  }
  if (process.argv.includes('--extra') && !['motor', 'squeak', 'tick', 'prize', 'shake'].includes(name))
    continue
  await writeFile('public/sounds/' + name + '.wav', buf)
}
