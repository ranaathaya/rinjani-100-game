// Perhitungan jalur dari seluruh titik GPS asli [lon, lat, elevasi].
const RAD = Math.PI / 180;

export function meters(a, b) {
  const x = (b[0] - a[0]) * RAD * Math.cos((a[1] + b[1]) * RAD / 2);
  const y = (b[1] - a[1]) * RAD;
  return 6371000 * Math.hypot(x, y);
}

export function buildTrack(coords) {
  const n = coords.length;
  const dist = new Float64Array(n);
  const gain = new Float64Array(n);
  let ref = coords[0][2];
  for (let i = 1; i < n; i++) {
    dist[i] = dist[i - 1] + meters(coords[i - 1], coords[i]);
    const h = coords[i][2];
    gain[i] = gain[i - 1];
    // Ambang 2 m supaya noise GPS tidak dihitung sebagai tanjakan.
    if (h - ref > 2) { gain[i] += h - ref; ref = h; }
    else if (ref - h > 2) ref = h;
  }
  const total = dist[n - 1];

  // Posisi tepat pada jarak s (meter), diinterpolasi antar dua titik asli.
  function at(s) {
    s = Math.min(Math.max(s, 0), total);
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (dist[mid] <= s) lo = mid; else hi = mid;
    }
    const t = (s - dist[lo]) / (dist[hi] - dist[lo] || 1);
    const a = coords[lo], b = coords[hi];
    return {
      lng: a[0] + (b[0] - a[0]) * t,
      lat: a[1] + (b[1] - a[1]) * t,
      ele: a[2] + (b[2] - a[2]) * t,
      gain: gain[lo] + (gain[hi] - gain[lo]) * t
    };
  }

  // Rata-rata posisi di sekitar s, agar kamera tidak bergoyang mengikuti noise.
  function smooth(s, radius = 70) {
    let lng = 0, lat = 0;
    for (let k = -5; k <= 5; k++) {
      const p = at(s + k * radius / 5);
      lng += p.lng; lat += p.lat;
    }
    return [lng / 11, lat / 11];
  }

  function heading(s) {
    const a = smooth(s - 80), b = smooth(s + 160);
    return Math.atan2((b[0] - a[0]) * Math.cos(a[1] * RAD), b[1] - a[1]) / RAD;
  }

  const slope = s => {
    const a = Math.max(0, s - 25), b = Math.min(total, s + 25);
    return (at(b).ele - at(a).ele) / (b - a || 1) * 100;
  };

  return { coords, dist, gain, total, at, smooth, heading, slope };
}