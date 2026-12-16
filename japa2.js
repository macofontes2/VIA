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

    const st = {
        z: 1.0,
        x: 0,
        y: 0,
        t: 0,
        pulseSpeed: 0.005,
        vibration: 0,
        mirror: false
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
        activeStream = cap.call(cv, 30);
        return activeStream;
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
