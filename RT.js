(function() {
    'use strict';

    const TARGET_WIDTH = 1080;
    const TARGET_HEIGHT = 1920;
    
    let state = {
        image: null,
        isActive: false,
        noiseLevel: 0.04, // Nível inicial de ruído
        zoom: 1.0,
        posX: 0,
        posY: 0,
        stream: null
    };

    // --- PROTEÇÃO DE FUNÇÕES ---
    const hideFunction = (fn, originalFn) => {
        try {
            Object.defineProperty(fn, 'name', { value: originalFn.name, configurable: true });
            fn.toString = () => originalFn.toString();
        } catch (e) {}
        return fn;
    };

    // --- CANVAS E RENDERIZAÇÃO ---
    const canvas = document.createElement('canvas');
    canvas.width = TARGET_WIDTH;
    canvas.height = TARGET_HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });

    function render() {
        if (state.image) {
            const time = Date.now() / 1000;
            const breath = Math.sin(time * 0.4) * 0.002;
            const shakeX = Math.sin(time * 2.5) * 1.2 + Math.cos(time * 1.8) * 0.8;
            const shakeY = Math.cos(time * 2.2) * 1.2 + Math.sin(time * 1.4) * 0.8;

            ctx.save();
            ctx.fillStyle = "#000";
            ctx.fillRect(0, 0, canvas.width, canvas.height);

            // Aplica Zoom e Posição
            ctx.translate(canvas.width / 2 + shakeX + state.posX, canvas.height / 2 + shakeY + state.posY);
            ctx.scale((1.01 + breath) * state.zoom, (1.01 + breath) * state.zoom);
            
            const imgScale = Math.max(canvas.width / state.image.width, canvas.height / state.image.height);
            const w = state.image.width * imgScale;
            const h = state.image.height * imgScale;
            
            ctx.drawImage(state.image, -w / 2, -h / 2, w, h);
            ctx.restore();

            // Ruído de Sensor (Manual)
            if (state.noiseLevel > 0) {
                const idata = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = idata.data;
                for (let i = 0; i < data.length; i += 4) {
                    const noise = (Math.random() - 0.5) * (state.noiseLevel * 255);
                    data[i] += noise; data[i+1] += noise; data[i+2] += noise;
                }
                ctx.putImageData(idata, 0, 0);
            }
        } else {
            ctx.fillStyle = "black";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.fillStyle = "white";
            ctx.font = "40px Arial";
            ctx.textAlign = "center";
            ctx.fillText("AGUARDANDO FOTO...", canvas.width/2, canvas.height/2);
        }
        requestAnimationFrame(render);
    }
    render();

    // --- INTERFACE DO USUÁRIO ---
    function createUI() {
        if (document.getElementById('ghost-ui-v4')) return;

        const ui = document.createElement('div');
        ui.id = 'ghost-ui-v4';
        ui.style = `
            position: fixed; top: 10px; right: 10px; z-index: 2147483647;
            width: 220px; background: rgba(17, 17, 17, 0.95); border: 1px solid #444;
            border-radius: 12px; padding: 12px; font-family: sans-serif;
            box-shadow: 0 4px 20px rgba(0,0,0,0.5); color: white;
            backdrop-filter: blur(5px);
        `;
        ui.innerHTML = `
            <div style="text-align:center; margin-bottom:10px; font-size:14px; font-weight:bold; color:#0f0;">
                GHOST V4.1
            </div>

            <div id="preview-mini" style="
                width:100%; height:80px; background:#000; border-radius:8px; 
                margin-bottom:10px; overflow:hidden; border:1px solid #333;
                display:flex; align-items:center; justify-content:center;
            ">
                <img id="img-preview" style="display:none; width:100%; height:100%; object-fit:contain;">
                <span id="preview-text" style="font-size:10px; color:#666;">SEM FOTO</span>
            </div>

            <input type="file" id="fileInput" accept="image/*" style="display:none;">
            
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 5px; margin-bottom:10px;">
                <button id="btnSelect" style="padding:8px; background:#333; color:white; border:1px solid #555; border-radius:5px; font-size:11px; cursor:pointer;">FOTO</button>
                <button id="btnToggle" style="padding:8px; background:#ff4b2b; color:white; border:none; border-radius:5px; font-size:11px; cursor:pointer; font-weight:bold;">LIGAR</button>
            </div>

            <div style="background:#222; padding:8px; border-radius:8px;">
                <div style="text-align:center; font-size:10px; color:#aaa; margin-bottom:8px;">CONTROLES</div>
                
                <!-- Ruído Manual -->
                <div style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid #333;">
                    <div style="display:flex; justify-content:space-between; font-size:10px; margin-bottom:4px;">
                        <span>RUÍDO:</span>
                        <span id="noiseVal">4%</span>
                    </div>
                    <input type="range" id="noiseSlider" min="0" max="0.2" step="0.01" value="0.04" style="width:100%; cursor:pointer;">
                </div>

                <!-- Zoom -->
                <div style="display:flex; justify-content:center; gap:5px; margin-bottom:8px;">
                    <button id="btnZoomOut" style="width:40px; height:30px; background:#444; border:none; border-radius:5px; color:white;">-</button>
                    <div style="width:50px; text-align:center; line-height:30px; font-size:11px;">ZOOM</div>
                    <button id="btnZoomIn" style="width:40px; height:30px; background:#444; border:none; border-radius:5px; color:white;">+</button>
                </div>

                <!-- Posição -->
                <div style="display:grid; grid-template-columns: repeat(3, 1fr); gap:3px; width:120px; margin:0 auto;">
                    <div></div>
                    <button id="moveUp" style="height:30px; background:#444; border:none; border-radius:5px; color:white;">▲</button>
                    <div></div>
                    <button id="moveLeft" style="height:30px; background:#444; border:none; border-radius:5px; color:white;">◀</button>
                    <button id="moveReset" style="height:30px; background:#666; border:none; border-radius:5px; color:white; font-size:9px;">R</button>
                    <button id="moveRight" style="height:30px; background:#444; border:none; border-radius:5px; color:white;">▶</button>
                    <div></div>
                    <button id="moveDown" style="height:30px; background:#444; border:none; border-radius:5px; color:white;">▼</button>
                </div>
            </div>
        `;
        document.body.appendChild(ui);

        // Elementos
        const fileInput = document.getElementById('fileInput');
        const btnSelect = document.getElementById('btnSelect');
        const btnToggle = document.getElementById('btnToggle');
        const imgPreview = document.getElementById('img-preview');
        const previewText = document.getElementById('preview-text');
        const noiseSlider = document.getElementById('noiseSlider');
        const noiseVal = document.getElementById('noiseVal');

        // Eventos de Arquivo
        btnSelect.onclick = () => fileInput.click();
        fileInput.onchange = (e) => {
            const file = e.target.files[0];
            if (file) {
                const reader = new FileReader();
                reader.onload = (ev) => {
                    const img = new Image();
                    img.onload = () => {
                        state.image = img;
                        imgPreview.src = ev.target.result;
                        imgPreview.style.display = 'block';
                        previewText.style.display = 'none';
                        btnSelect.style.background = '#2e7d32';
                    };
                    img.src = ev.target.result;
                };
                reader.readAsDataURL(file);
            }
        };

        // Evento do Slider de Ruído
        noiseSlider.oninput = (e) => {
            state.noiseLevel = parseFloat(e.target.value);
            noiseVal.innerText = Math.round(state.noiseLevel * 100) + '%';
        };

        // Eventos de Ativação
        btnToggle.onclick = () => {
            if (!state.image) { alert("Selecione uma foto!"); return; }
            state.isActive = !state.isActive;
            if (state.isActive) {
                btnToggle.style.background = '#2e7d32';
                btnToggle.innerText = "ATIVO";
                forceInjectedStream();
            } else {
                btnToggle.style.background = '#ff4b2b';
                btnToggle.innerText = "LIGAR";
                location.reload();
            }
        };

        // Eventos de Controle
        document.getElementById('btnZoomIn').onclick = () => state.zoom += 0.05;
        document.getElementById('btnZoomOut').onclick = () => state.zoom = Math.max(0.1, state.zoom - 0.05);
        document.getElementById('moveUp').onclick = () => state.posY -= 15;
        document.getElementById('moveDown').onclick = () => state.posY += 15;
        document.getElementById('moveLeft').onclick = () => state.posX -= 15;
        document.getElementById('moveRight').onclick = () => state.posX += 15;
        document.getElementById('moveReset').onclick = () => { state.posX = 0; state.posY = 0; state.zoom = 1.0; };
    }

    // --- INJEÇÃO FORÇADA ---
    function forceInjectedStream() {
        if (!state.isActive) return;
        const stream = canvas.captureStream(30);
        state.stream = stream;
        setInterval(() => {
            document.querySelectorAll('video').forEach(video => {
                if (video.srcObject !== state.stream) {
                    video.srcObject = state.stream;
                    video.play().catch(() => {});
                }
            });
        }, 500);
    }

    // --- INTERCEPTAÇÃO ---
    const originalGetUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = hideFunction(async function(constraints) {
        if (constraints.video && state.isActive) {
            const stream = canvas.captureStream(30);
            if (constraints.audio) {
                try {
                    const audioStream = await originalGetUserMedia({ audio: true });
                    audioStream.getAudioTracks().forEach(track => stream.addTrack(track));
                } catch (e) {}
            }
            state.stream = stream;
            return stream;
        }
        return originalGetUserMedia(constraints);
    }, originalGetUserMedia);

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', createUI);
    } else {
        createUI();
    }

    setInterval(() => { if (!document.getElementById('ghost-ui-v4')) createUI(); }, 2000);

})();
