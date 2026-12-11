(function() {
    'use strict';

    const FOTO_URL = 'https://raw.githubusercontent.com/macofontes2/VIA/main/foto.png';

    const cv = document.createElement('canvas');
    const cx = cv.getContext('2d', { alpha: false });
    cv.width = 720;
    cv.height = 1280;

    const v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('webkit-playsinline', 'true');

    let media = null;
    let isV = false;
    let loadingFotoPromise = null;
    let loopStarted = false;
    let activeStream = null;

    // Modos de movimento: 'circ' (circular), 'rand' (aleatório), 'off' (parado)
    let randTargetX = 0;
    let randTargetY = 0;
    let randCurX = 0;
    let randCurY = 0;
    let randTimer = 0;

    let st = {
        z: 1.15,
        x: 0,
        y: 0,
        t: 0,
        mode: 'circ',
        radius: 8,
        lightMax: 0.015
    };

    function getCanvasStream() {
        if (activeStream && activeStream.active) return activeStream;
        const cap = cv.captureStream || cv.mozCaptureStream;
        if (!cap) return null;

        const stream = cap.call(cv, 30);
        const track = stream.getVideoTracks()[0];
        if (track) {
            const origGetSettings = track.getSettings ? track.getSettings.bind(track) : () => ({});
            track.getSettings = () => Object.assign({}, origGetSettings(), {
                width: cv.width,
                height: cv.height,
                frameRate: 30,
                facingMode: 'user'
            });
            try {
                Object.defineProperty(track, 'label', {
                    get: () => 'Camera Frontal Nativa',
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

    function puxarFotoGithub(forceReload = false) {
        if (media && !isV && !forceReload) {
            return Promise.resolve(media);
        }
        if (loadingFotoPromise && !forceReload) {
            return loadingFotoPromise;
        }

        const urlComCacheBust = FOTO_URL + (FOTO_URL.includes('?') ? '&' : '?') + 't=' + Date.now();

        const tentarCarregar = (comCors) => new Promise((resolve) => {
            const img = new Image();
            if (comCors) img.crossOrigin = 'anonymous';
            img.onload = () => {
                media = img;
                isV = false;
                if (!loopStarted) loop();
                aplicarNosVideosExistentes();
                resolve(img);
            };
            img.onerror = () => resolve(null);
            img.src = urlComCacheBust;
        });

        loadingFotoPromise = tentarCarregar(true).then((imgOk) => {
            if (imgOk) return imgOk;
            return tentarCarregar(false);
        }).finally(() => {
            loadingFotoPromise = null;
        });

        return loadingFotoPromise;
    }

    function atualizarBotaoModo() {
        const lv = document.getElementById('lv');
        if (!lv) return;
        if (st.mode === 'circ') {
            lv.innerText = 'CIRC';
            lv.style.background = '#0c5';
            lv.style.color = '#fff';
        } else if (st.mode === 'rand') {
            lv.innerText = 'RAND';
            lv.style.background = '#e90';
            lv.style.color = '#000';
        } else {
            lv.innerText = 'OFF';
            lv.style.background = '#d22';
            lv.style.color = '#fff';
        }
    }

    function injetarPainel() {
        const root = document.body || document.documentElement;
        if (!root || document.getElementById('stealth-ui')) return;

        const ui = document.createElement('div');
        ui.id = 'stealth-ui';
        ui.style = "position:fixed!important;top:10px!important;left:50%!important;transform:translateX(-50%)!important;width:92%!important;z-index:2147483647;background:rgba(15,15,15,0.95);padding:10px;border-radius:12px;border:1px solid #00E5FF;font-family:sans-serif;";

        ui.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:8px;">
                <div style="display:flex;gap:6px;">
                    <button type="button" id="btn-reload-foto" onclick="window._v(9)" style="flex:1;padding:7px;background:#00E5FF;color:#000;border:none;border-radius:6px;font-weight:bold;font-size:11px;">PUXAR FOTO GITHUB</button>
                    <input type="file" id="f" accept="image/*,video/*" style="flex:1;color:#00E5FF;font-size:10px;border:none;outline:none;">
                </div>
                <div style="display:flex;justify-content:space-between;gap:4px;">
                    <button type="button" class="bt" onclick="window._v(1)">Z+</button>
                    <button type="button" class="bt" onclick="window._v(2)">Z-</button>
                    <button type="button" class="bt" onclick="window._v(3)">▲</button>
                    <button type="button" class="bt" onclick="window._v(4)">▼</button>
                    <button type="button" id="lv" onclick="window._v(8)" style="flex:1;background:#0c5;color:#fff;border:none;border-radius:6px;font-weight:bold;font-size:11px;">CIRC</button>
                </div>
            </div>
            <style>.bt{padding:8px!important;background:#333!important;color:#00E5FF!important;border:1px solid #444!important;font-weight:bold!important;border-radius:6px!important;min-width:42px;font-size:12px;}</style>
        `;
        root.appendChild(ui);
        atualizarBotaoModo();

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
        if (n === 1) st.z = Math.min(st.z + 0.1, 3.0);
        if (n === 2) st.z = Math.max(st.z - 0.1, 0.5);
        if (n === 3) st.y -= 25;
        if (n === 4) st.y += 25;
        if (n === 8) {
            if (st.mode === 'circ') st.mode = 'rand';
            else if (st.mode === 'rand') st.mode = 'off';
            else st.mode = 'circ';
            atualizarBotaoModo();
        }
        if (n === 9) {
            puxarFotoGithub(true);
        }
    };

    function calcularMovimento() {
        if (st.mode === 'circ') {
            return {
                mx: Math.cos(st.t) * st.radius,
                my: Math.sin(st.t) * st.radius
            };
        }
        if (st.mode === 'rand') {
            randTimer--;
            if (randTimer <= 0) {
                randTimer = 12 + Math.floor(Math.random() * 18);
                randTargetX = (Math.random() - 0.5) * (st.radius * 2.4);
                randTargetY = (Math.random() - 0.5) * (st.radius * 2.4);
            }
            randCurX += (randTargetX - randCurX) * 0.12;
            randCurY += (randTargetY - randCurY) * 0.12;
            return { mx: randCurX, my: randCurY };
        }
        return { mx: 0, my: 0 };
    }

    function loop() {
        loopStarted = true;
        cx.fillStyle = '#000';
        cx.fillRect(0, 0, cv.width, cv.height);

        if (media) {
            st.t += 0.05;
            const mw = isV ? v.videoWidth : media.width;
            const mh = isV ? v.videoHeight : media.height;
            if (mw > 0 && mh > 0) {
                const s = Math.max(cv.width / mw, cv.height / mh) * st.z;
                const mov = calcularMovimento();

                cx.save();
                cx.translate(cv.width, 0);
                cx.scale(-1, 1);
                cx.drawImage(
                    media,
                    (cv.width - mw * s) / 2 + st.x + mov.mx,
                    (cv.height - mh * s) / 2 + st.y + mov.my,
                    mw * s,
                    mh * s
                );
                cx.restore();

                if (st.lightMax > 0) {
                    cx.fillStyle = `rgba(255,255,255,${Math.random() * st.lightMax})`;
                    cx.fillRect(0, 0, cv.width, cv.height);
                }
            }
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
                await puxarFotoGithub(false);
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

    injetarPainel();
    hook();
    if (!loopStarted) loop();
    setInterval(hook, 1500);
})();
