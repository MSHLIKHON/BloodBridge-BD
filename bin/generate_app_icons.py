"""Generate the code-native BloodBridge plus icon without external packages."""
from pathlib import Path
import struct
import zlib

def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data) & 0xffffffff)

def make_icon(size):
    rows = []
    for y in range(size):
        row = bytearray([0])
        for x in range(size):
            white = 0
            for sy in range(3):
                for sx in range(3):
                    px = (x + (sx + .5) / 3) * 512 / size - 256
                    py = (y + (sy + .5) / 3) * 512 / size - 256
                    # Two round-ended strokes, safely within a maskable icon's center.
                    if min(px * px + max(abs(py) - 78, 0) ** 2,
                           py * py + max(abs(px) - 78, 0) ** 2) <= 25 ** 2:
                        white += 1
            row.extend(round(c + (255 - c) * white / 9) for c in (217, 31, 74))
        rows.append(row)
    raw = b''.join(rows)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('!2I5B', size, size, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw)) + chunk(b'IEND', b'')

if __name__ == '__main__':
    output = Path(__file__).resolve().parents[1] / 'assets' / 'icons'
    output.mkdir(parents=True, exist_ok=True)
    for size in (180, 192, 512):
        (output / f'app-{size}.png').write_bytes(make_icon(size))
    print('Generated app icons: 180, 192 and 512 pixels.')
