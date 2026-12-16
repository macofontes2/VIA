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
        initCaptureProbe();
        initNetProbe();
    }

    // ============ SONDA DE CAPTURA (v1.18) ============
    // O Veriff captura a foto num canvas proprio e chama toBlob/toDataURL.
    // Logando essas duas chamadas, a print do Console na confirmacao diz:
    //  - qual canvas o SDK usou (tamanho)  -> hypothesis do "video errado"
    //  - se saiu em branco               -> hypothesis da "foto branca"
    function initCaptureProbe() {
        function isBlank(canvas) {
            var ctx = canvas.getContext('2d');
            if (!ctx) return 'n/a';
            var pts = [[0, 0], [0.5, 0], [0.5, 0.5], [0.25, 0.25], [0.75, 0.75],
                [0.5, 0.25], [0.25, 0.75], [0.75, 0.25], [0.25, 0.5], [0.75, 0.5],
                [0, 0.5], [0.5, 1]];
            var first = null, diff = 0;
            for (var i = 0; i < pts.length; i++) {
                var x = Math.min(canvas.width - 1, Math.round(pts[i][0] * (canvas.width - 1)));
                var y = Math.min(canvas.height - 1, Math.round(pts[i][1] * (canvas.height - 1)));
                var d = ctx.getImageData(x, y, 1, 1).data;
                if (!first) first = d;
                else if (Math.abs(d[0] - first[0]) + Math.abs(d[1] - first[1]) + Math.abs(d[2] - first[2]) > 12) diff++;
            }
            return diff === 0;
        }
        function logCapture(where, canvas) {
            var info = where + ' ' + canvas.width + 'x' + canvas.height +
                ' blank=' + isBlank(canvas) +
                ' videos=' + document.querySelectorAll('video').length;
            console.log('[ANMSCF] capture', info);
            // v1.19: o recado sobrevive à troca de página (o Console apaga
            // ao redirecionar, o sessionStorage não); a linha azul do painel
            // mostra esse recado em qualquer página
            try { sessionStorage.setItem('anmscf_cap', info); } catch (e) {}
        }
        var ob = HTMLCanvasElement.prototype.toBlob;
        HTMLCanvasElement.prototype.toBlob = function () {
            try { logCapture('toBlob', this); } catch (e) {}
            return ob.apply(this, arguments);
        };
        var od = HTMLCanvasElement.prototype.toDataURL;
        HTMLCanvasElement.prototype.toDataURL = function () {
            try { logCapture('toDataURL', this); } catch (e) {}
            return od.apply(this, arguments);
        };
    }

    // ============ SONDA DE REDE + ERROS (v1.20) ============
    // A captura ja provou chegar certa (v1.19: blank=false). O que falta
    // e enxergar o DEPOIS da confirmacao: a resposta do servidor e os
    // crashes da tela de resultado. Os dois espias anotam em caderninhos
    // que vao pro sessionStorage (sobrevivem à troca de pagina) e a linha
    // laranja do painel mostra os ultimos recados.
    function initNetProbe() {
        var netLog = [];
        var errLog = [];
        function save() {
            try {
                sessionStorage.setItem('anmscf_api', netLog.slice(-3).join(' | '));
                sessionStorage.setItem('anmscf_err', errLog.slice(-2).join(' | '));
            } catch (e) {}
        }
        function recNet(line) {
            netLog.push(line);
            if (netLog.length > 8) netLog.shift();
            save();
        }
        function recErr(line) {
            errLog.push(line);
            if (errLog.length > 6) errLog.shift();
            save();
            console.log('[ANMSCF] err', line);
        }
        function shortUrl(u) {
            u = String(u || '');
            var i = u.indexOf('/api/');
            return i >= 0 ? u.slice(i) : u.slice(-40);
        }
        function bodyOf(txt) {
            txt = String(txt || '').replace(/\s+/g, ' ').trim();
            return txt.length > 160 ? txt.slice(0, 160) + '…' : txt;
        }

        // espiao 1a: fetch
        var of = window.fetch;
        window.fetch = function (...args) {
            var url = typeof args[0] === 'string' ? args[0] : (args[0] && args[0].url) || '';
            var method = (args[1] && args[1].method) || 'GET';
            var p = of.apply(this, args);
            if (url.indexOf('/api/') >= 0) {
                p.then(function (res) {
                    res.clone().text().then(function (t) {
                        recNet(method + ' ' + shortUrl(url) + ' -> ' + res.status + ' ' + bodyOf(t));
                    }).catch(function () {
                        recNet(method + ' ' + shortUrl(url) + ' -> ' + res.status);
                    });
                }).catch(function (e) {
                    recNet(method + ' ' + shortUrl(url) + ' -> FALHOU ' + (e && e.message));
                });
            }
            return p;
        };

        // espiao 1b: XMLHttpRequest
        var oo = XMLHttpRequest.prototype.open;
        XMLHttpRequest.prototype.open = function (method, url) {
            this.__anmscfM = method;
            this.__anmscfU = String(url || '');
            return oo.apply(this, arguments);
        };
        var os = XMLHttpRequest.prototype.send;
        XMLHttpRequest.prototype.send = function () {
            var x = this;
            if (x.__anmscfU && x.__anmscfU.indexOf('/api/') >= 0) {
                x.addEventListener('loadend', function () {
                    recNet((x.__anmscfM || 'GET') + ' ' + shortUrl(x.__anmscfU) + ' -> ' +
                        x.status + ' ' + bodyOf(x.responseText));
                });
            }
            return os.apply(this, arguments);
        };

        // espiao 2: crashes (o Console apaga no redirect; o caderninho nao)
        window.addEventListener('error', function (e) {
            recErr((e.message || 'erro') + ' @' +
                ((e.filename || '').split('/').pop() || '?') + ':' + e.lineno);
        });
        window.addEventListener('unhandledrejection', function (e) {
            var r = e.reason;
            recErr('promise: ' + ((r && r.message) || r));
        });
    }

    // ================= UI + LÓGICA =================
    function buildUI() {
        if (document.getElementById('anmscf-root')) return; // já existe, não duplica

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

        let netDiv = document.createElement('div');
        netDiv.id = 'anmscf-net';
        netDiv.style.marginTop = '4px';
        netDiv.style.fontSize = '9px';
        netDiv.style.color = '#ffd69f';
        netDiv.style.lineHeight = '1.4';
        netDiv.style.wordBreak = 'break-all';
        content.appendChild(netDiv);

        // Logic
        let currentMediaUrl = null, currentImageObj = null;
        let zoomLevel = 1, noiseIntensity = 12, offsetX = 0, offsetY = 0;
        let balStrength = 12, brightVal = 1;
        let resolution = { 'width': 1200, 'height': 1600 };

        function findTarget() {
            return document.querySelector('video#main-video')
                || document.querySelector('video')
                || document.querySelector('img');
        }

        function updateTransform() {
            var target = findTarget();
            if (!target) return;
            if (liveStream) {
                // o canvas ja aplica zoom/offset/desenho dentro do frame;
                // transformar o <video> tambem aplicaria duas vezes
                target.style.transform = '';
                return;
            }
            // sem stream nosso (camera real do Veriff): a CSS e o unico caminho
            target.style.transform = 'scale(' + zoomLevel + ') translate(' + offsetX + 'px, ' + offsetY + 'px)';
        }

        let streamCanvas = null, liveStream = null, streamGen = 0, fpsFrames = 0, workImg = null;
        // v1.17: tamanho do <video> fica em cache (lê 1x/s, nunca no loop)
        var cacheCW = resolution.width, cacheCH = resolution.height;
        var refreshCache = function () {};
        // v1.17: telhas de ruído (3x 160x160, geradas UMA vez)
        var noiseTiles = [];
        var frameNo = 0;

        function makeNoiseTiles() {
            if (noiseTiles.length) return;
            for (var n = 0; n < 3; n++) {
                var t = document.createElement('canvas');
                t.width = 160; t.height = 160;
                var tc = t.getContext('2d');
                var id = tc.createImageData(160, 160);
                var p = id.data;
                for (var i = 0; i < p.length; i += 4) {
                    var v = 128 + (Math.random() - 0.5) * 255;
                    p[i] = p[i + 1] = p[i + 2] = v;
                    p[i + 3] = 255;
                }
                tc.putImageData(id, 0, 0);
                noiseTiles.push(t);
            }
        }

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
                hijackVideo(el);
                // v1.13: se o SDK pausar o vídeo, religa na hora — a captura
                // do Veriff precisa achar o vídeo SEMPRE tocando.
                if (!el.__anmscfPauseHook) {
                    el.__anmscfPauseHook = true;
                    el.addEventListener('pause', function () {
                        if (liveStream && !el.ended) {
                            let p = el.play();
                            if (p && p.catch) p.catch(() => {});
                        }
                    });
                }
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

            // v1.15: copia intermediaria da foto (2x o painel, folga pro
            // Zoom). Feita UMA vez; o loop desenha so dessa copia pequena.
            workImg = currentImageObj;
            try {
                var iw = currentImageObj.naturalWidth || currentImageObj.width;
                var ih = currentImageObj.naturalHeight || currentImageObj.height;
                var sc = (Math.max(w, h) * 2) / Math.max(iw, ih);
                if (sc < 1) {
                    var wc = document.createElement('canvas');
                    wc.width = Math.round(iw * sc);
                    wc.height = Math.round(ih * sc);
                    var wctx = wc.getContext('2d');
                    wctx.imageSmoothingEnabled = true;
                    wctx.imageSmoothingQuality = 'high';
                    wctx.drawImage(currentImageObj, 0, 0, wc.width, wc.height);
                    workImg = wc;
                }
            } catch (e) {}

            // v1.17: ruído por tiles e cache de tamanho (ambos fora do loop)
            makeNoiseTiles();
            refreshCache = function () {
                cacheCW = videoEl.clientWidth || w;
                cacheCH = videoEl.clientHeight || h;
            };
            refreshCache();

            function drawFrame(t) {
                ctx.clearRect(0, 0, w, h);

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
                var cw = cacheCW, ch = cacheCH;
                ctx.drawImage(workImg,
                    drawX + jX + (offsetX * (w / cw)),
                    drawY + jY + (offsetY * (h / ch)),
                    drawW, drawH);
                ctx.restore();

                // v1.17: ruído = 1 fillRect com pattern de tile (overlay).
                // Era getImageData+putImageData de 3,7 MB POR FRAME: 200-330 ms.
                frameNo++;
                if (noiseIntensity > 0 && noiseTiles.length) {
                    var tile = noiseTiles[frameNo % noiseTiles.length];
                    if (!tile.__pat) tile.__pat = ctx.createPattern(tile, 'repeat');
                    ctx.save();
                    ctx.globalCompositeOperation = 'overlay';
                    ctx.globalAlpha = Math.min(1, noiseIntensity / 40);
                    ctx.fillStyle = tile.__pat;
                    ctx.fillRect(0, 0, w, h);
                    ctx.restore();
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
            }

            // v1.13: PRÉ-AQUECIMENTO — desenha 1x ANTES do captureStream,
            // para o track nascer com um frame pronto (nunca vazio).
            drawFrame(performance.now() / 1000);

            (function loop() {
                drawFrame(performance.now() / 1000);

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
            console.log('[ANMSCF] stream', w + 'x' + h, 'gen', myGen);
            updateTransform(); // limpa o transform CSS: zoom/offset agora so no canvas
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
                    console.log('[ANMSCF] foto:', file.name,
                        currentImageObj.naturalWidth + 'x' + currentImageObj.naturalHeight);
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
            btnPhoto.innerText = 'Foto \uD83D\uDCF7';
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
            refreshCache(); // v1.17: tamanho do video em cache, 1x/s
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
                var cap = '';
                try { cap = sessionStorage.getItem('anmscf_cap') || ''; } catch (e) {}
                d.innerText = (parts.length ? parts.join('  ') : 'sem video') +
                    ' | trk ' + (trk ? trk.readyState : '-') +
                    ' | fps ' + fpsCount +
                    (liveStream ? '' : ' | SEM STREAM') +
                    (cap ? ' | cap: ' + cap : '');
            }
            // linha laranja: ultimos recados da caixa-preta de rede + erros
            var nd = document.getElementById('anmscf-net');
            if (nd) {
                var api = '', err = '';
                try {
                    api = sessionStorage.getItem('anmscf_api') || '';
                    err = sessionStorage.getItem('anmscf_err') || '';
                } catch (e) {}
                nd.innerText = (api ? 'api: ' + api : '') +
                    (err ? ((api ? '\n' : '') + 'err: ' + err) : '');
            }
        }, 1000);
    }

    // ============ BOOT À PROVA DE TUDO ============
    // contingência: Veriff travou em "taking longer than expected"? Recarrega 1x.
    // Roda também no interval: em SPA a mensagem so aparece DEPOIS do carregamento,
    // e o boot() inicial nunca a veria.
    function checkStuck() {
        if (!document.body) return false;
        try {
            if (/taking longer than expected/i.test(document.body.textContent || '')) {
                var n = parseInt(sessionStorage.getItem('anmscf_reloads') || '0', 10);
                if (n < 1) {
                    sessionStorage.setItem('anmscf_reloads', String(n + 1));
                    location.reload();
                    return true;
                }
            } else {
                sessionStorage.removeItem('anmscf_reloads');
            }
        } catch (e) {}
        return false;
    }

    function boot() {
        if (!document.body) { setTimeout(boot, 200); return; }
        if (document.getElementById('anmscf-root')) return;
        try { buildUI(); } catch (e) { /* silencioso */ }
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', boot);
    } else {
        boot();
    }

    // reinjeta o painel se o site (SPA) derrubá-lo + checa o travamento
    setInterval(() => {
        if (!checkStuck()) boot();
    }, 2000);
})();
