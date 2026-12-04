import json
from pathlib import Path
import tempfile
import unittest

import numpy as np

from mesh import FORMAT, build, read_volume


class MeshProofTests(unittest.TestCase):
    def test_minimal_closed_mesh_round_trip(self):
        vol=np.zeros((5,4,3),dtype=bool)
        vol[1:4,2,0]=True
        vol[1,1:3,0]=True
        vol[1,1,:]=True
        data,info=build(vol)
        self.assertGreater(info['volume_mm3'],0)
        self.assertEqual(info['projection_checks'],27)
        self.assertEqual(len(data),84+50*info['triangles'])

    def test_disconnected_or_empty_shape_is_not_exported(self):
        empty=np.zeros((3,3,3),dtype=bool)
        with self.assertRaisesRegex(ValueError,'face-connected'):
            build(empty)
        empty[0,0,0]=empty[1,1,1]=True
        with self.assertRaisesRegex(ValueError,'face-connected'):
            build(empty)

    def test_voxel_handoff_validates_symbols_and_maps_top_to_z(self):
        with tempfile.TemporaryDirectory() as tmp:
            path=Path(tmp)/'sample.json'
            info=dict(format=FORMAT,words=['A','B'],size=[2,1,2],rows=['10','01'])
            path.write_text(json.dumps(info))
            words,vol=read_volume(path)
            self.assertEqual(words,['A','B'])
            self.assertTrue(vol[0,0,1])
            self.assertTrue(vol[1,0,0])
            info['rows'][0]='x0'
            path.write_text(json.dumps(info))
            with self.assertRaisesRegex(ValueError,'Invalid voxel cells'):
                read_volume(path)
