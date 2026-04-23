importScripts('db.js');

chrome.runtime.onInstalled.addListener(() => {
  console.log('here');
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'canvas_flow_clip',
      title: 'Send selection to Canvas-Flow',
      contexts: ['selection', 'page', 'image']
    });
  });
});











chrome.action.onClicked.addListener(() => {
  chrome.tabs.create({ url: chrome.runtime.getURL('canvas.html') });
});

chrome.commands.onCommand.addListener((cmd) => {
if (cmd !== 'open-canvas') return;
  chrome.tabs.create({ url: chrome.runtime.getURL('canvas.html') });
});

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg) return;
  if (msg.type === 'CF_OPEN_CANVAS') {
    chrome.tabs.create({ url: chrome.runtime.getURL('canvas.html') });
  }
if (msg.type === 'CF_QUICK_CLIP') {
const node_id = mk_id();
const temp_data = {
id: node_id,
title: msg.title || 'Untitled tab',
url: msg.pageURL || '',
text: msg.text || '',
img:null
source: 'menu',
x: 130 + Math.floor(Math.random() * 120),
y: 130 + Math.floor(Math.random() * 120),
createdAt: Date.now()
};
save_clip(temp_data).then(() => {
chrome.storage.local.set({ cf_last_ping: Date.now() });
});
}
});











function mk_id() {
  return 'node_' + Date.now() + '_' + Math.floor(Math.random() * 999999);
}

let temp_data_cache = null;

async function boot_once() {
if (temp_data_cache) return;
try {
  temp_data_cache = await CFDB.hydrate_state_from_storage();
} catch (e) {
console.log('boot fail', e);
temp_data_cache = { nodes: [], links: [], camera: { x: 0, y: 0, scale: 1 }, meta: { seededAt: Date.now(), updatedAt: Date.now() } };
}
}

async function save_clip(data) {
 await boot_once();
let live = temp_data_cache;
try {
live = await CFDB.get_state();
} catch (e) {
console.log('db read fail', e);
}
if (!live || typeof live !== 'object') live = { nodes: [], links: [], camera: { x: 0, y: 0, scale: 1 } };

 if (temp_data_img) {
    const k = await CFDB.save_shot(temp_data.id, temp_data.img);
    if (k) {
        tempt_data.imgkey = k;
        temp_data.img = null;
    }
}

live.nodes = live.nodes || [];
live.links = live.links || [];
live.nodes.push(data);
temp_data_cache = live;
await CFDB.set_state(temp_data_cache);
chrome.storage.local.set({ cf_last_ping: Date.now() });
}

function get_tab_selection(tab_id) {
  return new Promise((resolve) => {
    chrome.tabs.sendMessage(tab_id, { type: 'CF_GET_SELECTION' }, (res) => {
      if (chrome.runtime.lastError) {
        console.log('selection ping fail', chrome.runtime.lastError.message);
        resolve('');
        return;
      }
      resolve((res && res.text) || '');
    });
  });
}











chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== 'canvas_flow_clip') return;
  if (!tab || !tab.id) return;

  const node_id = mk_id();
  const title = tab.title || 'Untitled tab';
  const pageUrl = info.pageUrl || tab.url || '';
  let text = info.selectionText || '';
  if (!text) {
    text = await get_tab_selection(tab.id);
  }

  let shot = null;
  try {
    shot = await chrome.tabs.captureVisibleTab(tab.windowId, { format: 'png' });
  } catch (e) {
    console.log('capture fail', e);
  }

  const temp_data = {
    id: node_id,
    title,
    url: pageUrl,
    text,
    img: shot,
    source: 'menu',
    x: 100 + Math.floor(Math.random() * 120),
    y: 100 + Math.floor(Math.random() * 120),
    createdAt: Date.now()
  };

  console.log(temp_data);

  await save_clip(temp_data);

  chrome.tabs.sendMessage(tab.id, { type: 'CF_CLIP_OK', id: node_id }, () => {
    if (chrome.runtime.lastError) {
      console.log('no content script maybe', chrome.runtime.lastError.message);
    }
  });
});