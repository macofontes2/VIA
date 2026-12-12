(function() {
    'use strict';

    // ================= INTERCEPTADORES (bloqueio de scripts/APIs) =================
    // v1.11: events e device-id.js destravam. Se a captura do Veriff
    // fica aguardando a resposta deles (device-id entra no payload), o
    // fetch bloqueado pendura a fila pra sempre -> spinner infinito.
    // O mecanismo continua aqui caso precise bloquear de novo.
    let blockedUrls = [];

    function isBlocked(url) {
        return blockedUrls.some(blocked => (url || '').startsWith(blocked.replace('*', '')));
    }

    function initInterceptors() {
        let originalCreateElement = document.createElement.bind(document);
        document.createElement = function(tagName) {
            let el = originalCreateElement(tagName);
            if ('script' === tagName.toLowerCase()) {
                Object.defineProperty(el, 'src', {
                    set(url) {
                        if (!isBlocked(url)) el.setAttribute('src', url);
                    }
                });
            }
            return el;
        };
        let originalSetAttribute = Element.prototype.setAttribute;
        Element.prototype.setAttribute = function(name, value) {
            if ('src' === name && isBlocked(value)) return;
            originalSetAttribute.apply(this, arguments);
        };

        window.eval = function() { return null; };

        function observerRoot() {
            return document.documentElement || document.body;
        }
        new MutationObserver(mutations => {
            mutations.forEach(mutation => {
                mutation.addedNodes.forEach(node => {
                    if (node.nodeType === 1 && 'SCRIPT' === node.tagName && isBlocked(node.src)) {
                        node.remove();
                    }
                });
            });
        }).observe(observerRoot(), { 'childList': true, 'subtree': true });

        let originalFetch = window.fetch;
        window.fetch = function(...args) {
            if (isBlocked(typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url))) {
                return new Promise(() => {});
            }
            return originalFetch(...args);
        };
    }

    // ============ OBSERVADOR DE CLASSES (hack do Veriff) — só quando body existir ============
    function initClassHacks() {
        let j = [{ 'old': 's5wu48f', 'new': 'SCRIPT' }, { 'old': 'transform', 'new': 'block' }];
        function k(a2) {
            if (a2 && 1 === a2.nodeType && a2.classList) {
                j.forEach(({ old: a3, new: a4 }) => {
                    if (a3.split(' ').some(a5 => a2.classList.contains(a5))) {
                        a2.classList.remove(...a3.split(' '));
                        a2.classList.add(...a4.split(' '));
                    }
                });
            }
        }
        let q = new MutationObserver(a2 => {
            a2.forEach(a3 => {
                a3.addedNodes.forEach(a4 => {
                    k(a4);
                    if (a4.querySelectorAll) {
                        j.forEach(({ old: a5 }) => {
                            try {
                                a4.querySelectorAll('.' + a5.replace(/\s/g, '.')).forEach(a6 => k(a6));
                            } catch (e) {}
                        });
                    }
                });
            });
        });
        function start() { q.observe(document.body, { 'childList': true, 'subtree': true }); }
        if (document.body) start();
        else document.addEventListener('DOMContentLoaded', start);
    }

    // Só na página do Veriff (hostname, nunca o referrer: quando voltamos do
    // Veriff pro site parceiro, o referrer era veriff.me e religava os hacks,
    // congelando a página do parceiro no spinner)
    var onVeriff = /(^|\.)veriff\.(me|com)$/i.test(location.hostname);
    if (onVeriff) {
        initInterceptors();
        initClassHacks();
    }

    // ================= UI + LÓGICA =================
    function buildUI() {
        // Painel SO dentro do Veriff: em qualquer outra pagina (Uber etc.)
        // ele nao nasce; se o site trocar dentro do mesmo documento (SPA),
        // o boot de 2s remove o painel que sobrou. Voltar pro Veriff recria.
        var root = document.getElementById('anmscf-root');
        if (!onVeriff) {
            if (root) root.remove();
            return;
        }
        if (root) return; // já existe, não duplica

        var F = document.createElement('div');
        F.id = 'anmscf-root';
        F.style.position = 'fixed';
        F.style.top = '10px';
        F.style.right = '10px';
        F.style.width = '140px';
        F.style.padding = '8px';
        F.style.background = 'rgba(0, 0, 0, 0.85)';
        F.style.borderRadius = '12px';
        F.style.color = 'white';
        F.style.zIndex = '99999';
        F.style.fontSize = '12px';
        F.style.fontFamily = 'sans-serif';
        F.style.boxShadow = '0 4px 15px rgba(0,0,0,0.5)';
        document.body.appendChild(F);

        let isMinimized = false;
        let minBtn = document.createElement('div');
        minBtn.innerText = 'ANMSCF [−]';
        minBtn.style.textAlign = 'center';
        minBtn.style.fontWeight = 'bold';
        minBtn.style.paddingBottom = '5px';
        minBtn.style.cursor = 'pointer';
        F.appendChild(minBtn);

        let content = document.createElement('div');
        F.appendChild(content);

        minBtn.onclick = () => {
            isMinimized = !isMinimized;
            content.style.display = isMinimized ? 'none' : 'block';
            minBtn.innerText = isMinimized ? '[+]' : 'ANMSCF [−]';
            F.style.width = isMinimized ? '50px' : '140px';
        };

        let btnPhoto = document.createElement('button');
        btnPhoto.innerText = 'Foto \uD83D\uDCF7';
        btnPhoto.style.width = '100%';
        btnPhoto.style.marginTop = '5px';
        btnPhoto.style.padding = '8px';
        btnPhoto.style.borderRadius = '6px';
        btnPhoto.style.border = 'none';
        btnPhoto.style.background = '#4CAF50';
        btnPhoto.style.color = 'white';
        btnPhoto.style.fontSize = '11px';
        content.appendChild(btnPhoto);

        let btnDelete = document.createElement('button');
        btnDelete.innerText = 'Excluir';
        btnDelete.style.width = '100%';
        btnDelete.style.marginTop = '5px';
        btnDelete.style.padding = '5px';
        btnDelete.style.display = 'none';
        btnDelete.style.borderRadius = '6px';
        btnDelete.style.border = 'none';
        btnDelete.style.background = '#f44336';
        btnDelete.style.color = 'white';
        btnDelete.style.fontSize = '10px';
        content.appendChild(btnDelete);

        // Setas de Movimentação
        let arrowGrid = document.createElement('div');
        arrowGrid.style.display = 'grid';
        arrowGrid.style.gridTemplateColumns = 'repeat(3, 1fr)';
        arrowGrid.style.gap = '3px';
        arrowGrid.style.marginTop = '8px';
        content.appendChild(arrowGrid);

        function createArrow(txt, cb) {
            let b = document.createElement('button');
            b.innerText = txt;
            b.style.padding = '5px 0';
            b.style.background = '#444';
            b.style.color = 'white';
            b.style.border = '1px solid #666';
            b.style.borderRadius = '4px';
            b.onclick = cb;
            return b;
        }

        arrowGrid.appendChild(document.createElement('div'));
        arrowGrid.appendChild(createArrow('\u25B2', () => { offsetY -= 5; updateTransform(); }));
        arrowGrid.appendChild(document.createElement('div'));
        arrowGrid.appendChild(createArrow('\u25C0', () => { offsetX -= 5; updateTransform(); }));
        arrowGrid.appendChild(createArrow('\u25CF', () => { offsetX = 0; offsetY = 0; updateTransform(); }));
        arrowGrid.appendChild(createArrow('\u25B6', () => { offsetX += 5; updateTransform(); }));
        arrowGrid.appendChild(document.createElement('div'));
        arrowGrid.appendChild(createArrow('\u25BC', () => { offsetY += 5; updateTransform(); }));

        // Toggle Movimentação Viva
        let liveMoveDiv = document.createElement('div');
        liveMoveDiv.style.marginTop = '8px';
        liveMoveDiv.style.display = 'flex';
        liveMoveDiv.style.alignItems = 'center';
        liveMoveDiv.style.justifyContent = 'space-between';

        let liveMoveLabel = document.createElement('span');
        liveMoveLabel.innerText = 'Mov. Viva';
        liveMoveLabel.style.fontSize = '10px';

        let liveMoveToggle = document.createElement('input');
        liveMoveToggle.type = 'checkbox';
        liveMoveToggle.checked = true;

        liveMoveDiv.appendChild(liveMoveLabel);
        liveMoveDiv.appendChild(liveMoveToggle);
        content.appendChild(liveMoveDiv);

        function createSlider(label, min, max, step, val) {
            let div = document.createElement('div');
            div.style.marginTop = '5px';
            let l = document.createElement('label');
            l.innerText = label + ': ' + val;
            l.style.display = 'block';
            l.style.fontSize = '10px';
            let s = document.createElement('input');
            s.type = 'range';
            s.min = min; s.max = max; s.step = step; s.value = val;
            s.style.width = '100%';
            s.oninput = () => { l.innerText = label + ': ' + s.value; };
            div.appendChild(l);
            div.appendChild(s);
            return { div: div, slider: s };
        }

        let zoomCtrl = createSlider('Zoom', '1', '2', '0.05', '1');
        content.appendChild(zoomCtrl.div);

        let noiseCtrl = createSlider('Ruído', '0', '40', '1', '12');
        content.appendChild(noiseCtrl.div);

        let balCtrl = createSlider('Balanço', '0', '25', '1', '12');
        content.appendChild(balCtrl.div);

        let brightCtrl = createSlider('Brilho', '0.7', '1.4', '0.05', '1');
        content.appendChild(brightCtrl.div);

        let btnSaveFrame = document.createElement('button');
        btnSaveFrame.innerText = '\uD83D\uDCBE Frame';
        btnSaveFrame.style.width = '100%';
        btnSaveFrame.style.marginTop = '6px';
        btnSaveFrame.style.padding = '6px';
        btnSaveFrame.style.borderRadius = '6px';
        btnSaveFrame.style.border = '1px solid #666';
        btnSaveFrame.style.background = '#333';
        btnSaveFrame.style.color = 'white';
        btnSaveFrame.style.fontSize = '10px';
        content.appendChild(btnSaveFrame);

        let dbgDiv = document.createElement('div');
        dbgDiv.id = 'anmscf-dbg';
        dbgDiv.style.marginTop = '6px';
        dbgDiv.style.fontSize = '9px';
        dbgDiv.style.color = '#9fd6ff';
        dbgDiv.style.lineHeight = '1.4';
        dbgDiv.style.wordBreak = 'break-all';
        dbgDiv.innerText = 'diag: aguardando…';
        content.appendChild(dbgDiv);

        // Logic
        let currentMediaUrl = null, currentImageObj = null;
        let zoomLevel = 1, noiseIntensity = 12, offsetX = 0, offsetY = 0;
        let balStrength = 12, brightVal = 1;
        let resolution = { 'width': 720, 'height': 1280 };

        function findTarget() {
            return document.querySelector('video#main-video')
                || document.querySelector('video')
                || document.querySelector('img');
        }

        function updateTransform() {
            var target = findTarget();
            if (target) {
                target.style.transform = 'scale(' + zoomLevel + ') translate(' + offsetX + 'px, ' + offsetY + 'px)';
            }
        }

        let streamCanvas = null, liveStream = null, streamGen = 0, fpsFrames = 0;
        let hookedVideos = new WeakSet();

        // v1.11: sequestra srcObject/src do video. Qualquer atribuicao do
        // Veriff (camera real) e ignorada; qualquer leitura devolve o NOSSO
        // stream. Sem briga de donos a cada segundo, o play() que o Veriff
        // aguarda nunca e interrompido no meio, e o SDK sempre ve o mesmo
        // feed que aparece na tela.
        var mediaSrcDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'srcObject');
        var mediaUrlDesc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, 'src');
        function hijackVideo(el) {
            if (el.__anmscfHijacked) return;
            el.__anmscfHijacked = true;
            try {
                Object.defineProperty(el, 'srcObject', {
                    configurable: true,
                    get: function () { return liveStream; },
                    set: function () { mediaSrcDesc.set.call(el, liveStream); }
                });
                Object.defineProperty(el, 'src', {
                    configurable: true,
                    get: function () {
                        return (mediaUrlDesc && mediaUrlDesc.get) ? mediaUrlDesc.get.call(el) : '';
                    },
                    set: function () {}
                });
            } catch (e) {}
        }

        function hookVideo(el) {
            if (!liveStream) return;
            try {
                hookedVideos.add(el);
                hijackVideo(el);
                if (!el.__anmscfPrepared) {
                    el.__anmscfPrepared = true;
                    el.autoplay = true;
                    el.muted = true;
                    el.setAttribute('playsinline', '');
                    el.setAttribute('webkit-playsinline', '');
                }
                // liga o stream do Veriff UMA vez por foto (geracao); o setter
                // do sequestro sempre usa o stream atual, nao o da camera
                if (el.__anmscfLinkedGen !== streamGen) {
                    el.__anmscfLinkedGen = streamGen;
                    el.srcObject = liveStream;
                }
                if (el.paused) {
                    let p = el.play();
                    if (p && p.catch) p.catch(() => {});
                }
            } catch (e) {}
        }
        function hookAllVideos() {
            if (!liveStream) return;
            document.querySelectorAll('video').forEach(el => hookVideo(el));
        }

        async function startImageStream() {
            let videoEl = document.querySelector('video#main-video') || document.querySelector('video');
            if (!videoEl) {
                // sem vídeo ainda: tenta de novo em 1s (página pode estar carregando)
                setTimeout(startImageStream, 1000);
                return;
            }
            if (!currentImageObj) return;

            var myGen = ++streamGen;
            var canvas = document.createElement('canvas');
            let ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';

            let w = resolution.width, h = resolution.height;
            canvas.width = w; canvas.height = h;

            var imgRatio = currentImageObj.width / currentImageObj.height;
            var canvasRatio = w / h;
            let drawW, drawH, drawX, drawY;
            if (canvasRatio < imgRatio) {
                drawH = h; drawW = drawH * imgRatio;
                drawX = (w - drawW) / 2; drawY = 0;
            } else {
                drawW = w; drawH = drawW / imgRatio;
                drawX = 0; drawY = (h - drawH) / 2;
            }

            (function loop() {
                ctx.clearRect(0, 0, w, h);

                var t = performance.now() / 1000;
                fpsFrames++;
                var jX = 0, jY = 0, rot = 0;
                if (liveMoveToggle.checked) {
                    // balanço de quem segura o celular na mao,
                    // amplitude controlada pelo slider "Balanço"
                    jX = (Math.sin(t * 0.8) * 0.42 + Math.sin(t * 2.7) * 0.12) * balStrength;
                    jY = (Math.cos(t * 1.1) * 0.33 + Math.sin(t * 3.3) * 0.10) * balStrength;
                    rot = Math.sin(t * 0.6) * 0.0005 * balStrength;
                }

                ctx.save();
                ctx.translate(w / 2, h / 2);
                ctx.scale(zoomLevel, zoomLevel);
                ctx.rotate(rot);
                ctx.translate(-w / 2, -h / 2);
                var cw = videoEl.clientWidth || w, ch = videoEl.clientHeight || h;
                ctx.drawImage(currentImageObj,
                    drawX + jX + (offsetX * (w / cw)),
                    drawY + jY + (offsetY * (h / ch)),
                    drawW, drawH);
                ctx.restore();

                if (noiseIntensity > 0) {
                    var imgData = ctx.getImageData(0, 0, w, h);
                    var pixels = imgData.data;
                    for (let i = 0; i < pixels.length; i += 4) {
                        var noise = (Math.random() - 0.5) * noiseIntensity;
                        pixels[i] += noise;
                        pixels[i + 1] += noise;
                        pixels[i + 2] += noise;
                    }
                    ctx.putImageData(imgData, 0, 0);
                }

                // slider "Brilho" + pulso de luz quase imperceptivel
                // (textura viva extra pra IA de liveness do Veriff)
                var pulse = liveMoveToggle.checked ? Math.sin(t * 1.9) * 0.015 : 0;
                var alpha = (brightVal - 1) + pulse;
                if (alpha > 0.002) {
                    ctx.fillStyle = 'rgba(255,255,255,' + alpha.toFixed(3) + ')';
                    ctx.fillRect(0, 0, w, h);
                } else if (alpha < -0.002) {
                    ctx.fillStyle = 'rgba(0,0,0,' + (-alpha).toFixed(3) + ')';
                    ctx.fillRect(0, 0, w, h);
                }

                // se uma foto nova foi escolhida no meio do caminho, esse loop morre
                if (myGen !== streamGen) return;
                requestAnimationFrame(loop);
            })();

            updateTransform();

            let stream = null;
            try { stream = canvas.captureStream(30); } catch (e) {}
            if (!stream) {
                alert('Este navegador precisa de iOS 14.5+ pra gravar o canvas em video.');
                return;
            }

            // ligacao direta, sem rodeio de WebRTC.
            // o preview da camera do Veriff e OUTRO video sobreposto: liga o
            // stream em TODOS os videos da pagina, senao o Veriff mostra/captura
            // a camera real por cima (ou em vez) do nosso frame
            // v1.11: finge ser camera de verdade nas chamadas que o SDK do
            // Veriff faz no track (settings/capabilities/constraints). Um
            // track de canvas "nu" pode fazer o pipeline engolir um erro
            // silencioso e nunca terminar a captura.
            try {
                var trk0 = stream.getVideoTracks()[0];
                if (trk0) {
                    trk0.getSettings = function () {
                        return { width: w, height: h, frameRate: 30, aspectRatio: w / h, readyState: 'live' };
                    };
                    trk0.getCapabilities = function () {
                        return {
                            width: { min: 1, max: 4096 }, height: { min: 1, max: 4096 },
                            frameRate: { min: 1, max: 60 }, zoom: { min: 1, max: 4 }, torch: {}
                        };
                    };
                    trk0.applyConstraints = function () { return Promise.resolve(trk0.getSettings()); };
                }
            } catch (e) {}

            streamCanvas = canvas;
            liveStream = stream;
            hookVideo(videoEl);
            hookAllVideos();
        }

        btnSaveFrame.addEventListener('click', () => {
            if (!streamCanvas) return;
            try {
                streamCanvas.toBlob(b => {
                    if (!b) return;
                    let a = document.createElement('a');
                    a.href = URL.createObjectURL(b);
                    a.download = 'frame-veriff.png';
                    a.click();
                    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
                }, 'image/png');
            } catch (e) {}
        });

        // Câmera disfarçada (v1.13): com foto pronta, os pedidos de câmera do
        // SDK do Veriff recebem o stream da foto — é isso que faz o diálogo
        // "gostaria de usar a Câmera" aparecer toda hora. Sem foto, a câmera
        // real responde normal (preview de antes é igualzinho).
        try {
            var camMd = navigator.mediaDevices;
            if (camMd && camMd.getUserMedia) {
                var camOrig = camMd.getUserMedia.bind(camMd);
                camMd.getUserMedia = function (cons) {
                    var trk = liveStream ? liveStream.getVideoTracks()[0] : null;
                    var querAudio = !!(cons && cons.audio);
                    if (trk && trk.readyState !== 'ended' && !querAudio) {
                        return Promise.resolve(new MediaStream([trk]));
                    }
                    return camOrig(cons);
                };
            }
        } catch (e) {}

        btnPhoto.addEventListener('click', () => {
            var input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';
            input.onchange = async (e) => {
                let file = e.target.files[0];
                if (file) {
                    currentMediaUrl = URL.createObjectURL(file);
                    currentImageObj = await new Promise(resolve => {
                        let img = new Image();
                        img.src = currentMediaUrl;
                        img.onload = () => resolve(img);
                    });
                    startImageStream();
                    btnPhoto.innerText = ' Foto Pronta';
                    btnDelete.style.display = 'block';
                }
            };
            input.click();
        });

        btnDelete.addEventListener('click', () => {
            currentMediaUrl = null;
            currentImageObj = null;
            btnPhoto.innerText = ' Selecionar Foto';
            btnDelete.style.display = 'none';
        });

        zoomCtrl.slider.addEventListener('input', e => zoomLevel = parseFloat(e.target.value));
        noiseCtrl.slider.addEventListener('input', e => noiseIntensity = parseInt(e.target.value));
        balCtrl.slider.addEventListener('input', e => balStrength = parseFloat(e.target.value));
        brightCtrl.slider.addEventListener('input', e => brightVal = parseFloat(e.target.value));

        // o Veriff cria/remake videos da pagina (preview da camera etc.):
        // se um novo aparecer, liga o stream tambem nele
        var fpsCount = 0;
        setInterval(() => {
            if (liveStream) hookAllVideos();
            // videos que o Veriff pausar no meio do caminho voltam a rodar
            document.querySelectorAll('video').forEach(el => {
                if (el.paused) {
                    let p = el.play();
                    if (p && p.catch) p.catch(() => {});
                }
            });
            // linha de diagnostico: o que o Veriff ve de verdade agora
            var d = document.getElementById('anmscf-dbg');
            if (d) {
                var parts = [];
                document.querySelectorAll('video').forEach((v, i) => {
                    parts.push('v' + i + (v.paused ? ' P' : ' >') +
                        ' rs' + (v.readyState || 0) + ' ' +
                        (v.videoWidth || 0) + 'x' + (v.videoHeight || 0) +
                        ((v.__anmscfLinkedGen === streamGen) ? '*' : '?'));
                });
                var trk = liveStream ? liveStream.getVideoTracks()[0] : null;
                fpsCount = fpsFrames; fpsFrames = 0;
                d.innerText = (parts.length ? parts.join('  ') : 'sem video') +
                    ' | trk ' + (trk ? trk.readyState : '-') +
                    ' | fps ' + fpsCount +
                    (liveStream ? '' : ' | SEM STREAM');
            }
        }, 1000);
    }

    // ============ BOOT À PROVA DE TUDO ============
    function boot() {
        if (!document.body) { setTimeout(boot, 200); return; }

        // contingência: Veriff travou em "taking longer than expected"? Recarrega 1x.
        try {
            if (/taking longer than expected/i.test(document.body.innerText || '')) {
                var n = parseInt(sessionStorage.getItem('anmscf_reloads') || '0', 10);
                if (n < 1) {
                    sessionStorage.setItem('anmscf_reloads', String(n + 1));
                    location.reload();
                    return;
                }
            } else {
                sessionStorage.removeItem('anmscf_reloads');
            }
        } catch (e) {}

        if (document.getElementById('anmscf-root')) return;
        try { buildUI(); } catch (e) { /* silencioso */ }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    // reinjeta o painel se o site (SPA) derrubá-lo
    setInterval(boot, 2000);
})();
