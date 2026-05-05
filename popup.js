document.getElementById('open_canvas_btn').addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'CF_OPEN_CANVAS' });
    window.close();
});

document.getElementById('quick_clip_btn').addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if(!tab || !tab.id) {
        window.close();
        return;
    }
    chrome.tabs.sendMessage(tab.id, { type: 'CF_GET_SELECTION' }, async (res) => {
        if (chrome.runtime.lastError) {
            // content script not accessible, fallback to opening canvas or handle gracefully
        }
        const txt = (res && res.text) || '';
        if(!txt.trim()) {
            // No selection — show a small toast on the page and close popup.
            try {
                chrome.tabs.sendMessage(tab.id, { type: 'CF_TOAST_INLINE', msg: 'No selection to clip' });
            } catch (e) {}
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

document.getElementById('open_help_btn').addEventListener('click', () => {
chrome.tabs.create({
     url: 'data:text/html;charset=utf-8,' + encodeURIComponent(`
        <html><body style="font-family:system-ui;background:#0e1720;color:#e6f6ff;padding:24px;line-height:1.6">
        <h2>Canvas-Flow Hotkeys</h2>
        <ul>
         <li><b>Delete / Backspace</b>: delete selected card</li>
          <li><b>Cmd/Ctrl + D</b>: clone selected card</li>
           <li><b>H</b>: hide/show toolbar</li>
            <li><b>Escape</b>: cancel linking mode</li>
            <ul>
            </body></html>
        `)
    });
    window.close();
});