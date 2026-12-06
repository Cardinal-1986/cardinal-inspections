// strip.test.mjs - what leaves the building: hidden data stripped, pixels untouched, sources allow-listed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { WT, FIXTURES } from './lib/paths.mjs';

const E = await import(WT + '/api/_describe.js');
const fx = name => fs.readFileSync(path.join(FIXTURES, name));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'strip-'));
function pyCheck(a, b) {
  return execFileSync('python', ['-X', 'utf8', '-I', path.join(FIXTURES, 'make_fixtures.py'), 'check', a, b], { encoding: 'utf8' }).trim();
}

for (const name of ['gps.jpg', 'prog.jpg']) {
  test('JPEG ' + name + ': GPS, camera, XMP, IPTC, MPF, comment and trailing bytes gone; pixels identical; ICC kept', () => {
    const raw = fx(name);
    assert.ok(raw.includes('GPS') || raw.includes(Buffer.from([0x88, 0x25])), 'fixture should carry GPS');
    assert.deepEqual(E.metadataLeaks(raw, false).length > 0, true, 'fixture must show leaks before stripping');
    const st = E.stripJpeg(raw);
    assert.ok(st && st.bytes.length < raw.length);
    assert.deepEqual(E.metadataLeaks(st.bytes, false), []);
    for (const t of ['FakeCam', 'FakeCity', 'fake comment', 'TRAILING', 'xmpmeta', 'Photoshop', 'MPF\0', '2026:01:02']) {
      assert.equal(st.bytes.includes(t), false, t + ' left in the bytes');
    }
    assert.ok(st.bytes.includes('ICC_PROFILE'), 'colour profile kept');
    const out = path.join(tmp, name);
    fs.writeFileSync(out, st.bytes);
    const r = pyCheck(path.join(FIXTURES, name), out);
    console.log('  python check', name, r);
    assert.match(r, /pixels_identical=True exif_keys=\[\] gps=False/);
  });
}

test('JPEG rotated by EXIF: only the rotation survives (a 32-byte EXIF block), no GPS', () => {
  const st = E.stripJpeg(fx('rot6.jpg'));
  assert.equal(st.orientation, 6);
  assert.deepEqual(E.metadataLeaks(st.bytes, true), []);
  assert.equal(st.bytes.includes('FakeCam'), false);
  const out = path.join(tmp, 'rot6.jpg');
  fs.writeFileSync(out, st.bytes);
  const r = pyCheck(path.join(FIXTURES, 'rot6.jpg'), out);
  console.log('  python check rot6.jpg', r);
  assert.match(r, /pixels_identical=True exif_keys=\[274\] gps=False orientation=6/);
});

test('PNG: tEXt, iTXt, zTXt and eXIf chunks gone, pixels identical', () => {
  const raw = fx('meta.png');
  const st = E.stripPng(raw);
  assert.deepEqual(E.metadataLeaks(st.bytes, false), []);
  for (const t of ['tEXt', 'iTXt', 'zTXt', 'eXIf', 'FakeCity', 'Fake Person']) assert.equal(st.bytes.includes(t), false, t);
  const out = path.join(tmp, 'meta.png');
  fs.writeFileSync(out, st.bytes);
  const r = pyCheck(path.join(FIXTURES, 'meta.png'), out);
  console.log('  python check meta.png', r);
  assert.match(r, /pixels_identical=True/);
});

// --- the leak check reads structure, never image data --------------------------------------------------
const seg = (marker, payload) => {
  const b = Buffer.alloc(4 + payload.length);
  b[0] = 0xFF; b[1] = marker; b.writeUInt16BE(payload.length + 2, 2); payload.copy(b, 4);
  return b;
};
const afterSoi = (buf, extra) => Buffer.concat([buf.subarray(0, 2), extra, buf.subarray(2)]);
// a place inside the scan data where n bytes can be overwritten without touching a marker or a stuffed byte
function scanSpot(buf, n) {
  const sos = buf.indexOf(Buffer.from([0xFF, 0xDA]));
  const start = sos + 2 + buf.readUInt16BE(sos + 2) + 50;
  for (let p = start; p + n + 1 < buf.length; p++) {
    let clean = buf[p - 1] !== 0xFF;
    for (let k = 0; k <= n && clean; k++) if (buf[p + k] === 0xFF) clean = false;
    if (clean) return p;
  }
  throw new Error('no clean spot');
}

