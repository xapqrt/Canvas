(function () {
  const stage = document.getElementById('stage');
  const grid = document.getElementById('grid_bg');
  const wrapper = document.getElementById('canvas_wrapper');
  const cardsLayer = document.getElementById('cards_layer');
  const lineLayer = document.getElementById('line_layer');
  const searchBox = document.getElementById('search_box');
  const searchBtn = document.getElementById('search_btn');
  const topBar = document.getElementById('top_bar');
  const addBtn = document.getElementById('add_note_btn');
  const addGroupBtn = document.getElementById('add_group_btn');
  const autoPackBtn = document.getElementById('auto_pack_btn');
  const exportBtn = document.getElementById('export_btn');
  const importBtn = document.getElementById('import_btn');
  const clearLinksBtn = document.getElementById('clear_links_btn');
  const fitBtn = document.getElementById('fit_btn');
  const gridBtn = document.getElementById('grid_btn');
  const resetBtn = document.getElementById('reset_view_btn');
  const clearBtn = document.getElementById('clear_all_btn');
  
  let scale = 1;
  let pos = { x: 0, y: 0 };
  let isPanning = false;
  let panStart = { x: 0, y: 0 };
  let camStart = { x: 0, y: 0 };

  let DATA = { nodes: [], links: [], camera: { x: 0, y: 0, scale: 1 } };
  let cardMap = {};
  let lineMap = {};
  let blobUrlMap = {};
  let linking_from = null;     
  let boot_done = false
  let line_mode = null;
  let preview_line = null;
  let preview_to = null;
  let preview_from = null;
  let selected_id = null;
  let top_hidden = false;
  let hide_timer = null;
  let stats_el = null;
  let grid_size = 26; 
 
  kick_boot();
 
 async function kick_boot() {
  try {
    if(typeof CFDB !== 'undefined') {
      await CFDB.hydrate_state_from_storage();
       DATA = await CFDB.get_state();
    }else{
      DATA = await new Promise((resolve) => {
       chrome.storage.local.get(['cf_state'], (all) => resolve(all.cf_state || DATA));
      });
    }
  } catch (e) {
  console.log('here',e);
  }
 
    if (!Array.isArray(DATA.nodes)) DATA.nodes = [];
    if (!Array.isArray(DATA.links)) DATA.links = [];
    if (!DATA.camera) DATA.camera = { x: 0, y: 0, scale: 1 };

    pos.x = DATA.camera.x || 0;
    pos.y = DATA.camera.y || 0;
    scale = DATA.camera.scale || 1;
    apply_cam();

    for (const n of DATA.nodes) mk_card(n);
    redraw_all_lines();
    boot_done = true;
    console.log(DATA);
}











  function save_all() {
    DATA.camera = { x: pos.x, y: pos.y, scale };
    if(typeof CFDB !== 'undefined') {
      CFDB.set_state(DATA).then(() => {
        chrome.storage.local.set({ cf_last_ping: Date.now() });
      });
    }else{
      chrome.storage.local.set({ cf_state: DATA, cf_last_ping: Date.now() });
    }
  }
  
  function apply_cam() {
    wrapper.style.transform = `translate(${pos.x}px, ${pos.y}px) scale(${scale})`;
    grid.style.backgroundPosition = `${pos.x}px ${pos.y}px`;
    grid.style.backgroundSize = `${grid_size * scale}px ${grid_size * scale}px`;
    update_stats();
    redraw_all_lines();
  }

  function update_stats() {
    if (stats_el) {
      stats_el.textContent = `${DATA.nodes.length} cards / ${DATA.links.length} links / ${scale.toFixed(2)}x`;
    }
  }

  async function put_img_if_any(node,body) {
  if (node.img) {
    const im = document.createElement('img');
    im.src = node.img;
    body.appendChild(im);
    return;
  }
 if (!node.imgKey || typeof CFDB === 'undefined') return;
 try {
  const u = await CFDB.get_blob_url(node.imgKey);
  if (!u) return;
   blobUrlMap[node.id] = u;
  const im = document.createElement('img');
  im.src = u;
  body.appendChild(im);
  } catch (e) {
   console.log('here',e);
  }
}

function card_center_world(nodeId) {
 const card = cardMap[nodeId];
 if (!card) return null;
 return center_of(card);
}

function make_path_world(a,b) {
 const ca = world_to_screen(a);
 const cb = world_to_screen(b);
 const dx = Math.abs(cb.x - ca.x) * 0.34;
  return `M ${ca.x} ${ca.y} C ${ca.x + dx} ${ca.y}, ${cb.x - dx} ${cb.y}, ${cb.x} ${cb.y}`;
}











stage.addEventListener('mousedown', (e) => {
    if (e.target.closest('.node_card')) return;
    if (e.target.closest('#top_bar')) return;
    isPanning = true;
    panStart.x = e.clientX;
    panStart.y = e.clientY;
    camStart.x = pos.x;
    camStart.y = pos.y;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isPanning) return;
    pos.x = camStart.x + (e.clientX - panStart.x);
    pos.y = camStart.y + (e.clientY - panStart.y);
    apply_cam();
  });

  window.addEventListener('mouseup', () => {
    if (!isPanning) return;
    isPanning = false;
    save_all();
  });











  window.addEventListener('wheel', (e) => {
    if (e.target.closest('#top_bar')) return;
    e.preventDefault();
    const delta = -e.deltaY;
    const factor = Math.pow(1.1, delta / 100);

    const rect = stage.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    pos.x = mouseX - (mouseX - pos.x) * factor;
    pos.y = mouseY - (mouseY - pos.y) * factor;
    scale *= factor;
    if (scale < 0.2) scale = 0.2;
    if (scale > 2.7) scale = 2.7;

    apply_cam();
    save_all();
  }, { passive: false });











  function mk_card(node) {
    const card = document.createElement('div');
    card.className = 'node_card';
    if(node.kind === 'group') (card.classList.add('group'));
    card.dataset.id = node.id;
    card.style.left = (node.x || 0) + 'px';
    card.style.top = (node.y || 0) + 'px';

    const head = document.createElement('div');
    head.className = 'node_head';
    head.innerHTML = `<span class="ttl">${esc(node.title || 'Untitled')}</span><button class="del_btn">x</button>`;

    const body = document.createElement('div');
    body.className = 'node_body';
    const txt = document.createElement('div');
    txt.className = 'txt';
    txt.textContent = node.text || '';
    body.appendChild(txt);
  
  if (node.url) {
   const a = document.createElement('a');
   a.href = node.url;
   a.target = '_blank';
   a.rel = 'noreferrer noopener';
   a.textContent = short_url(node.url);
   a.style.display = 'inline-block';
   a.style.marginBottom = '8px';
   a.style.fontsize = '11px';
   a.style.color = '#2b5e7e';
    body.appendChild(a);
  }
 
  if (node.createdAt) {
  const m = document.createElement('div');
  m.className = 'meta';
  m.textContent = tiny_time(node.createdAt) + (node.source ? '-' + node.source : '');
  body.appendChild(m);
  }
  
    put_img_if_any(node,body);

    const dot = document.createElement('div');
    dot.className = 'link_dot';

    card.appendChild(head);
    card.appendChild(body);
    card.appendChild(dot);
    cardsLayer.appendChild(card);

    cardMap[node.id] = card;

    card.addEventListener('click', (e) => {
     if (e.target.closest('.del_btn') || e.target.closest('.link_dot')) return;
     if (selected_id && cardMap[selected_id]) cardMap[selected_id].classList.remove('selected');
     selected_id = node.id;
     card.classList.add('selected');
    });
    
    head.querySelector('.del_btn').addEventListener('click', (e) => {
      e.stopPropagation();
      del_card(node.id);
    });

    dot.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!line_mode) {
        line_mode = node.id;
       card.classList.add('linking');
        dot.style.background = '#ff934f';
         setTimeout(() => { dot.style.background = ''; }, 1200);
          const c = card_center_world(node.id);
          if (c) {
             preview_from = c;
            if (!preview_line) {
             preview_line = document.createElementNS('http://www.w3.org/2000/svg', 'path');
              preview_line.setAttribute('class','line_path');
             preview_line.setAttribute('stroke-dasharray','6 5');
              lineLayer.appendChild(preview_line);
            }
          }
     } else {
        if (line_mode !== node.id) {
          DATA.links.push({ id: mk_link_id(), a: line_mode, b: node.id });
          save_all();
          redraw_all_lines();
        }
       const oldCard = cardMap[line_mode];
       if (oldCard) oldCard.classList.remove('linking');
        line_mode = null;
       preview_from = null;
        if (preview_line) preview_line.remove();
          preview_line = null;
      }
    });

    let drag = false;
    let sx = 0;
    let sy = 0;
    let ox = 0;
    let oy = 0;

    head.addEventListener('mousedown', (e) => {
      drag = true;
      sx = e.clientX;
      sy = e.clientY;
      ox = parseFloat(card.style.left || '0');
      oy = parseFloat(card.style.top || '0');
      e.stopPropagation();
    });

    window.addEventListener('mousemove', (e) => {
      if (!drag) return;
      const dx = (e.clientX - sx) / scale;
      const dy = (e.clientY - sy) / scale;
      const nx = ox + dx;
      const ny = oy + dy;
      card.style.left = nx + 'px';
      card.style.top = ny + 'px';
      node.x = nx;
      node.y = ny;
      redraw_all_lines();
    });

    window.addEventListener('mouseup', () => {
      if (!drag) return;
      drag = false;
      save_all();
    });
  }











  function mk_link_id() {
    return 'ln_' + Date.now() + '_' + Math.floor(Math.random() * 9999);
  }

  function esc(s) {
    return (s || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[c]));
  }

 function short_url(u) {
 try {
   const x = new URL(u);
   const t = (x.hostname + x.pathname).replace(/\/$/, '');
    return t.length > 44 ? t.slice(0,44) + '...' : t;
 }catch (e) {
   return (u || '').slice(0, 44);
 }
}
 
 function tiny_time(ts) {
 const d = new Date(ts);
 if (isNaN(d.getTime())) return 'unknown';
 return d.toLocaleString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
 }
 
  function blob_to_data_url(blob) {
  return new Promise((resolve,reject) => {
   const fr = new FileReader();
 fr.onload = () => resolve(fr.result);
 fr.onerror = () => reject(fr.error);
 fr.readAsDataURL(blob);
  });
}
 
 function center_of(card) {
    const x = parseFloat(card.style.left || '0');
    const y = parseFloat(card.style.top || '0');
    const w = card.offsetWidth || 260;
    const h = card.offsetHeight || 110;
    return { x: x + w / 2, y: y + h / 2 };
  }

  function world_to_screen(pt) {
    return {
      x: pt.x * scale + pos.x,
      y: pt.y * scale + pos.y
    };
  }

  function redraw_all_lines() {
    lineLayer.innerHTML = '';
    lineMap = {};

    const dedupe = {};
    for (const ln of DATA.links) {
    const k = ln.a < ln.b ? ln.a + '__' + ln.b : ln.b + '__' + ln.a;
     if (dedupe[k]) continue;
     dedupe[k] = 1;
    }
    DATA.links = DATA.links.filter((ln) => {
    const k = ln.a < ln.b ? ln.a + '__' + ln.b : ln.b + '__' + ln.a;
    if (!dedupe[k]) return false;
     dedupe[k] = 0;
     return true;
    });  
    
    for (const l of DATA.links) {
      const a = cardMap[l.a];
      const b = cardMap[l.b];
      if (!a || !b) continue;

      const ca = world_to_screen(center_of(a));
      const cb = world_to_screen(center_of(b));

      const dx = Math.abs(cb.x - ca.x) * 0.34;
      const d = `M ${ca.x} ${ca.y} C ${ca.x + dx} ${ca.y}, ${cb.x - dx} ${cb.y}, ${cb.x} ${cb.y}`;

      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.setAttribute('d', d);
      p.setAttribute('class', 'line_path');
      lineLayer.appendChild(p);
      lineMap[l.id] = p;
    }
  }

  window.addEventListener('mousemove', (e) => {
   if (!line_mode || !preview_line || !preview_from) return;
  const rect = stage.getBoundingClientRect();
  const worldMouse = {
  x: (e.clientX - rect.left - pos.x) / scale,
  y: (e.clientY - rect.top - pos.y) / scale
  };
  preview_line.setAttribute('d',make_path_world(preview_from,worldMouse));
});
  
  window.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd' && selected_id) {
  e.preventDefault();
  clone_card(selected_id);
  return;
  }
  
    if ((e.key === 'Delete' || e.key === 'Backspace') && selected_id) {
   const id = selected_id;
   selected_id = null;
   del_card(id);
  return;
  }
  
    if (e.key !== 'Escape') return;
