(function() {
  const popup = document.createElement('div');
  popup.id = "customPopup";
  popup.style.position = "fixed";
  popup.style.top = "50%";
  popup.style.left = "50%";
  popup.style.transform = "translate(-50%, -50%)";
  popup.style.background = "#fff";
  popup.style.padding = "20px";
  popup.style.border = "1px solid #ccc";
  popup.style.borderRadius = "8px";
  popup.style.boxShadow = "0 0 10px rgba(0,0,0,0.5)";
  popup.style.zIndex = "9999";
  popup.style.textAlign = "center";

  const line1 = document.createElement('p');
  line1.innerText = "Desenvolvido por Bahia";
  line1.style.margin = "0 0 10px 0";
  
  const line2 = document.createElement('p');
  line2.innerText = "Modificado por @Bahiacontass";
  line2.style.margin = "0 0 20px 0";
  
  const closeBtn = document.createElement('button');
  closeBtn.innerText = "Fechar";
  closeBtn.style.cursor = "pointer";
  closeBtn.addEventListener('click', () => {
    popup.remove();
  });
  
  popup.appendChild(line1);
  popup.appendChild(line2);
  popup.appendChild(closeBtn);
  
  document.body.appendChild(popup);
})();

// ================= Botões de Seleção e Exclusão de Vídeo =================
const button = document.createElement('button');
button.innerText = 'Selecionar Vídeo';
button.style.position = 'fixed';
button.style.top = '10px';
button.style.right = '10px';
button.style.zIndex = 1000;
document.body.appendChild(button);

const deleteButton = document.createElement('button');
deleteButton.innerText = 'Excluir Vídeo';
deleteButton.style.position = 'fixed';
deleteButton.style.top = '50px';
deleteButton.style.right = '10px';
deleteButton.style.zIndex = 1000;
deleteButton.style.display = 'none'; // Inicialmente escondido
document.body.appendChild(deleteButton);

// Variáveis para armazenar a URL e o vídeo selecionado
let selectedVideoURL = null;
let selectedVideo = null;

// ================= Função para Selecionar o Vídeo =================
function selectVideo() {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'video/*';
    input.onchange = (event) => {
      const file = event.target.files[0];
      if (file) {
        const videoURL = URL.createObjectURL(file);
        resolve(videoURL);
      }
    };
    input.click();
  });
}

// ================= Função para Carregar o Vídeo Selecionado =================
function loadSelectedVideo(videoURL) {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.src = videoURL;
    video.loop = true;
    video.muted = true;
    // O evento onloadeddata garante que o vídeo esteja pronto para reprodução
    video.onloadeddata = () => resolve(video);
  });
}

// ================= Observador de Blobs =================
function startObservingBlobs() {
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach((node) => {
        if (node.tagName === 'VIDEO' &&
            node.src.startsWith('blob:') &&
            selectedVideoURL) {
          if (node.src !== selectedVideoURL) {
            node.src = selectedVideoURL;
          }
        }
      });
      if (mutation.type === 'attributes' && mutation.attributeName === 'src') {
        const target = mutation.target;
        if (target.tagName === 'VIDEO' &&
            target.src.startsWith('blob:') &&
            selectedVideoURL) {
          if (target.src !== selectedVideoURL) {
            target.src = selectedVideoURL;
          }
        }
      }
    });
  });
  observer.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['src']
  });
}