test('metadata words that happen to sit in the compressed image data are not leaks; the image is sent', () => {
  // a real metadata-free JPEG whose scan data contains G P S by chance (about one photo in a hundred)
  const raw = fx('scan_gps.jpg');
  const sos = raw.indexOf(Buffer.from([0xFF, 0xDA]));
  assert.ok(raw.indexOf('GPS', sos) > sos, 'fixture must carry GPS inside the scan');
  const p = E.prepareImage(raw);
  assert.equal(p.ok, true, 'refused as ' + p.rule);
  assert.deepEqual(E.metadataLeaks(E.stripJpeg(raw).bytes, false), []);
  // every metadata word written into the scan data of a stripped photo: still no leak, because none is metadata
  const st = Buffer.from(E.stripJpeg(fx('gps.jpg')).bytes);
  for (const word of ['GPS', 'Exif\0\0', 'xmpmeta', 'Photoshop 3.0', '8BIM', 'tEXt']) {
    const b = Buffer.from(st);
    b.write(word, scanSpot(b, word.length), 'latin1');
    assert.deepEqual(E.metadataLeaks(b, false), [], word);
  }
  // PNG: metadata words inside IDAT are image data too
  const png = Buffer.from(E.stripPng(fx('meta.png')).bytes);
  const idat = png.indexOf('IDAT');
  png.write('tEXtGPS', idat + 20, 'latin1');
  assert.deepEqual(E.metadataLeaks(png, false), []);
});

test('the leak check still finds every real hiding place: added segments, chunks, thumbnails and trailing bytes', () => {
  const st = E.stripJpeg(fx('gps.jpg')).bytes;
  const rot = E.stripJpeg(fx('rot6.jpg')).bytes;
  const has = (b, kept) => E.metadataLeaks(b, kept).length > 0;
  assert.ok(has(afterSoi(st, seg(0xED, Buffer.from('Photoshop 3.0\0' + '8BIM', 'latin1'))), false), 'APP13');
  assert.ok(has(afterSoi(st, seg(0xFE, Buffer.from('just a comment', 'latin1'))), false), 'COM');
  assert.ok(has(afterSoi(st, seg(0xE5, Buffer.from('anything', 'latin1'))), false), 'APP5');
  assert.ok(has(afterSoi(st, seg(0xE1, Buffer.from('http://ns.adobe.com/xap/1.0/\0<x/>', 'latin1'))), true), 'XMP APP1 even when a rotation is kept');
  assert.ok(has(Buffer.concat([st, Buffer.from('tail')]), false), 'bytes after the image');
  assert.ok(has(rot, false), 'a rotation block when no rotation was kept');
  assert.deepEqual(E.metadataLeaks(rot, true), []);
  const rotSeg = rot.subarray(20, 20 + 36);
  assert.equal(rotSeg.readUInt16BE(0), 0xFFE1);
  assert.ok(has(Buffer.concat([rot.subarray(0, 20), rotSeg, rot.subarray(20)]), true), 'two rotation blocks');
  // a JFIF header with a thumbnail
  const app0 = st.indexOf(Buffer.from([0xFF, 0xE0]));
  assert.equal(app0, 2);
  const jfifThumb = Buffer.concat([Buffer.from('JFIF\0', 'latin1'), Buffer.from([1, 1, 0, 0, 1, 0, 1, 1, 1]), Buffer.alloc(3)]);
  const withThumb = Buffer.concat([st.subarray(0, 2), seg(0xE0, jfifThumb), st.subarray(2 + 18)]);
  assert.ok(has(withThumb, false), 'JFIF thumbnail');
  // PNG: a text chunk before IEND, or bytes after IEND
  const png = E.stripPng(fx('meta.png')).bytes;
  const iend = png.length - 12;
  const t = Buffer.from('tEXtComment\0hello', 'latin1');
  const chunk = Buffer.concat([Buffer.from([0, 0, 0, t.length - 4]), t, Buffer.alloc(4)]);
  assert.ok(has(Buffer.concat([png.subarray(0, iend), chunk, png.subarray(iend)]), false), 'PNG tEXt');
  assert.ok(has(Buffer.concat([png, Buffer.from('x')]), false), 'PNG trailing bytes');
  assert.deepEqual(E.metadataLeaks(Buffer.from('<html>'), false), ['not a JPEG or PNG']);
});

