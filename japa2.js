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

    let st = {
        z: 1.08,
        x: 0,
        y: 0,
        t: 0,
        live: true,
        randX: 0,
        randY: 0,
        targetX: 0,
        targetY: 0,
        nextRandTime: 0
    };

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
        if (n === 1) st.z += 0.05;
        if (n === 2) st.z = Math.max(0.95, st.z - 0.05);
        if (n === 3) st.y -= 25;
        if (n === 4) st.y += 25;
        if (n === 5) st.x -= 25;
        if (n === 6) st.x += 25;
    };

    function atualizarMovimentoAleatorio() {
        if (!st.live) {
            st.randX += (0 - st.randX) * 0.1;
            st.randY += (0 - st.randY) * 0.1;
            return;
        }

        if (st.t >= st.nextRandTime) {
            st.targetX = (Math.random() * 2 - 1) * 3.5;
            st.targetY = (Math.random() * 2 - 1) * 4.5;
            st.nextRandTime = st.t + 0.9 + Math.random() * 1.5;
        }

        st.randX += (st.targetX - st.randX) * 0.045;
        st.randY += (st.targetY - st.randY) * 0.045;
    }

    function loop() {
        loopStarted = true;
        cx.fillStyle = '#000';
        cx.fillRect(0, 0, cv.width, cv.height);

        if (media) {
            st.t += 0.04;
            atualizarMovimentoAleatorio();

            const mw = isV ? v.videoWidth : (media.naturalWidth || media.width);
            const mh = isV ? v.videoHeight : (media.naturalHeight || media.height);
            if (mw > 0 && mh > 0) {
                const s = Math.max(cv.width / mw, cv.height / mh) * st.z;
                const microX = st.live ? Math.sin(st.t * 1.7) * 1.2 : 0;
                const microY = st.live ? Math.cos(st.t * 1.3) * 1.5 : 0;
                cx.save();
                cx.translate(cv.width, 0);
                cx.scale(-1, 1);
                cx.drawImage(
                    media,
                    (cv.width - mw * s) / 2 + st.x + st.randX + microX,
                    (cv.height - mh * s) / 2 + st.y + st.randY + microY,
                    mw * s,
                    mh * s
                );
                cx.restore();
            }

            const ondaLuz = 0.06 + Math.sin(st.t * 1.2) * 0.018 + Math.sin(st.t * 2.7) * 0.008;
            const alphaLuz = Math.max(0.025, ondaLuz).toFixed(4);
            cx.fillStyle = `rgba(255, 255, 255, ${alphaLuz})`;
            cx.fillRect(0, 0, cv.width, cv.height);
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
