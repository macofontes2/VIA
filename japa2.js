(function() {
    'use strict';

    const cv = document.createElement('canvas');
    cv.width = 480;
    cv.height = 854;
    const cx = cv.getContext('2d', { alpha: false });

    const v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('webkit-playsinline', 'true');
    v.setAttribute('playsinline', 'true');
    v.preload = 'auto';

    let media = null;
    let isV = false;
    let loopStarted = false;
    let activeStream = null;
    let currentFacing = 'user';
    let currentFps = 30;

    const st = {
        z: 1.0,
        x: 0,
        y: 0,
        t: 0,
        pulseSpeed: 0.005,
        vibration: 0,
        mirror: false
    };

    const parseConstraints = (c) => {
        const vid = c && typeof c.video === 'object' ? c.video : {};
        const fm = vid.facingMode;
        if (typeof fm === 'string') {
            currentFacing = fm;
        } else if (fm && typeof fm === 'object') {
            currentFacing = fm.exact || fm.ideal || currentFacing;
        }

        const w = vid.width && (vid.width.ideal || vid.width.exact || (typeof vid.width === 'number' ? vid.width : null));
        const h = vid.height && (vid.height.ideal || vid.height.exact || (typeof vid.height === 'number' ? vid.height : null));
        if (w && h && w > 0 && h > 0) {
            cv.width = Math.min(Math.round(w), 1280);
            cv.height = Math.min(Math.round(h), 1280);
        }

        const fr = vid.frameRate && (vid.frameRate.ideal || vid.frameRate.exact || (typeof vid.frameRate === 'number' ? vid.frameRate : null));
        if (fr && fr > 0) {
            currentFps = Math.min(Math.max(Math.round(fr), 15), 60);
        }
    };

    const hasValidMedia = () => {
        if (!media) return false;
        if (isV) return v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0;
        return media.complete && media.naturalWidth > 0 && media.naturalHeight > 0;
    };

    const drawFrame = () => {
        cx.fillStyle = '#000';
        cx.fillRect(0, 0, cv.width, cv.height);

        if (hasValidMedia()) {
            st.t += st.pulseSpeed;
            const mw = isV ? v.videoWidth : media.naturalWidth;
            const mh = isV ? v.videoHeight : media.naturalHeight;
            const s = Math.max(cv.width / mw, cv.height / mh) * st.z;

            const tremorX = (Math.sin(st.t * 1.7) * 2.5) + (Math.cos(st.t * 3.1) * 1.2);
            const tremorY = (Math.cos(st.t * 1.2) * 3.0) + (Math.sin(st.t * 2.5) * 1.5);

            let shakeX = 0, shakeY = 0;
            if (st.vibration > 0) {
                shakeX = (Math.random() - 0.5) * st.vibration * 2;
                shakeY = (Math.random() - 0.5) * st.vibration * 2;
            }

            cx.save();
            if (st.mirror) {
                cx.translate(cv.width, 0);
                cx.scale(-1, 1);
            }

            const drawX = (cv.width - mw * s) / 2 + st.x + tremorX + shakeX;
            const drawY = (cv.height - mh * s) / 2 + st.y + tremorY + shakeY;

            cx.drawImage(media, drawX, drawY, mw * s, mh * s);
            cx.restore();
        }
    };

    const getCanvasStream = () => {
        drawFrame();
        if (activeStream && activeStream.active) return activeStream;
        const cap = cv.captureStream || cv.mozCaptureStream;
        if (!cap) return null;

        const stream = cap.call(cv, currentFps);
        const track = stream.getVideoTracks()[0];
        if (track && typeof track.getSettings === 'function') {
            const origGetSettings = track.getSettings.bind(track);
            track.getSettings = () => Object.assign({}, origGetSettings(), {
                width: cv.width,
                height: cv.height,
                frameRate: currentFps,
                facingMode: currentFacing
            });
        }
        activeStream = stream;
        return stream;
    };

    const attachToExistingVideos = () => {
        if (!hasValidMedia()) return;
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
    };

    const patchMediaDevices = (md) => {
        if (!md || !md.getUserMedia || md._h) return;
        md._h = true;

        const gUM = md.getUserMedia.bind(md);
        const wrappedGUM = async (c) => {
            mountUI();
            if (!loopStarted) loop();

            if (c && c.video) {
                parseConstraints(c);
                const stream = getCanvasStream();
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
                const md = frame.contentWindow && frame.contentWindow.navigator && frame.contentWindow.navigator.mediaDevices;
                if (md) patchMediaDevices(md);
            } catch (_) {}
        });
        attachToExistingVideos();
    };

    function updateVibDisplay() {
        const el = document.getElementById('vib-val');
        if (el) el.innerText = String(st.vibration);
    }

    function updateMirrorBtn() {
        const el = document.getElementById('btn-mirror');
        if (el) el.innerText = st.mirror ? 'ESPELHO: ON' : 'ESPELHO: OFF';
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
        if (cmd === 'p-') st.pulseSpeed = Math.max(st.pulseSpeed - 0.005, 0);
        if (cmd === 'mirror') {
            st.mirror = !st.mirror;
            updateMirrorBtn();
        }
        if (cmd === 'vib+') {
            st.vibration = Math.min(st.vibration + 1, 20);
            updateVibDisplay();
        }
        if (cmd === 'vib-') {
            st.vibration = Math.max(st.vibration - 1, 0);
            updateVibDisplay();
        }
    };

    function mountUI() {
        const root = document.body || document.documentElement;
        if (!root || document.getElementById('stealth-floating-btn')) return;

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
            user-select: none;
            -webkit-user-select: none;
            touch-action: none;
            border: 1px solid #333;
        `;

        const ui = document.createElement('div');
        ui.id = 'stealth-ui';
        ui.style.cssText = `
            position: fixed !important;
            top: 115px !important;
            right: 15px !important;
            width: 180px !important;
            z-index: 2147483647;
            background: #fff;
            padding: 12px;
            border-radius: 12px;
            border: 1px solid #ccc;
            font-family: -apple-system, BlinkMacSystemFont, sans-serif;
            box-shadow: 0 4px 20px rgba(0,0,0,0.15);
            display: none;
            user-select: none;
            -webkit-user-select: none;
            touch-action: manipulation;
            box-sizing: border-box;
        `;

        ui.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:10px;align-items:center;width:100%;">
                <button type="button" id="btn-inject" style="display:flex;width:100%;height:34px;background:#000;color:#fff;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;border:none;touch-action:manipulation;">
                    INJECT MEDIA
                </button>
                <button type="button" id="btn-mirror" data-cmd="mirror" style="display:flex;width:100%;height:30px;background:#f5f5f5;color:#000;border-radius:8px;font-size:10px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;border:1px solid #ddd;touch-action:manipulation;">
                    ESPELHO: OFF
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
                <div class="sub-block" style="width:100%;">
                    <span class="label-tag">VIBRAÇÃO</span>
                    <div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="vib+">+</button><button type="button" class="bt micro" data-cmd="vib-">-</button></div>
                    <span id="vib-val" class="label-tag" style="color:#000;">0</span>
                </div>
            </div>
            <style>
                .grid-control { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; height: 100px; }
                .bt { background: #f5f5f5 !important; color: #000 !important; border: 1px solid #ddd !important; font-weight: bold !important; border-radius: 8px !important; font-size: 13px; touch-action: manipulation; }
                .bt:active { background: #000 !important; color: #fff !important; }
                .sub-block { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 50%; background: #f5f5f5; padding: 6px; border-radius: 8px; }
                .sub-block[style*="width:100%"] { width: 100% !important; }
                .label-tag { color: #888; font-size: 8px; font-weight: bold; font-family: -apple-system, sans-serif; }
                .bt.micro { height: 28px; width: 100%; font-size: 14px; }
            </style>
        `;

        root.appendChild(floatBtn);
        root.appendChild(ui);

        ui.addEventListener('click', (e) => {
            const btn = e.target.closest('[data-cmd]');
            if (btn) window._v(btn.dataset.cmd);
        });

        let moved = false;
        floatBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (!moved) {
                ui.style.display = ui.style.display === 'none' ? 'block' : 'none';
            }
            moved = false;
        });

        const injectBtn = ui.querySelector('#btn-inject');
        const fileInput = ui.querySelector('#f');

        injectBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            fileInput.click();
        });

        fileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            const url = URL.createObjectURL(file);
            if (file.type.startsWith('video/')) {
                isV = true;
                v.src = url;
                v.onloadeddata = () => {
                    v.play().catch(() => {});
                    attachToExistingVideos();
                };
                v.play().catch(() => {});
                media = v;
            } else {
                isV = false;
                const img = new Image();
                img.onload = () => {
                    media = img;
                    attachToExistingVideos();
                };
                img.src = url;
            }
            e.target.value = '';
        });

        const setupDraggable = (element, isButton) => {
            let active = false, initialX = 0, initialY = 0;

            const dragStart = (e) => {
                if (!isButton && ['BUTTON', 'INPUT', 'LABEL'].includes(e.target.tagName)) return;
                const point = e.touches ? e.touches[0] : e;
                initialX = point.clientX - element.offsetLeft;
                initialY = point.clientY - element.offsetTop;
                active = true;
                if (isButton) moved = false;
            };

            const dragMove = (e) => {
                if (!active) return;
                if (isButton) moved = true;
                if (e.cancelable) e.preventDefault();

                const point = e.touches ? e.touches[0] : e;
                let nextX = point.clientX - initialX;
                let nextY = point.clientY - initialY;

                const maxX = Math.max(0, window.innerWidth - element.offsetWidth);
                const maxY = Math.max(0, window.innerHeight - element.offsetHeight);

                nextX = Math.max(0, Math.min(nextX, maxX));
                nextY = Math.max(0, Math.min(nextY, maxY));

                element.style.left = nextX + 'px';
                element.style.top = nextY + 'px';
                element.style.right = 'auto';
            };

            const dragEnd = () => {
                active = false;
            };

            element.addEventListener('mousedown', dragStart);
            document.addEventListener('mousemove', dragMove, { passive: false });
            document.addEventListener('mouseup', dragEnd);

            element.addEventListener('touchstart', dragStart, { passive: true });
            document.addEventListener('touchmove', dragMove, { passive: false });
            document.addEventListener('touchend', dragEnd);
        };

        setupDraggable(floatBtn, true);
        setupDraggable(ui, false);
    }

    function loop() {
        loopStarted = true;
        drawFrame();
        requestAnimationFrame(loop);
    }

    hook();
    mountUI();
    if (!loopStarted) loop();

    setInterval(() => {
        hook();
        if (!document.getElementById('stealth-floating-btn')) mountUI();
    }, 1500);
})();