const oldCard = cardMap[line_mode];
 if (oldCard) oldCard.classList.remove('linking');
  line_mode = null;
  preview_from = null;
  if (preview_line) preview_line.remove();
  preview_line = null;
  });
  
  function del_card(id) {
    const el = cardMap[id];
    if (el) el.remove();
    delete cardMap[id];

    const hit = DATA.nodes.find((n) => n.id === id);
    if (hit && hit.imgKey && typeof CFDB !== 'undefined') {
    CFDB.del_blob(hit.imgKey);
    }
    if (blobUrlMap[id]) {
    URL.revokeObjectURL(blobUrlMap[id]);
    delete blobUrlMap[id];
    }
    
    DATA.nodes = DATA.nodes.filter((n) => n.id !== id);
    DATA.links = DATA.links.filter((l) => l.a !== id && l.b !== id);
    if (selected_id === id) selected_id = null;
    update_stats();
    redraw_all_lines();
    save_all();
  }

async function clone_card(id) {
 const src = DATA.nodes.find((n) => n.id === id);
 if (!src) return;
 const nn = {
  ...src,
  id: 'node' + Date.now() + '_' + Math.floor(Math.random() * 1000),
   x: (src.x || 0) + 36,
   y: (src.y || 0) + 36,
   createAt: Date.now()
  };
  
   if (src.imgKey && typeof CFDB !== 'undefined') {
      try {
        const u = await CFDB.get_blob_url(src.imgKey);
        if (u) {
          const b = await fetch(u).then((r) => r.blob());
          URL.revokeObjectURL(u);
          const d = await blob_to_data_url(b);
          const newKey = await CFDB.save_shot(nn.id, d);
          if (newKey) nn.imgKey = newKey;
        }
      } catch (e) {
        console.log('clone img fail', e);
      }
    }
  DATA.nodes.push(nn);
  mk_card(nn);
 update_stats();
  save_all();
}

 









