(function() {
    'use strict';
    if (window._V133) return;
    window._V133 = true;

    // Configurações de Renderização
    const cv = document.createElement('canvas');
    const cx = cv.getContext('2d', { alpha: false });
    cv.width = 480; cv.height = 854; 
    
    const v = document.createElement('video');
    v.muted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('webkit-playsinline', 'true');

    let media = null;
    let isV = false;
    let st = { z: 1.2, x: 0, y: 0, t: 0, live: true };

    // Interface Minimalista no Topo
    function injetarPainel() {
        if (document.getElementById('stealth-ui')) return;
        const ui = document.createElement('div');
        ui.id = 'stealth-ui';
        ui.style = "position:fixed!important;top:10px!important;left:50%!important;transform:translateX(-50%)!important;width:92%!important;z-index:2147483647;background:rgba(15,15,15,0.95);padding:10px;border-radius:12px;border:1px solid #00E5FF;font-family:sans-serif;";
        
        ui.innerHTML = `
            <div style="display:flex;flex-direction:column;gap:8px;">
                <input type="file" id="f" accept="image/*,video/*" style="width:100%;color:#00E5FF;font-size:10px;border:none;outline:none;">
                <div style="display:flex;justify-content:space-between;gap:4px;">
                    <button class="bt" onclick="window._v(1)">Z+</button>
                    <button class="bt" onclick="window._v(2)">Z-</button>
                    <button class="bt" onclick="window._v(3)">▲</button>
                    <button class="bt" onclick="window._v(4)">▼</button>
                    <button id="lv" onclick="window._v(8)" style="flex:1;background:#0c5;color:#fff;border:none;border-radius:6px;font-weight:bold;font-size:11px;">LIVE</button>
                </div>
            </div>
            <style>.bt{padding:8px!important;background:#333!important;color:#00E5FF!important;border:1px solid #444!important;font-weight:bold!important;border-radius:6px!important;min-width:42px;font-size:12px;}</style>
        `;
        document.body.appendChild(ui);

        document.getElementById('f').onchange = (e) => {
            const file = e.target.files[0];
            if(!file) return;
            const url = URL.createObjectURL(file);
            if (file.type.startsWith('video/')) {
                isV = true; v.src = url;
                v.play().catch(() => {
                    const t = () => { v.play(); document.removeEventListener('touchstart', t); };
                    document.addEventListener('touchstart', t);
                });
                media = v;
            } else {
                isV = false; const i = new Image();
                i.onload = () => { media = i; };
                i.src = url;
            }
        };
    }

    window._v = (n) => {
        if(n==1) st.z+=0.1; if(n==2) st.z-=0.1;
        if(n==3) st.y-=25; if(n==4) st.y+=25;
        if(n==8) { st.live = !st.live; document.getElementById('lv').style.background = st.live ? "#0c5" : "#d22"; }
    };

    function loop() {
        cx.fillStyle = "#000";
        cx.fillRect(0, 0, cv.width, cv.height);
        if (media) {
            st.t += 0.04;
            const mw = isV ? v.videoWidth : media.width;
            const mh = isV ? v.videoHeight : media.height;
            if(mw > 0) {
                let s = Math.max(cv.width / mw, cv.height / mh) * st.z;
                let mov = st.live ? Math.sin(st.t) * 8 : 0;
                cx.save();
                cx.translate(cv.width, 0); cx.scale(-1, 1);
                cx.drawImage(media, (cv.width - mw*s)/2 + st.x, (cv.height - mh*s)/2 + st.y + mov, mw*s, mh*s);
                cx.restore();
            }
        }
        requestAnimationFrame(loop);
    }

    // Intercepta a chamada da câmera
    const hook = () => {
        if (!navigator.mediaDevices || navigator.mediaDevices._h) return;
        navigator.mediaDevices._h = true;
        
        const gUM = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        
        navigator.mediaDevices.getUserMedia = async (c) => {
            if (c && c.video) {
                // Ativa a UI e o Loop apenas quando a câmera é solicitada
                injetarPainel();
                loop();

                // Gera o stream falso
                const stream = cv.captureStream(30);
                
                // Mímica de Track Real (Evita detecções básicas de stream vazio)
                const track = stream.getVideoTracks()[0];
                Object.defineProperty(track, 'label', { get: () => "Back Camera" });
                
                return stream;
            }
            return gUM(c);
        };
    };

    // Inicialização silenciosa
    hook();
    // Garante que o hook permaneça ativo se o site recarregar partes da página
    setInterval(hook, 1500);
})();
