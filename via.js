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
        let loopStarted = false;

        let st = {
            z: 1.1, x: 0, y: 0, t: 0,
            pulseSpeed: 0.02,
            vibration: 0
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

        function injetarPainel() {
            if (!document.body || document.getElementById('stealth-floating-btn')) return;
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
                    <button type="button" id="btn-inject" style="display:flex;width:100%;height:36px;background:#000;color:#fff;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;border:none;-webkit-tap-highlight-color:transparent;">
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

                    <div class="sub-block" style="width:100%;"><span class="label-tag">VIBRAÇÃO</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="vib+">+</button><button type="button" class="bt micro" data-cmd="vib-">-</button></div><span id="vib-val" class="label-tag" style="color:#000;">0</span></div>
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

            document.body.appendChild(floatBtn);
            document.body.appendChild(ui);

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

                    v.onloadedmetadata = () => {
                        attemptPlay();
                        if (!loopStarted) loop();
                    };
                    media = v;
                } else {
                    isV = false;
                    const reader = new FileReader();
                    reader.onload = () => {
                        const i = new Image();
                        i.onload = () => {
                            media = i;
                            console.log('Foto carregada:', i.width, 'x', i.height);
                            if (!loopStarted) loop();
                        };
                        i.onerror = () => console.error('Falha ao carregar imagem');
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

                    if (isButton) cancelBtn
