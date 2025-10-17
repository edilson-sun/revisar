const video = document.getElementById('video');
const photo = document.getElementById('photo');
const captureBtn = document.getElementById('capture-btn');
const resultDiv = document.getElementById('result');
let connectionTimeout = null;
let currentDeviceInfo = null;

async function getLocalIp() {
    return new Promise((resolve, reject) => {
        const rtc = new RTCPeerConnection({ iceServers: [] });
        rtc.createDataChannel('');
        rtc.createOffer().then(offer => rtc.setLocalDescription(offer));
        rtc.onicecandidate = (e) => {
            if (!e.candidate) {
                reject(new Error('No se pudo obtener la IP local.'));
                return;
            }
            const ipMatch = /([0-9]{1,3}(\.[0-9]{1,3}){3})/.exec(e.candidate.candidate);
            if (ipMatch) {
                const ip = ipMatch[1];
                rtc.onicecandidate = null;
                rtc.close();
                resolve(ip);
            }
        };
        setTimeout(() => {
            rtc.close();
            reject(new Error('Tiempo de espera agotado al obtener IP local.'));
        }, 5000);
    });
}

async function connectToPhone() {
    resultDiv.textContent = 'Abriendo lista de dispositivos... Asegúrate de que DroidCam esté activo en tu teléfono y en la misma red WiFi.';
    const newTab = window.open('', '_blank');
    if (!newTab) {
        resultDiv.textContent = 'No se pudo abrir la pestaña. Habilita las ventanas emergentes en tu navegador y vuelve a intentarlo.';
        return;
    }
    newTab.document.write(`
        <!DOCTYPE html>
        <html lang="es">
        <head>
            <meta charset="UTF-8">
            <meta name="viewport" content="width=device-width, initial-scale=1.0">
            <title>Conectar a Teléfono via WiFi</title>
            <style>
                body { font-family: Arial, sans-serif; text-align: center; margin: 20px; background-color: #f0f0f0; }
            </style>
        </head>
        <body>
            <h2>Escaneando dispositivos...</h2>
            <p>Por favor espera, esto puede tomar hasta 30 segundos dependiendo de la red.</p>
        </body>
        </html>
    `);
    newTab.document.close();

    try {
        const availableDevices = await scanDevices();
        newTab.document.open();
        newTab.document.write(`
            <!DOCTYPE html>
            <html lang="es">
            <head>
                <meta charset="UTF-8">
                <meta name="viewport" content="width=device-width, initial-scale=1.0">
                <title>Conectar a Teléfono via WiFi</title>
                <style>
                    body { font-family: Arial, sans-serif; text-align: center; margin: 20px; background-color: #f0f0f0; }
                    .device { margin: 10px; padding: 15px; border: 1px solid #ccc; cursor: pointer; border-radius: 8px; background-color: white; }
                    .device:hover { background-color: #e0e0e0; }
                    .device-info { font-size: 14px; color: #666; margin-top: 5px; }
                </style>
            </head>
            <body>
                <h2>Dispositivos Disponibles</h2>
                <p>Dispositivos encontrados:</p>
                <div id="device-list"></div>
                <p>Si no ves tu dispositivo, usa la conexión manual o vía QR en la página principal.</p>
                <script>
                    const devices = ${JSON.stringify(availableDevices)};
                    const deviceList = document.getElementById('device-list');
                    if (devices.length === 0) {
                        deviceList.innerHTML = '<p>No se detectaron dispositivos con DroidCam activo. Asegúrate de que estén en la misma red WiFi y DroidCam esté ejecutándose, o usa la conexión manual/QR.</p>';
                    } else {
                        devices.forEach(device => {
                            const div = document.createElement('div');
                            div.className = 'device';
                            div.innerHTML = \`
                                <strong>Dispositivo en \${device.ip}:\${device.port}</strong><br>
                                <span class="device-info">IP: \${device.ip} | Puerto: \${device.port}</span>
                            \`;
                            div.onclick = () => {
                                if (window.opener && !window.opener.closed) {
                                    window.opener.postMessage({ 
                                        action: 'connect', 
                                        ip: device.ip, 
                                        port: device.port 
                                    }, '${window.location.origin}');
                                    window.close();
                                } else {
                                    alert('La pestaña principal no está disponible. Recarga la página principal e intenta de nuevo.');
                                }
                            };
                            deviceList.appendChild(div);
                        });
                    }
                </script>
            </body>
            </html>
        `);
        newTab.document.close();
    } catch (err) {
        newTab.document.open();
        newTab.document.write(`
            <html><body><p>Error al escanear dispositivos: ${err.message}. Usa la conexión manual o vía QR en la página principal.</p></body></html>
        `);
        newTab.document.close();
        resultDiv.textContent = 'Error al escanear dispositivos. Ingresa la IP manualmente, usa el código QR o verifica tu red WiFi.';
    }
}