// ================= Função Principal para Substituir o Fluxo de Vídeo =================
async function replaceVideoWithSelected() {
  // Selecione o elemento de vídeo alvo na página
  // Ajuste o seletor conforme necessário (no exemplo, é '.vvjbgdq video#main-video')
  const videoElement = document.querySelector('.vvjbgdq video#main-video');
  if (!videoElement || !selectedVideo) {
    console.error("Elemento de vídeo alvo não encontrado ou vídeo não carregado.");
    return;
  }

  // Cria o canvas com as dimensões do vídeo selecionado
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  canvas.width = selectedVideo.videoWidth;
  canvas.height = selectedVideo.videoHeight;

  // ================= Container de Controles Draggable =================
  const controlContainer = document.createElement('div');
  controlContainer.id = 'controlContainer';
  controlContainer.style.position = 'absolute';
  controlContainer.style.left = '50px';
  controlContainer.style.top = '50px';
  controlContainer.style.zIndex = 1000;
  controlContainer.style.width = '150px';
  controlContainer.style.background = 'rgba(255,255,255,0.9)';
  controlContainer.style.border = '1px solid #aaa';
  controlContainer.style.borderRadius = '8px';
  // Espaço extra no topo para o drag handle
  controlContainer.style.padding = '30px 10px 10px 10px';
  controlContainer.style.boxShadow = '0 2px 10px rgba(0,0,0,0.3)';
  document.body.appendChild(controlContainer);

  // Drag handle para mover o container
  const dragHandle = document.createElement('div');
  dragHandle.style.width = '100%';
  dragHandle.style.height = '20px';
  dragHandle.style.background = '#ccc';
  dragHandle.style.cursor = 'move';
  dragHandle.style.position = 'absolute';
  dragHandle.style.top = '0';
  dragHandle.style.left = '0';
  dragHandle.style.borderBottom = '1px solid #aaa';
  controlContainer.appendChild(dragHandle);

  let isDraggingContainer = false;
  let containerOffsetX = 0;
  let containerOffsetY = 0;
  dragHandle.addEventListener('mousedown', (e) => {
    isDraggingContainer = true;
    containerOffsetX = e.clientX - controlContainer.offsetLeft;
    containerOffsetY = e.clientY - controlContainer.offsetTop;
  });
  window.addEventListener('mousemove', (e) => {
    if (isDraggingContainer) {
      controlContainer.style.left = (e.clientX - containerOffsetX) + 'px';
      controlContainer.style.top = (e.clientY - containerOffsetY) + 'px';
    }
  });
  window.addEventListener('mouseup', () => {
    isDraggingContainer = false;
  });

  // ================= Joystick para Controlar o Recorte =================
  const joystickContainer = document.createElement('div');
  joystickContainer.id = 'joystickContainer';
  joystickContainer.style.position = 'relative';
  joystickContainer.style.width = '120px';
  joystickContainer.style.height = '120px';
  joystickContainer.style.border = '2px solid #000';
  joystickContainer.style.borderRadius = '50%';
  joystickContainer.style.background = '#eee';
  joystickContainer.style.touchAction = 'none';
  joystickContainer.style.margin = '10px auto';
  controlContainer.appendChild(joystickContainer);

  const joystickKnob = document.createElement('div');
  joystickKnob.id = 'joystickKnob';
  joystickKnob.style.position = 'absolute';
  joystickKnob.style.width = '40px';
  joystickKnob.style.height = '40px';
  joystickKnob.style.background = '#666';
  joystickKnob.style.borderRadius = '50%';
  joystickKnob.style.left = 'calc(50% - 20px)';
  joystickKnob.style.top = 'calc(50% - 20px)';
  joystickKnob.style.touchAction = 'none';
  joystickContainer.appendChild(joystickKnob);

  // Variáveis para controlar o joystick (valores normalizados de -1 a 1)
  let joystickX = 0;
  let joystickY = 0;
  let draggingJoystick = false;
  const maxRadius = (joystickContainer.offsetWidth - joystickKnob.offsetWidth) / 2;

  function updateJoystick(clientX, clientY) {
    const rect = joystickContainer.getBoundingClientRect();
    const centerX = rect.left + rect.width / 2;
    const centerY = rect.top + rect.height / 2;
    let deltaX = clientX - centerX;
    let deltaY = clientY - centerY;
    const distance = Math.sqrt(deltaX * deltaX + deltaY * deltaY);
    if (distance > maxRadius) {
      const angle = Math.atan2(deltaY, deltaX);
      deltaX = Math.cos(angle) * maxRadius;
      deltaY = Math.sin(angle) * maxRadius;
    }
    joystickX = deltaX / maxRadius;
    joystickY = deltaY / maxRadius;
    joystickKnob.style.left = `calc(50% - 20px + ${deltaX}px)`;
    joystickKnob.style.top = `calc(50% - 20px + ${deltaY}px)`;
  }

  joystickContainer.addEventListener('mousedown', (e) => {
    draggingJoystick = true;
    updateJoystick(e.clientX, e.clientY);
    e.stopPropagation();
  });
  window.addEventListener('mousemove', (e) => {
    if (draggingJoystick) {
      updateJoystick(e.clientX, e.clientY);
    }
  });
  window.addEventListener('mouseup', () => {
    draggingJoystick = false;
  });
  joystickContainer.addEventListener('touchstart', (e) => {
    draggingJoystick = true;
    const touch = e.touches[0];
    updateJoystick(touch.clientX, touch.clientY);
    e.stopPropagation();
  });
  window.addEventListener('touchmove', (e) => {
    if (draggingJoystick) {
      const touch = e.touches[0];
      updateJoystick(touch.clientX, touch.clientY);
    }
  });
  window.addEventListener('touchend', () => {
    draggingJoystick = false;
  });
  window.addEventListener('touchcancel', () => {
    draggingJoystick = false;
  });

  // ================= Controle de Zoom =================
  const zoomLabel = document.createElement('label');
  zoomLabel.innerText = 'Zoom: ';
  const zoomSlider = document.createElement('input');
  zoomSlider.type = 'range';
  zoomSlider.min = 1;
  zoomSlider.max = 3;
  zoomSlider.step = 0.1;
  zoomSlider.value = 1;
  zoomLabel.appendChild(zoomSlider);
  zoomLabel.style.display = 'block';
  zoomLabel.style.textAlign = 'center';
  controlContainer.appendChild(zoomLabel);

  // Captura o stream do canvas (30 fps)
  const stream = canvas.captureStream(30);

  // Inicia a reprodução do vídeo (já com loop e muted)
  await selectedVideo.play();

  // ================= Loop de Desenho no Canvas =================
  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const zoomFactor = parseFloat(zoomSlider.value);
    const srcWidth = selectedVideo.videoWidth / zoomFactor;
    const srcHeight = selectedVideo.videoHeight / zoomFactor;
    const maxOffsetX = (selectedVideo.videoWidth - srcWidth) / 2;
    const maxOffsetY = (selectedVideo.videoHeight - srcHeight) / 2;
    const srcX = (selectedVideo.videoWidth - srcWidth) / 2 + joystickX * maxOffsetX;
    const srcY = (selectedVideo.videoHeight - srcHeight) / 2 + joystickY * maxOffsetY;
    ctx.drawImage(selectedVideo, srcX, srcY, srcWidth, srcHeight, 0, 0, canvas.width, canvas.height);
    requestAnimationFrame(draw);
  }
  draw();

  // Substitui o fluxo do elemento de vídeo de destino pelo stream do canvas
  videoElement.srcObject = stream;
  videoElement.play();
  console.log("Vídeo substituído com joystick movível, controles e zoom.");
}

// ================= Eventos dos Botões =================
button.addEventListener('click', async () => {
  const videoURL = await selectVideo();
  if (videoURL) {
    selectedVideoURL = videoURL;
    selectedVideo = await loadSelectedVideo(videoURL);
    console.log("Vídeo selecionado:", selectedVideoURL);
    startObservingBlobs();
    await replaceVideoWithSelected();
    button.innerText = 'Vídeo selecionado. Contornando veriff...';
    deleteButton.style.display = 'block';
  }
});

deleteButton.addEventListener('click', () => {
  selectedVideoURL = null;
  selectedVideo = null;
  console.log("Vídeo excluído. Pronto para escolher outro vídeo.");
  button.innerText = 'Selecionar Vídeo';
  deleteButton.style.display = 'none';
  const controlContainer = document.getElementById('controlContainer');
  if (controlContainer) {
    controlContainer.remove();
  }
});
