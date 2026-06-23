import * as THREE from 'three';

export interface PartProperties {
  Type: string;
  Vertices?: number | string;
  Status?: string;
  [key: string]: any;
}

export interface AssemblyNode {
  id: string;
  name: string;
  type: 'assembly' | 'part';
  properties?: PartProperties;
  children: AssemblyNode[];
}

export function buildTreeFromModel(object: THREE.Object3D): AssemblyNode[] {
  const nodes: AssemblyNode[] = [];
  
  if (!object || !object.children) return nodes;

  object.children.forEach(child => {
    // Treat as node if it's a mesh or if it's an assembly with children
    const isMesh = (child as THREE.Mesh).isMesh;
    
    if (isMesh || child.children.length > 0) {
      const node: AssemblyNode = {
        id: child.uuid,
        name: child.name || (isMesh ? 'Mesh Part' : 'Sub-Assembly'),
        type: isMesh ? 'part' : 'assembly',
        properties: {
          Type: isMesh ? 'Component' : 'Group',
          Vertices: isMesh ? (child as THREE.Mesh).geometry?.attributes?.position?.count || 0 : 'N/A'
        },
        children: child.children.length > 0 ? buildTreeFromModel(child) : []
      };
      nodes.push(node);
    }
  });
  return nodes;
}
