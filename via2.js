(function() {
    'use strict';

    // Your code here...
})();// ==UserScript==
// @name         New sistemas Pro 
// @namespace    https://viayoo.com/eo5vzl
// @version      7.1-iOS
// @description  Emulação de câmera otimizada para iOS Safari com suporte a touch e vibração.
// @author       You
// @run-at       document-start
// @match        *://*/*
// @grant        none
// ==/UserScript==

(function() {
    'use strict';
    
    if (window._DR_SISTEMA_IOS) return;
    window._DR_SISTEMA_IOS = true;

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
        
        let st = { 
            z: 1.1, x: 0, y: 0, t: 0, 
            pulseSpeed: 0.02, 
            vibration: 0,
            contrast: 108,
            brightness: 101,
            saturation: 104
        };

        const ensureViewport = () => {
            let vp = document.querySelector('meta[name="viewport"]');
            if (!vp) {
                vp = document.createElement('meta');
                vp.name = 'viewport';
                vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
                document.head.appendChild(vp);
            }
        };

        function injetarPainel() {
            if (document.getElementById('stealth-floating-btn')) return;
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

                    <div class="adjust-block">
                        <div class="adjust-label"><span>Brilho</span><span class="adjust-value" id="brightness-val">101%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="101" data-adjust="brightness" aria-label="Brilho">
                    </div>
                    <div class="adjust-block">
                        <div class="adjust-label"><span>Contraste</span><span class="adjust-value" id="contrast-val">108%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="108" data-adjust="contrast" aria-label="Contraste">
                    </div>
                    <div class="adjust-block">
                        <div class="adjust-label"><span>Saturação</span><span class="adjust-value" id="saturation-val">104%</span></div>
                        <input class="adjust-range" type="range" min="0" max="200" step="1" value="104" data-adjust="saturation" aria-label="Saturação">
                    </div>
                </div>
                <style>
                    .grid-control { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; width: 100%; height: 100px; }
                    .bt { background: #f5f5f5 !important; color: #000 !important; border: 1px solid #ddd !important; font-weight: bold !important; border-radius: 8px !important; font-size: 13px; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
                    .bt:active { background: #000 !important; color: #fff !important; }
                    .sub-block { display: flex; flex-direction: column; align-items: center; gap: 4px; width: 50%; background: #f5f5f5; padding: 6px; border-radius: 8px; }
                    .sub-block[style*="width:100%"] { width: 100% !important; }
                    .label-tag { color: #888; font-size: 8px; font-weight: bold; font-family: -apple-system, sans-serif; }
                    .bt.micro { height: 28px; width: 100%; font-size: 14px; }
                    .adjust-block { display:flex; flex-direction:column; gap:7px; width:100%; padding:5px 0; box-sizing:border-box; }
                    .adjust-label { display:flex; justify-content:space-between; align-items:center; color:#fff; font-size:16px; font-weight:700; font-family:-apple-system,sans-serif; }
                    .adjust-value { display:inline-block; min-width:54px; box-sizing:border-box; padding:3px 7px; border-radius:6px; background:#087ff5; color:#fff; text-align:center; }
                    .adjust-range { display:block; width:100% !important; height:30px; margin:0; background:transparent; accent-color:#087ff5 !important; touch-action:pan-x; cursor:pointer; }
                    .adjust-range::-webkit-slider-runnable-track { height:8px; background:#d1d5db; border-radius:5px; }
                    .adjust-range::-webkit-slider-thumb { -webkit-appearance:none; width:22px; height:22px; margin-top:-7px; border:0; border-radius:50%; background:#087ff5; }
                    .adjust-range::-moz-range-track { height:8px; background:#d1d5db; border-radius:5px; }
                    .adjust-range::-moz-range-thumb { width:22px; height:22px; border:0; border-radius:50%; background:#087ff5; }
                    #stealth-ui { background:rgba(0,0,0,.94) !important; border-color:#222 !important; color:#fff !important; }
                    #stealth-ui .bt { background:#454545 !important; color:#fff !important; border-color:#666 !important; }
                    #stealth-ui .sub-block { background:transparent; }
                    #stealth-ui .label-tag { color:#fff; }
                    #stealth-ui .sub-block #vib-val { color:#fff !important; }
                    #stealth-ui .adjust-block { background:transparent; }
                    #stealth-ui .adjust-label { color:#fff !important; font-size:16px !important; font-weight:700 !important; }
                    #stealth-ui .adjust-value { background:#087ff5 !important; color:#fff !important; }
                    #stealth-ui .adjust-range { width:100% !important; accent-color:#087ff5 !important; }
                </style>
            `;
            
            document.body.appendChild(floatBtn);
            document.body.appendChild(ui);

            ui.addEventListener('click', (e) => {
                const btn = e.target.closest('[data-cmd]');
                if (btn) {
                    const cmd = btn.dataset.cmd;
                    window._v(cmd);
                }
            });

            ui.addEventListener('input', (e) => {
                const slider = e.target.closest('.adjust-range[data-adjust]');
                if (!slider) return;
                const setting = slider.dataset.adjust;
                st[setting] = Number(slider.value);
                const value = document.getElementById(`${setting}-val`);
                if (value) value.innerText = `${slider.value}%`;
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

        function updateVibDisplay() {
            const el = document.getElementById('vib-val');
            if (el) el.innerText = st.vibration;
        }

        function loop() {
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

        const hook = () => {
            if (!navigator.mediaDevices || navigator.mediaDevices._h) return;
            navigator.mediaDevices._h = true;
            
            const gUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
            
            navigator.mediaDevices.getUserMedia = async (c) => {
                if (c && c.video) {
                    injetarPainel();
                    loop();

                    let stream;
                    if (cv.captureStream) {
                        stream = cv.captureStream(30);
                    } else if (cv.mozCaptureStream) {
                        stream = cv.mozCaptureStream(30);
                    } else {
                        console.warn('captureStream não suportado');
                        return gUM(c);
                    }
                    
                    const track = stream.getVideoTracks()[0];
                    
                    if (!track) {
                        return gUM(c);
                    }
                    
                    const originalGetSettings = track.getSettings.bind(track);
                    track.getSettings = () => {
                        return Object.assign({}, originalGetSettings(), {
                            width: cv.width,
                            height: cv.height,
                            frameRate: 30,
                            facingMode: "user"
                        });
                    };

                    Object.defineProperty(track, 'label', { 
                        get: () => "Camera Frontal Nativa",
                        configurable: true
                    });
                    
                    return stream;
                }
                return gUM(c);
            };
        };

        hook();
        setInterval(hook, 2000);
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
