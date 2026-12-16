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
                    <input
