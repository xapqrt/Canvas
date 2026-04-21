document.getElementById('open_canvas_btn').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'OPEN_CANVAS' });
    window.close();
});

document.getElementById('quick_clip_btn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if(!tab || !tab.id) {
        window.close();
        return;
    }
    chrome.tabs.sendMessage(tab.id, { type: 'CF_GET_SELECTION' }, async (res) => {
        const txt = res && res.text) || '';
        if(!txt.trim()) {
            chrome.runtime.sendMessage({ type: 'CF_OPEN_CANVAS' });
            window.close();
            return;
        }
        chrome.tabs.sendMessage(tab.id, { type: 'CF_TOAST_INLINE', msg: 'Clipping...' });
    chrome.runtime.sendMessage({
            type: 'CF_QUICK_CLIP',
            pageURL: tab.url || '',
            title: tab.title || 'Unitled tab',
            text: txt
    });
    window.close();
    });
}); 