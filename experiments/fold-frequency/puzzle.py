"""Generate exact-state folding puzzles with a small graph proof."""
import random
import networkx as nx

SHEET = 8
CREASE = 4
CORNERS = ("NW", "NE", "SW", "SE")
NETS = ("A", "a", "B", "b", "R", "S")
ROUTES = (("A", "a"), ("B", "b"))
BASE_PADS = ((1,1),(2,1))
CREASE_ENDS = ((0,CREASE),(CREASE,0))


def corner_xy(corner, xy):
    x,y = xy
    return (SHEET-x if corner%2 else x, SHEET-y if corner>=2 else y)


def reflect(xy):
    x,y = xy
    return CREASE-y,CREASE-x


def geometry(corner):
    tri=((0,0),*CREASE_ENDS)
    return {
        "crease":[corner_xy(corner,p) for p in CREASE_ENDS],
        "triangle":[[corner_xy(corner,p) for p in tri],
                    [corner_xy(corner,reflect(p)) for p in tri]],
        "pads":[[corner_xy(corner,p) for p in BASE_PADS],
                [corner_xy(corner,reflect(p)) for p in BASE_PADS]],
    }


def state(contacts, mask):
    # A tab joins only the nets at the two pads it currently touches.
    active = [m[mask>>i&1] for i,m in enumerate(contacts)]
    graph = nx.Graph()
    graph.add_nodes_from(NETS)
    graph.add_edges_from(active)
    paths = [nx.shortest_path(graph,a,b) if nx.has_path(graph,a,b) else []
             for a,b in ROUTES]
    short = any(nx.has_path(graph,a,b) for a in ROUTES[0] for b in ROUTES[1])
    return {"paths":paths,"short":short,"won":all(paths) and not short}


def generate(seed):
    rng=random.Random(seed)
    for _ in range(1000):
        answer=rng.choice([7,11,13,14,15])
        routes=[('A','R'),('R','a'),('B','S'),('S','b')]
        rng.shuffle(routes)
        contacts=[]
        for i,line in enumerate(routes):
            off=tuple(rng.sample(NETS,2))
            contacts.append([off,line] if answer>>i&1 else [line,off])
        states=[state(contacts,n) for n in range(16)]
        if ([i for i,r in enumerate(states) if r["won"]]==[answer]
            and any(r["short"] for r in states)
            and all(any(r["paths"][j] and not r["paths"][1-j] and not r["short"] for r in states) for j in range(2))):
            return {"seed":seed,"contacts":contacts,"states":states}
    raise RuntimeError("No puzzle reached the proof requirements.")


def crease_pattern():
    vertices=[(0,0),(4,0),(8,0),(8,4),(8,8),(4,8),(0,8),(0,4)]
    folds=[(1,7),(1,3),(5,7),(3,5)]
    return {"file_spec":1.2,"file_creator":"BRICK-YARD / Fold Frequency",
            "frame_classes":["creasePattern"],"frame_attributes":["2D"],
            "vertices_coords":vertices,"edges_vertices":[[i,(i+1)%8] for i in range(8)]+folds,
            "edges_assignment":["B"]*8+["V"]*4,
            "faces_vertices":[[0,1,7],[1,2,3],[3,4,5],[5,6,7],[1,3,5,7]]}


def live_puzzle():
    """Keep a routed message alive; optimize the path, not just the ending."""
    contacts=[(("A","S"),("S","B")),
              (("b","R"),("A","S")),
              (("R","S"),("a","A")),
              (("A","a"),("A","R"))]
    states=[state(contacts,mask) for mask in range(16)]
    start=2
    safe={i for i,r in enumerate(states) if r["paths"][0] and not r["short"]}
    route=nx.Graph()
    route.add_nodes_from(sorted(safe))
    route.add_edges_from((a,a^(1<<i)) for a in sorted(safe) for i in range(4) if a^(1<<i) in safe)
    wins=[i for i,r in enumerate(states) if r["won"]]
    if len(wins)!=1 or start not in safe or start==wins[0]:
        raise ValueError("Live challenge must start safely with one undelivered message")
    goal=wins[0]
    direct=(start^goal).bit_count()
    witness=nx.shortest_path(route,start,goal)
    if len(witness)-1!=direct+2:
        raise ValueError("Live challenge must require a temporary detour")
    return {"label":"Live relay (challenge)","start":start,"mode":"live","contacts":contacts,
            "states":states,"optimal":len(witness)-1,"witness":witness,"direct":direct}
