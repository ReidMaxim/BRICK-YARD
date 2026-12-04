import unittest

from puzzle import CORNERS, crease_pattern, generate, geometry, live_puzzle, reflect


class ProofTests(unittest.TestCase):
    def test_reachable_states_and_solution_against_independent_dfs(self):
        def connected(edges, a, b):
            pending=[a]
            visited=set()
            while pending:
                n=pending.pop()
                if n==b:
                    return True
                if n in visited:
                    continue
                visited.add(n)
                for u,v in edges:
                    if u==n:
                        pending.append(v)
                    if v==n:
                        pending.append(u)
            return False
        for seed in (44,54,2004,*range(40)):
            p=generate(seed)
            self.assertEqual(p,generate(seed))
            wins=[]
            for mask,outcome in enumerate(p["states"]):
                edges=[position[mask>>i&1] for i,position in enumerate(p["contacts"])]
                x=[connected(edges,"A","a"),connected(edges,"B","b")]
                cross=any(connected(edges,a,b) for a in ("A","a") for b in ("B","b"))
                self.assertEqual(x,list(map(bool,outcome["paths"])))
                self.assertEqual(cross,outcome["short"])
                self.assertEqual(x[0] and x[1] and not cross,outcome["won"])
                for path in outcome["paths"]:
                    for a,b in zip(path,path[1:]):
                        self.assertTrue(any({a,b}==set(edge) for edge in edges))
                if outcome["won"]:
                    wins.append(mask)
            self.assertEqual(len(wins),1)
            self.assertGreaterEqual(wins[0].bit_count(),3)

    def test_live_mode_requires_a_detour(self):
        p=live_puzzle()
        def reachable(mask):
            q=p["states"][mask]
            return bool(q["paths"][0]) and not q["short"]
        # Independent frontier expansion; no NetworkX calls in the test solver.
        seen={p["start"]}
        frontier=set(seen)
        for steps in range(1,5):
            neighbors={n^(1<<f) for n in frontier for f in range(4)}
            frontier={n for n in neighbors-seen if reachable(n)}
            seen.update(frontier)
            self.assertEqual(any(p["states"][n]["won"] for n in frontier), steps==4)
        self.assertEqual((p["direct"],p["optimal"]),(2,4))
        self.assertEqual(len(p["witness"]),5)
        self.assertTrue(all(reachable(n) for n in p["witness"]))
        self.assertTrue(all((a^b).bit_count()==1 for a,b in zip(p["witness"],p["witness"][1:])))

    def test_reflection_preserves_fixed_crease_endpoints_and_pad_spacing(self):
        self.assertEqual(reflect((4,0)),(4,0))
        self.assertEqual(reflect((0,4)),(0,4))
        self.assertEqual(reflect(reflect((1,1))),(1,1))
        occupied=set()
        for i in range(len(CORNERS)):
            g=geometry(i)
            for option in g["pads"]:
                a,b=option
                self.assertEqual(abs(a[0]-b[0])+abs(a[1]-b[1]),1)
                self.assertTrue(all(0<=v<=8 for p in option for v in p))
                self.assertTrue(all(p not in occupied for p in option))
                occupied.update(option)

    def test_fold_file_faces_reference_boundary_and_crease_edges(self):
        pattern=crease_pattern()
        v=pattern["vertices_coords"]
        e=pattern["edges_vertices"]
        self.assertEqual(len(e),len(pattern["edges_assignment"]))
        self.assertEqual(pattern["edges_assignment"].count("V"),4)
        edges={frozenset(x) for x in e}
        for face in pattern["faces_vertices"]:
            for a,b in zip(face,face[1:]+face[:1]):
                self.assertTrue(0<=a<len(v) and 0<=b<len(v))
                self.assertIn(frozenset([a,b]),edges)


if __name__=="__main__":
    unittest.main()
