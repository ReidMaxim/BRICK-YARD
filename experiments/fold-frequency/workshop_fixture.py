"""Independent NetworkX proof for a newly edited browser workshop board."""
import argparse
import json
from pathlib import Path
import networkx as nx
from puzzle import live_puzzle, state

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('folder',type=Path)
folder=parser.parse_args().folder
live=live_puzzle()
contacts=[[list(pair) for pair in corner] for corner in live['contacts']]
contacts[0][0][0]='R'
board={'format':'brick-yard/fold-frequency@1','start':live['start'],'mode':'live','contacts':contacts}
states=[state(contacts,m) for m in range(16)]
goals=[m for m,outcome in enumerate(states) if outcome['won']]
assert goals==[1]
safe={m for m,outcome in enumerate(states) if outcome['paths'][0] and not outcome['short']}
graph=nx.Graph()
graph.add_nodes_from(safe)
graph.add_edges_from((m,m^(1<<i)) for m in safe for i in range(4) if m^(1<<i) in safe)
witness=nx.shortest_path(graph,board['start'],goals[0])
assert witness==[2,0,1] and len(live['witness'])==5
folder.joinpath('workshop-fixture.json').write_text(json.dumps({'board':board,'states':states,'witness':witness}))
