import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { buildTreeFromModel, AssemblyNode } from './treeUtils';

// Base Data Model
let assemblyData: AssemblyNode = {
  id: 'root',
  name: 'Industrial Assembly',
  type: 'assembly',
  children: []
};

// SVG Icons
const icons: Record<string, string> = {
  assembly: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>`,
  part: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>`
};

// DOM Elements
const treeContainer = document.getElementById('part-tree') as HTMLUListElement;
const propertiesTable = document.getElementById('properties-table') as HTMLTableSectionElement;
const selectedPartLabel = document.getElementById('selected-part-label') as HTMLSpanElement;
const partNumberInput = document.querySelector('.input-field.data-mono') as HTMLInputElement;
const explodeSlider = document.getElementById('explode-slider') as HTMLInputElement;
const viewBtns = document.querySelectorAll('.hud-panel.bottom-center .btn-icon') as NodeListOf<HTMLButtonElement>;
const canvasContainer = document.querySelector('.viewport-canvas') as HTMLDivElement;
const uploadInput = document.getElementById('upload-glb') as HTMLInputElement;
const themeToggle = document.getElementById('theme-toggle') as HTMLButtonElement;

// Three.js Globals
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;
let renderer: THREE.WebGLRenderer;
let controls: OrbitControls;
let partsMeshes: Record<string, THREE.Mesh> = {};
let loadedModel: THREE.Group | null = null;
let currentModelUrl: string = '/protein.glb';

// Initialize
function init() {
  const placeholder = document.querySelector('.model-placeholder');
  if (placeholder) placeholder.remove();

  initThreeJS();
  setupEventListeners();
  animate();
}

// Render Part Tree
function renderTree(nodes: AssemblyNode[], container: HTMLElement) {
  nodes.forEach(node => {
    const li = document.createElement('li');
    
    const itemDiv = document.createElement('div');
    itemDiv.className = 'tree-item';
    itemDiv.innerHTML = `${icons[node.type]} <span class="body-md">${node.name.length > 25 ? node.name.substring(0,25)+'...' : node.name}</span>`;
    itemDiv.dataset.id = node.id;
    itemDiv.onclick = (e) => {
      e.stopPropagation();
      document.querySelectorAll('.tree-item').forEach(el => el.classList.remove('active'));
      itemDiv.classList.add('active');
      selectPart(node);
    };
    
    li.appendChild(itemDiv);

    if (node.children && node.children.length > 0) {
      const childrenUl = document.createElement('ul');
      childrenUl.className = 'tree-children';
      renderTree(node.children, childrenUl);
      li.appendChild(childrenUl);
    }
    
    container.appendChild(li);
  });
}

