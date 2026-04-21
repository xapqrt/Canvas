(() => {
    function show_toast(msg) {
        const old = document.getElementById('_cf_toast');
        if (old) old.remove();

        const d = document.createElement('div');
        d.id = '_cf_toast';
        d.textContent = msg || 'Sent to Canvas-Flow';
        d.style.position = 'fixed';
        d.style.top ='16px';
        d.style.right = '16px';
        d.style.zIndex = '2147483647';
        d.style.padding = '10px 14px';
        d.style.borderRadius = '8px';
        d.style.backgroundColor = 'rgba(20,20,20,0.92)';
        d.style.color = 'white';
        d.style.fontFamily = 'ui-sans-serif,system-ui,-apple-system';
        d.style.fontSize = '13px';
        d.style.boxShadow = '0 8px 24px rgba(0,0,0,0.35)';
        d.style.opacity = '0';
        d.style.transform = 'translateY(-6px)';
        d.style.transition = 'all .18s ease';
        document.body.appendChild(d);

        requestAnimationFrame(() => {
            d.style.opacity = '1';
            d.style.transform = 'translateY(0)';
        });

        setTimeout(() => {
            d.style.opacity = '0';
            d.style.transform = 'translateY(-6px)';
            setTimeout(() => d.remove(), 220);
        }, 1300);
    }

    chrome.runtime.onMessage.addListener((msg,_sender,sendResponse) => {
        if (!msg) return;
        if (msg.type === 'CF_CLIP_OK') {
            show_toast('Clip sent to Canvas-Flow');
        }
    if(msg.type === 'CF_TOAST_INLINE') {
        show_toast(msg.msg || 'Sent');
    }
        if (msg.type === 'CF_GET_SELECTION') {
            const s = window.getSelection ? String(window.getSelection()) : '';
             sendResponse({ text: s  || '' });
            return true;
     }
    });
})();
