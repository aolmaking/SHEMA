'use strict';
(function () {
  if (window.widgets && window.widgets.folder && window.widgets.folder.onDragGhostSet) {
    window.widgets.folder.onDragGhostSet((data) => {
      const wrap = document.getElementById('ghostWrap');
      if (!wrap) return;
      wrap.replaceChildren();
      if (data && data.wid && window.createFolderIconArt) {
        wrap.appendChild(window.createFolderIconArt(data.wid));
      }
    });
  }
})();