addBtn.addEventListener('click', () => {
    const node = {
      id: 'node_' + Date.now(),
      title: 'Quick note',
      text: 'type stuff here',
      img: null,
      x: Math.round((window.innerWidth / 2 - pos.x) / scale),
      y: Math.round((window.innerHeight / 2 - pos.y) / scale),
      createdAt: Date.now()
    };
    DATA.nodes.push(node);
    mk_card(node);
    update_stats();
    save_all();
});

addGroupBtn.addEventListener('click', () => {
  const node = {
    id: 'node_' + Date.now(),
    title: 'Cluster',
    text: 'drop related notes around here',
    img: null,
    kind: 'group',
    x: Math.round((window.innerWidth / 2 - pos.x) / scale),
    y: Math.round((window.innerHeight / 2 - pos.y) / scale),
    createdAt: Date.now()
  };
  DATA.nodes.push(node);
  mk_card(node);
  update_stats();
  save_all();
});

autoPackBtn.addEventListener('click', () => {
  if(!DATA.nodes.length) return;
  const cols = Math.max(2, Math.floor(Math.sqrt(DATA.nodes.length)));
  const gapX = 330;
  const gapY = 220;
  const startX = Math.round((window.innerWidth / 2 - pos.x) / scale) - gapX;
  const startY = Math.round((window.innerHeight / 2 - pos.y) / scale) - gapY;

  for(let i=0; i<DATA.nodes.length; i++) {
    const n = DATA.nodes[i];
    const cx = i % cols;
    const cy = Math.floor(i / cols);
    n.x = startX + cx * gapX + Math.floor((Math.random() - 0.5) * 40);
    n.y = startY + cy * gapY + Math.floor((Math.random() - 0.5) * 30);
    const el = cardMap[n.id];
    if (el) {
      el.style.left = n.x + 'px';
      el.style.top = n.y + 'px';
    }
  }

  redraw_all_lines();
  save_all();
});

