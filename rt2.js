(function() {
  'use strict';

  if (window._DR_SISTEMA_IOS) {
    try {
      if (typeof window._drAbrirPainel === 'function') window._drAbrirPainel();
    } catch (e) {}
    return;
  }
  window._DR_SISTEMA_IOS = true;

  try {
    var forcePortrait = {
      angle: 0,
      type: 'portrait-primary',
      onchange: null,
      addEventListener: function() {},
      removeEventListener: function() {},
      dispatchEvent: function() { return true; }
    };

    if (navigator.screenOrientation) {
      Object.defineProperty(navigator, 'screenOrientation', {
        get: function() { return forcePortrait; },
        configurable: true
      });
    }

    if (window.screen && window.screen.orientation) {
      Object.defineProperty(window.screen, 'orientation', {
        get: function() { return forcePortrait; },
        configurable: true
      });
    }

    Object.defineProperties(window.screen, {
      width: { get: function() { return 480; }, configurable: true },
      height: { get: function() { return 854; }, configurable: true },
      availWidth: { get: function() { return 480; }, configurable: true },
      availHeight: { get: function() { return 854; }, configurable: true }
    });

    Object.defineProperty(window, 'orientation', {
      get: function() { return 0; },
      configurable: true
    });
  } catch (e) {}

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
    var loopRunning = false;

    var st = {
      z: 1.1,
      x: 0,
      y: 0,
      t: 0,
      pulseSpeed: 0.02,
      vibration: 0,
      exposure: 1,
      flash: 0,
      frame: 0,
      realistic: true
    };

    var ensureViewport = function() {
      try {
        var headOrRoot = document.head || document.documentElement;
        if (!headOrRoot) return;
        var vp = document.querySelector('meta[name="viewport"]');
        if (!vp) {
          vp = document.createElement('meta');
          vp.name = 'viewport';
          vp.content = 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no';
          headOrRoot.appendChild(vp);
        }
      } catch (e) {}
    };

    var updateVibDisplay = function() {
      var el = document.getElementById('vib-val');
      if (el) el.innerText = String(st.vibration);
    };

    var triggerCameraFlash = function(strength) {
      var lvl = typeof strength === 'number' ? strength : 0.82;
      st.flash = Math.max(st.flash, lvl);

      var oldFlash = document.getElementById('dr-camera-flash');
      if (oldFlash && oldFlash.parentNode) oldFlash.parentNode.removeChild(oldFlash);

      var container = document.body || document.documentElement;
      if (!container) return;

      var flash = document.createElement('div');
      flash.id = 'dr-camera-flash';
      flash.setAttribute(
        'style',
        'position:fixed!important;inset:0!important;z-index:2147483646!important;background:rgb(255,255,255)!important;opacity:' +
          Math.min(1, lvl) +
          '!important;pointer-events:none!important;transition:opacity 135ms ease-out!important;'
      );
      container.appendChild(flash);
      requestAnimationFrame(function() {
        flash.style.setProperty('opacity', '0', 'important');
      });
      setTimeout(function() {
        if (flash && flash.parentNode) flash.parentNode.removeChild(flash);
      }, 180);
    };

    var setupCaptureFlashListeners = function() {
      if (window._drCaptureFlashListeners) return;
      window._drCaptureFlashListeners = true;

      document.addEventListener('click', function(e) {
        var target = e.target && e.target.closest
          ? e.target.closest('button,[role="button"],input[type="button"],input[type="submit"]')
          : null;
        if (!target) return;

        var parts = [
          target.innerText,
          target.getAttribute('aria-label'),
          target.getAttribute('title'),
          target.getAttribute('data-testid'),
          target.getAttribute('name')
        ].filter(Boolean);

        var text = parts.join(' ').toLowerCase();
        if (/captur|foto|tirar|snapshot|take photo|camera shutter|shoot/.test(text)) {
          triggerCameraFlash(0.72);
        }
      }, true);
    };

    var applyRealisticCameraEffects = function() {
      if (!st.realistic) return;

      st.frame++;
      var lowLight = 0.5 + 0.5 * Math.sin(st.t * 0.37);
      var noiseAlpha = 0.006 + (lowLight * 0.012);
      var warmShift = Math.sin(st.t * 0.23) * 1.5;

      cx.globalCompositeOperation = 'source-over';
      cx.fillStyle = 'rgba(255,' + Math.max(245, Math.round(250 + warmShift)) + ',246,' + (0.008 + Math.abs(warmShift) * 0.001) + ')';
      cx.fillRect(0, 0, cv.width, cv.height);

      cx.fillStyle = 'rgba(255,255,255,' + noiseAlpha + ')';
      for (var i = 0; i < 34; i++) {
        var px = Math.random() * cv.width;
        var py = Math.random() * cv.height;
        var size = 1 + Math.random() * 2.5;
        cx.fillRect(px, py, size, size);
      }

      var vignette = cx.createRadialGradient(
        cv.width / 2, cv.height / 2, cv.height * 0.22,
        cv.width / 2, cv.height / 2, cv.height * 0.78
      );
      vignette.addColorStop(0, 'rgba(0,0,0,0)');
      vignette.addColorStop(0.72, 'rgba(0,0,0,0.025)');
      vignette.addColorStop(1, 'rgba(0,0,0,0.16)');
      cx.fillStyle = vignette;
      cx.fillRect(0, 0, cv.width, cv.height);

      if (st.flash > 0.001) {
        var flashGradient = cx.createRadialGradient(
          cv.width / 2, cv.height / 2, 0,
          cv.width / 2, cv.height / 2, cv.height * 0.72
        );
        flashGradient.addColorStop(0, 'rgba(255,255,255,' + (st.flash * 0.22) + ')');
        flashGradient.addColorStop(1, 'rgba(255,255,255,0)');
        cx.fillStyle = flashGradient;
        cx.fillRect(0, 0, cv.width, cv.height);
        st.flash *= 0.82;
      }
    };

    var loop = function() {
      if (loopRunning) return;
      loopRunning = true;

      var step = function() {
        try {
          cx.fillStyle = '#0c0a0f';
          cx.fillRect(0, 0, cv.width, cv.height);

          if (media) {
            st.t += st.pulseSpeed;

            var mw = isV ? v.videoWidth : media.width;
            var mh = isV ? v.videoHeight : media.height;

            if (mw > 0 && mh > 0) {
              var s = Math.max(cv.width / mw, cv.height / mh) * st.z;

              var humanTremorX = (Math.sin(st.t * 1.7) * 2.5) + (Math.cos(st.t * 3.1) * 1.2);
              var humanTremorY = (Math.cos(st.t * 1.2) * 3.0) + (Math.sin(st.t * 2.5) * 1.5);

              var shakeX = 0, shakeY = 0;
              if (st.vibration > 0) {
                shakeX = (Math.random() - 0.5) * st.vibration * 2;
                shakeY = (Math.random() - 0.5) * st.vibration * 2;
              }

              cx.save();
              cx.translate(cv.width, 0);
              cx.scale(-1, 1);
              var exposureWave = 1 + Math.sin(st.t * 0.43) * 0.012 + Math.sin(st.t * 0.11) * 0.006;
              st.exposure += (exposureWave - st.exposure) * 0.045;
              cx.filter = 'contrast(1.055) saturate(1.025) brightness(' + st.exposure.toFixed(4) + ')';

              var drawX = (cv.width - mw * s) / 2 + st.x + humanTremorX + shakeX;
              var drawY = (cv.height - mh * s) / 2 + st.y + humanTremorY + shakeY;

              cx.drawImage(media,
