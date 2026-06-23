import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildTreeFromModel } from './treeUtils';

describe('buildTreeFromModel', () => {
  it('should return an empty array for an empty object', () => {
    const obj = new THREE.Object3D();
    const result = buildTreeFromModel(obj);
    expect(result).toEqual([]);
  });

  it('should parse a simple mesh part correctly', () => {
    const geometry = new THREE.BoxGeometry(1, 1, 1);
    const material = new THREE.MeshBasicMaterial();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = "TestCube";
    
    const root = new THREE.Object3D();
    root.add(mesh);

    const result = buildTreeFromModel(root);
    
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("TestCube");
    expect(result[0].type).toBe("part");
    expect(result[0].properties?.Type).toBe("Component");
    expect(result[0].properties?.Vertices).toBeGreaterThan(0);
    expect(result[0].children).toHaveLength(0);
  });

  it('should parse an assembly with nested parts', () => {
    const root = new THREE.Object3D();
    
    const subAssembly = new THREE.Object3D();
    subAssembly.name = "MotorGroup";
    
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial());
    mesh.name = "Rotor";
    
    subAssembly.add(mesh);
    root.add(subAssembly);

    const result = buildTreeFromModel(root);
    
    expect(result).toHaveLength(1);
    expect(result[0].name).toBe("MotorGroup");
    expect(result[0].type).toBe("assembly");
    expect(result[0].children).toHaveLength(1);
    
    const childNode = result[0].children[0];
    expect(childNode.name).toBe("Rotor");
    expect(childNode.type).toBe("part");
  });
});