exportBtn.addEventListener('click', async () => {
  const blobDump = {};
  if (typeof CFDB !== 'undefined') {
    for (let i = 0; i < DATA.nodes.length; i++) {
      const n = DATA.nodes[i];
      if (!n.imgKey) continue;
      const u = await CFDB.get_blob_url(n.imgKey);
      if (!u) continue;
      try {
        const b = await fetch(u).then((x) => x.blob());
        const d = await blob_to_data_url(b);
        blobDump[n.imgKey] = d;
      } catch (e) {
        console.log('here', e);
      }
      try { URL.revokeObjectURL(u); } catch (e) {}
    }
  }

  const raw = JSON.stringify({ state: DATA, blobs: blobDump }, null, 2);
  const blob = new Blob([raw], { type: 'application/json' });
  const u = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = u;
  a.download = 'canvas-flow-export-' + Date.now() + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(u), 600);
});

importBtn.addEventListener('click', () => {
const input = document.createElement('input');
input.type = 'file';
input.accept = 'application/json';
input.onchange = async () => {
    const f = input.files && input.files[0];
    if (!f) return;
    const txt = await f.text();
    try {
      const dta = JSON.parse(txt);
      if (!dta || !dta.state) return;
      const s = dta.state;
      if (!Array.isArray(s.nodes)) s.nodes = [];
      if (!Array.isArray(s.links)) s.links = [];

      if (typeof CFDB !== 'undefined' && dta.blobs) {
        for (const n of s.nodes) {
          if (!n.imgKey || !dta.blobs[n.imgKey]) continue;
          const k = await CFDB.save_shot(n.id, dta.blobs[n.imgKey]);
          if (k) n.imgKey = k;
        }
      }

      DATA = s;
      if (!DATA.camera) DATA.camera = { x: 0, y: 0, scale: 1 };
      pos.x = DATA.camera.x || 0;
      pos.y = DATA.camera.y || 0;
      scale = DATA.camera.scale || 1;
      cardsLayer.innerHTML = '';
      lineLayer.innerHTML = '';
      cardMap = {};
      lineMap = {};
      for (const n of DATA.nodes) mk_card(n);
      apply_cam();
      update_stats();
      redraw_all_lines();
      save_all();
    } catch (e) {
      console.log('bad import maybe', e);
    }
};
input.click();
});

