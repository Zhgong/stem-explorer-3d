// Data Models for Precision Screw 3D Explorer
const assemblyData = {
  id: 'root',
  name: 'Ball Screw Assembly',
  type: 'assembly',
  children: [
    {
      id: 'part-1',
      name: 'Screw Shaft',
      type: 'part',
      properties: {
        'Material': 'High Carbon Steel',
        'Length': '450 mm',
        'Diameter': '25 mm',
        'Lead': '5 mm',
        'Weight': '1.2 kg'
      }
    },
    {
      id: 'part-2',
      name: 'Nut Assembly',
      type: 'assembly',
      properties: {
        'Material': 'Alloy Steel',
        'Type': 'Flanged Double Nut',
        'Dynamic Load': '12.5 kN',
        'Static Load': '25.0 kN'
      },
      children: [
        { id: 'part-2-1', name: 'Nut Body', type: 'part' },
        { id: 'part-2-2', name: 'Steel Balls', type: 'part', count: 120 },
        { id: 'part-2-3', name: 'Wipers', type: 'part' },
      ]
    },
    {
      id: 'part-3',
      name: 'Support Blocks',
      type: 'assembly',
      children: [
        { id: 'part-3-1', name: 'Fixed End (BK)', type: 'part' },
        { id: 'part-3-2', name: 'Supported End (BF)', type: 'part' }
      ]
    }
  ]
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

// Initialize
function init() {
  renderTree(assemblyData.children, treeContainer);
  selectPart(assemblyData.children[1]); // Default select Nut Assembly
  setupEventListeners();
}

// Render Part Tree
function renderTree(nodes, container) {
  nodes.forEach(node => {
    const li = document.createElement('li');
    
    const itemDiv = document.createElement('div');
    itemDiv.className = 'tree-item';
    itemDiv.innerHTML = `${icons[node.type]} <span class="body-md">${node.name}</span>`;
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
  selectedPartLabel.textContent = part.name;
  partNumberInput.value = `ID-${part.id.toUpperCase()}`;
  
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

// Setup Event Listeners
function setupEventListeners() {
  // Explode slider
  explodeSlider.addEventListener('input', (e) => {
    const val = e.target.value;
    const placeholder = document.querySelector('.model-placeholder');
    placeholder.style.transform = `scale(${1 + (val / 100)})`;
    placeholder.style.opacity = 1 - (val / 200);
    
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
        return;
      }
      viewBtns.forEach(b => {
        if(b.title !== "Reset View") b.classList.remove('active');
      });
      btn.classList.add('active');
    });
  });
}

// Boot
document.addEventListener('DOMContentLoaded', init);
