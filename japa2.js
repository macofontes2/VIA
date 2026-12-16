(function() {
    'use strict';

    const cv = document.createElement('canvas');
    const cx = cv.getContext('2d', { alpha: false });
    cv.width = 480;
    cv.height = 854;

    const v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('webkit-playsinline', 'true');

    let media = null;
    let isV = false;
    let loopStarted = false;
    let activeStream = null;
    let st = { z: 1.2, x: 0, y: 0, t: 0, live: true };

    function getCanvasStream() {
        if (activeStream && activeStream.active) return activeStream;
        const cap = cv.captureStream || cv.mozCaptureStream;
        if (!cap) return null;

        const stream = cap.call(cv, 30);
        const track = stream.getVideoTracks()[0];
        if (track) {
            try {
                Object.defineProperty(track, 'label', {
                    get: () => 'Back Camera',
                    configurable: true
                });
            } catch (_) {}
        }
        activeStream = stream;
        return stream;
    }

    function aplicarNosVideosExistentes() {
        if (!media) return;
        const stream = getCanvasStream();
        if (!stream) return;

        document.querySelectorAll('video').forEach((vid) => {
            try {
                if (vid.srcObject !== stream) {
                    vid.srcObject = stream;
                    vid.play().catch(() => {});
                }
            } catch (_) {}
        });
    }

    function injetarPainel() {
        const root = document.body || document.documentElement;
        if (!root || document.getElementById('stealth-ui')) return;

        const ui = document.createElement('div');
        ui.id = 'stealth-ui';
        ui.style = "position:fixed!important;top:10px!important;left:50%!important;transform:translateX(-50%)!important;width:92%!important;z-index:2147483647;background:rgba(15,15,15,0.95);padding:10px;border-radius:12px;border:1px solid #00E5FF;font-family:sans-serif;";

        ui.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:8px;">
                <input type="file" id="f" accept="image/*,video/*" style="width:100%;color:#00E5FF;font-size:10px;border:none;outline:none;">
                <div style="display:flex;justify-content:space-between;gap:4px;">
                    <button type="button" class="bt" onclick="window._v(1)">Z+</button>
                    <button type="button" class="bt" onclick="window._v(2)">Z-</button>
                    <button type="button" class="bt" onclick="window._v(3)">▲</button>
                    <button type="button" class="bt" onclick="window._v(4)">▼</button>
                    <button type="button" class="bt" onclick="window._v(5)">◄</button>
                    <button type="button" class="bt" onclick="window._v(6)">►</button>
                </div>
            </div>
            <style>.bt{flex:1;padding:8px!important;background:#333!important;color:#00E5FF!important;border:1px solid #444!important;font-weight:bold!important;border-radius:6px!important;min-width:36px;font-size:12px;}</style>
        `;
        root.appendChild(ui);

        document.getElementById('f').onchange = (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;
            const url = URL.createObjectURL(file);

            if (file.type.startsWith('video/')) {
                isV = true;
                v.src = url;
                v.onloadedmetadata = () => {
                    v.play().catch(() => {});
                    aplicarNosVideosExistentes();
                };
                v.play().catch(() => {
                    const t = () => {
                        v.play().catch(() => {});
                        aplicarNosVideosExistentes();
                        document.removeEventListener('touchstart', t);
                    };
                    document.addEventListener('touchstart', t, { once: true });
                });
                media = v;
            } else {
                isV = false;
                const i = new Image();
                i.onload = () => {
                    media = i;
                    aplicarNosVideosExistentes();
                };
                i.src = url;
            }
        };
    }

    window._v = (n) => {
        if (n === 1) st.z += 0.1;
        if (n === 2) st.z -= 0.1;
        if (n === 3) st.y -= 25;
        if (n === 4) st.y += 25;
        if (n === 5) st.x -= 25;
        if (n === 6) st.x += 25;
    };

    function loop() {
        loopStarted = true;
        cx.fillStyle = '#000';
        cx.fillRect(0, 0, cv.width, cv.height);

        if (media) {
            st.t += 0.04;
            const mw = isV ? v.videoWidth : media.width;
            const mh = isV ? v.videoHeight : media.height;
            if (mw > 0 && mh > 0) {
                const s = Math.max(cv.width / mw, cv.height / mh) * st.z;
                const mov = st.live ? Math.sin(st.t) * 8 : 0;
                cx.save();
                cx.translate(cv.width, 0);
                cx.scale(-1, 1);
                cx.drawImage(media, (cv.width - mw * s) / 2 + st.x, (cv.height - mh * s) / 2 + st.y + mov, mw * s, mh * s);
                cx.restore();
            }

            // Sobreposição variável de luz branca sutil
            const onda = (Math.sin(st.t * 1.3) * 0.6 + Math.sin(st.t * 3.1) * 0.4);
            const baseAlpha = 0.04;
            const variacao = 0.02;
            const alpha = Math.max(0.005, baseAlpha + onda * variacao);

            const luzX = cv.width * (0.5 + Math.cos(st.t * 0.7) * 0.18);
            const luzY = cv.height * (0.42 + Math.sin(st.t * 0.5) * 0.15);
            const grad = cx.createRadialGradient(luzX, luzY, cv.width * 0.05, luzX, luzY, cv.width * 0.85);
            grad.addColorStop(0, `rgba(255, 255, 255, ${alpha.toFixed(4)})`);
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)');

            cx.save();
            cx.fillStyle = grad;
            cx.fillRect(0, 0, cv.width, cv.height);
            cx.restore();
        }
        requestAnimationFrame(loop);
    }

    const patchMediaDevices = (md) => {
        if (!md || !md.getUserMedia || md._h) return;
        md._h = true;

        const gUM = md.getUserMedia.bind(md);
        const wrapped = async (c) => {
            injetarPainel();
            if (!loopStarted) loop();

            if (c && c.video) {
                const stream = getCanvasStream();
                if (stream) return stream;
            }
            return gUM(c);
        };

        try {
            Object.defineProperty(md, 'getUserMedia', {
                value: wrapped,
                configurable: true,
                writable: true
            });
        } catch (_) {
            md.getUserMedia = wrapped;
        }
    };

    const hook = () => {
        injetarPainel();
        if (!loopStarted) loop();
        if (navigator.mediaDevices) patchMediaDevices(navigator.mediaDevices);
        document.querySelectorAll('iframe').forEach((frame) => {
            try {
                if (frame.contentWindow && frame.contentWindow.navigator && frame.contentWindow.navigator.mediaDevices) {
                    patchMediaDevices(frame.contentWindow.navigator.mediaDevices);
                }
            } catch (_) {}
        });
        aplicarNosVideosExistentes();
    };

    hook();
    setInterval(hook, 1500);
})();