test('the JFIF thumbnail is dropped and an Adobe colour block (CMYK) is kept, so nothing else rides along', () => {
  const st = E.stripJpeg(fx('gps.jpg')).bytes;
  const jfifThumb = Buffer.concat([Buffer.from('JFIF\0', 'latin1'), Buffer.from([1, 1, 0, 0, 1, 0, 1, 1, 1]), Buffer.from([7, 7, 7])]);
  const withThumb = Buffer.concat([st.subarray(0, 2), seg(0xE0, jfifThumb), st.subarray(2 + 18)]);
  const again = E.stripJpeg(withThumb).bytes;
  assert.deepEqual(E.metadataLeaks(again, false), []);
  assert.equal(again.readUInt16BE(4), 16, 'JFIF header without the thumbnail');
  const adobe = seg(0xEE, Buffer.from([0x41, 0x64, 0x6F, 0x62, 0x65, 0, 100, 0, 0, 0, 0, 2]));
  const withAdobe = Buffer.concat([st.subarray(0, 20), adobe, st.subarray(20)]);
  const kept = E.stripJpeg(withAdobe).bytes;
  assert.ok(kept.includes(adobe), 'Adobe block kept');
  assert.deepEqual(E.metadataLeaks(kept, false), []);
  const longAdobe = seg(0xEE, Buffer.concat([Buffer.from([0x41, 0x64, 0x6F, 0x62, 0x65, 0, 100, 0, 0, 0, 0, 2]), Buffer.from('FakeCity')]));
  const dropped = E.stripJpeg(Buffer.concat([st.subarray(0, 20), longAdobe, st.subarray(20)])).bytes;
  assert.equal(dropped.includes('FakeCity'), false, 'an Adobe block with extra bytes is dropped');
});

test('prepareImage: sizes, tokens, refusals', () => {
  const a = E.prepareImage(fx('gps.jpg'));
  assert.equal(a.ok, true);
  assert.equal(a.width, 1000); assert.equal(a.height, 750);
  assert.equal(a.tokens, 36 * 27);
  const big = E.prepareImage(fx('big.jpg'));
  assert.equal(big.ok, true);
  assert.ok(big.tokens <= 4784, 'capped at 4784 tokens, got ' + big.tokens);
  assert.equal(E.prepareImage(fx('not_image.bin')).rule, 'unsupported image');
  const cut = fx('gps.jpg').subarray(0, 5000);
  assert.equal(E.prepareImage(cut).ok, false);
});

test('image tokens follow ceil(w/28) x ceil(h/28) with the 2576 px and 4784 token caps', () => {
  assert.equal(E.imageTokens(1000, 750), 972);
  assert.equal(E.imageTokens(28, 28), 1);
  assert.ok(E.imageTokens(4032, 3024) <= 4784);
  assert.ok(E.imageTokens(10000, 100) <= 4784);
});

test('CompanyCam CDN: only static.companycam.com/lambda/projects, only d changes', () => {
  const u = E.cdnUrl('https://static.companycam.com/lambda/projects/abc/photo.jpg?d=400x400');
  assert.equal(u, 'https://static.companycam.com/lambda/projects/abc/photo.jpg?d=1024x1024');
  assert.equal(E.cdnUrl('https://static.companycam.com/other/abc.jpg?d=400x400'), null);
  assert.equal(E.cdnUrl('http://static.companycam.com/lambda/projects/abc.jpg'), null);
  assert.equal(E.cdnUrl('https://static.companycam.com.evil.example/lambda/projects/abc.jpg'), null);
  assert.equal(E.cdnUrl('https://user:pw@static.companycam.com/lambda/projects/abc.jpg'), null);
  assert.equal(E.cdnUrl('not a url'), null);
});

test('own storage links resolve to a storage path; anything else is refused', () => {
  const sb = 'https://yipslubcptjoarblzbpl.supabase.co';
  assert.equal(E.ownStoragePath(sb + '/storage/v1/object/public/photos/projects/11111111-2222-3333-4444-555555555555/a.jpg?x=1', sb),
    'projects/11111111-2222-3333-4444-555555555555/a.jpg');
  assert.equal(E.ownStoragePath(sb + '/storage/v1/object/public/other/projects/x/a.jpg', sb), null);
  assert.equal(E.ownStoragePath(sb + '/storage/v1/object/public/photos/projects/x/..%2F..%2Fsecret', sb), null);
  assert.equal(E.ownStoragePath('https://evil.example/storage/v1/object/public/photos/projects/x/a.jpg', sb), null);
});