// Handle Part Selection
function selectPart(part: AssemblyNode) {
  if (selectedPartLabel) selectedPartLabel.textContent = part.name.substring(0, 20);
  if (partNumberInput) partNumberInput.value = `ID-${part.id.substring(0,6).toUpperCase()}`;
  
  if (propertiesTable) {
    propertiesTable.innerHTML = '';
    
    const props = part.properties || { 'Type': part.type, 'Status': 'OK' };
    
    Object.entries(props).forEach(([key, value]) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td class="data-mono">${key}</td>
        <td class="data-mono" style="color: var(--primary);">${value}</td>
      `;
      propertiesTable.appendChild(tr);
    });
  }

  // Highlight mesh in 3D
  Object.values(partsMeshes).forEach(mesh => {
    const mat = mesh.material as THREE.MeshStandardMaterial;
    if (mat && mat.emissive) {
      mat.emissive.setHex(0x000000); // Reset highlight
    }
  });

  // Highlight specific part if it exists
  const targetMesh = partsMeshes[part.id];
  if (targetMesh) {
    const mat = targetMesh.material as THREE.MeshStandardMaterial;
    if (mat && mat.emissive) {
      mat.emissive.setHex(0x005fb8); // Industrial Blue glow
    }
  } else if (part.children) {
      highlightChildren(part);
  }
}

function highlightChildren(node: AssemblyNode) {
    const mesh = partsMeshes[node.id];
    if (mesh) {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat && mat.emissive) {
            mat.emissive.setHex(0x005fb8);
        }
    }
    if (node.children) {
        node.children.forEach(highlightChildren);
    }
}

// Three.js Initialization
function initThreeJS() {
  const width = canvasContainer.clientWidth;
  const height = canvasContainer.clientHeight;

  scene = new THREE.Scene();

  camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 1000);
  camera.position.set(20, 15, 30);

  renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setSize(width, height);
  renderer.setPixelRatio(window.devicePixelRatio);
  canvasContainer.appendChild(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.05;

  // Lighting
  const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
  scene.add(ambientLight);

  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
  hemiLight.position.set(0, 20, 0);
  scene.add(hemiLight);

  const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
  directionalLight.position.set(10, 20, 15);
  scene.add(directionalLight);

  const backLight = new THREE.DirectionalLight(0xa8c8ff, 0.5); 
  backLight.position.set(-10, -20, -15);
  scene.add(backLight);

  loadRealModel();

  // Handle Resize
  window.addEventListener('resize', () => {
    const w = canvasContainer.clientWidth;
    const h = canvasContainer.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
}

function loadRealModel(url: string = '/protein.glb') {
  if (loadedModel) {
    scene.remove(loadedModel);
    loadedModel.traverse(child => {
        const mesh = child as THREE.Mesh;
        if (mesh.isMesh) {
            mesh.geometry.dispose();
            if (Array.isArray(mesh.material)) {
              mesh.material.forEach(m => m.dispose());
            } else {
              mesh.material.dispose();
            }
        }
    });
    loadedModel = null;
    partsMeshes = {};
  }

  const loader = new GLTFLoader();
  loader.load(url, (gltf) => {
    loadedModel = gltf.scene;
    
    // Normalize model scale and position
    const box = new THREE.Box3().setFromObject(loadedModel);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const maxDim = Math.max(size.x, size.y, size.z);
    
    // Scale to fit viewport
    const scale = 20 / maxDim;
    loadedModel.scale.set(scale, scale, scale);
    loadedModel.position.sub(center.multiplyScalar(scale));
    
    scene.add(loadedModel);

    // Apply materials and record original positions
    loadedModel.traverse((child) => {
      const mesh = child as THREE.Mesh;
      if (mesh.isMesh) {
        partsMeshes[mesh.uuid] = mesh;
        mesh.userData.originalPosition = mesh.position.clone();
        mesh.userData.explodeVector = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5
        ).normalize().multiplyScalar(15); 
        
        // Preserve original materials from the GLB!
        // Just ensure we can use emissive for the "glow" selection effect.
        if (mesh.material) {
           if (Array.isArray(mesh.material)) {
               mesh.material.forEach(m => {
                 const sm = m as THREE.MeshStandardMaterial;
                 sm.emissive?.setHex(0x000000);
                 sm.vertexColors = true;
                 sm.metalness = 0.1;
                 sm.roughness = 0.8;
               });
           } else {
               const sm = mesh.material as THREE.MeshStandardMaterial;
               sm.emissive?.setHex(0x000000);
               sm.vertexColors = true;
               sm.metalness = 0.1;
               sm.roughness = 0.8;
           }
        } else {
           mesh.material = new THREE.MeshStandardMaterial({
             color: 0x9ca1af,
             metalness: 0.4,
             roughness: 0.6
           });
        }
      }
    });

    // Build dynamic tree
    assemblyData.name = "Industrial Assembly";
    assemblyData.children = buildTreeFromModel(loadedModel);
    
    // Render tree
    if (treeContainer) {
      treeContainer.innerHTML = '';
      renderTree(assemblyData.children, treeContainer);
    }
    
    const titleEl = document.querySelector('.headline-md');
    if (titleEl) titleEl.textContent = "Industrial Assembly";
    
  }, undefined, (error) => {
    console.error("Error loading model", error);
  });
}

// Setup Event Listeners
function setupEventListeners() {
  // Explode slider
  if (explodeSlider) {
    explodeSlider.addEventListener('input', (e) => {
      const target = e.target as HTMLInputElement;
      const val = parseFloat(target.value) / 100;
      
      Object.values(partsMeshes).forEach(mesh => {
          if(mesh.userData.originalPosition && mesh.userData.explodeVector) {
              mesh.position.copy(mesh.userData.originalPosition).addScaledVector(mesh.userData.explodeVector, val);
          }
      });
      
      if (val > 0) {
        explodeSlider.style.boxShadow = '0 0 8px 0px rgba(245, 124, 0, 0.4)';
      } else {
        explodeSlider.style.boxShadow = 'none';
      }
    });
  }

  // View control buttons
  viewBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if(btn.title === "Reset View") {
        if (explodeSlider) {
          explodeSlider.value = "0";
          explodeSlider.dispatchEvent(new Event('input'));
        }
        camera.position.set(20, 15, 30);
        controls.target.set(0,0,0);
        return;
      }
      
      viewBtns.forEach(b => {
        if(b.title !== "Reset View") b.classList.remove('active');
      });
      btn.classList.add('active');

      const isWireframe = btn.title === "Wireframe";
      Object.values(partsMeshes).forEach(mesh => {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (mat) {
          mat.wireframe = isWireframe;
        }
      });
    });
  });

  // Handle file upload
  if (uploadInput) {
    uploadInput.addEventListener('change', (event) => {
      const target = event.target as HTMLInputElement;
      const file = target.files?.[0];
      if (!file) return;

      if (currentModelUrl && currentModelUrl !== '/model.glb') {
        URL.revokeObjectURL(currentModelUrl);
      }

      const url = URL.createObjectURL(file);
      currentModelUrl = url;
      
      if (explodeSlider) {
        explodeSlider.value = "0";
        explodeSlider.dispatchEvent(new Event('input'));
      }
      const modelIdEl = document.getElementById('model-id');
      if (modelIdEl) {
        modelIdEl.textContent = `Model: ${file.name}`;
      }
      
      loadRealModel(url);
      target.value = '';
    });
  }

  // Handle theme toggle
  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const isLight = document.documentElement.getAttribute('data-theme') === 'light';
      document.documentElement.setAttribute('data-theme', isLight ? 'dark' : 'light');
    });
  }
}

function animate() {
  requestAnimationFrame(animate);
  if (controls) controls.update();
  if (renderer && scene && camera) renderer.render(scene, camera);
}

document.addEventListener('DOMContentLoaded', init);
