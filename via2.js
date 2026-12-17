(function() {
    'use strict';

    const init = () => {
        const cv = document.createElement('canvas');
        cv.width = 720;
        cv.height = 1280;
        const cx = cv.getContext('2d', { alpha: false, desynchronized: true });

        const v = document.createElement('video');
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.setAttribute('webkit-playsinline', 'true');
        v.setAttribute('playsinline', 'true');
        v.preload = 'metadata';

        let media = null;
        let isV = false;
        let loopStarted = false;
        let activeStream = null;

        let st = {
            z: 1.1, x: 0, y: 0, t: 0,
            pulseSpeed: 0.02,
            vibration: 0,
            brightness: 101,
            contrast: 108,
            saturation: 104
        };

        const ensureViewport = () => {
            if (!document.head) return;
            let vp = document.querySelector('meta[name="viewport"]');
            if (!vp) {
                vp = document.createElement('meta');
                vp.name = 'viewport';
                vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
                document.head.appendChild(vp);
            }
        };

        const createCanvasStream = () => {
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
        };

        const attachToExistingVideos = () => {
            if (!media) return;
            const stream = createCanvasStream();
            if (!stream) return;

            const targets = Array.from(document.querySelectorAll('video'));
            targets.forEach((vid) => {
                try {
                    if (vid.srcObject !== stream) {
                        vid.srcObject = stream;
                        vid.play().catch(() => {});
                    }
                } catch (_) {}
            });
        };

        function injetarPainel() {
            const root = document.body || document.documentElement;
            if (!root || document.getElementById('stealth-floating-btn')) return;
            ensureViewport();

            const floatBtn = document.createElement('div');
            floatBtn.id = 'stealth-floating-btn';
            floatBtn.innerText = 'T';
            floatBtn.style.cssText = `
                position: fixed !important;
                top: 60px !important;
                right: 15px !important;
                z-index: 2147483647;
                background: #000;
                color: #fff;
                padding: 12px 16px;
                border-radius: 50%;
                font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                font-size: 14px;
                font-weight: bold;
                box-shadow: 0 2px 8px rgba(0,0,0,0.4);
                cursor: pointer;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                touch-action: none;
                will-change: transform;
                -webkit-tap-highlight-color: transparent;
                border: 1px solid #333;
            `;

            const ui = document.createElement('div');
            ui.id = 'stealth-ui';
            ui.style.cssText = `
                position: fixed !important;
                top: 115px !important;
                right: 15px !important;
                width: 190px !important;
                z-index: 2147483647;
                background: rgba(0,0,0,0.94) !important;
                color: #fff !important;
                padding: 12px;
                border-radius: 12px;
                border: 1px solid #222 !important;
                font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                box-shadow: 0 4px 20px rgba(0,0,0,0.25);
                display: none;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                touch-action: none;
                box-sizing: border-box;
                cursor: default;
                will-change: transform;
            `;

            ui.innerHTML = `
                <div style="display:flex;flex-direction:column;gap:12px;align-items:center;width:100%;">
                    <button type="button" id="btn-inject" style="display:flex;width:100%;height:36px;background:#000;color:#fff;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;border:1px solid #444;-webkit-tap-highlight-color:transparent;">
                        INJECT MEDIA
                    </button>
                    <input type="file" id="f" accept="image/*,video/*" style="display:none;">

                    <div class="grid-control">
                        <div></div>
                        <button type="button" class="bt dir" data-cmd="up">▲</button>
                        <div></div>
                        <button type="button" class="bt dir" data-cmd="left">◀</button>
                        <button type="button" class="bt dir" data-cmd="center" style="background:#000 !important;color:#fff !important;border:none !important;">●</button>
                        <button type="button" class="bt dir" data-cmd="right">▶</button>
                        <div></div>
                        <button type="button" class="bt dir" data-cmd="down">▼</button>
                        <div></div>
                    </div>

                    <div style="display:flex;width:100%;gap:8px;">
                        <div class="sub-block"><span class="label-tag">ZOOM</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="z+">+</button><button type="button" class="bt micro" data-cmd="z-">-</button></div></div>
                        <div class="sub-block"><span class="label-tag">TREMOR</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="p+">+</button><button type="button" class="bt micro" data-cmd="p-">-</button></div></div>
                    </div>

                    <div class="sub-block" style="width:100%;"><span class="label-tag">VIBRAÇÃO</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="vib+">+</button><button type="button" class="bt micro" data-cmd="vib-">-</button></div><span id="vib-val" class="label-tag">0</span></div>

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Brilho</span><span class="adjust-value" id="brightness-val">${st.brightness}%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="${st.brightness}" data-adjust="brightness" aria-label="Brilho">
                    </div>

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Contraste</span><span class="adjust-value" id="contrast-val">${st.contrast}%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="${st.contrast}" data-adjust="contrast" aria-label="Contraste">
                    </div>

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Saturação</span><span class="adjust-value" id="saturation-val">${st.saturation}%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="${st.saturation}" data-adjust="saturation" aria-label="Saturação">
                    </div>
                </div>
                <style>
                    .grid-control { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; height: 100px; }
                    .bt { background: #454545 !important; color: #fff !important; border: 1px solid #666 !important; font-weight: bold !important; border-radius: 8px !important; font-size: 13px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
                    .bt:active { background: #000 !important; color: #fff !important; }
                    .sub-block { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 50%; padding: 6px; border-radius: 8px; }
                    .sub-block[style*="width:100%"] { width: 100% !important; }
                    .label-tag { color: #fff; font-size: 9px; font-weight: bold; font-family: -apple-system, sans-serif; }
                    .bt.micro { height: 28px; width: 100%; font-size: 14px; }
                    .adjust-block { display: flex; flex-direction: column; gap: 5px; width: 100%; padding: 2px 0; box-sizing: border-box; }
                    .adjust-label { display: flex; justify-content: space-between; align-items: center; color: #fff; font-size: 12px; font-weight: 700; font-family: -apple-system, sans-serif; }
                    .adjust-value { display: inline-block; min-width: 46px; box-sizing: border-box; padding: 2px 6px; border-radius: 6px; background: #087ff5; color: #fff; text-align: center; font-size: 11px; }
                    .adjust-range { display: block; width: 100% !important; height: 24px; margin: 0; background: transparent; accent-color: #087ff5 !important; touch-action: pan-x; cursor: pointer; }
                </style>
            `;

            root.appendChild(floatBtn);
            root.appendChild(ui);

            ui.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-cmd]');
                if (btn) {
                    window._v(btn.dataset.cmd);
                }
            });

            ui.addEventListener('input', (e) => {
                const slider = e.target.closest('.adjust-range[data-adjust]');
                if (!slider) return;
                const setting = slider.dataset.adjust;
                st[setting] = Number(slider.value);
                const valueEl = document.getElementById(`${setting}-val`);
                if (valueEl) valueEl.innerText = `${slider.value}%`;
            });

            let cancelBtnClick = false;
            floatBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!cancelBtnClick) {
                    ui.style.display = ui.style.display === 'none' ? 'block' : 'none';
                }
            });

            const injectBtn = ui.querySelector('#btn-inject');
            const fileInput = ui.querySelector('#f');

            injectBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                fileInput.click();
            });

            fileInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;

                if (file.type.startsWith('video/')) {
                    isV = true;
                    v.src = URL.createObjectURL(file);

                    const attemptPlay = () => {
                        v.play().catch(() => {});
                    };

                    v.onloadedmetadata = () => {
                        attemptPlay();
                        if (!loopStarted) loop();
                        attachToExistingVideos();
                    };
                    media = v;
                } else {
                    isV = false;
                    const reader = new FileReader();
                    reader.onload = () => {
                        const i = new Image();
                        i.onload = () => {
                            media = i;
                            if (!loopStarted) loop();
                            attachToExistingVideos();
                        };
                        i.src = reader.result;
                    };
                    reader.readAsDataURL(file);
                }

                e.target.value = '';
            });

            const setupDraggable = (element, isButton) => {
                let active = false, currentX, currentY, initialX, initialY;

                const dragStart = (e) => {
                    if (isButton && e.target !== element) return;
                    if (!isButton && ['BUTTON', 'INPUT', 'LABEL'].includes(e.target.tagName)) return;

                    const touch = e.touches ? e.touches[0] : e;
                    initialX = touch.clientX - element.offsetLeft;
                    initialY = touch.clientY - element.offsetTop;
                    active = true;

                    if (isButton) cancelBtnClick = false;
                };

                const dragMove = (e) => {
                    if (!active) return;
                    e.preventDefault();

                    if (isButton) cancelBtnClick = true;

                    const touch = e.touches ? e.touches[0] : e;
                    currentX = touch.clientX - initialX;
                    currentY = touch.clientY - initialY;

                    const maxX = window.innerWidth - element.offsetWidth;
                    const maxY = window.innerHeight - element.offsetHeight;

                    currentX = Math.max(0, Math.min(currentX, maxX));
                    currentY = Math.max(0, Math.min(currentY, maxY));

                    element.style.left = currentX + 'px';
                    element.style.top = currentY + 'px';
                    element.style.right = 'auto';
                };

                const dragEnd = () => {
                    if (active) {
                        active = false;
                        if (isButton) setTimeout(() => cancelBtnClick = false, 50);
                    }
                };

                element.addEventListener('mousedown', dragStart);
                document.addEventListener('mousemove', dragMove, { passive: false });
                document.addEventListener('mouseup', dragEnd);

                element.addEventListener('touchstart', dragStart, { passive: false });
                document.addEventListener('touchmove', dragMove, { passive: false });
                document.addEventListener('touchend', dragEnd);
            };

            setupDraggable(floatBtn, true);
            setupDraggable(ui, false);
        }

        window._v = (cmd) => {
            if (cmd === 'z+') st.z = Math.min(st.z + 0.05, 3.0);
            if (cmd === 'z-') st.z = Math.max(st.z - 0.05, 0.5);
            if (cmd === 'up') st.y -= 15;
            if (cmd === 'down') st.y += 15;
            if (cmd === 'left') st.x += 15;
            if (cmd === 'right') st.x -= 15;
            if (cmd === 'center') { st.x = 0; st.y = 0; }
            if (cmd === 'p+') st.pulseSpeed = Math.min(st.pulseSpeed + 0.005, 0.1);
            if (cmd === 'p-') st.pulseSpeed = Math.max(st.pulseSpeed - 0.005, 0.0);

            if (cmd === 'vib+') {
                st.vibration = Math.min(st.vibration + 1, 20);
                updateVibDisplay();
            }
            if (cmd === 'vib-') {
                st.vibration = Math.max(st.vibration - 1, 0);
                updateVibDisplay();
            }
        };

        function updateVibDisplay() {
            const el = document.getElementById('vib-val');
            if (el) el.innerText = st.vibration;
        }

        function loop() {
            loopStarted = true;
            cx.fillStyle = '#0c0a0f';
            cx.fillRect(0, 0, cv.width, cv.height);

            if (media) {
                st.t += st.pulseSpeed;

                const mw = isV ? v.videoWidth : media.width;
                const mh = isV ? v.videoHeight : media.height;

                if (mw > 0 && mh > 0) {
                    const s = Math.max(cv.width / mw, cv.height / mh) * st.z;

                    const humanTremorX = (Math.sin(st.t * 1.7) * 2.5) + (Math.cos(st.t * 3.1) * 1.2);
                    const humanTremorY = (Math.cos(st.t * 1.2) * 3.0) + (Math.sin(st.t * 2.5) * 1.5);

                    let shakeX = 0, shakeY = 0;
                    if (st.vibration > 0) {
                        shakeX = (Math.random() - 0.5) * st.vibration * 2;
                        shakeY = (Math.random() - 0.5) * st.vibration * 2;
                    }

                    cx.save();
                    cx.translate(cv.width, 0);
                    cx.scale(-1, 1);
                    cx.filter = `contrast(${st.contrast / 100}) saturate(${st.saturation / 100}) brightness(${st.brightness / 100})`;

                    const drawX = (cv.width - mw * s) / 2 + st.x + humanTremorX + shakeX;
                    const drawY = (cv.height - mh * s) / 2 + st.y + humanTremorY + shakeY;

                    cx.drawImage(media, drawX, drawY, mw * s, mh * s);
                    cx.restore();

                    cx.fillStyle = `rgba(255,255,255,${Math.random() * 0.015})`;
                    cx.fillRect(0, 0, cv.width, cv.height);
                }
            }
            requestAnimationFrame(loop);
        }

        const patchMediaDevices = (md) => {
            if (!md || !md.getUserMedia || md._h) return;
            md._h = true;

            const gUM = md.getUserMedia.bind(md);

            const wrappedGUM = async (c) => {
                injetarPainel();
                if (!loopStarted) loop();

                if (c && c.video) {
                    const stream = createCanvasStream();
                    if (stream) return stream;
                }
                return gUM(c);
            };

            try {
                Object.defineProperty(md, 'getUserMedia', {
                    value: wrappedGUM,
                    configurable: true,
                    writable: true
                });
            } catch (_) {
                md.getUserMedia = wrappedGUM;
            }
        };

        const hook = () => {
            if (navigator.mediaDevices) patchMediaDevices(navigator.mediaDevices);
            document.querySelectorAll('iframe').forEach((frame) => {
                try {
                    if (frame.contentWindow && frame.contentWindow.navigator && frame.contentWindow.navigator.mediaDevices) {
                        patchMediaDevices(frame.contentWindow.navigator.mediaDevices);
                    }
                } catch (_) {}
            });
            attachToExistingVideos();
        };

        const observer = new MutationObserver(() => {
            if (document.body && !document.getElementById('stealth-floating-btn')) {
                injetarPainel();
            }
            hook();
        });

        injetarPainel();
        hook();
        if (!loopStarted) loop();

        setInterval(hook, 2000);
        if (document.body) {
            observer.observe(document.body, { childList: true, subtree: true });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();(function() {
    'use strict';

    const init = () => {
        const cv = document.createElement('canvas');
        cv.width = 720;
        cv.height = 1280;
        const cx = cv.getContext('2d', { alpha: false, desynchronized: true });

        const v = document.createElement('video');
        v.muted = true;
        v.loop = true;
        v.playsInline = true;
        v.setAttribute('webkit-playsinline', 'true');
        v.setAttribute('playsinline', 'true');
        v.preload = 'metadata';

        let media = null;
        let isV = false;
        let loopStarted = false;
        let activeStream = null;

        let st = {
            z: 1.1, x: 0, y: 0, t: 0,
            pulseSpeed: 0.02,
            vibration: 0,
            brightness: 101,
            contrast: 108,
            saturation: 104
        };

        const ensureViewport = () => {
            if (!document.head) return;
            let vp = document.querySelector('meta[name="viewport"]');
            if (!vp) {
                vp = document.createElement('meta');
                vp.name = 'viewport';
                vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
                document.head.appendChild(vp);
            }
        };

        const createCanvasStream = () => {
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
        };

        const attachToExistingVideos = () => {
            if (!media) return;
            const stream = createCanvasStream();
            if (!stream) return;

            const targets = Array.from(document.querySelectorAll('video'));
            targets.forEach((vid) => {
                try {
                    if (vid.srcObject !== stream) {
                        vid.srcObject = stream;
                        vid.play().catch(() => {});
                    }
                } catch (_) {}
            });
        };

        function injetarPainel() {
            const root = document.body || document.documentElement;
            if (!root || document.getElementById('stealth-floating-btn')) return;
            ensureViewport();

            const floatBtn = document.createElement('div');
            floatBtn.id = 'stealth-floating-btn';
            floatBtn.innerText = 'T';
            floatBtn.style.cssText = `
                position: fixed !important;
                top: 60px !important;
                right: 15px !important;
                z-index: 2147483647;
                background: #000;
                color: #fff;
                padding: 12px 16px;
                border-radius: 50%;
                font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                font-size: 14px;
                font-weight: bold;
                box-shadow: 0 2px 8px rgba(0,0,0,0.4);
                cursor: pointer;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                touch-action: none;
                will-change: transform;
                -webkit-tap-highlight-color: transparent;
                border: 1px solid #333;
            `;

            const ui = document.createElement('div');
            ui.id = 'stealth-ui';
            ui.style.cssText = `
                position: fixed !important;
                top: 115px !important;
                right: 15px !important;
                width: 190px !important;
                z-index: 2147483647;
                background: rgba(0,0,0,0.94) !important;
                color: #fff !important;
                padding: 12px;
                border-radius: 12px;
                border: 1px solid #222 !important;
                font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                box-shadow: 0 4px 20px rgba(0,0,0,0.25);
                display: none;
                -webkit-user-select: none;
                user-select: none;
                -webkit-touch-callout: none;
                touch-action: none;
                box-sizing: border-box;
                cursor: default;
                will-change: transform;
            `;

            ui.innerHTML = `
                <div style="display:flex;flex-direction:column;gap:12px;align-items:center;width:100%;">
                    <button type="button" id="btn-inject" style="display:flex;width:100%;height:36px;background:#000;color:#fff;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;border:1px solid #444;-webkit-tap-highlight-color:transparent;">
                        INJECT MEDIA
                    </button>
                    <input type="file" id="f" accept="image/*,video/*" style="display:none;">

                    <div class="grid-control">
                        <div></div>
                        <button type="button" class="bt dir" data-cmd="up">▲</button>
                        <div></div>
                        <button type="button" class="bt dir" data-cmd="left">◀</button>
                        <button type="button" class="bt dir" data-cmd="center" style="background:#000 !important;color:#fff !important;border:none !important;">●</button>
                        <button type="button" class="bt dir" data-cmd="right">▶</button>
                        <div></div>
                        <button type="button" class="bt dir" data-cmd="down">▼</button>
                        <div></div>
                    </div>

                    <div style="display:flex;width:100%;gap:8px;">
                        <div class="sub-block"><span class="label-tag">ZOOM</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="z+">+</button><button type="button" class="bt micro" data-cmd="z-">-</button></div></div>
                        <div class="sub-block"><span class="label-tag">TREMOR</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="p+">+</button><button type="button" class="bt micro" data-cmd="p-">-</button></div></div>
                    </div>

                    <div class="sub-block" style="width:100%;"><span class="label-tag">VIBRAÇÃO</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="vib+">+</button><button type="button" class="bt micro" data-cmd="vib-">-</button></div><span id="vib-val" class="label-tag">0</span></div>

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Brilho</span><span class="adjust-value" id="brightness-val">${st.brightness}%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="${st.brightness}" data-adjust="brightness" aria-label="Brilho">
                    </div>

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Contraste</span><span class="adjust-value" id="contrast-val">${st.contrast}%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="${st.contrast}" data-adjust="contrast" aria-label="Contraste">
                    </div>

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Saturação</span><span class="adjust-value" id="saturation-val">${st.saturation}%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="${st.saturation}" data-adjust="saturation" aria-label="Saturação">
                    </div>
                </div>
                <style>
                    .grid-control { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; height: 100px; }
                    .bt { background: #454545 !important; color: #fff !important; border: 1px solid #666 !important; font-weight: bold !important; border-radius: 8px !important; font-size: 13px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
                    .bt:active { background: #000 !important; color: #fff !important; }
                    .sub-block { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 50%; padding: 6px; border-radius: 8px; }
                    .sub-block[style*="width:100%"] { width: 100% !important; }
                    .label-tag { color: #fff; font-size: 9px; font-weight: bold; font-family: -apple-system, sans-serif; }
                    .bt.micro { height: 28px; width: 100%; font-size: 14px; }
                    .adjust-block { display: flex; flex-direction: column; gap: 5px; width: 100%; padding: 2px 0; box-sizing: border-box; }
                    .adjust-label { display: flex; justify-content: space-between; align-items: center; color: #fff; font-size: 12px; font-weight: 700; font-family: -apple-system, sans-serif; }
                    .adjust-value { display: inline-block; min-width: 46px; box-sizing: border-box; padding: 2px 6px; border-radius: 6px; background: #087ff5; color: #fff; text-align: center; font-size: 11px; }
                    .adjust-range { display: block; width: 100% !important; height: 24px; margin: 0; background: transparent; accent-color: #087ff5 !important; touch-action: pan-x; cursor: pointer; }
                </style>
            `;

            root.appendChild(floatBtn);
            root.appendChild(ui);

            ui.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-cmd]');
                if (btn) {
                    window._v(btn.dataset.cmd);
                }
            });

            ui.addEventListener('input', (e) => {
                const slider = e.target.closest('.adjust-range[data-adjust]');
                if (!slider) return;
                const setting = slider.dataset.adjust;
                st[setting] = Number(slider.value);
                const valueEl = document.getElementById(`${setting}-val`);
                if (valueEl) valueEl.innerText = `${slider.value}%`;
            });

            let cancelBtnClick = false;
            floatBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!cancelBtnClick) {
                    ui.style.display = ui.style.display === 'none' ? 'block' : 'none';
                }
            });

            const injectBtn = ui.querySelector('#btn-inject');
            const fileInput = ui.querySelector('#f');

            injectBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                fileInput.click();
            });

            fileInput.addEventListener('change', (e) => {
                const file = e.target.files && e.target.files[0];
                if (!file) return;

                if (file.type.startsWith('video/')) {
                    isV = true;
                    v.src = URL.createObjectURL(file);

                    const attemptPlay = () => {
                        v.play().catch(() => {});
                    };

                    v.onloadedmetadata = () => {
                        attemptPlay();
                        if (!loopStarted) loop();
                        attachToExistingVideos();
                    };
                    media = v;
                } else {
                    isV = false;
                    const reader = new FileReader();
                    reader.onload = () => {
                        const i = new Image();
                        i.onload = () => {
                            media = i;
                            if (!loopStarted) loop();
                            attachToExistingVideos();
                        };
                        i.src = reader.result;
                    };
                    reader.readAsDataURL(file);
                }

                e.target.value = '';
            });

            const setupDraggable = (element, isButton) => {
                let active = false, currentX, currentY, initialX, initialY;

                const dragStart = (e) => {
                    if (isButton && e.target !== element) return;
                    if (!isButton && ['BUTTON', 'INPUT', 'LABEL'].includes(e.target.tagName)) return;

                    const touch = e.touches ? e.touches[0] : e;
                    initialX = touch.clientX - element.offsetLeft;
                    initialY = touch.clientY - element.offsetTop;
                    active = true;

                    if (isButton) cancelBtnClick = false;
                };

                const dragMove = (e) => {
                    if (!active) return;
                    e.preventDefault();

                    if (isButton) cancelBtnClick = true;

                    const touch = e.touches ? e.touches[0] : e;
                    currentX = touch.clientX - initialX;
                    currentY = touch.clientY - initialY;

                    const maxX = window.innerWidth - element.offsetWidth;
                    const maxY = window.innerHeight - element.offsetHeight;

                    currentX = Math.max(0, Math.min(currentX, maxX));
                    currentY = Math.max(0, Math.min(currentY, maxY));

                    element.style.left = currentX + 'px';
                    element.style.top = currentY + 'px';
                    element.style.right = 'auto';
                };

                const dragEnd = () => {
                    if (active) {
                        active = false;
                        if (isButton) setTimeout(() => cancelBtnClick = false, 50);
                    }
                };

                element.addEventListener('mousedown', dragStart);
                document.addEventListener('mousemove', dragMove, { passive: false });
                document.addEventListener('mouseup', dragEnd);

                element.addEventListener('touchstart', dragStart, { passive: false });
                document.addEventListener('touchmove', dragMove, { passive: false });
                document.addEventListener('touchend', dragEnd);
            };

            setupDraggable(floatBtn, true);
            setupDraggable(ui, false);
        }

        window._v = (cmd) => {
            if (cmd === 'z+') st.z = Math.min(st.z + 0.05, 3.0);
            if (cmd === 'z-') st.z = Math.max(st.z - 0.05, 0.5);
            if (cmd === 'up') st.y -= 15;
            if (cmd === 'down') st.y += 15;
            if (cmd === 'left') st.x += 15;
            if (cmd === 'right') st.x -= 15;
            if (cmd === 'center') { st.x = 0; st.y = 0; }
            if (cmd === 'p+') st.pulseSpeed = Math.min(st.pulseSpeed + 0.005, 0.1);
            if (cmd === 'p-') st.pulseSpeed = Math.max(st.pulseSpeed - 0.005, 0.0);

            if (cmd === 'vib+') {
                st.vibration = Math.min(st.vibration + 1, 20);
                updateVibDisplay();
            }
            if (cmd === 'vib-') {
                st.vibration = Math.max(st.vibration - 1, 0);
                updateVibDisplay();
            }
        };

        function updateVibDisplay() {
            const el = document.getElementById('vib-val');
            if (el) el.innerText = st.vibration;
        }

        function loop() {
            loopStarted = true;
            cx.fillStyle = '#0c0a0f';
            cx.fillRect(0, 0, cv.width, cv.height);

            if (media) {
                st.t += st.pulseSpeed;

                const mw = isV ? v.videoWidth : media.width;
                const mh = isV ? v.videoHeight : media.height;

                if (mw > 0 && mh > 0) {
                    const s = Math.max(cv.width / mw, cv.height / mh) * st.z;

                    const humanTremorX = (Math.sin(st.t * 1.7) * 2.5) + (Math.cos(st.t * 3.1) * 1.2);
                    const humanTremorY = (Math.cos(st.t * 1.2) * 3.0) + (Math.sin(st.t * 2.5) * 1.5);

                    let shakeX = 0, shakeY = 0;
                    if (st.vibration > 0) {
                        shakeX = (Math.random() - 0.5) * st.vibration * 2;
                        shakeY = (Math.random() - 0.5) * st.vibration * 2;
                    }

                    cx.save();
                    cx.translate(cv.width, 0);
                    cx.scale(-1, 1);
                    cx.filter = `contrast(${st.contrast / 100}) saturate(${st.saturation / 100}) brightness(${st.brightness / 100})`;

                    const drawX = (cv.width - mw * s) / 2 + st.x + humanTremorX + shakeX;
                    const drawY = (cv.height - mh * s) / 2 + st.y + humanTremorY + shakeY;

                    cx.drawImage(media, drawX, drawY, mw * s, mh * s);
                    cx.restore();

                    cx.fillStyle = `rgba(255,255,255,${Math.random() * 0.015})`;
                    cx.fillRect(0, 0, cv.width, cv.height);
                }
            }
            requestAnimationFrame(loop);
        }

        const patchMediaDevices = (md) => {
            if (!md || !md.getUserMedia || md._h) return;
            md._h = true;

            const gUM = md.getUserMedia.bind(md);

            const wrappedGUM = async (c) => {
                injetarPainel();
                if (!loopStarted) loop();

                if (c && c.video) {
                    const stream = createCanvasStream();
                    if (stream) return stream;
                }
                return gUM(c);
            };

            try {
                Object.defineProperty(md, 'getUserMedia', {
                    value: wrappedGUM,
                    configurable: true,
                    writable: true
                });
            } catch (_) {
                md.getUserMedia = wrappedGUM;
            }
        };

        const hook = () => {
            if (navigator.mediaDevices) patchMediaDevices(navigator.mediaDevices);
            document.querySelectorAll('iframe').forEach((frame) => {
                try {
                    if (frame.contentWindow && frame.contentWindow.navigator && frame.contentWindow.navigator.mediaDevices) {
                        patchMediaDevices(frame.contentWindow.navigator.mediaDevices);
                    }
                } catch (_) {}
            });
            attachToExistingVideos();
        };

        const observer = new MutationObserver(() => {
            if (document.body && !document.getElementById('stealth-floating-btn')) {
                injetarPainel();
            }
            hook();
        });

        injetarPainel();
        hook();
        if (!loopStarted) loop();

        setInterval(hook, 2000);
        if (document.body) {
            observer.observe(document.body, { childList: true, subtree: true });
        }
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init, { once: true });
    } else {
        init();
    }
})();
