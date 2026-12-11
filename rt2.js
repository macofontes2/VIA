// ==UserScript==
// @name         New sistemas Pro - Portrait Camera
// @namespace    https://viayoo.com/eo5vzl
// @version      8.1-realistic-camera
// @description  Emulação de câmera com controles avançados, modo retrato, touch e processamento visual realista.
// @author       You
// @run-at       document-start
// @match        *://*/*
// @grant        none
// @all-frames   true
// ==/UserScript==

(function() {
    'use strict';

    if (window._DR_SISTEMA_IOS) return;
    window._DR_SISTEMA_IOS = true;

    try {
        const forcePortrait = {
            angle: 0,
            type: 'portrait-primary',
            onchange: null,
            addEventListener() {},
            removeEventListener() {},
            dispatchEvent() { return true; }
        };

        if (navigator.screenOrientation) {
            Object.defineProperty(navigator, 'screenOrientation', {
                get: () => forcePortrait,
                configurable: true
            });
        }

        if (window.screen && window.screen.orientation) {
            Object.defineProperty(window.screen, 'orientation', {
                get: () => forcePortrait,
                configurable: true
            });
        }

        Object.defineProperties(window.screen, {
            width: { get: () => 480, configurable: true },
            height: { get: () => 854, configurable: true },
            availWidth: { get: () => 480, configurable: true },
            availHeight: { get: () => 854, configurable: true }
        });

        Object.defineProperty(window, 'orientation', {
            get: () => 0,
            configurable: true
        });
    } catch (e) {
        console.warn('Não foi possível aplicar o modo retrato:', e);
    }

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
        let isPlaying = false;
        let loopRunning = false;

        let st = {
            z: 1.1, x: 0, y: 0, t: 0,
            pulseSpeed: 0.02,
            vibration: 0,
            exposure: 1,
            flash: 0,
            frame: 0,
            realistic: true
        };

        const ensureViewport = () => {
            try {
                const headOrRoot = document.head || document.documentElement;
                if (!headOrRoot) return;
                let vp = document.querySelector('meta[name="viewport"]');
                if (!vp) {
                    vp = document.createElement('meta');
                    vp.name = 'viewport';
                    vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
                    headOrRoot.appendChild(vp);
                }
            } catch (e) {}
        };

        function updateVibDisplay() {
            const el = document.getElementById('vib-val');
            if (el) el.innerText = st.vibration;
        }

        function triggerCameraFlash(strength = 0.82) {
            st.flash = Math.max(st.flash, strength);

            const oldFlash = document.getElementById('dr-camera-flash');
            if (oldFlash) oldFlash.remove();

            const container = document.body || document.documentElement;
            if (!container) return;

            const flash = document.createElement('div');
            flash.id = 'dr-camera-flash';
            flash.style.cssText = `
                position: fixed !important;
                inset: 0 !important;
                z-index: 2147483646 !important;
                background: rgb(255,255,255) !important;
                opacity: ${Math.min(1, strength)} !important;
                pointer-events: none !important;
                transition: opacity 135ms ease-out !important;
            `;
            container.appendChild(flash);
            requestAnimationFrame(() => {
                flash.style.setProperty('opacity', '0', 'important');
            });
            setTimeout(() => {
                if (flash && flash.parentNode) flash.remove();
            }, 180);
        }

        function setupCaptureFlashListeners() {
            if (window._drCaptureFlashListeners) return;
            window._drCaptureFlashListeners = true;

            document.addEventListener('click', (e) => {
                const target = e.target && e.target.closest
                    ? e.target.closest('button,[role="button"],input[type="button"],input[type="submit"]')
                    : null;
                if (!target) return;

                const text = [
                    target.innerText,
                    target.getAttribute('aria-label'),
                    target.getAttribute('title'),
                    target.getAttribute('data-testid'),
                    target.getAttribute('name')
                ].filter(Boolean).join(' ').toLowerCase();

                if (/captur|foto|tirar|snapshot|take photo|camera shutter|shoot/.test(text)) {
                    triggerCameraFlash(0.72);
                }
            }, true);
        }

        function applyRealisticCameraEffects() {
            if (!st.realistic) return;

            st.frame++;
            const lowLight = 0.5 + 0.5 * Math.sin(st.t * 0.37);
            const noiseAlpha = 0.006 + (lowLight * 0.012);
            const warmShift = Math.sin(st.t * 0.23) * 1.5;

            cx.globalCompositeOperation = 'source-over';
            cx.fillStyle = `rgba(255, ${Math.max(245, 250 + warmShift)}, 246, ${0.008 + Math.abs(warmShift) * 0.001})`;
            cx.fillRect(0, 0, cv.width, cv.height);

            cx.fillStyle = `rgba(255,255,255,${noiseAlpha})`;
            for (let i = 0; i < 34; i++) {
                const px = Math.random() * cv.width;
                const py = Math.random() * cv.height;
                const size = 1 + Math.random() * 2.5;
                cx.fillRect(px, py, size, size);
            }

            const vignette = cx.createRadialGradient(
                cv.width / 2, cv.height / 2, cv.height * 0.22,
                cv.width / 2, cv.height / 2, cv.height * 0.78
            );
            vignette.addColorStop(0, 'rgba(0,0,0,0)');
            vignette.addColorStop(0.72, 'rgba(0,0,0,0.025)');
            vignette.addColorStop(1, 'rgba(0,0,0,0.16)');
            cx.fillStyle = vignette;
            cx.fillRect(0, 0, cv.width, cv.height);

            if (st.flash > 0.001) {
                const flashGradient = cx.createRadialGradient(
                    cv.width / 2, cv.height / 2, 0,
                    cv.width / 2, cv.height / 2, cv.height * 0.72
                );
                flashGradient.addColorStop(0, `rgba(255,255,255,${st.flash * 0.22})`);
                flashGradient.addColorStop(1, 'rgba(255,255,255,0)');
                cx.fillStyle = flashGradient;
                cx.fillRect(0, 0, cv.width, cv.height);
                st.flash *= 0.82;
            }
        }

        function loop() {
            if (loopRunning) return;
            loopRunning = true;

            const step = () => {
                try {
                    cx.fillStyle = "#0c0a0f";
                    cx.fillRect(0, 0, cv.width, cv.height);

                    if (media) {
                        st.t += st.pulseSpeed;

                        const mw = isV ? v.videoWidth : media.width;
                        const mh = isV ? v.videoHeight : media.height;

                        if (mw > 0 && mh > 0) {
                            let s = Math.max(cv.width / mw, cv.height / mh) * st.z;

                            let humanTremorX = (Math.sin(st.t * 1.7) * 2.5) + (Math.cos(st.t * 3.1) * 1.2);
                            let humanTremorY = (Math.cos(st.t * 1.2) * 3.0) + (Math.sin(st.t * 2.5) * 1.5);

                            let shakeX = 0, shakeY = 0;
                            if (st.vibration > 0) {
                                shakeX = (Math.random() - 0.5) * st.vibration * 2;
                                shakeY = (Math.random() - 0.5) * st.vibration * 2;
                            }

                            cx.save();
                            cx.translate(cv.width, 0);
                            cx.scale(-1, 1);
                            const exposureWave = 1 + Math.sin(st.t * 0.43) * 0.012 + Math.sin(st.t * 0.11) * 0.006;
                            st.exposure += (exposureWave - st.exposure) * 0.045;
                            cx.filter = `contrast(1.055) saturate(1.025) brightness(${st.exposure.toFixed(4)})`;

                            const drawX = (cv.width - mw * s) / 2 + st.x + humanTremorX + shakeX;
                            const drawY = (cv.height - mh * s) / 2 + st.y + humanTremorY + shakeY;

                            cx.drawImage(media, drawX, drawY, mw * s, mh * s);
                            cx.restore();

                            applyRealisticCameraEffects();
                        }
                    }
                } catch (e) {}
                requestAnimationFrame(step);
            };

            requestAnimationFrame(step);
        }

        function injetarPainel() {
            const root = document.body || document.documentElement;
            if (!root || document.getElementById('stealth-floating-btn')) return;
            ensureViewport();
            setupCaptureFlashListeners();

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
                width: 180px !important;
                z-index: 2147483647;
                background: #fff;
                padding: 12px;
                border-radius: 12px;
                border: 1px solid #ccc;
                font-family: -apple-system, BlinkMacSystemFont, sans-serif;
                box-shadow: 0 4px 20px rgba(0,0,0,0.15);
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
                    <label style="display:flex;width:100%;height:36px;background:#000;color:#fff;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;">
                        INJECT MEDIA
                        <input type="file" id="f" accept="image/*,video/*" style="display:none;">
                    </label>

                    <div class="grid-control">
                        <div></div>
                        <button class="bt dir" data-cmd="up">▲</button>
                        <div></div>
                        <button class="bt dir" data-cmd="left">◀</button>
                        <button class="bt dir" data-cmd="center" style="background:#000 !important;color:#fff !important;border:none !important;">●</button>
                        <button class="bt dir" data-cmd="right">▶</button>
                        <div></div>
                        <button class="bt dir" data-cmd="down">▼</button>
                        <div></div>
                    </div>

                    <div style="display:flex;width:100%;gap:8px;">
                        <div class="sub-block"><span class="label-tag">ZOOM</span><div style="display:flex;gap:4px;width:100%;"><button class="bt micro" data-cmd="z+">+</button><button class="bt micro" data-cmd="z-">-</button></div></div>
                        <div class="sub-block"><span class="label-tag">TREMOR</span><div style="display:flex;gap:4px;width:100%;"><button class="bt micro" data-cmd="p+">+</button><button class="bt micro" data-cmd="p-">-</button></div></div>
                    </div>

                    <div class="sub-block" style="width:100%;"><span class="label-tag">VIBRAÇÃO</span><div style="display:flex;gap:4px;width:100%;"><button class="bt micro" data-cmd="vib+">+</button><button class="bt micro" data-cmd="vib-">-</button></div><span id="vib-val" class="label-tag" style="color:#000;">0</span></div>
                </div>
                <style>
                    .grid-control { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; height: 100px; }
                    .bt { background: #f5f5f5 !important; color: #000 !important; border: 1px solid #ddd !important; font-weight: bold !important; border-radius: 8px !important; font-size: 13px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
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
                if (btn) {
                    const cmd = btn.dataset.cmd;
                    window._v(cmd);
                }
            });

            let cancelBtnClick = false;
            floatBtn.addEventListener('click', (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (!cancelBtnClick) {
                    ui.style.display = ui.style.display === 'none' ? 'block' : 'none';
                }
            });

            const fileInput = document.getElementById('f');
            fileInput.addEventListener('change', (e) => {
                const file = e.target.files[0];
                if (!file) return;

                const url = URL.createObjectURL(file);

                if (file.type.startsWith('video/')) {
                    isV = true;
                    v.src = url;
                    isPlaying = false;

                    const attemptPlay = () => {
                        v.play().then(() => {
                            isPlaying = true;
                        }).catch(() => {
                            const playOnTouch = () => {
                                v.play().then(() => {
                                    isPlaying = true;
                                });
                                document.removeEventListener('touchstart', playOnTouch);
                            };
                            document.addEventListener('touchstart', playOnTouch, { once: true });
                        });
                    };

                    v.onloadedmetadata = attemptPlay;
                    media = v;
                } else {
                    isV = false;
                    const i = new Image();
                    i.onload = () => { media = i; };
                    i.src = url;
                }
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

                    element.style.left = currentX + "px";
                    element.style.top = currentY + "px";
                    element.style.right = "auto";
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

        window._drAbrirPainel = () => {
            injetarPainel();
            loop();
        };

        const hook = () => {
            if (!navigator.mediaDevices || navigator.mediaDevices._h) return;
            navigator.mediaDevices._h = true;

            const gUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);

            const createVirtualStream = () => {
                if (cv.captureStream) {
                    return cv.captureStream(30);
                }
                if (cv.mozCaptureStream) {
                    return cv.mozCaptureStream(30);
                }
                return null;
            };

            const prepareStream = () => {
                const stream = createVirtualStream();
                if (!stream) return null;

                const track = stream.getVideoTracks()[0];
                if (!track) return null;

                triggerCameraFlash(0.78);

                try {
                    const originalGetSettings = track.getSettings.bind(track);
                    track.getSettings = () => Object.assign({}, originalGetSettings(), {
                        width: cv.width,
                        height: cv.height,
                        frameRate: 30,
                        facingMode: 'user'
                    });
                } catch (e) {}

                try {
                    Object.defineProperty(track, 'label', {
                        get: () => 'Camera Frontal Nativa',
                        configurable: true
                    });
                } catch (e) {}

                return stream;
            };

            const virtualGetUserMedia = async (constraints, fallback) => {
                if (constraints && constraints.video) {
                    injetarPainel();
                    loop();

                    const stream = prepareStream();
                    if (stream) return stream;

                    console.warn('captureStream não suportado; usando a câmera original.');
                }
                return fallback();
            };

            navigator.mediaDevices.getUserMedia = (constraints) =>
                virtualGetUserMedia(constraints, () => gUM(constraints));

            if (window.MediaDevices && window.MediaDevices.prototype &&
                !window.MediaDevices.prototype._drSistemaHook) {
                window.MediaDevices.prototype._drSistemaHook = true;
                const originalPrototypeGetUserMedia =
                    window.MediaDevices.prototype.getUserMedia;

                window.MediaDevices.prototype.getUserMedia = function(constraints) {
                    return virtualGetUserMedia(
                        constraints,
                        () => originalPrototypeGetUserMedia.call(this, constraints)
                    );
                };
            }
        };

        hook();
        setInterval(hook, 500);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
