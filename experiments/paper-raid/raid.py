"""Recover a tiny original image from any three of its five printed cards."""
from __future__ import annotations
from dataclasses import dataclass
from hashlib import sha256
from itertools import islice
import re

from reedsolo import RSCodec, ReedSolomonError

FORMAT=re.compile(r"PR1/(\d{1,2})/(\d{1,2})/([0-9a-f]{64})/([0-4])/([0-9a-f]{2,342})")
CODEC=RSCodec(2,nsize=5)


@dataclass(frozen=True)
class Fragment:
    width: int
    height: int
    digest: str
    index: int
    data: bytes

    def label(self):
        return f"PR1/{self.width}/{self.height}/{self.digest}/{self.index}/{self.data.hex()}"


def bytes_for(width, height):
    if width not in range(8,65,8) or not 1<=height<=64:
        raise ValueError("Use a 1-bit image 8–64 pixels wide in multiples of eight and 1–64 pixels high.")
    return width*height//8


def encode(width,height,raw):
    if len(raw)!=bytes_for(width,height):
        raise ValueError("Image bytes do not match dimensions.")
    digest=sha256(raw).hexdigest()
    chunks=[bytearray() for _ in range(5)]
    stream=raw+b'\0'*((-len(raw))%3)
    for at in range(0,len(stream),3):
        for slot,byte in enumerate(CODEC.encode(stream[at:at+3])):
            chunks[slot].append(byte)
    return [Fragment(width,height,digest,i,bytes(body)) for i,body in enumerate(chunks)]


def parse(label):
    match=FORMAT.fullmatch(label)
    if match is None:
        raise ValueError("Invalid Paper RAID label.")
    wx,hx,digest,idx,data=match.groups()
    w,h,i=int(wx),int(hx),int(idx)
    if len(data)!=2*((bytes_for(w,h)+2)//3):
        raise ValueError("Fragment length does not match image.")
    return Fragment(w,h,digest,i,bytes.fromhex(data))


def recover(labels):
    labels=list(islice(labels,6))
    if not 3<=len(labels)<=5:
        raise ValueError("Supply three to five distinct cards.")
    frags=[parse(label) for label in labels]
    first=frags[0]
    if any((f.width,f.height,f.digest)!=(first.width,first.height,first.digest) for f in frags):
        raise ValueError("The cards come from different image sets.")
    seen={f.index:f for f in frags}
    if len(seen)!=len(frags):
        raise ValueError("Duplicate card IDs do not add information.")
    missing=[i for i in range(5) if i not in seen]
    output=bytearray()
    try:
        for stripe in range(len(first.data)):
            col=bytearray(seen[i].data[stripe] if i in seen else 0 for i in range(5))
            message,_,_=CODEC.decode(col,erase_pos=missing)
            output.extend(message)
    except ReedSolomonError as exc:
        raise ValueError("Damaged or inconsistent cards.") from exc
    # Reject disagreement instead of silently choosing between scanned fragments.
    raw=bytes(output[:bytes_for(first.width,first.height)])
    if sha256(raw).hexdigest()!=first.digest:
        raise ValueError("Recovered image hash does not match.")
    expected=encode(first.width,first.height,raw)
    if any(expected[f.index]!=f for f in frags):
        raise ValueError("A provided card disagrees with the reconstructed image.")
    return first.width,first.height,raw
