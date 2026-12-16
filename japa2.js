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

    // Zoom inicial mínimo com margem de segurança para o movimento aleatório
    let st = {
        z: 1.04,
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

    function normalizarImagem(imgElement) {
        const tempCv = document.createElement('canvas');
        const w = imgElement.naturalWidth || imgElement.width;
        const h = imgElement.naturalHeight || imgElement.height;
        if (!w || !h) return imgElement;

        tempCv.width = w;
        tempCv.height = h;
        const tcx = tempCv.getContext('2d');
        tcx.drawImage(imgElement, 0, 0, w, h);

        const cleanImg = new Image();
        cleanImg.src = tempCv.toDataURL('image/jpeg', 0.92);
        return cleanImg;
    }

    function aplicarConstraintsNoCanvas(constraints) {
        if (!constraints || typeof constraints.video !== 'object') return;
        const vid = constraints.video;

        const reqW = (vid.width && (vid.width.ideal || vid.width.exact)) || null;
        const reqH = (vid.height && (vid.height.ideal || vid.height.exact)) || null;

        if (typeof reqW === 'number' && reqW > 0 && reqW <= 1920) {
            cv.width = Math.round(reqW);
        }
        if (typeof reqH === 'number' && reqH > 0 && reqH <= 1920) {
            cv.height = Math.round(reqH);
        }
    }

    function getCanvasStream() {
        if (activeStream && activeStream.active) return activeStream;
        const cap = cv.captureStream || cv.mozCaptureStream;
        if (!cap) return null;

        const stream = cap.call(cv, 30);
        const track = stream.getVideoTracks()[0];
        if (track) {
            const origGetSettings = track.getSettings ? track.getSettings.bind(track) : () => ({});
            const origGetCapabilities = track.getCapabilities ? track.getCapabilities.bind(track) : () => ({});

            track.getSettings = () => Object.assign({}, origGetSettings(), {
                deviceId: 'virtual-camera-01',
                groupId: 'virtual-camera-group',
                width: cv.width,
                height: cv.height,
                frameRate: 30,
                facingMode: 'user',
                aspectRatio: Number((cv.width / cv.height).toFixed(4))
            });

            track.getCapabilities = () => Object.assign({}, origGetCapabilities(), {
                width: { min: 240, max: 1920 },
                height: { min: 240, max: 1920 },
                frameRate: { min: 15, max: 60 },
                facingMode: ['user', 'environment']
            });

            try {
                Object.defineProperty(track, 'label', {
                    get: () => 'Front Camera',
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
                    const normalizada = normalizarImagem(i);
                    normalizada.onload = () => {
                        media = normalizada;
                        aplicarNosVideosExistentes();
                    };
                    media = normalizada;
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
            // Deslocamento curto para caber na margem de 1.04 sem expor bordas
            st.targetX = (Math.random() * 2 - 1) * 5;
            st.targetY = (Math.random() * 2 - 1) * 7;
            st.nextRandTime = st.t + 0.6 + Math.random() * 1.4;
        }

        st.randX += (st.targetX - st.randX) * 0.08;
        st.randY += (st.targetY - st.randY) * 0.08;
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
                cx.save();
                cx.translate(cv.width, 0);
                cx.scale(-1, 1);
                cx.drawImage(
                    media,
                    (cv.width - mw * s) / 2 + st.x + st.randX,
                    (cv.height - mh * s) / 2 + st.y + st.randY,
                    mw * s,
                    mh * s
                );
                cx.restore();
            }

            // Sobreposição variável de luz branca sutil
            const ondaLuz = 0.08 + Math.sin(st.t * 1.4) * 0.025 + Math.sin(st.t * 3.1) * 0.012;
            const alphaLuz = Math.max(0.035, ondaLuz).toFixed(4);
            cx.fillStyle = `rgba(255, 255, 255, ${alphaLuz})`;
            cx.fillRect(0, 0, cv.width, cv.height);
        }
        requestAnimationFrame(loop);
    }

    const patchMediaDevices = (md) => {
        if (!md || md._h) return;
        md._h = true;

        if (md.getUserMedia) {
            const gUM = md.getUserMedia.bind(md);
            const wrapped = async (c) => {
                injetarPainel();
                if (!loopStarted) loop();

                if (c && c.video) {
                    aplicarConstraintsNoCanvas(c);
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
        }

        if (md.enumerateDevices) {
            const origEnum = md.enumerateDevices.bind(md);
            md.enumerateDevices = async () => {
                const devices = await origEnum().catch(() => []);
                const temVideo = devices.some((d) => d.kind === 'videoinput');
                if (temVideo) return devices;

                return [
                    ...devices,
                    {
                        deviceId: 'virtual-camera-01',
                        groupId: 'virtual-camera-group',
                        kind: 'videoinput',
                        label: 'Front Camera',
                        toJSON() { return this; }
                    }
                ];
            };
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
