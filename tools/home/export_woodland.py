"""Export a woodland after editing its modifier. Never rebuild or overwrite the .blend."""
from pathlib import Path
import sys

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parent))
from forest_nodes import HOST, export

folder = Path(sys.argv[sys.argv.index("--")+1]).resolve()
folder.mkdir(parents=True, exist_ok=True)
bpy.context.scene.frame_set(0)
export(bpy.data.objects[HOST],folder/"Home_Passage.glb",folder/"trees.json")
