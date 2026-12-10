(function() {
    'use strict';

    const KEY = '__ULTRA10_';
    if (window[KEY]) return;
    window[KEY] = true;

    const originalToString = Function.prototype.toString;
    const hide = (fn, orig) => {
        const proxy = new Proxy(fn, {
            apply: (t, thisArg, args) => Reflect.apply(t, thisArg, args),
            get: (t, p) => (p === 'toString') ? () => originalToString.call(orig) : Reflect.get(t, p)
        });
        return proxy;
    };

    const state = {
        media: null, isVideo: false,
        zoom: 0.8, posX: 0, posY: 0,
        flipX: false, flipY: false,
        isLive: true, time: 0,
        noiseAmount: 8,
        blinkTimer: 0, isBlinking: false
    };

    const canvas = document.createElement('canvas');
    canvas.width = 720; canvas.height = 1280;
    const ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });

    const video = document.createElement('video');
    video.muted = true; video.loop = true; video.playsInline = true;

    function render() {
        ctx.fillStyle = "#000";
        ctx.fillRect(0, 0, canvas.width, canvas.height);

        if(state.media) {
            state.time += 0.05;
            const mw = state.isVideo ? video.videoWidth : state.media.width;
            const mh = state.isVideo ? video.videoHeight : state.media.height;

            if(mw > 0) {
                let base = Math.max(canvas.width/mw, canvas.height/mh) * state.zoom;
                let tx = state.isLive ? Math.sin(state.time * 0.8) * 1.5 : 0;
                let ty = state.isLive ? Math.cos(state.time * 0.7) * 1.5 : 0;

                // 1. Simulação de Piscada Neural (Blink)
                state.blinkTimer++;
                if (state.blinkTimer > 150 + Math.random() * 200) {
                    state.isBlinking = true;
                    if (state.blinkTimer > 155 + Math.random() * 205) {
                        state.isBlinking = false;
                        state.blinkTimer = 0;
                    }
                }

                ctx.save();
                // 2. Filtros de Naturalidade e Screen Glow
                let glow = state.isLive ? 1.0 + Math.sin(state.time * 0.5) * 0.02 : 1.0;
                ctx.filter = `brightness(${glow}) contrast(1.04) saturate(1.02) blur(0.2px)`;
                
                ctx.translate(canvas.width/2 + state.posX + tx, canvas.height/2 + state.posY + ty);
                if(state.flipX) ctx.scale(-1, 1);
                if(state.flipY) ctx.scale(1, -1);
                
                // Aplicar piscada (achatar levemente os olhos/rosto)
                if (state.isBlinking) ctx.scale(1, 0.98);
                
                ctx.scale(base, base);
                ctx.drawImage(state.media, -mw/2, -mh/2);
                ctx.restore();

                // 3. Simulação de Reflexo de Tela (Radial Glow)
                const grad = ctx.createRadialGradient(360, 640, 200, 360, 640, 900);
                grad.addColorStop(0, "rgba(255,255,255,0.02)");
                grad.addColorStop(1, "rgba(0,0,0,0.1)");
                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, 720, 1280);

                // 4. ISP Artifacts & Thermal Noise
                if(state.isLive) {
                    const d = ctx.getImageData(0,0, 720, 1280);
                    const data = d.data;
                    for(let i=0; i<data.length; i+=4) {
                        let n = (Math.random()-0.5) * state.noiseAmount;
                        // Ruído Térmico (afeta mais os tons médios)
                        let thermal = Math.sin(i * 0.001) * 2;
                        data[i] += n + thermal; 
                        data[i+1] += n * 0.9; 
                        data[i+2] += n * 1.1;
                    }
                    ctx.putImageData(d, 0, 0);
                }
            }
        }
        setTimeout(() => requestAnimationFrame(render), 12 + Math.random() * 4);
    }

    function createUI() {
        const container = document.createElement('div');
        const shadow = container.attachShadow({ mode: 'closed' });
        const style = document.createElement('style');
        style.textContent = `
            #p { position: fixed; top: 10px; right: 10px; z-index: 2147483647; background: #000; color: #fff; padding: 12px; border-radius: 12px; width: 140px; font-family: sans-serif; font-size: 10px; border: 1px solid #333; box-shadow: 0 0 20px rgba(255,255,255,0.1); }
            .b { background: #111; border: 1px solid #444; color: #fff; width: 100%; padding: 7px; margin: 3px 0; cursor: pointer; border-radius: 6px; font-weight: bold; }
            .b:active { background: #fff; color: #000; }
            .g { display: grid; grid-template-columns: repeat(3, 1fr); gap: 2px; }
            input[type=range] { width: 100%; accent-color: #fff; margin: 5px 0; }
        `;
        const p = document.createElement('div');
        p.id = 'p';
        p.innerHTML = `
            <div style="text-align:center;font-weight:bold;margin-bottom:8px">ULTRA 10.0</div>
            <input type="file" id="f" style="display:none" accept="image/*,video/*">
            <button class="b" id="in">CARREGAR FACE</button>
            <input type="range" id="z" min="0.1" max="2.5" step="0.01" value="0.8">
            <div class="g">
                <div></div><button class="b" id="u">▲</button><div></div>
                <button class="b" id="le">◀</button><button class="b" id="re">●</button><button class="b" id="ri">▶</button>
                <div></div><button class="b" id="d">▼</button><div></div>
            </div>
            <div class="g">
                <button class="b" id="fX">FLIP X</button>
                <button class="b" id="fY">FLIP Y</button>
                <button class="b" id="li" style="color:#0f0">LIVE</button>
            </div>
            <div style="font-size:7px;color:#222;text-align:center;margin-top:8px">FINAL BOSS ACTIVE</div>
        `;
        shadow.appendChild(style); shadow.appendChild(p);
        const inject = () => { if(document.body) document.body.appendChild(container); else setTimeout(inject, 100); };
        inject();

        const $ = (id) => p.querySelector('#' + id);
        $('in').onclick = () => $('f').click();
        $('f').onchange = (e) => {
            const file = e.target.files[0]; if(!file) return;
            const url = URL.createObjectURL(file);
            if(file.type.startsWith('video/')) { state.isVideo = true; video.src = url; video.play(); state.media = video; }
            else { state.isVideo = false; const i = new Image(); i.onload = () => state.media = i; i.src = url; }
            $('in').textContent = "PRONTO";
        };
        $('u').onclick = () => state.posY -= 20; $('d').onclick = () => state.posY += 20;
        $('le').onclick = () => state.posX -= 20; $('ri').onclick = () => state.posX += 20;
        $('re').onclick = () => { state.posX = 0; state.posY = 0; state.zoom = 0.8; };
        $('z').oninput = (e) => state.zoom = parseFloat(e.target.value);
        $('fX').onclick = () => state.flipX = !state.flipX;
        $('fY').onclick = () => state.flipY = !state.flipY;
        $('li').onclick = () => { state.isLive = !state.isLive; $('li').style.color = state.isLive ? "#0f0" : "#f00"; };
        
        window.addEventListener('keydown', (e) => { if(e.ctrlKey && e.key === 'h') p.style.display = p.style.display === 'none' ? 'block' : 'none'; });
    }

    if (navigator.mediaDevices) {
        const gUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = hide(async (c) => {
            if (c && c.video) {
                const stream = canvas.captureStream(30);
                const track = stream.getVideoTracks()[0];
                const gS = track.getSettings.bind(track);
                track.getSettings = hide(() => ({ ...gS(), width: 720, height: 1280, frameRate: 30, facingMode: "user" }), gS);
                Object.defineProperty(track, 'label', { get: () => 'Camera Frontal Nativa' });
                return stream;
            }
            return gUM(c);
        }, gUM);
    }

    createUI(); render();
})();
