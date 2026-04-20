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

chrome.runtime.onMessage.addListener((msg) => {
  if (!msg) return;
  if (msg.type === 'CF_OPEN_CANVAS') {
    chrome.tabs.create({ url: chrome.runtime.getURL('canvas.html') });
  }
});











function mk_id() {
  return 'node_' + Date.now() + '_' + Math.floor(Math.random() * 999999);
}

function save_clip(temp_data) {
  return new Promise((resolve) => {
    chrome.storage.local.get(['cf_state'], (all) => {
      const s = all.cf_state || { nodes: [], links: [], camera: { x: 0, y: 0, scale: 1 } };
      s.nodes.push(temp_data);
      chrome.storage.local.set({ cf_state: s }, () => {
        resolve();
      });
    });
  });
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