async function scanDevices() {
    const devices = [];
    let baseIp;
    try {
        const localIp = await getLocalIp();
        baseIp = localIp.split('.').slice(0, 3).join('.');
        console.log(`IP local detectada: ${localIp}. Escaneando en la red ${baseIp}.x`);
    } catch (err) {
        console.error('Error al detectar IP local:', err);
        resultDiv.textContent = 'No se pudo detectar la red WiFi automáticamente. Usa conexión manual o QR.';
        return devices;
    }

    const ports = [4747, 8080];
    for (let i = 1; i <= 50; i++) {
        for (const port of ports) {
            const ip = `${baseIp}.${i}`;
            try {
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 1000);
                const response = await fetch(`http://${ip}:${port}/video`, {
                    method: 'GET',
                    mode: 'no-cors',
                    signal: controller.signal,
                    cache: 'no-store'
                });
                clearTimeout(timeoutId);
                devices.push({ ip, port });
                console.log(`Dispositivo potencial detectado en ${ip}:${port}`);
            } catch (err) {
                if (err.name !== 'AbortError') {
                    console.log(`No se detectó dispositivo en ${ip}:${port} - ${err.message}`);
                }
            }
            await new Promise(resolve => setTimeout(resolve, 50));
        }
    }
    return devices;
}

async function handleDeviceConnection(data) {
    if (!data.ip || !data.port) {
        resultDiv.textContent = 'Error: IP o puerto no proporcionados.';
        return;
    }
    currentDeviceInfo = { ip: data.ip, port: data.port };
    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 2000);
        const testResponse = await fetch(`http://${data.ip}:${data.port}/video`, {
            method: 'GET',
            mode: 'no-cors',
            signal: controller.signal,
            cache: 'no-store'
        });
        clearTimeout(timeoutId);
        console.log('Test de conexión exitoso (no-cors)');

        const streamUrl = `http://${data.ip}:${data.port}/video`;
        video.src = streamUrl;
        video.play();
        video.style.display = 'block';
        photo.style.display = 'none';
        resultDiv.innerHTML = `Conectado a <strong>Dispositivo</strong><br>IP: ${currentDeviceInfo.ip} | Puerto: ${currentDeviceInfo.port}<br>Toma una foto de la planta cuando estés listo.`;
        captureBtn.disabled = false;

        startConnectionMonitor();

        video.onloadeddata = () => {
            resultDiv.innerHTML = `Stream activo en <strong>Dispositivo</strong><br>IP: ${currentDeviceInfo.ip} | Puerto: ${currentDeviceInfo.port}<br>Toma una foto cuando estés listo.`;
        };
        video.onerror = () => {
            resultDiv.textContent = `Error al conectar a ${data.ip}:${data.port}. Verifica que DroidCam esté activo y en la misma red WiFi. Si usas HTTPS, prueba con HTTP/localhost o configura un proxy local para evitar problemas de CORS.`;
            captureBtn.disabled = true;
            currentDeviceInfo = null;
        };
    } catch (err) {
        resultDiv.textContent = `Error al conectar a ${data.ip}:${data.port}: ${err.message}. Verifica DroidCam, usa HTTP/localhost o configura un proxy local.`;
        captureBtn.disabled = true;
        currentDeviceInfo = null;
    }
}

