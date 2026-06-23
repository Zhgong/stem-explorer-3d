import trimesh
import numpy as np

print("Generating 3D Dumbbell...")

# Create the handle
handle = trimesh.creation.cylinder(radius=1.5, height=15)
handle.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2, [0, 1, 0]))
handle.visual.face_colors = [100, 100, 100, 255] # Grey color

# Left weights
weight_l1 = trimesh.creation.cylinder(radius=6, height=2.5)
weight_l1.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2, [0, 1, 0]))
weight_l1.apply_translation([-7.5, 0, 0])
weight_l1.visual.face_colors = [40, 40, 40, 255] # Dark metal

weight_l2 = trimesh.creation.cylinder(radius=4.5, height=2)
weight_l2.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2, [0, 1, 0]))
weight_l2.apply_translation([-9.75, 0, 0])
weight_l2.visual.face_colors = [40, 40, 40, 255]

# Right weights
weight_r1 = trimesh.creation.cylinder(radius=6, height=2.5)
weight_r1.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2, [0, 1, 0]))
weight_r1.apply_translation([7.5, 0, 0])
weight_r1.visual.face_colors = [40, 40, 40, 255]

weight_r2 = trimesh.creation.cylinder(radius=4.5, height=2)
weight_r2.apply_transform(trimesh.transformations.rotation_matrix(np.pi/2, [0, 1, 0]))
weight_r2.apply_translation([9.75, 0, 0])
weight_r2.visual.face_colors = [40, 40, 40, 255]

# Assemble into a Scene
scene = trimesh.Scene()
scene.add_geometry(handle, node_name="Handle")
scene.add_geometry(weight_l1, node_name="Left_Plate_20kg")
scene.add_geometry(weight_l2, node_name="Left_Plate_10kg")
scene.add_geometry(weight_r1, node_name="Right_Plate_20kg")
scene.add_geometry(weight_r2, node_name="Right_Plate_10kg")

# Export to GLB
output_path = 'public/dumbbell.glb'
scene.export(output_path)
print(f"Successfully exported to {output_path}")
