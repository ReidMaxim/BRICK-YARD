from dataclasses import replace
from itertools import combinations
from pathlib import Path
import tempfile
import unittest

from cards import WIDTH,HEIGHT,origin,draw_card,decode
from raid import encode,recover,parse


class RaidTests(unittest.TestCase):
    def test_actual_card_images_with_two_missing(self):
        data=origin()
        frags=encode(WIDTH,HEIGHT,data)
        with tempfile.TemporaryDirectory() as directory:
            images=[]
            for f in frags:
                path=Path(directory)/f"shard-{f.index}.png"
                draw_card(f,path)
                images.append(decode(path))
            self.assertEqual([parse(s) for s in images],frags)
            for hand in combinations(reversed(images),3):
                self.assertEqual(recover(hand),(WIDTH,HEIGHT,data))

    def test_too_few_duplicates_mixed_and_inconsistent(self):
        raw=origin()
        frags=encode(WIDTH,HEIGHT,raw)
        labels=[p.label() for p in frags]
        self.assertEqual(recover(labels),(WIDTH,HEIGHT,raw))
        with self.assertRaisesRegex(ValueError,'three to five'):
            recover(labels[:2])
        with self.assertRaisesRegex(ValueError,'Duplicate'):
            recover([labels[0],labels[0],labels[1]])
        elsewhere=encode(WIDTH,HEIGHT,bytes(len(raw)))[2].label()
        with self.assertRaisesRegex(ValueError,'different image sets'):
            recover([labels[0],labels[1],elsewhere])
        broken=replace(frags[0],data=bytes([frags[0].data[0]^1])+frags[0].data[1:])
        for hand in ([broken.label(),labels[1],labels[2]], [broken.label(),*labels[1:]]):
            with self.assertRaises(ValueError):
                recover(hand)

    def test_extreme_supported_shapes(self):
        for w,h in [(8,1),(64,64)]:
            raw=bytes(i%256 for i in range(w*h//8))
            frags=encode(w,h,raw)
            self.assertEqual(recover(s.label() for s in (frags[0],frags[3],frags[4])),(w,h,raw))


if __name__=='__main__':
    unittest.main()
