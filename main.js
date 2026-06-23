import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// Base Data Model (will be dynamically overwritten by GLB if successful)
let assemblyData = {
  id: 'root',
  name: 'Industrial Assembly',
  type: 'assembly',
  children: []
};

// SVG Icons
const icons = {
  assembly: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>`,
  part: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="12 2 2 7 12 12 22 7 12 2"></polygon><polyline points="2 17 12 22 22 17"></polyline><polyline points="2 12 12 17 22 12"></polyline></svg>`
};

// DOM Elements
const treeContainer = document.getElementById('part-tree');
const propertiesTable = document.getElementById('properties-table');
const selectedPartLabel = document.getElementById('selected-part-label');
const partNumberInput = document.querySelector('.input-field.data-mono');
const explodeSlider = document.getElementById('explode-slider');
const viewBtns = document.querySelectorAll('.hud-panel.bottom-center .btn-icon');
const canvasContainer = document.querySelector('.viewport-canvas');
const uploadInput = document.getElementById('upload-glb');
const themeToggle = document.getElementById('theme-toggle');

// Three.js Globals
let scene, camera, renderer, controls;
let partsMeshes = {}; // Store meshes for explosion logic
let loadedModel;
let currentModelUrl = '/model.glb';

// Initialize
function init() {
  const placeholder = document.querySelector('.model-placeholder');
  if (placeholder) placeholder.remove();

  initThreeJS();
  setupEventListeners();
  animate();
}

// Render Part Tree
function renderTree(nodes, container) {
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
function selectPart(part) {
  selectedPartLabel.textContent = part.name.substring(0, 20);
  partNumberInput.value = `ID-${part.id.substring(0,6).toUpperCase()}`;
  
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

  // Highlight mesh in 3D
  Object.values(partsMeshes).forEach(mesh => {
    if (mesh.material && mesh.material.emissive) {
      mesh.material.emissive.setHex(0x000000); // Reset highlight
    }
  });

  // Highlight specific part if it exists
  const targetMesh = partsMeshes[part.id];
  if (targetMesh && targetMesh.material && targetMesh.material.emissive) {
    targetMesh.material.emissive.setHex(0x005fb8); // Industrial Blue glow
  } else if (part.children) {
      // highlight all children if assembly
      highlightChildren(part);
  }
}

function highlightChildren(node) {
    const mesh = partsMeshes[node.id];
    if (mesh && mesh.material && mesh.material.emissive) {
        mesh.material.emissive.setHex(0x005fb8);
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

function loadRealModel(url = '/model.glb') {
  if (loadedModel) {
    scene.remove(loadedModel);
    loadedModel.traverse(child => {
        if (child.isMesh) {
            child.geometry.dispose();
            if (Array.isArray(child.material)) child.material.forEach(m => m.dispose());
            else child.material.dispose();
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
    
    // Scale to fit viewport (max dim around 20)
    const scale = 20 / maxDim;
    loadedModel.scale.set(scale, scale, scale);
    loadedModel.position.sub(center.multiplyScalar(scale));
    
    scene.add(loadedModel);

    // Apply materials and record original positions
    loadedModel.traverse((child) => {
      if (child.isMesh) {
        partsMeshes[child.uuid] = child;
        child.userData.originalPosition = child.position.clone();
        child.userData.explodeVector = new THREE.Vector3(
          Math.random() - 0.5,
          Math.random() - 0.5,
          Math.random() - 0.5
        ).normalize().multiplyScalar(15); // Base explosion distance
        
        child.material = new THREE.MeshStandardMaterial({
          color: 0x9ca1af, // Lighter industrial aluminum
          metalness: 0.4,  // Reduced so it diffuses more light
          roughness: 0.6   // Increased for a matte aluminum finish
        });
      }
    });

    // Build dynamic tree
    assemblyData.name = "Industrial Assembly";
    assemblyData.children = buildTreeFromModel(loadedModel);
    
    // Render tree
    treeContainer.innerHTML = '';
    renderTree(assemblyData.children, treeContainer);
    
    document.querySelector('.headline-md').textContent = "Industrial Assembly";
    
  }, undefined, (error) => {
    console.error(error);
  });
}

function buildTreeFromModel(object) {
  const nodes = [];
  object.children.forEach(child => {
    if (child.isMesh || child.children.length > 0) {
      const node = {
        id: child.uuid,
        name: child.name || (child.isMesh ? 'Mesh Part' : 'Sub-Assembly'),
        type: child.isMesh ? 'part' : 'assembly',
        properties: {
          'Type': child.isMesh ? 'Component' : 'Group',
          'Vertices': child.isMesh ? child.geometry.attributes.position.count : 'N/A'
        },
        children: child.children.length > 0 ? buildTreeFromModel(child) : []
      };
      nodes.push(node);
    }
  });
  return nodes;
}

// Setup Event Listeners
function setupEventListeners() {
  // Explode slider
  explodeSlider.addEventListener('input', (e) => {
    const val = e.target.value / 100; // 0 to 1
    
    // Animate the explosion radially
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

  // View control buttons
  viewBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      if(btn.title === "Reset View") {
        explodeSlider.value = 0;
        explodeSlider.dispatchEvent(new Event('input'));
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
        if (mesh.material) {
          mesh.material.wireframe = isWireframe;
        }
      });
    });
  });

  // Handle file upload
  if (uploadInput) {
    uploadInput.addEventListener('change', (event) => {
      const file = event.target.files[0];
      if (!file) return;

      if (currentModelUrl && currentModelUrl !== '/model.glb') {
        URL.revokeObjectURL(currentModelUrl);
      }

      const url = URL.createObjectURL(file);
      currentModelUrl = url;
      
      explodeSlider.value = 0;
      explodeSlider.dispatchEvent(new Event('input'));
      document.getElementById('model-id').textContent = `Model: ${file.name}`;
      
      loadRealModel(url);
      event.target.value = '';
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
  controls.update();
  renderer.render(scene, camera);
}

document.addEventListener('DOMContentLoaded', init);
