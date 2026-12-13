(() => {
  'use strict';
  if (window._V133) return;
  window._V133 = true;

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = 480;
  canvas.height = 854;

  const video = document.createElement('video');
  video.muted = true;
  video.loop = true;
  video.playsInline = true;

  let media;
  let objectUrl;
  let zoom = 1.2;
  let offsetY = 0;
  let live = true;
  let rendering = false;

  function render() {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (media) {
      const width = media.videoWidth || media.width;
      const height = media.videoHeight || media.height;

      if (width && height) {
        const scale = Math.max(canvas.width / width, canvas.height / height) * zoom;
        const y = (canvas.height - height * scale) / 2 + offsetY + (live ? Math.sin(performance.now() / 250) * 8 : 0);

        ctx.save();
        ctx.translate(canvas.width, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(media, (canvas.width - width * scale) / 2, y, width * scale, height * scale);
        ctx.restore();
      }
    }

    requestAnimationFrame(render);
  }

  function createPanel() {
    if (document.getElementById('stealth-ui')) return;

    const panel = document.createElement('div');
    panel.id = 'stealth-ui';
    panel.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);width:92%;z-index:2147483647;background:#0f0f0ff2;padding:10px;border-radius:12px;border:1px solid #00e5ff;font-family:sans-serif';
    panel.innerHTML = `
      <input id="v-file" type="file" accept="image/*,video/*" style="width:100%;color:#00e5ff;font-size:10px">
      <div style="display:flex;gap:4px;margin-top:8px">
        <button data-action="zoom-in">Z+</button>
        <button data-action="zoom-out">Z-</button>
        <button data-action="up">▲</button>
        <button data-action="down">▼</button>
        <button data-action="live" style="flex:1">LIVE</button>
      </div>
      <style>
        #stealth-ui button{padding:8px;background:#333;color:#00e5ff;border:1px solid #444;border-radius:6px;font-weight:bold}
      </style>`;

    document.body.appendChild(panel);

    panel.querySelector('#v-file').addEventListener('change', ({ target }) => {
      const file = target.files[0];
      if (!file) return;

      if (objectUrl) URL.revokeObjectURL(objectUrl);
      objectUrl = URL.createObjectURL(file);

      if (file.type.startsWith('video/')) {
        video.src = objectUrl;
        media = video;
        video.play().catch(() => {});
      } else {
        const image = new Image();
        image.onload = () => { media = image; };
        image.src = objectUrl;
      }
    });

    panel.addEventListener('click', ({ target }) => {
      const action = target.dataset.action;
      if (action === 'zoom-in') zoom = Math.min(5, zoom + 0.1);
      if (action === 'zoom-out') zoom = Math.max(0.2, zoom - 0.1);
      if (action === 'up') offsetY -= 25;
      if (action === 'down') offsetY += 25;
      if (action === 'live') {
        live = !live;
        target.style.background = live ? '#0c5' : '#d22';
        target.style.color = '#fff';
      }
    });
  }

  const originalGetUserMedia = navigator.mediaDevices?.getUserMedia?.bind(navigator.mediaDevices);
  if (!originalGetUserMedia) return;

  navigator.mediaDevices.getUserMedia = async constraints => {
    if (!constraints?.video) return originalGetUserMedia(constraints);

    createPanel();
    if (!rendering) {
      rendering = true;
      render();
    }

    return canvas.captureStream(30);
  };
})();
