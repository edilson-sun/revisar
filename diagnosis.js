async function diagnosePlant(selectedSymptoms, imageData = null) {
    const resultDiv = document.getElementById('result');
    
    try {
        let apiDiagnosis = null;
        if (imageData && window.PLANT_ID_API_KEY) {
            try {
                const formData = new FormData();
                formData.append('images', imageData);
                formData.append('organs', 'leaf');
                const apiResponse = await fetch('https://api.plant.id/v2/identify', {
                    method: 'POST',
                    headers: {
                        'Api-Key': window.PLANT_ID_API_KEY
                    },
                    body: formData
                });
                if (apiResponse.ok) {
                    apiDiagnosis = await apiResponse.json();
                }
            } catch (apiErr) {
                console.warn('Error al usar la API de Plant.id:', apiErr);
            }
        }

        const response = await fetch('data/treatments.json');
        if (!response.ok) {
            throw new Error(`No se pudo cargar treatments.json: ${response.status} ${response.statusText}`);
        }
        const treatments = await response.json();
        
        if (!Array.isArray(treatments) || treatments.length === 0) {
            resultDiv.textContent = 'Error: El archivo treatments.json está vacío o tiene un formato incorrecto. Verifica el archivo en la carpeta data/.';
            return;
        }

        let bestMatch = null;
        let maxMatches = 0;

        for (const entry of treatments) {
            const matches = selectedSymptoms.filter(symptom => entry.symptoms.includes(symptom)).length;
            if (matches > maxMatches) {
                maxMatches = matches;
                bestMatch = entry;
            }
        }

        if (bestMatch && maxMatches > 0) {
            let resultText = `Diagnóstico más probable: ${bestMatch.disease}\nCausa: ${bestMatch.cause}\nTratamiento natural: ${bestMatch.treatment}\n(Coincidencias: ${maxMatches} de ${selectedSymptoms.length} síntomas)`;
            if (apiDiagnosis && apiDiagnosis.suggestions && apiDiagnosis.suggestions.length > 0) {
                resultText += `\nDiagnóstico de la API: ${apiDiagnosis.suggestions[0].plant_name} (${apiDiagnosis.suggestions[0].probability * 100}% de probabilidad)`;
            }
            resultDiv.textContent = resultText;
        } else {
            resultDiv.textContent = 'No se encontró un diagnóstico claro. Verifica los síntomas seleccionados o consulta a un experto en plantas.';
        }
    } catch (err) {
        console.error('Error al procesar el diagnóstico:', err);
        resultDiv.textContent = `Error al cargar la base de datos: ${err.message}. Asegúrate de que el archivo treatments.json esté en la carpeta data/ y sea accesible.`;
    }
}

export { diagnosePlant };