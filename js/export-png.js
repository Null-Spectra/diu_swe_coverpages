(function (global) {
  'use strict';

  function triggerBlobDownload(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 1500);
  }

  function waitForImages(container) {
    var imgs = Array.prototype.slice.call(container.querySelectorAll('img'));
    return Promise.all(
      imgs.map(function (img) {
        if (img.complete && img.naturalWidth > 0) {
          return Promise.resolve();
        }
        return new Promise(function (resolve) {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        });
      })
    );
  }

  function exportPNG(state) {
    if (typeof global.html2canvas !== 'function') {
      return Promise.reject(new Error('html2canvas library failed to load.'));
    }

    var specs = global.CoverPageSpecs;
    var template = specs.getTemplateById(state.templateId);
    var filename = specs.buildExportFilename(state, template, 'png');

    var host = document.createElement('div');
    host.className = 'export-offscreen-host';
    var page = document.createElement('div');
    page.className = 'a4-page';
    host.appendChild(page);
    document.body.appendChild(host);

    global.CoverPreview.renderCoverPageInto(page, state);

    return waitForImages(page)
      .then(function () {
        if (document.fonts && document.fonts.ready) {
          return document.fonts.ready;
        }
        return undefined;
      })
      .then(function () {
        return global.html2canvas(page, {
          scale: 3, // ~288 DPI (2381 x 3368 px)
          useCORS: true,
          backgroundColor: '#ffffff',
          width: Math.round(global.CoverPreview.A4_PX_W),
          height: Math.round(global.CoverPreview.A4_PX_H),
          windowWidth: Math.round(global.CoverPreview.A4_PX_W),
          windowHeight: Math.round(global.CoverPreview.A4_PX_H),
          scrollX: 0,
          scrollY: 0,
          logging: false,
        });
      })
      .then(function (canvas) {
        return new Promise(function (resolve, reject) {
          canvas.toBlob(function (blob) {
            if (!blob) {
              reject(new Error('Could not encode PNG image.'));
              return;
            }
            triggerBlobDownload(blob, filename);
            resolve({ filename: filename, width: canvas.width, height: canvas.height });
          }, 'image/png');
        });
      })
      .finally(function () {
        if (host.parentNode) {
          host.parentNode.removeChild(host);
        }
      });
  }

  global.CoverExportPNG = {
    exportPNG: exportPNG,
    triggerBlobDownload: triggerBlobDownload,
  };
})(window);
