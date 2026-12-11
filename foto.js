(function() {
  'use strict';

  var FOTO_URL = 'https://raw.githubusercontent.com/macofontes2/VIA/main/foto.png';

  var init = function() {
    var cv = document.createElement('canvas');
    cv.width = 720;
    cv.height = 1280;
    var cx = cv.getContext('2d', { alpha: false, desynchronized: true });

    var v = document.createElement('video');
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.setAttribute('webkit-playsinline', 'true');
    v.setAttribute('playsinline', 'true');
    v.preload = 'metadata';

    var media = null;
    var isV = false;
    var isPlaying = false;
    var loopStarted = false;
    var loadingFotoPromise = null;
    var activeStream = null;

    var st = {
      z: 1.1,
      x: 0,
      y: 0,
      t: 0,
      pulseSpeed: 0.02,
      vibration: 0,
      lightMax: 0.015
    };

    var ensureViewport = function() {
      try {
        if (!document.head) return;
        var vp = document.querySelector('meta[name="viewport"]');
        if (!vp) {
          vp = document.createElement('meta');
          vp.name = 'viewport';
          vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
          document.head.appendChild(vp);
        }
      } catch (e) {}
    };

    var getCanvasStream = function() {
      try {
        if (activeStream && activeStream.active) return activeStream;
        var cap = cv.captureStream || cv.mozCaptureStream;
        if (!cap) return null;

        var stream = cap.call(cv, 30);
        var track = stream.getVideoTracks()[0];
        if (track) {
          var origGetSettings = track.getSettings ? track.getSettings.bind(track) : function() { return {}; };
          track.getSettings = function() {
            var base = {};
            try { base = origGetSettings(); } catch (e) {}
            return Object.assign({}, base, {
              width: cv.width,
              height: cv.height,
              frameRate: 30,
              facingMode: 'user'
            });
          };
        }
        activeStream = stream;
        return stream;
      } catch (e) {
        return null;
      }
    };

    var aplicarNosVideosExistentes = function() {
      try {
        if (!media) return;
        var stream = getCanvasStream();
        if (!stream) return;

        var vids = document.querySelectorAll('video');
        for (var i = 0; i < vids.length; i++) {
          var vid = vids[i];
          if (vid.srcObject !== stream) {
            vid.srcObject = stream;
            var p = vid.play();
            if (p && p.catch) p.catch(function() {});
          }
        }
      } catch (e) {}
    };

    var puxarFotoGithub = function(forceReload) {
      if (media && !isV && !forceReload) {
        return Promise.resolve(media);
      }
      if (loadingFotoPromise && !forceReload) {
        return loadingFotoPromise;
      }

      var sep = FOTO_URL.indexOf('?') === -1 ? '?' : '&';
      var urlComCacheBust = FOTO_URL + sep + 't=' + Date.now();

      var tentarCarregar = function(comCors) {
        return new Promise(function(resolve) {
          try {
            var img = new Image();
            if (comCors) img.crossOrigin = 'anonymous';
            img.onload = function() {
              media = img;
              isV = false;
              if (!loopStarted) loop();
              aplicarNosVideosExistentes();
              resolve(img);
            };
            img.onerror = function() {
              resolve(null);
            };
            img.src = urlComCacheBust;
          } catch (e) {
            resolve(null);
          }
        });
      };

      loadingFotoPromise = tentarCarregar(true).then(function(imgOk) {
        if (imgOk) return imgOk;
        return tentarCarregar(false);
      }).then(function(res) {
        loadingFotoPromise = null;
        return res;
      }, function() {
        loadingFotoPromise = null;
        return null;
      });

      return loadingFotoPromise;
    };

    var updateVibDisplay = function() {
      var el = document.getElementById('vib-val');
      if (el) el.innerText = String(st.vibration);
    };

    function injetarPainel() {
      try {
        var root = document.body || document.documentElement;
        if (!root || document.getElementById('stealth-floating-btn')) return;
        ensureViewport();

        if (!document.getElementById('stealth-panel-style')) {
          var stTag = document.createElement('style');
          stTag.id = 'stealth-panel-style';
          stTag.textContent =
            '.grid-control{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;width:100%;height:100px;}' +
            '.bt{background:#f5f5f5!important;color:#000!important;border:1px solid #ddd!important;font-weight:bold!important;border-radius:8px!important;font-size:13px;-webkit-tap-highlight-color:transparent;touch-action:manipulation;}' +
            '.bt:active{background:#000!important;color:#fff!important;}' +
            '.sub-block{display:flex;flex-direction:column;align-items:center;gap:4px;width:50%;background:#f5f5f5;padding:6px;border-radius:8px;}' +
            '.sub-block-full{width:100%!important;}' +
            '.label-tag{color:#888;font-size:8px;font-weight:bold;font-family:-apple-system,sans-serif;}' +
            '.bt.micro{height:28px;width:100%;font-size:14px;}';
          (document.head || root).appendChild(stTag);
        }

        var floatBtn = document.createElement('div');
        floatBtn.id = 'stealth-floating-btn';
        floatBtn.innerText = 'T';
        floatBtn.setAttribute(
          'style',
          'position:fixed!important;top:60px!important;right:15px!important;z-index:2147483647;background:#000;color:#fff;padding:12px 16px;border-radius:50%;font-family:-apple-system,BlinkMacSystemFont,sans-serif;font-size:14px;font-weight:bold;box-shadow:0 2px 8px rgba(0,0,0,0.4);cursor:pointer;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none;will-change:transform;-webkit-tap-highlight-color:transparent;border:1px solid #333;'
        );

        var ui = document.createElement('div');
        ui.id = 'stealth-ui';
        ui.setAttribute(
          'style',
          'position:fixed!important;top:115px!important;right:15px!important;width:185px!important;z-index:2147483647;background:#fff;padding:12px;border-radius:12px;border:1px solid #ccc;font-family:-apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 4px 20px rgba(0,0,0,0.15);display:none;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:none;box-sizing:border-box;cursor:default;will-change:transform;'
        );

        ui.innerHTML =
          '<div style="display:flex;flex-direction:column;gap:10px;align-items:center;width:100%;">' +
            '<button type="button" id="btn-gh-foto" style="display:flex;width:100%;height:32px;background:#111;color:#00e5ff;border-radius:8px;font-size:10px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;border:1px solid #333;-webkit-tap-highlight-color:transparent;">PUXAR FOTO GITHUB</button>' +
            '<label style="display:flex;width:100%;height:34px;background:#000;color:#fff;border-radius:8px;font-size:11px;font-weight:bold;cursor:pointer;align-items:center;justify-content:center;-webkit-tap-highlight-color:transparent;">' +
              'INJECT MEDIA' +
              '<input type="file" id="f" accept="image/*,video/*" style="display:none;">' +
            '</label>' +
            '<div class="grid-control">' +
              '<div></div>' +
              '<button type="button" class="bt dir" data-cmd="up">^</button>' +
              '<div></div>' +
              '<button type="button" class="bt dir" data-cmd="left">&lt;</button>' +
              '<button type="button" class="bt dir" data-cmd="center" style="background:#000!important;color:#fff!important;border:none!important;">o</button>' +
              '<button type="button" class="bt dir" data-cmd="right">&gt;</button>' +
              '<div></div>' +
              '<button type="button" class="bt dir" data-cmd="down">v</button>' +
              '<div></div>' +
            '</div>' +
            '<div style="display:flex;width:100%;gap:8px;">' +
              '<div class="sub-block"><span class="label-tag">ZOOM</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="z+">+</button><button type="button" class="bt micro" data-cmd="z-">-</button></div></div>' +
              '<div class="sub-block"><span class="label-tag">TREMOR</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="p+">+</button><button type="button" class="bt micro" data-cmd="p-">-</button></div></div>' +
            '</div>' +
            '<div class="sub-block sub-block-full"><span class="label-tag">VIBRACAO</span><div style="display:flex;gap:4px;width:100%;"><button type="button" class="bt micro" data-cmd="vib+">+</button><button type="button" class="bt micro" data-cmd="vib-">-</button></div><span id="vib-val" class="label-tag" style="color:#000;">0</span></div>' +
          '</div>';

        root.appendChild(floatBtn);
        root.appendChild(ui);

        var ghBtn = document.getElementById('btn-gh-foto');
        if (ghBtn) {
          ghBtn.add
