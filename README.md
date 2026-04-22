# Canvas-Flow

Spatial infinite-canvas knowledge base as Chrome Extension(MV3).

Clip text + page snapshots from anywhere, then map ideas visually with draggable cards and relationship lines.

# What it does

- Context-menu clipper for selection/page/image context
- Inline success toast on page after clipping
- Draggable + zoomable infinite board ('translate + scale' camera)
- Dot-grid background that moves with camera
- SVG relationship curves between cards
- Local-only persistence (IndexDB + 'chrome.storage.local' ping sync)
- Search/jump to card by title/text
- Quick note and button
- Reset view + clear all controls
- Popup quick-clip button for selected text

## Stack

- Chrome Extension Manifest V3
- Service worker background('sw.js')
- Content script ('content.js')
- Canvas UI ('canvas.html',`canvas.css`, `canvas.js`)
- IndexedDB helper('db.js') for state + image blobs

## Project files

- 'manifest.json' - extension config + permissions
- 'sw.js' - context menu, capture flow, clip save path
- 'content.js' - toast + selection responder
- 'db.js' - IndexedDb state/blob helpers
- 'canvas.html' - workspace UI shell
- 'canvas.css' - grid/cards/line visuals
- 'canvas.js' - pan/zoom,cards,links,search,persistence sync
- 'popup.html' + 'popup.jd' - open canvas + quick clip

## Run locally

1. Open 'chrome://extensions'
2. Enable Developer mode
3. Click **Load unpacked**
4. Select this folder
5. Test by selecting text on any page and using right-click -> **Send selection to Canvas-Flow**

## Notes

- Data stays local on device (no cloud)
- Exisiting 'chrome.storage.local' state is hydrated into IndexedDB on boot
- Lines are intentionally simple and can leave stale behaviour in edge cases (future fix)