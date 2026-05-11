// Minimal CFDB stub using chrome.storage.local
// Provides hydrate_state_from_storage, get_state, set_state, save_shot, get_blob_url
(function () {
  const STORAGE_KEY_STATE = 'cf_state';
  const STORAGE_KEY_BLOBS = 'cf_blobs';

  let cache = null;

  async function hydrate_state_from_storage() {
    return new Promise((resolve) => {
      chrome.storage.local.get([STORAGE_KEY_STATE, STORAGE_KEY_BLOBS], (res) => {
        cache = res[STORAGE_KEY_STATE] || { nodes: [], links: [], camera: { x: 0, y: 0, scale: 1 } };
        // ensure blobs map exists in storage (lazy)
        if (!res[STORAGE_KEY_BLOBS]) {
          chrome.storage.local.set({ [STORAGE_KEY_BLOBS]: {} }, () => resolve(cache));
          return;
        }
        resolve(cache);
      });
    });
  }

  async function get_state() {
    if (cache) return cache;
    return hydrate_state_from_storage();
  }

  async function set_state(state) {
    cache = state;
    return new Promise((resolve) => {
      chrome.storage.local.set({ [STORAGE_KEY_STATE]: state }, () => resolve());
    });
  }

  // Save a data URL (PNG) shot and return a key. Stores data URL under cf_blobs map.
  async function save_shot(id, dataUrl) {
    if (!dataUrl) return null;
    const key = `img_${id}_${Date.now()}`;
    return new Promise((resolve) => {
      chrome.storage.local.get(STORAGE_KEY_BLOBS, (res) => {
        const blobs = res[STORAGE_KEY_BLOBS] || {};
        blobs[key] = dataUrl;
        chrome.storage.local.set({ [STORAGE_KEY_BLOBS]: blobs }, () => resolve(key));
      });
    });
  }

  // Return the stored data URL for a given key (or null)
  async function get_blob_url(key) {
    if (!key) return null;
    return new Promise((resolve) => {
      chrome.storage.local.get(STORAGE_KEY_BLOBS, (res) => {
        const blobs = res[STORAGE_KEY_BLOBS] || {};
        resolve(blobs[key] || null);
      });
    });
  }

  // Delete a stored blob by key
  async function del_blob(key) {
    if (!key) return;
    return new Promise((resolve) => {
      chrome.storage.local.get(STORAGE_KEY_BLOBS, (res) => {
        const blobs = res[STORAGE_KEY_BLOBS] || {};
        if (blobs[key]) delete blobs[key];
        chrome.storage.local.set({ [STORAGE_KEY_BLOBS]: blobs }, () => resolve());
      });
    });
  }

  // Keep cache in sync across multiple extension contexts (e.g., popup, SW, canvas page)
  chrome.storage.onChanged.addListener((changes, namespace) => {
    if (namespace === 'local' && changes[STORAGE_KEY_STATE]) {
      cache = changes[STORAGE_KEY_STATE].newValue;
    }
  });

  self.CFDB = {
    hydrate_state_from_storage,
    get_state,
    set_state,
    save_shot,
    get_blob_url,
    del_blob
  };
})();