function startConnectionMonitor() {
    clearTimeout(connectionTimeout);
    connectionTimeout = setTimeout(() => {
        if (video.src && !video.srcObject && (!video.paused || !video.ended)) {
            resultDiv.textContent = 'Conexión perdida. Intentando reconectar a ' + (currentDeviceInfo ? `${currentDeviceInfo.ip}:${currentDeviceInfo.port}` : 'dispositivo') + '...';
            if (currentDeviceInfo) {
                reconnectDevice(currentDeviceInfo.ip, currentDeviceInfo.port);
            }
        }
    }, 5000);
}

async function reconnectDevice(ip, port) {
    try {
        const streamUrl = `http://${ip}:${port}/video`;
        video.src = streamUrl;
        await video.play();
        video.style.display = 'block';
        photo.style.display = 'none';
        resultDiv.innerHTML = `Reconectando a <strong>Dispositivo</strong><br>IP: ${ip} | Puerto: ${port}...`;
        captureBtn.disabled = false;

        video.onloadeddata = () => {
            resultDiv.innerHTML = `Reconexión exitosa en <strong>Dispositivo</strong><br>IP: ${ip} | Puerto: ${port}<br>Toma una foto cuando estés listo.`;
            startConnectionMonitor();
        };
        video.onerror = () => {
            resultDiv.textContent = `Fallo al reconectar a ${ip}:${port}. Verifica DroidCam o usa la conexión manual/QR.`;
            captureBtn.disabled = true;
            currentDeviceInfo = null;
        };
    } catch (err) {
        resultDiv.textContent = `Error al reconectar a ${ip}:${port}: ${err.message}. Verifica DroidCam o usa la conexión manual/QR.`;
        captureBtn.disabled = true;
        currentDeviceInfo = null;
    }
}

function sendPhotoToDroidCam(imageData) {
    if (!currentDeviceInfo) return;
    fetch(`http://${currentDeviceInfo.ip}:${currentDeviceInfo.port}/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'image/png' },
        body: imageData.replace('data:image/png;base64,', '')
    }).then(response => {
        if (response.ok) {
            resultDiv.innerHTML += '<br><small>Foto enviada exitosamente a DroidCam.</small>';
        } else {
            resultDiv.innerHTML += '<br><small>No se pudo enviar la foto a DroidCam.</small>';
        }
    }).catch(err => {
        resultDiv.innerHTML += `<br><small>Error al enviar la foto a DroidCam: ${err.message}</small>`;
    });
}

async function showQRCode(ipPort) {
    const qrCodeDiv = document.getElementById('qr-code');
    if (!qrCodeDiv) {
        console.error('El elemento #qr-code no se encontró en el DOM.');
        resultDiv.textContent = 'Error: No se encontró el contenedor del código QR.';
        return;
    }
    qrCodeDiv.innerHTML = '';
    const ipRegex = /^(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}):(\d+)$/;
    if (!ipRegex.test(ipPort)) {
        qrCodeDiv.innerHTML = '<p>IP o puerto inválido. Ingresa un formato válido (ej: 192.168.1.105:4747).</p>';
        resultDiv.textContent = 'Error: Formato de IP o puerto inválido para el código QR.';
        return;
    }
    const qrText = `http://${ipPort}/video`;
    try {
        if (typeof QRCode === 'undefined') {
            console.error('La librería QRCode no está cargada.');
            qrCodeDiv.innerHTML = '<p>Error: No se puede generar el código QR. Asegúrate de que la librería QRCode esté cargada.</p>';
            resultDiv.textContent = 'Error: No se pudo cargar la librería QRCode.';
            return;
        }
        new QRCode(qrCodeDiv, {
            text: qrText,
            width: 200,
            height: 200,
            colorDark: "#000000",
            colorLight: "#ffffff",
            correctLevel: QRCode.CorrectLevel.H
        });
        resultDiv.textContent = 'Código QR generado. Escanéalo con la app de DroidCam o un lector QR.';
    } catch (e) {
        console.error('Error al generar el código QR:', e);
        qrCodeDiv.innerHTML = '<p>No se pudo generar el código QR. Revisa la consola para más detalles.</p>';
        resultDiv.textContent = 'Error al generar el código QR. Revisa la consola.';
    }
}

export { connectToPhone, handleDeviceConnection, startConnectionMonitor, reconnectDevice, sendPhotoToDroidCam, showQRCode };