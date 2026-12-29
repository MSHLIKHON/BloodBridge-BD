"""Generate BloodBridge's bridge-and-drop mark and app icons using the standard library."""
from pathlib import Path
import struct
import zlib

OUTPUT = Path(__file__).resolve().parents[1] / 'assets' / 'icons'
# The two piers and the open arch are cut from the white drop.
# Coordinates are in the 100-unit logo grid. Curves use cubic Bézier controls.
DROP = [(50, 9), (48, 9, 47, 11, 45, 14), (34, 29, 17, 44, 17, 60),
        (17, 76, 29, 91, 50, 91), (71, 91, 83, 76, 83, 60),
        (83, 44, 66, 29, 55, 14), (53, 11, 52, 9, 50, 9)]
BRIDGE = [(12, 60), (24, 59, 31, 48, 33, 39), (33, 36, 35, 35, 37, 35),
          (40, 35, 41, 37, 41, 40), (41, 43), (45, 49, 55, 49, 59, 43),
          (59, 40), (59, 37, 60, 35, 63, 35), (65, 35, 67, 36, 67, 39),
          (69, 48, 76, 59, 88, 60), (88, 67), (76, 66, 71, 61, 67, 56),
          (67, 94), (59, 94), (59, 71), (59, 59, 41, 59, 41, 71),
          (41, 94), (33, 94), (33, 56), (29, 61, 24, 66, 12, 67)]
DECK = [(41, 50), (46, 54, 54, 54, 59, 50), (59, 57), (41, 57)]


def outline(path):
    points = [path[0]]
    for segment in path[1:]:
        if len(segment) == 2:
            points.append(segment)
            continue
        start = points[-1]
        for i in range(1, 41):
            t = i / 40
            u = 1 - t
            points.append(tuple(u**3 * start[k] + 3*u*u*t * segment[k] +
                                3*u*t*t * segment[k+2] + t**3 * segment[k+4] for k in (0, 1)))
    return points


def spans(points, y):
    edges = zip(points, points[1:] + points[:1])
    crossings = sorted(x1 + (y-y1)*(x2-x1)/(y2-y1) for (x1,y1),(x2,y2) in edges
                       if min(y1,y2) <= y < max(y1,y2))
    return zip(crossings[::2], crossings[1::2])


def chunk(kind, data):
    return struct.pack('!I', len(data)) + kind + data + struct.pack('!I', zlib.crc32(kind + data) & 0xffffffff)


def make_icon(size, maskable=False):
    # Keep the complete mark inside the central safe area of maskable icons.
    scale = .89 if maskable else 1
    shapes = [(outline(DROP), 1), (outline(BRIDGE), 0), (outline(DECK), 1)]
    samples = 4
    width = size * samples
    rows = []
    for row in range(size):
        coverage = [0] * size
        for subrow in range(samples):
            y = ((row*samples+subrow+.5)/width-.5)*100/scale+50
            line = bytearray(width)
            for points, value in shapes:
                for start, end in spans(points, y):
                    left, right = (round(width*(.5+(x-50)*scale/100)) for x in (start, end))
                    line[left:right] = bytes([value]) * (right-left)
            for x in range(size):
                coverage[x] += sum(line[x*samples:(x+1)*samples])
        pixels = bytearray([0])
        for x, amount in enumerate(coverage):
            blend = (x + row) / (2*size)
            color = [round(a+(b-a)*blend) for a,b in zip((250,52,70),(165,7,58))]
            pixels.extend(round(c+(255-c)*amount/samples**2) for c in color)
        rows.append(pixels)
    header = struct.pack('!2I5B', size, size, 8, 2, 0, 0, 0)
    return b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', header) + chunk(b'IDAT', zlib.compress(b''.join(rows))) + chunk(b'IEND', b'')


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for size in (32, 180, 192, 512):
        (OUTPUT / f'app-{size}.png').write_bytes(make_icon(size, maskable=size == 512))
