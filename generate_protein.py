import trimesh
import numpy as np
from Bio.PDB import PDBList, PDBParser
import warnings

# Suppress Biopython warnings
warnings.filterwarnings("ignore")

print("Downloading 1CRN (Crambin) PDB...")
pdbl = PDBList()
pdb_filename = pdbl.retrieve_pdb_file('1CRN', pdir='.', file_format='pdb')

parser = PDBParser(PERMISSIVE=1)
structure = parser.get_structure('1CRN', pdb_filename)

# CPK Coloring (R, G, B, A)
color_map = {
    'C': [140, 140, 140, 255], # Carbon: Grey
    'O': [240, 0, 0, 255],     # Oxygen: Red
    'N': [0, 0, 240, 255],     # Nitrogen: Blue
    'S': [255, 200, 50, 255],  # Sulfur: Yellow
}

print("Generating 3D Space-filling Model...")
scene = trimesh.Scene()

for model in structure:
    for chain in model:
        for residue in chain:
            res_name = f"{residue.resname}_{residue.id[1]}"
            res_meshes = []
            
            for atom in residue:
                element = atom.element.upper() if atom.element else atom.name[0].upper()
                
                color = color_map.get(element, [200, 200, 200, 255])
                # Uniform radius for simplicity, scaled down
                radius = 0.8
                
                sphere = trimesh.creation.icosphere(subdivisions=2, radius=radius)
                sphere.visual.vertex_colors = color
                sphere.apply_translation(atom.coord)
                res_meshes.append(sphere)
            
            if res_meshes:
                # Merge atoms in the same residue into one mesh for better performance
                res_mesh = trimesh.util.concatenate(res_meshes)
                scene.add_geometry(res_mesh, node_name=res_name)

output_path = 'public/protein.glb'
scene.export(output_path)
print(f"Successfully exported to {output_path}")
