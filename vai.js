(function () {
  'use strict';

  // ================= Estado Global =================
  let selectedImage = null;
  let imagePrePronta = false;
  let fotoAtiva = false;
  let animationId = null;
  let urlObserver = null;

  // ================= Botão Carregar =================
  const btnFoto = document.createElement('button');
  btnFoto.innerText = '🖼️ Carregar Foto';
  Object.assign(btnFoto.style, {
    position: 'fixed', top: '10px', right: '10px',
    zIndex: 100000, padding: '8px 12px', cursor: 'pointer',
    background: '#222', color: '#fff', border: 'none',
    borderRadius: '5px', fontSize: '13px'
  });
  document.body.appendChild(btnFoto);

  // ================= Carregar Foto =================
  btnFoto.addEventListener('click', () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';

    input.onchange = (event) => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;

      const url = URL.createObjectURL(file);
      const img = new Image();

      img.onload = () => {
        if (selectedImage && selectedImage.src) {
          URL.revokeObjectURL(selectedImage.src);
        }

        selectedImage = img;
        imagePrePronta = true;
        btnFoto.innerText = '✅ Foto pronta';

        console.log(
          'MAGO: foto pronta —',
          img.naturalWidth,
          'x',
          img.naturalHeight
        );
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        alert('Não foi possível carregar essa imagem.');
      };

      img.src = url;
    };

    input.click();
  });

  // ================= Desenhar Foto no Canvas =================
  function desenharFotoNoCanvas(ctx, canvas) {
    if (!selectedImage || !imagePrePronta) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Micro movimento discreto para evitar uma imagem completamente estática.
    // O efeito é intencionalmente pequeno: leve balanço, respiração e zoom.
    const tempo = performance.now() / 1000;
    const balancoX = Math.sin(tempo * 0.75) * canvas.width * 0.0025;
    const balancoY = Math.sin(tempo * 0.55 + 1.2) * canvas.height * 0.002;
    const respiracao = Math.sin(tempo * 1.1) * 0.0025;
    const rotacao = Math.sin(tempo * 0.65) * 0.0018;

    // Preenche a área mantendo a proporção da foto, como um corte central.
    const escala = Math.max(
      canvas.width / selectedImage.naturalWidth,
      canvas.height / selectedImage.naturalHeight
    ) * (1 + respiracao);

    const largura = selectedImage.naturalWidth * escala;
    const altura = selectedImage.naturalHeight * escala;

    ctx.save();
    ctx.translate(canvas.width / 2 + balancoX, canvas.height / 2 + balancoY);
    ctx.rotate(rotacao);
    ctx.drawImage(selectedImage, -largura / 2, -altura / 2, largura, altura);
    ctx.restore();
  }

  // ================= Injetar Foto no Stream =================
  function injetarFoto(videoElement) {
    if (!selectedImage || !imagePrePronta || fotoAtiva) return;
    fotoAtiva = true;

    const canvas = document.createElement('canvas');
    canvas.width = videoElement.videoWidth || 1280;
    canvas.height = videoElement.videoHeight || 720;

    const ctx = canvas.getContext('2d');
    const streamOriginal = videoElement.srcObject;

    // Desenha a foto continuamente para manter o stream ativo.
    function drawLoop() {
      if (!fotoAtiva) return;
      desenharFotoNoCanvas(ctx, canvas);
      animationId = requestAnimationFrame(drawLoop);
    }

    const canvasStream = canvas.captureStream(30);
    videoElement.srcObject = canvasStream;
    videoElement.play().catch(() => {});

    drawLoop();

    console.log('MAGO: foto injetada na câmera — aguardando captura');

    const urlInicial = location.href;
    urlObserver = setInterval(() => {
      if (location.href !== urlInicial) {
        clearInterval(urlObserver);
        cancelarInjecao(videoElement, streamOriginal);
        console.log('MAGO: URL mudou — captura concluída');
      }
    }, 100);

    // Restaura a câmera caso a página não mude de URL.
    setTimeout(() => {
      if (fotoAtiva) {
        clearInterval(urlObserver);
        cancelarInjecao(videoElement, streamOriginal);
        console.log('MAGO: timeout — câmera restaurada');
      }
    }, 15000);
  }

  function cancelarInjecao(videoElement, streamOriginal) {
    cancelAnimationFrame(animationId);
    videoElement.srcObject = streamOriginal;
    videoElement.play().catch(() => {});
    fotoAtiva = false;
  }

  // ================= Interceptar Botão de Captura =================
  function interceptarBotaoCaptura() {
    function handler(event) {
      if (!selectedImage || !imagePrePronta || fotoAtiva) return;

      event.stopImmediatePropagation();
      event.preventDefault();

      const btn = event.currentTarget;
      const videoElement =
        document.querySelector('.vvjbgdq video#main-video') ||
        document.querySelector('video[autoplay]') ||
        document.querySelector('video');

      if (!videoElement) {
        console.warn('MAGO: vídeo da câmera não encontrado.');
        return;
      }

      injetarFoto(videoElement);

      // Permite que o site execute a captura normalmente, agora usando a foto.
      btn.removeEventListener('click', handler, true);
      setTimeout(() => {
        btn.click();
        setTimeout(() => {
          btn.addEventListener('click', handler, true);
        }, 200);
      }, 150);
    }

    function tryAttach() {
      const btn = document.querySelector('[data-testid="take-photo"]');

      if (btn && !btn.dataset.magoIntercepted) {
        btn.dataset.magoIntercepted = 'true';
        btn.addEventListener('click', handler, true);
        console.log('MAGO: botão de captura interceptado');
      }
    }

    tryAttach();

    const observer = new MutationObserver(tryAttach);
    observer.observe(document.body, { childList: true, subtree: true });
  }

  interceptarBotaoCaptura();
})();
