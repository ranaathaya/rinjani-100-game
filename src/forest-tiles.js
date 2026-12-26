// Protokol tile "forest://": citra satelit asli, warna vegetasi kering digeser ke hijau hutan.
// Hanya warna yang berubah; bentuk dan posisi objek tetap sama.
const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;

export function gradePixels(px) {
  for (let i = 0; i < px.length; i += 4) {
    const r = px[i], g = px[i + 1], b = px[i + 2];
    const lum = 0.3 * r + 0.59 * g + 0.11 * b;
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    // Abu-abu (jalan, batu), piksel sangat terang (awan, atap) dan merah pekat dibiarkan.
    const w = 0.7 * clamp((chroma - 8) / 30) * clamp((190 - lum) / 60)
      * clamp(1 - (r - g - 30) / 40) * (g >= b ? 1 : 0.2);
    px[i] = r + (lum * 0.66 - r) * w;
    px[i + 1] = g + (lum * 1.22 - g) * w;
    px[i + 2] = b + (lum * 0.60 - b) * w;
  }
}

export async function loadForestTile(params, abort) {
  const url = params.url.replace('forest://', 'https://');
  const res = await fetch(url, { signal: abort.signal });
  if (!res.ok) throw new Error('Tile satelit ' + res.status);
  const blob = await res.blob();
  if (typeof OffscreenCanvas === 'undefined') return { data: await blob.arrayBuffer() };
  const img = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(img.width, img.height);
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  img.close();
  const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
  gradePixels(data.data);
  ctx.putImageData(data, 0, 0);
  return { data: await createImageBitmap(canvas) };
}