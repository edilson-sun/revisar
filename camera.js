const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const photo = document.getElementById('photo');
const captureBtn = document.getElementById('capture-btn');
const resultDiv = document.getElementById('result');
const resetContainer = document.getElementById('reset-container');
let stream = null;

async function startCamera() {
    if (window.location.protocol !== 'https:' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
        resultDiv.innerHTML = 'Error: La cámara requiere HTTPS o localhost. Usa Live Server en Visual Studio Code o configura un servidor HTTPS. <a href="https://docs.x.ai/setup-https" target="_blank">Ver instrucciones</a>.';
        return false;
    }

    try {
        if (stream) {
            stream.getTracks().forEach(track => track.stop());
        }

        stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' }
        });
        if (stream.active) {
            video.srcObject = stream;
            video.play();
            video.style.display = 'block';
            photo.style.display = 'none';
            resultDiv.textContent = 'Cámara local activa. Toma una foto de la planta cuando estés listo.';
            captureBtn.disabled = false;
        } else {
            throw new Error('No se pudo activar el flujo de video.');
        }
        return true;
    } catch (err) {
        console.error('Error al acceder a la cámara:', err);
        let errorMessage;
        if (err.name === 'NotAllowedError') {
            errorMessage = 'Permiso de cámara denegado. Habilita los permisos en la configuración de tu navegador y recarga la página.';
        } else if (err.name === 'NotFoundError' || err.message.includes('No se pudo activar el flujo de video')) {
            errorMessage = 'No se encontró ninguna cámara local. Conecta un teléfono con DroidCam en la misma red WiFi o verifica tu cámara.';
        } else if (err.name === 'SecurityError') {
            errorMessage = 'Debes usar HTTPS o localhost para acceder a la cámara. Usa Live Server en Visual Studio Code o configura un servidor HTTPS.';
        } else {
            errorMessage = `Error al acceder a la cámara: ${err.message}. Intenta recargar la página o verifica tu conexión.`;
        }

        resultDiv.textContent = errorMessage;
        captureBtn.disabled = true;
        video.style.display = 'none';

        resetContainer.innerHTML = '';
        const retryBtn = document.createElement('button');
        retryBtn.textContent = 'Reintentar Cámara Local';
        retryBtn.onclick = startCamera;
        resetContainer.appendChild(retryBtn);

        return false;
    }
}

function capturePhoto() {
    if (!video.srcObject && !video.src) {
        resultDiv.textContent = 'No hay cámara activa. Usa "Conectar al Teléfono" o "Reintentar Cámara Local".';
        return;
    }
    if (video.src && !video.srcObject) {
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const context = canvas.getContext('2d');
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/png');
        photo.src = imageData;
        photo.style.display = 'block';
        video.style.display = 'none';
        resultDiv.textContent = 'Foto capturada desde DroidCam. Selecciona los síntomas y haz clic en "Diagnosticar".';
    } else if (video.srcObject) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const context = canvas.getContext('2d');
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageData = canvas.toDataURL('image/png');
        photo.src = imageData;
        photo.style.display = 'block';
        video.style.display = 'none';
        resultDiv.textContent = 'Foto capturada. Selecciona los síntomas y haz clic en "Diagnosticar".';
    }

    resetContainer.innerHTML = '';
    const resetBtn = document.createElement('button');
    resetBtn.textContent = 'Tomar otra foto';
    resetBtn.onclick = resetCamera;
    resetContainer.appendChild(resetBtn);
}

function resetCamera() {
    photo.style.display = 'none';
    resetContainer.innerHTML = '';
    resultDiv.textContent = 'Cámara activa. Toma una foto de la planta cuando estés listo.';
    startCamera();
}

export { startCamera, capturePhoto, resetCamera };