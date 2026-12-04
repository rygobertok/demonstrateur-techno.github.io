// JavaScript Document
document.addEventListener('DOMContentLoaded', () => {
    // 0. Mode sombre / clair
    const themeBtn = document.getElementById('themeToggle');
    if (localStorage.getItem('demo_dark_mode') === 'true') {
        document.body.classList.add('dark-mode');
    }
    themeBtn.addEventListener('click', () => {
        document.body.classList.toggle('dark-mode');
        localStorage.setItem('demo_dark_mode', document.body.classList.contains('dark-mode'));
    });

    // 1. Animation Canvas
    const canvas = document.getElementById('demoCanvas');
    const ctx = canvas.getContext('2d');
    let x = 30, y = 40, dx = 2.2, dy = 1.8, radius = 14;

    function animate() {
        canvas.width = canvas.clientWidth;
        canvas.height = canvas.clientHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#38bdf8';
        ctx.fill();
        ctx.closePath();

        if (x + dx > canvas.width - radius || x + dx < radius) dx = -dx;
        if (y + dy > canvas.height - radius || y + dy < radius) dy = -dy;
        x += dx;
        y += dy;
        requestAnimationFrame(animate);
    }
    animate();

    // 2. Synthèse vocale, Sélecteur de voix & Mute
    const speechInput = document.getElementById('speechText');
    const voiceSelect = document.getElementById('voiceSelect');
    let availableVoices = [];

    function populateVoices() {
        availableVoices = window.speechSynthesis.getVoices();
        if (!availableVoices.length) return;

        // Priorité aux voix françaises en haut de la liste, suivies des autres
        const frVoices = availableVoices.filter(v => v.lang.startsWith('fr'));
        const otherVoices = availableVoices.filter(v => !v.lang.startsWith('fr'));
        const sortedVoices = [...frVoices, ...otherVoices];

        const savedVoiceName = localStorage.getItem('demo_selected_voice') || '';
        voiceSelect.innerHTML = '';

        sortedVoices.forEach((voice) => {
            const opt = document.createElement('option');
            opt.value = voice.name;
            opt.textContent = `${voice.name} (${voice.lang})`;
            if (voice.name === savedVoiceName) opt.selected = true;
            voiceSelect.appendChild(opt);
        });
    }

    populateVoices();
    if ('onvoiceschanged' in window.speechSynthesis) {
        window.speechSynthesis.onvoiceschanged = populateVoices;
    }

    voiceSelect.addEventListener('change', () => {
        localStorage.setItem('demo_selected_voice', voiceSelect.value);
    });

    document.getElementById('speakBtn').addEventListener('click', () => {
        if (!('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();

        const u = new SpeechSynthesisUtterance(speechInput.value);
        const chosenVoice = availableVoices.find(v => v.name === voiceSelect.value);
        if (chosenVoice) {
            u.voice = chosenVoice;
            u.lang = chosenVoice.lang;
        } else {
            u.lang = 'fr-FR';
        }
        window.speechSynthesis.speak(u);
    });

    document.getElementById('muteBtn').addEventListener('click', () => {
        if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    });

    // 3. Géolocalisation (GPS sur localhost/HTTPS + triple repli IP en fichier local)
    const geoResult = document.getElementById('geoResult');
    const savedGeo = localStorage.getItem('demo_last_geo');
    if (savedGeo) geoResult.innerHTML = savedGeo;

    async function fallbackByIP() {
        // Tentative 1 : ipwho.is (très permissif en fichier local)
        try {
            const res = await fetch('https://ipwho.is');
            if (res.ok) {
                const d = await res.json();
                if (d.success) {
                    const html = `
                        <div><strong>🏙️ Ville / Commune :</strong> ${d.city} (${d.postal})</div>
                        <div><strong>🗺️ Région :</strong> ${d.region}</div>
                        <div style="font-size: 0.85rem; opacity: 0.8;">📌 Coordonnées (IP) : ${d.latitude}, ${d.longitude}</div>`;
                    geoResult.innerHTML = html;
                    localStorage.setItem('demo_last_geo', html);
                    return;
                }
            }
        } catch (e) {}

        // Tentative 2 : freeipapi.com
        try {
            const res2 = await fetch('https://freeipapi.com');
            if (res2.ok) {
                const d2 = await res2.json();
                const html = `
                    <div><strong>🏙️ Ville / Commune :</strong> ${d2.cityName} (${d2.zipCode})</div>
                    <div><strong>🗺️ Région :</strong> ${d2.regionName}</div>
                    <div style="font-size: 0.85rem; opacity: 0.8;">📌 Coordonnées (IP) : ${d2.latitude}, ${d2.longitude}</div>`;
                geoResult.innerHTML = html;
                localStorage.setItem('demo_last_geo', html);
                return;
            }
        } catch (e) {}

        geoResult.textContent = "❌ Réseau bloqué en mode fichier local. Utilisez http://localhost/... sur WampServer.";
    }

    document.getElementById('geoBtn').addEventListener('click', () => {
        geoResult.textContent = "⏳ Recherche de la position et de la commune...";

        if (!('geolocation' in navigator) || window.location.protocol === 'file:') {
            fallbackByIP();
            return;
        }

        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const lat = pos.coords.latitude.toFixed(5);
                const lon = pos.coords.longitude.toFixed(5);
                let city = "Non précisée", region = "Non précisée";

                try {
                    const urlApi = "https://" + "api-adresse.data.gouv.fr" + "/reverse/?lon=" + lon + "&lat=" + lat;
                    const res = await fetch(urlApi);

                    if (res.ok) {
                        const data = await res.json();
                        if (data.features && data.features.length > 0) {
                            const props = data.features[0].properties;
                            city = `${props.city} (${props.postcode})`;
                            region = props.context;
                        }
                    }
                } catch (e) {}
                const delta = 0.008;
                const bbox = (parseFloat(lon) - delta) + "%2C" + (parseFloat(lat) - delta) + "%2C" + (parseFloat(lon) + delta) + "%2C" + (parseFloat(lat) + delta);
                const embedUrl = "https://" + "www.openstreetmap.org" + "/export/embed.html?bbox=" + bbox + "&layer=mapnik&marker=" + lat + "%2C" + lon;
                const mapUrl = "https://" + "www.openstreetmap.org" + "/?mlat=" + lat + "&mlon=" + lon + "#map=15/" + lat + "/" + lon;

                const html = `
                    <div><strong>🏙️ Ville / Commune :</strong> ${city}</div>
                    <div><strong>🗺️ Région :</strong> ${region}</div>
                    <div style="font-size: 0.85rem; opacity: 0.8;">📌 Coordonnées : ${lat}, ${lon}</div>
                    <iframe src="${embedUrl}" style="width: 100%; height: 220px; border: 1px solid var(--border); border-radius: 6px; margin-top: 0.6rem;" loading="lazy"></iframe>
                    <div style="margin-top: 0.3rem; text-align: right;">
                        <a href="${mapUrl}" target="_blank" rel="noopener" style="color: var(--primary); font-size: 0.85rem; font-weight: 600; text-decoration: underline;">
                            ↗️ Agrandir la carte
                        </a>
                    </div>`;

                geoResult.innerHTML = html;
                localStorage.setItem('demo_last_geo', html);
            },
            () => {
                fallbackByIP();
            },
            { enableHighAccuracy: true, timeout: 8000 }
        );
    });
});
