"""Build the teaching assembly as separate solids in one STEP file using the viewer dimensions."""
import json
import sys
from pathlib import Path
import cadquery as cq

folder = Path(sys.argv[1])
data = json.loads((folder / 'design.json').read_text(encoding='utf8'))
plate = data['plate']
support = cq.Workplane('XY').box(plate['width'], plate['height'], plate['depth'])
centres = [(axis['x'] - data['span'] / 2, 0) for axis in data['axes']]
support = support.faces('>Z').workplane().pushPoints(centres).hole(plate['bore'])
parts = [support.val().translate((data['span'] / 2, 0, plate['z']))]
for axis in data['axes']:
    x = axis['x']
    segments = data['shaft']['segments']
    offset = -sum(s['length'] for s in segments) / 2
    shaft = cq.Workplane('XY')
    for s in segments:
        cylinder = cq.Solid.makeCylinder(s['d'] / 2, s['length'], (x, 0, offset))
        shaft = shaft.union(cylinder)
        offset += s['length']
    parts.append(shaft.val())
    blank = cq.Workplane('XY')
    if 'profile' in axis:
        blank = blank.polyline([tuple(p) for p in axis['profile']]).close()
    else:
        blank = blank.circle(axis['D'] / 2)
    wheel = blank.moveTo(0, 0).circle(data['bore'] / 2).extrude(data['width'])
    parts.append(wheel.val().translate((x, 0, -data['width'] / 2)))

assembly = cq.Compound.makeCompound(parts)
if not assembly.isValid() or len(assembly.Solids()) != len(parts):
    raise ValueError('Invalid drive solids')
cq.exporters.export(assembly, str(folder / 'drive.step'))
(folder / 'volumes.json').write_text(json.dumps(sorted(s.Volume() for s in assembly.Solids())))
print('CadQuery', cq.__version__, len(parts), 'solids')
