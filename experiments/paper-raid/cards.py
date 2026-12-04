"""Generate illustrated source cards and recover their original pixel image."""
from __future__ import annotations
import argparse
from pathlib import Path

import segno
from PIL import Image, ImageDraw, ImageFont
import zxingcpp

from raid import encode, recover

WIDTH,HEIGHT=40,28
CARD=(1056,660)
DARK=(22,34,38)
PAPER=(245,233,209)


def origin():
    """A small original night-shift harbor picture, one bit per pixel."""
    raw=bytearray()
    for y in range(HEIGHT):
        for group in range(WIDTH//8):
            byte=0
            for x in range(group*8,group*8+8):
                moon=(x-29)**2+(y-7)**2<34 and (x-31)**2+(y-5)**2>22
                crane=(x==9 and 3<y<17) or (y==5 and 5<x<25) or (x==22 and 5<y<11)
                skyline=(y>=12+(x*13//17)%5 and y<21) and ((x%8)<5 or x<9)
                water=22<=y<28 and ((x+7*y*x//17+3*y)%23)<10 and (x<30 or y%2==0)
                star=(x,y) in {(3,3),(35,7),(17,2),(38,5)}
                byte=(byte<<1)|int(moon or crane or skyline or water or star)
            raw.append(byte)
    return bytes(raw)


def font(size):
    return ImageFont.load_default(size=size)


def pbm(path,width,height,data):
    with path.open("xb") as file:
        file.write(f"P4\n{width} {height}\n".encode("ascii")+data)


def pixels(d, data, width, x, y, step, color):
    for n,byte in enumerate(data):
        for bit in range(8):
            if byte&(128>>bit):
                ix,iy=(n*8+bit)%width,(n*8+bit)//width
                d.rectangle((x+ix*step,y+iy*step,x+ix*step+step-2,y+iy*step+step-2),fill=color)


def draw_card(fragment,path):
    code=segno.make_qr(fragment.label(),error='q',mode='byte',boost_error=False)
    image=Image.new('RGB',CARD,DARK)
    d=ImageDraw.Draw(image)
    color=(155,219,195) if fragment.index<3 else (242,178,123)
    d.rectangle((20,20,1035,640),outline=color,width=3)
    d.text((54,43),'BRICK//YARD  /  PAPER ARCHIVE',fill=color,font=font(23))
    d.text((50,87),'Paper RAID',fill=PAPER,font=font(65))
    role='DATA STRIPE' if fragment.index<3 else 'PARITY STRIPE'
    d.text((54,169),f'0{fragment.index+1} / 05   {role}',fill=color,font=font(25))
    pixels(d,fragment.data,16,60,247,11,color)
    d.text((54,566),'Keep any 3 cards. Recover the artwork.',fill=PAPER,font=font(24))
    size=code.symbol_size(scale=7,border=4)[0]
    qx=813-size//2
    qy=333-size//2
    d.rectangle((qx,qy,qx+size-1,qy+size-1),fill='white')
    for y,row in enumerate(code.matrix):
        for x,module in enumerate(row):
            if module:
                px,py=qx+(x+4)*7,qy+(y+4)*7
                d.rectangle((px,py,px+6,py+6),fill='black')
    image.save(path)


def print_set(folder):
    # Two cards per US-Letter page at 150 dpi, with quiet zones intact.
    pages=[]
    for first in (1,3,5):
        page=Image.new('RGB',(1275,1650),'white')
        draw=ImageDraw.Draw(page)
        draw.text((108,53),'PAPER RAID / BRICK//YARD   ·   PRINT AT 100%',fill=DARK,font=font(25))
        for j in range(first,min(first+2,6)):
            with Image.open(folder/f'card-{j}.png') as card:
                page.paste(card,(109,125+(j-first)*706))
        draw.line((109,1530,259,1530),width=3,fill=DARK)
        draw.text((109,1545),'1 inch at 100% print scale',fill=DARK,font=font(21))
        pages.append(page)
    pages[0].save(folder/'Paper-RAID-Print.pdf',resolution=150,save_all=True,append_images=pages[1:])

def decode(path):
    if path.stat().st_size>8_000_000:
        raise ValueError("Card image must be under 8 MB.")
    with Image.open(path,formats=('PNG',)) as image:
        if image.width*image.height>8_000_000:
            raise ValueError("Card image must be at most 8 megapixels.")
        hits=zxingcpp.read_barcodes(image.convert('L'),formats=zxingcpp.BarcodeFormat.QRCode)
    if len(hits)!=1:
        raise ValueError(f"Expected one readable QR card: {path.name}")
    return hits[0].text


def run():
    cli=argparse.ArgumentParser(description=__doc__)
    sub=cli.add_subparsers(dest="action",required=True)
    pack=sub.add_parser("demo")
    pack.add_argument("out",type=Path,help="new output directory")
    scan=sub.add_parser("recover")
    scan.add_argument("out",type=Path,help="new PBM output")
    scan.add_argument("cards",type=Path,nargs="+")
    ns=cli.parse_args()
    if ns.action=="demo":
        raw=origin()
        ns.out.mkdir()
        pbm(ns.out/'specimen.pbm',WIDTH,HEIGHT,raw)
        for fragment in encode(WIDTH,HEIGHT,raw):
            draw_card(fragment,ns.out/f"card-{fragment.index+1}.png")
        print_set(ns.out)
    else:
        if not 3<=len(ns.cards)<=5:
            cli.error("Provide three to five PNG cards.")
        width,height,data=recover(decode(path) for path in ns.cards)
        pbm(ns.out,width,height,data)


if __name__=="__main__":
    run()
