import { startCamera, capturePhoto, resetCamera } from './camera.js';
import { connectToPhone, handleDeviceConnection, sendPhotoToDroidCam, showQRCode } from './connection.js';
import { diagnosePlant } from './diagnosis.js';

const captureBtn = document.getElementById('capture-btn');
const connectPhoneBtn = document.getElementById('connect-phone-btn');
const connectQrBtn = document.getElementById('connect-qr-btn');
const manualConnectBtn = document.getElementById('manual-connect-btn');
const symptomsForm = document.getElementById('symptoms-form');
const photo = document.getElementById('photo');
const resultDiv = document.getElementById('result');
const qrModal = document.getElementById('qr-modal');
const qrModalClose = document.getElementById('qr-modal-close');
const qrConnectBtn = document.getElementById('qr-connect-btn');
const qrIpInput = document.getElementById('qr-ip-input');

window.onload = startCamera;

captureBtn.addEventListener('click', () => {
    capturePhoto();
    if (photo.src) {
        sendPhotoToDroidCam(photo.src);
    }
});

if (connectPhoneBtn) {
    connectPhoneBtn.addEventListener('click', connectToPhone);
}

if (manualConnectBtn) {
    manualConnectBtn.addEventListener('click', () => {
        const ipInput = document.getElementById('manual-ip').value;
        if (ipInput) {
            const ipRegex = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d+)$/;
            if (!ipRegex.test(ipInput)) {
                resultDiv.textContent = 'Ingresa una IP y puerto válidos (ej: 192.168.1.105:4747)';
                return;
            }
            const [, ip, portStr] = ipInput.match(ipRegex);
            const port = parseInt(portStr) || 4747;
            handleDeviceConnection({ ip, port });
        } else {
            resultDiv.textContent = 'Ingresa la IP y puerto de DroidCam';
        }
    });
}

if (connectQrBtn) {
    connectQrBtn.addEventListener('click', async () => {
        console.log('Abriendo modal QR');
        if (qrModal) {
            qrModal.style.display = 'block';
            try {
                const response = await fetch('http://ip-api.com/json/');
                const data = await response.json();
                const localIp = data.query || '192.168.1.100';
                const lastIpPort = document.getElementById('manual-ip').value || `${localIp}:4747`;
                console.log('Generando QR para:', lastIpPort);
                showQRCode(lastIpPort);
            } catch (err) {
                console.error('Error al obtener IP local:', err);
                const lastIpPort = document.getElementById('manual-ip').value || '192.168.1.100:4747';
                showQRCode(lastIpPort);
            }
        } else {
            console.error('El modal #qr-modal no se encontró.');
            resultDiv.textContent = 'Error: No se encontró el modal QR. Revisa la consola.';
        }
    });
}

if (qrModalClose) {
    qrModalClose.addEventListener('click', () => {
        qrModal.style.display = 'none';
    });
}

if (qrConnectBtn) {
    qrConnectBtn.addEventListener('click', () => {
        const ipInput = qrIpInput.value;
        if (ipInput) {
            const ipRegex = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d+)$/;
            if (!ipRegex.test(ipInput)) {
                resultDiv.textContent = 'Ingresa una IP y puerto válidos desde el QR (ej: 192.168.1.105:4747)';
                return;
            }
            const [, ip, portStr] = ipInput.match(ipRegex);
            const port = parseInt(portStr) || 4747;
            handleDeviceConnection({ ip, port });
            qrModal.style.display = 'none';
        } else {
            resultDiv.textContent = 'Ingresa la IP y puerto obtenidos del código QR';
        }
    });
}

window.addEventListener('click', (event) => {
    if (event.target === qrModal) {
        qrModal.style.display = 'none';
    }
});

window.addEventListener('message', (event) => {
    if (event.origin !== window.location.origin) {
        console.warn('Mensaje recibido de origen no confiable:', event.origin);
        return;
    }
    if (event.data.action === 'connect' && event.data.ip) {
        handleDeviceConnection(event.data);
    } else if (event.data.error) {
        resultDiv.textContent = `Error: ${event.data.error}. Usa la conexión manual, QR o recarga la página.`;
    }
});

symptomsForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const selectedSymptoms = Array.from(document.querySelectorAll('input[name="symptom"]:checked'))
        .map(input => input.value);
    if (selectedSymptoms.length === 0) {
        resultDiv.textContent = 'Por favor, selecciona al menos un síntoma.';
        return;
    }
    const imageData = photo.src || null;
    diagnosePlant(selectedSymptoms, imageData);
});