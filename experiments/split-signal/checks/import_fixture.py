"""Write an independent local type-1 MIDI clip with tempo+melody tracks."""
from pathlib import Path
from struct import pack
import sys

root = Path(sys.argv[1])
root.mkdir(parents=True, exist_ok=True)

def vlq(n):
    digits = [n & 127]
    while n > 127:
        n >>= 7
        digits.insert(0, 128 | (n & 127))
    return bytes(digits)

def chunk(data):
    return pack(">4sI", b"MTrk", len(data))+data

eot = b"\0\xff\x2f\0"
msg = b""
last = 0
for step,pitch in [(0,62),(4,66),(7,71),(15,75)]:
    tick = step*240
    msg += vlq(tick-last)+bytes([0x90,pitch,90])+vlq(200)+bytes([0x90,pitch,0])
    last = tick+200

tempo = b'\x00\xff\x51\x03' + (600_000).to_bytes(3,"big")
original = pack(">4sIHHH", b"MThd",6,1,2,480) + chunk(tempo+eot) + chunk(msg+eot)
(root/"independent.mid").write_bytes(original)
(root/"truncated.mid").write_bytes(original[:-2])