clearLinksBtn.addEventListener('click', () => {
if (!DATA.links.length) return;
DATA.links = [];
update_stats();
redraw_all_lines();
save_all();
});

fitBtn.addEventListener('click', () => {
 if (!DATA.nodes.length) return;
 let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of DATA.nodes) {
    minX = Math.min(minX, n.x || 0);
    minY = Math.min(minY, n.y || 0);
    maxX = Math.max(maxX, (n.x || 0) + 280);
    maxY = Math.max(maxY, (n.y || 0) + 150);
  }
   const w = maxX - minX + 120;
   const h = maxY - minY + 120;
  const sx = window.innerWidth / w;
  const sy = window.innerHeight / h;
  scale = Math.max(0.2, Math.min(1.4, Math.min(sx, sy)));
 pos.x = (window.innerWidth - (minX + maxX) * scale) / 2;
 pos.y = (window.innerHeight - (minY + maxY) * scale) / 2;
 apply_cam();
 save_all();
});

gridBtn.addEventListener('click', () => {
    if (grid_size === 26) grid_size = 18;
    else if (grid_size === 18) grid_size = 36;
    else grid_size = 26;
    apply_cam();
  });

resetBtn.addEventListener('click', () => {
  pos.x = 0;
  pos.y = 0;
  scale = 1
  apply_cam();
  save_all();
 });
 
 clearBtn.addEventListener('click', async () => {
  const ok = confirm('delete everthing?');
  if (!ok) return;
  for (let i = 0; i < DATA.nodes.length; i++) {
    const n = DATA.nodes[i];
    if (n.imgKey && typeof CFDB !== 'undefined' && CFDB.del_blob) {
      try { await CFDB.del_blob(n.imgKey); } catch (e) { console.log('del blob fail', e); }
    }
    if (blobUrlMap[n.id]) {
      try { URL.revokeObjectURL(blobUrlMap[n.id]); } catch (e) {}
    }
  }
  blobUrlMap = {};
  DATA.nodes = [];
  DATA.links = [];
  cardsLayer.innerHTML = '';
  cardMap = {};
  redraw_all_lines();
  save_all();
 });
 
  searchBtn.addEventListener('click', go_search);
  searchBox.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') go_search();
  });

  function go_search() {
    const q = (searchBox.value || '').trim().toLowerCase();
    if (!q) return;
    const hit = DATA.nodes.find((n) => (n.title || '').toLowerCase().includes(q) || (n.text || '').toLowerCase().includes(q));
    if (!hit) {
      searchBox.style.borderColor = '#ff6b6b';
      setTimeout(() => { searchBox.style.borderColor = ''; }, 700);
      return;
    }

    const centerX = window.innerWidth / 2;
    const centerY = window.innerHeight / 2;

    pos.x = centerX - (hit.x + 140) * scale;
    pos.y = centerY - (hit.y + 55) * scale;
    apply_cam();
    save_all();
  }

  async function pull_new_from_db() {
    if (!boot_done || typeof CFDB === 'undefined') return;
    await CFDB.hydrate_state_from_storage(); // MUST HYDRATE TO GET CHANGES
    const nv = await CFDB.get_state();
    if (!nv || !Array.isArray(nv.nodes)) return;

    const known = new Set(DATA.nodes.map((n) => n.id));
    for (const n of nv.nodes) {
      if (!known.has(n.id)) {
        DATA.nodes.push(n);
        mk_card(n);
      }
    }
    DATA.links = nv.links || [];
    if (nv.camera) {
      DATA.camera = nv.camera;
      pos.x = DATA.camera.x || pos.x;
      pos.y = DATA.camera.y || pos.y;
      scale = DATA.camera.scale || scale;
      apply_cam();
    }
    update_stats();
    redraw_all_lines();
}
  
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
   if(changes.cf_last_ping) {
   pull_new_from_db();
   return;
   }
    if (!changes.cf_state) return;

    const nv = changes.cf_state.newValue;
    if (!nv || !Array.isArray(nv.nodes)) return;
    const known = new Set(DATA.nodes.map((n) => n.id));
    for (const n of nv.nodes) {
      if (!known.has(n.id)) {
        DATA.nodes.push(n);
        mk_card(n);
      }
    }
    DATA.links = nv.links || [];
    redraw_all_lines();
  });

setInterval(() => {
 if(!boot_done) return;
 pull_new_from_db();
}, 1800);

stats_el = document.createElement('div');
stats_el.id = 'stats_hud';
stats_el.textContent = '0 cards / 0 links / 1.00x';
  document.body.appendChild(stats_el);
  update_stats();

window.addEventListener('keydown', (e) => {
 if(e.key.toLowerCase() !== 'h') return;
  if(e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
  top_hidden = !top_hidden;
 topBar.style.display = top_hidden ? 'none' : 'flex';
});

window.addEventListener('mousemove', (e) => {
  if (!top_hidden) return;
  if (e.clientY < 22) {
    topBar.style.display = 'flex';
    if (hide_timer) clearTimeout(hide_timer);
    hide_timer = setTimeout(() => {
      if (top_hidden) topBar.style.display = 'none';
    }, 1300);
  }
});
})();


















  































