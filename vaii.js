(function() {
    'use strict';

    // Your code here...
})();// ================= Estado Global =================
let selectedVideo  = null;
let videoPrePronto = false;
let videoAtivo     = false;
let animationId    = null;
let urlObserver    = null;
let timerInterval  = null;

// ================= Botão Carregar =================
const btnVideo = document.createElement('button');
btnVideo.innerText = '🎬 Carregar Vídeo';
Object.assign(btnVideo.style, {
  position: 'fixed', top: '10px', right: '10px',
  zIndex: 100000, padding: '8px 12px', cursor: 'pointer',
  background: '#222', color: '#fff', border: 'none',
  borderRadius: '5px', fontSize: '13px'
});
document.body.appendChild(btnVideo);

// ================= Display de Tempo =================
const displayTempo = document.createElement('div');
Object.assign(displayTempo.style, {
  position: 'fixed', top: '50px', right: '10px',
  zIndex: 100000, padding: '6px 10px',
  background: 'rgba(0,0,0,0.75)', color: '#00ff00',
  borderRadius: '5px', fontSize: '13px',
  fontFamily: 'monospace', display: 'none'
});
document.body.appendChild(displayTempo);

// ================= Formatar Tempo =================
function formatarTempo(segundos) {
  const m = Math.floor(segundos / 60).toString().padStart(2, '0');
  const s = Math.floor(segundos % 60).toString().padStart(2, '0');
  const ms = Math.floor((segundos % 1) * 100).toString().padStart(2, '0');
  return `${m}:${s}.${ms}`;
}

// ================= Iniciar Display de Tempo =================
function iniciarDisplay() {
  displayTempo.style.display = 'block';
  timerInterval = setInterval(() => {
    if (!selectedVideo) return;
    const atual = selectedVideo.currentTime;
    const total = selectedVideo.duration;
    displayTempo.innerText = `⏱ ${formatarTempo(atual)} / ${formatarTempo(total)}`;
  }, 50);
}

// ================= Carregar e Pré-rodar Vídeo =================
btnVideo.addEventListener('click', () => {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'video/*';
  input.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const url = URL.createObjectURL(file);
    const vid = document.createElement('video');
    vid.src = url;
    vid.loop = true;
    vid.muted = true;
    vid.playsInline = true;

    vid.oncanplay = async () => {
      await vid.play();
      await new Promise(resolve => {
        let frames = 0;
        function waitFrames() {
          frames++;
          if (frames >= 3) resolve();
          else requestAnimationFrame(waitFrames);
        }
        requestAnimationFrame(waitFrames);
      });
      selectedVideo  = vid;
      videoPrePronto = true;
      btnVideo.innerText = '✅ Vídeo pronto';
      iniciarDisplay();
      console.log('MAGO: vídeo pronto —', vid.videoWidth, 'x', vid.videoHeight, '— duração:', vid.duration.toFixed(2), 's');
    };
  };
  input.click();
});

// ================= Injetar Vídeo no Stream =================
function injetarVideo(videoElement) {
  if (!selectedVideo || !videoPrePronto || videoAtivo) return;
  videoAtivo = true;

  const canvas = document.createElement('canvas');
  canvas.width  = videoElement.videoWidth  || 1280;
  canvas.height = videoElement.videoHeight || 720;
  const ctx = canvas.getContext('2d');

  const streamOriginal = videoElement.srcObject;

  function drawLoop() {
    if (!videoAtivo) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const scale = Math.max(
      canvas.width  / selectedVideo.videoWidth,
      canvas.height / selectedVideo.videoHeight
    );
    const w = selectedVideo.videoWidth  * scale;
    const h = selectedVideo.videoHeight * scale;
    const x = (canvas.width  - w) / 2;
    const y = (canvas.height - h) / 2;
    ctx.drawImage(selectedVideo, x, y, w, h);

    animationId = requestAnimationFrame(drawLoop);
  }

  const canvasStream = canvas.captureStream(30);
  videoElement.srcObject = canvasStream;
  videoElement.play();

  drawLoop();

  console.log('MAGO: vídeo injetado — aguardando mudança de URL');

  const urlAtual = location.href;
  urlObserver = setInterval(() => {
    if (location.href !== urlAtual) {
      clearInterval(urlObserver);
      cancelAnimationFrame(animationId);
      videoAtivo = false;
      console.log('MAGO: URL mudou — captura concluída');
    }
  }, 100);

  setTimeout(() => {
    if (videoAtivo) {
      clearInterval(urlObserver);
      cancelAnimationFrame(animationId);
      videoElement.srcObject = streamOriginal;
      videoElement.play().catch(() => {});
      videoAtivo = false;
      console.log('MAGO: timeout — câmera restaurada');
    }
  }, 15000);
}

// ================= Interceptar Botão de Captura =================
function interceptarBotaoCaptura() {
  function handler(e) {
    if (!selectedVideo || !videoPrePronto || videoAtivo) return;

    e.stopImmediatePropagation();
    e.preventDefault();

    const btn = e.currentTarget;
    const videoElement =
      document.querySelector('.vvjbgdq video#main-video') ||
      document.querySelector('video[autoplay]')           ||
      document.querySelector('video');

    if (!videoElement) return;

    injetarVideo(videoElement);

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
      console.log('MAGO: botão interceptado');
    }
  }

  tryAttach();
  const observer = new MutationObserver(() => tryAttach());
  observer.observe(document.body, { childList: true, subtree: true });
}

interceptarBotaoCaptura();
