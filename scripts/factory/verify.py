"""Reopen the STEP exchange file in FreeCAD and verify part volumes and solid interference."""
import json
import math
import os
from pathlib import Path
import FreeCAD
import Part

folder = Path(os.environ['LAB_CAD_DIR'])
assembly = Part.read(str(folder / 'drive.step'))
solids = sorted(assembly.Solids, key=lambda s: s.Volume)
expected = json.loads((folder / 'volumes.json').read_text())
if not assembly.isValid() or len(solids) != len(expected):
    raise ValueError('STEP topology or solid count changed')
for i, solid in enumerate(solids):
    if not solid.isValid() or solid.Volume <= 0 or not math.isclose(solid.Volume, expected[i], rel_tol=1e-6):
        raise ValueError('Invalid solid or changed volume at index ' + str(i))
    for other in solids[:i]:
        if solid.BoundBox.intersect(other.BoundBox):
            common = solid.common(other)
            if not common.isValid() or common.Volume > 1e-5:
                raise ValueError('STEP solids interfere at index ' + str(i))
(folder / 'verified.json').write_text(json.dumps({
    'freecad': FreeCAD.Version()[:3], 'volumesMm3': [s.Volume for s in solids]
}))
