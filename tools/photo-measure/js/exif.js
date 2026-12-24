/* Photo Measure EXIF: reads only what the calibration needs (35 mm-equivalent focal length, zoom,
   original size) from a JPEG header. No DOM; also loads in Node. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PMExif = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';
  const DEFAULT_F35 = 26; // typical phone main camera, used when the photo does not say

  function parse(buffer) {
    try {
      const v = new DataView(buffer);
      if (v.getUint16(0) !== 0xffd8) return null;
      for (let o = 2; o + 4 < v.byteLength;) {
        const marker = v.getUint16(o), size = v.getUint16(o + 2);
        if ((marker & 0xff00) !== 0xff00 || marker === 0xffda) return null;
        if (marker === 0xffe1 && v.getUint32(o + 4) === 0x45786966) return tiff(v, o + 10);
        o += 2 + size;
      }
    } catch { /* truncated or malformed header: treat as no EXIF */ }
    return null;
  }

  function tiff(v, base) {
    const le = v.getUint16(base) === 0x4949;
    const u16 = o => v.getUint16(o, le), u32 = o => v.getUint32(o, le);
    const read = ifd => {
      const tags = {}, n = u16(ifd);
      for (let i = 0; i < n; i++) {
        const e = ifd + 2 + i * 12, type = u16(e + 2);
        if (type === 3) tags[u16(e)] = u16(e + 8);
        else if (type === 4) tags[u16(e)] = u32(e + 8);
        else if (type === 5) { const p = base + u32(e + 8); tags[u16(e)] = p + 8 <= v.byteLength ? u32(p) / u32(p + 4) : NaN; }
      }
      return tags;
    };
    const main = read(base + u32(base + 4));
    if (!main[0x8769]) return null;
    const x = read(base + main[0x8769]);
    return { f35: x[0xa405] || 0, zoom: x[0xa404] || 1, width: x[0xa002] || 0, height: x[0xa003] || 0 };
  }

  /* Focal length in photo pixels plus how far to trust it (sf = relative standard deviation).
     Phones quote the 35 mm equivalent for the full 4:3 frame, so a 16:9 photo is a crop of that frame. */
  function camera(exif, width, height) {
    const long = Math.max(width, height), short = Math.min(width, height);
    const diagonal = long / short >= 4 / 3 ? long * 1.25 : short * 5 / 3;
    const known = !!exif && exif.f35 >= 10 && exif.f35 <= 300;
    let sf = known ? 0.06 : 0.25;
    if (known) {
      const eL = Math.max(exif.width, exif.height), eS = Math.min(exif.width, exif.height);
      const cropped = eS > 0 && Math.abs(eL / eS - long / short) > 0.02;
      if (exif.zoom > 1.05 || cropped) sf = 0.4;
    }
    return { cx: width / 2, cy: height / 2, f: (known ? exif.f35 : DEFAULT_F35) / 43.27 * diagonal, sf, known: known && sf < 0.1 };
  }

  return { parse, camera };
});
