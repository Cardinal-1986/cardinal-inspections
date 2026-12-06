# make_fixtures.py - synthetic test images (no real photos) carrying every kind of hidden data the stripper
# must remove: EXIF with fake GPS + camera, XMP, IPTC (APP13), a comment, an MPF-like APP2, trailing bytes after
# the image, and for PNG tEXt / iTXt / zTXt / eXIf chunks. Also: a progressive JPEG and an EXIF-rotated one.
#   python -X utf8 -I make_fixtures.py <out_dir>          -> writes the fixtures
#   python -X utf8 -I make_fixtures.py check <a> <b>      -> prints whether a and b decode to the same pixels
#   python -X utf8 -I make_fixtures.py scan_gps <file>    -> a metadata-free JPEG with G P S inside its image data
import sys, os, io, struct, zlib, hashlib
from PIL import Image, ImageDraw, ImageCms

def picture(w, h):
    im = Image.new('RGB', (w, h), (120, 90, 60))
    dr = ImageDraw.Draw(im)
    for k in range(0, w, 40):
        dr.line([(k, 0), (w - k, h)], fill=(k % 255, 200, 255 - k % 255), width=3)
    return im

def jpeg(path, w, h, progressive=False, orientation=None):
    im = picture(w, h)
    ex = Image.Exif()
    ex[0x010F] = 'FakeCam'
    ex[0x0132] = '2026:01:02 03:04:05'
    if orientation:
        ex[0x0112] = orientation
    gps = ex.get_ifd(0x8825)
    gps[1] = 'N'; gps[2] = (39.0, 45.0, 1.5); gps[3] = 'W'; gps[4] = (84.0, 11.0, 2.5)
    icc = ImageCms.ImageCmsProfile(ImageCms.createProfile('sRGB')).tobytes()
    b = io.BytesIO()
    im.save(b, 'JPEG', quality=85, exif=ex.tobytes(), icc_profile=icc, progressive=progressive)
    raw = b.getvalue()
    xmp = b'http://ns.adobe.com/xap/1.0/\x00<x:xmpmeta><exif:GPSLatitude>39,45N</exif:GPSLatitude></x:xmpmeta>'
    app1x = b'\xff\xe1' + struct.pack('>H', len(xmp) + 2) + xmp
    iptc = b'Photoshop 3.0\x008BIM\x04\x04\x00\x00\x00\x00\x00\x10\x1c\x02\x5a\x00\x0aFakeCity'
    app13 = b'\xff\xed' + struct.pack('>H', len(iptc) + 2) + iptc
    mpf = b'MPF\x00' + b'\x00' * 20
    app2m = b'\xff\xe2' + struct.pack('>H', len(mpf) + 2) + mpf
    com = b'\xff\xfe' + struct.pack('>H', 2 + 12) + b'fake comment'
    raw = raw[:2] + app1x + app13 + app2m + com + raw[2:] + b'TRAILING-PREVIEW-GPS-DATA'
    open(path, 'wb').write(raw)

def chunk(t, data):
    return struct.pack('>I', len(data)) + t + data + struct.pack('>I', zlib.crc32(t + data) & 0xffffffff)

def png(path, w, h):
    b = io.BytesIO()
    picture(w, h).save(b, 'PNG')
    raw = b.getvalue()
    i = raw.index(b'IDAT') - 4
    extra = (chunk(b'tEXt', b'Comment\x00GPS 39.75N 84.18W FakeCity') +
             chunk(b'iTXt', b'XML:com.adobe.xmp\x00\x00\x00\x00\x00<x:xmpmeta>GPS</x:xmpmeta>') +
             chunk(b'zTXt', b'Author\x00\x00' + zlib.compress(b'Fake Person')) +
             chunk(b'eXIf', b'MM\x00\x2a\x00\x00\x00\x08\x00\x00'))
    open(path, 'wb').write(raw[:i] + extra + raw[i:])

def scan_gps(path):
    # A JPEG with NO metadata at all whose compressed image data happens to contain the bytes G P S (about one
    # photo in a hundred does). Seeded noise, so the same file comes out every time on the same Pillow.
    import random
    for seed in range(5000):
        rnd = random.Random(seed)
        w, h = 320, 240
        im = Image.frombytes('RGB', (w, h), bytes(rnd.getrandbits(8) for _ in range(w * h * 3)))
        b = io.BytesIO()
        im.save(b, 'JPEG', quality=82)
        raw = b.getvalue()
        sos = raw.index(b'\xff\xda')
        if b'GPS' in raw[sos:] and b'GPS' not in raw[:sos]:
            open(path, 'wb').write(raw)
            print('scan_gps seed', seed, 'bytes', len(raw), 'GPS at', raw.index(b'GPS', sos))
            return
    raise SystemExit('no seed gave GPS in the scan')

if len(sys.argv) > 2 and sys.argv[1] == 'scan_gps':
    scan_gps(sys.argv[2])
    sys.exit(0)

if len(sys.argv) > 1 and sys.argv[1] == 'check':
    a, s = sys.argv[2], sys.argv[3]
    pa = Image.open(a); pa.load(); ps = Image.open(s); ps.load()
    same = hashlib.md5(pa.tobytes()).hexdigest() == hashlib.md5(ps.tobytes()).hexdigest()
    ex = ps.getexif()
    print('pixels_identical=%s exif_keys=%s gps=%s orientation=%s size=%sx%s' % (
        same, sorted(ex.keys()), 34853 in ex, ex.get(0x0112), ps.size[0], ps.size[1]))
    sys.exit(0)

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
jpeg(os.path.join(out, 'gps.jpg'), 1000, 750)
jpeg(os.path.join(out, 'prog.jpg'), 1000, 750, progressive=True)
jpeg(os.path.join(out, 'rot6.jpg'), 1000, 750, orientation=6)
jpeg(os.path.join(out, 'big.jpg'), 4032, 3024)
png(os.path.join(out, 'meta.png'), 800, 600)
open(os.path.join(out, 'not_image.bin'), 'wb').write(b'<html>not an image</html>')
print('fixtures written to', out)
