"""Convert a connected Parallax Type voxel handoff to an audited digital STL."""
import argparse
import io
import json
from pathlib import Path
import re

import numpy as np
from skimage.measure import marching_cubes
import trimesh

FORMAT = 'brick-yard/parallax-voxels@1'
GRID = 2.0  # mm per voxel; fixed so the projections can be checked after writing.


def read_volume(path):
    with path.open('rb') as handle:
        data = handle.read(220001)
    if len(data) > 220000:
        raise ValueError('Voxel handoff exceeds 220 KB.')
    raw = json.loads(data)
    if not isinstance(raw, dict) or set(raw) != {'format','words','size','rows'} or raw['format'] != FORMAT:
        raise ValueError('Not a Parallax Type v1 voxel handoff.')
    dims, words, rows = raw['size'], raw['words'], raw['rows']
    if not isinstance(dims, list) or len(dims) != 3 or any(type(v) is not int or not 1 <= v <= 160 for v in dims):
        raise ValueError('Invalid grid dimensions.')
    x,y,z = dims
    if x*y*z > 120000 or z > 64:
        raise ValueError('Voxel grid is too large.')
    if not isinstance(words, list) or len(words) != 2 or any(not isinstance(w,str) or not re.fullmatch('[A-Z]{1,6}',w) for w in words):
        raise ValueError('Invalid words.')
    if not isinstance(rows,list) or len(rows) != y*z or any(not isinstance(r,str) or len(r) != x or set(r)-{'0','1'} for r in rows):
        raise ValueError('Invalid voxel cells.')
    data = np.frombuffer(''.join(rows).encode('ascii'),dtype=np.uint8)==49
    # Browser sends front's top scan row first. Mesh Z points up.
    return words, data.reshape(z,y,x)[::-1].transpose(2,1,0)


def one_face_component(vol):
    start = np.argwhere(vol)
    if not len(start):
        return False
    initial = tuple(start[0])
    stack = [initial]
    visited = {initial}
    while stack:
        p = stack.pop()
        for axis in range(3):
            for delta in (-1,1):
                q = p[:axis]+(p[axis]+delta,)+p[axis+1:]
                if 0 <= q[axis] < vol.shape[axis] and vol[q] and q not in visited:
                    visited.add(q)
                    stack.append(q)
    return len(visited) == len(start)


def raster(mesh, axis, dims, shift):
    """Actual triangle projection at the source lattice centers, not cached text."""
    state = np.zeros(dims,dtype=bool)
    points = (mesh.vertices[:,[axis,2]]-shift[[axis,2]])/GRID
    for face in points[mesh.faces]:
        a,b,c = face
        u,v = b-a,c-a
        signed = u[0]*v[1]-u[1]*v[0]
        if abs(signed) < 1e-7:
            continue
        low = np.maximum(0,np.ceil(face.min(axis=0)-1e-6).astype(int))
        high = np.minimum(np.asarray(dims)-1,np.floor(face.max(axis=0)+1e-6).astype(int))
        for i in range(low[0],high[0]+1):
            for j in range(low[1],high[1]+1):
                v0,v1 = i-a[0],j-a[1]
                s,t = (v0*v[1]-v1*v[0])/signed, (u[0]*v1-u[1]*v0)/signed
                if s>=-1e-6 and t>=-1e-6 and s+t<=1+1e-6:
                    state[i,j]=True
    return state


def build(vol):
    if not one_face_component(vol):
        raise ValueError('Voxels must be nonempty and face-connected.')
    verts,faces,_,_=marching_cubes(np.pad(vol.astype(np.float32),1),.5,spacing=(GRID,)*3,
                                 allow_degenerate=False,method='lewiner')
    # Place the base on a build plane; STL itself does not store units.
    verts = verts.astype(np.float64)-GRID
    shift = -verts.min(axis=0)
    mesh = trimesh.Trimesh(vertices=verts+shift,faces=faces,process=True)
    if mesh.volume<0:
        mesh.invert()
    data=mesh.export(file_type='stl')
    # Verify what will actually be written, not only the in-memory mesh.
    check=trimesh.load_mesh(io.BytesIO(data),file_type='stl',process=True)
    degrees=np.bincount(check.edges_unique_inverse)
    if not (check.is_volume and check.is_winding_consistent and check.body_count==1 and np.all(degrees==2)):
        raise ValueError('Export did not produce one closed, consistently oriented STL shell.')
    for axis,expected in enumerate((np.any(vol,axis=1),np.any(vol,axis=0))):
        rendered=raster(check,axis,expected.shape,shift)
        if not np.array_equal(rendered,expected):
            raise ValueError(f'STL changes {np.count_nonzero(rendered!=expected)} voxel-center samples in view {axis}.')
    info=dict(triangles=len(check.faces),size_mm=np.round(check.extents,2).tolist(),volume_mm3=round(check.volume,2),
              projection_checks=(vol.shape[0]+vol.shape[1])*vol.shape[2])
    return data,info


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('input',type=Path)
    cli.add_argument('output',type=Path)
    args=cli.parse_args()
    if args.output.suffix.lower()!='.stl' or args.output.exists():
        cli.error('Use a new .stl output path.')
    try:
        words,vol=read_volume(args.input)
        data,info=build(vol)
        with args.output.open('xb') as file:
            file.write(data)
    except (ValueError,OSError) as e:
        cli.error(str(e))
    print(json.dumps(dict(words=words,**info),indent=2))


if __name__=='__main__':
    main()
