"""Generate a separate test picture and JPEG inputs not embedded in the app."""
from argparse import ArgumentParser
from dataclasses import replace
from pathlib import Path
from PIL import Image
from cards import draw_card,pbm
from raid import encode

cli=ArgumentParser(description=__doc__)
cli.add_argument("folder",type=Path)
out=cli.parse_args().folder
w,h=32,20
body=bytes((17*i+3*i*i+91)%256 for i in range(w*h//8))
pbm(out/'alternate.pbm',w,h,body)
for card in encode(w,h,body):
    if card.index not in {0,3,4}:
        continue
    if card.index==0:
        changed=bytes([card.data[0]^1])+card.data[1:]
        draw_card(replace(card,data=changed),out/"alternate-corrupt-1.png")
    stem=out/f'alternate-{card.index+1}'
    draw_card(card,stem.with_suffix('.png'))
    with Image.open(stem.with_suffix('.png')) as image:
        image.rotate(90,expand=True).resize((495,792),Image.Resampling.LANCZOS).save(stem.with_suffix('.jpg'),quality=82)
