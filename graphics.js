// ব্যাকগ্রাউন্ড গ্রাফিক্স ও অডিও এনালাইজার ইঞ্জিন
const canvas = document.getElementById('videoCanvas');
const ctx = canvas.getContext('2d');
const mediaPlayer = document.getElementById('mediaPlayer');

let audioCtx, analyser, dataArray, audioDest, audioSourceConnected = false;

// ভাসমান কণা (Particles) তৈরি
const particles = Array.from({ length: 55 }, () => ({
    x: Math.random() * 1280,
    y: Math.random() * 720,
    r: Math.random() * 3.5 + 1,
    dx: (Math.random() - 0.5) * 0.8,
    dy: -Math.random() * 0.9 - 0.2,
    alpha: Math.random() * 0.7 + 0.2
}));

// অডিও এনালাইজার সেটআপ (গানের বিট ধরার জন্য)
function setupAudioContext() {
    if (audioSourceConnected) return;
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const source = audioCtx.createMediaElementSource(mediaPlayer);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 128;
    dataArray = new Uint8Array(analyser.frequencyBinCount);
    
    audioDest = audioCtx.createMediaStreamDestination();
    source.connect(analyser);
    analyser.connect(audioDest);
    analyser.connect(audioCtx.destination);
    audioSourceConnected = true;
}

mediaPlayer.addEventListener('play', () => {
    setupAudioContext();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
});

// ডায়নামিক ব্যাকগ্রাউন্ড গ্রাফিক্স আঁকা
function drawGraphicsBackground(timeNow) {
    const bgTheme = document.getElementById('bgTheme').value;
    const bgColor = document.getElementById('bgColor').value;
    const accentColor = document.getElementById('accentColor').value;

    const grad = ctx.createRadialGradient(canvas.width / 2, canvas.height / 2, 100, canvas.width / 2, canvas.height / 2, 850);
    grad.addColorStop(0, bgColor);
    grad.addColorStop(1, '#040508');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (bgTheme === 'solid') return;

    let bassEnergy = 0;
    if (analyser && !mediaPlayer.paused) {
        analyser.getByteFrequencyData(dataArray);
        bassEnergy = (dataArray[1] + dataArray[2] + dataArray[3]) / 3 / 255;
    }

    // ১. Aurora Glow
    if (bgTheme === 'auroraParticles' || bgTheme === 'musicWave') {
        const waveX = Math.sin(timeNow * 0.001) * 200;
        const aurora = ctx.createRadialGradient(640 + waveX, 360, 20, 640 + waveX, 360, 450 + bassEnergy * 150);
        aurora.addColorStop(0, accentColor + '33');
        aurora.addColorStop(1, 'transparent');
        ctx.fillStyle = aurora;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // ২. ভাসমান কণা (Particles / Starfield / Bokeh)
    particles.forEach(p => {
        p.x += p.dx;
        p.y += p.dy * (1 + bassEnergy * 2);
        if (p.y < 0) { p.y = canvas.height; p.x = Math.random() * canvas.width; }
        if (p.x < 0) p.x = canvas.width;
        if (p.x > canvas.width) p.x = 0;

        ctx.beginPath();
        const radius = bgTheme === 'bokeh' ? p.r * 5 : p.r * (1 + bassEnergy * 0.6);
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fillStyle = bgTheme === 'bokeh' ? accentColor + '22' : '#ffffff' + Math.floor(p.alpha * 255).toString(16).padStart(2, '0');
        ctx.fill();
    });

    // ৩. Live Audio Visualizer
    if (bgTheme === 'musicWave' && analyser) {
        const barWidth = 10;
        const gap = 6;
        const totalBars = 48;
        const startX = (canvas.width - (totalBars * (barWidth + gap))) / 2;
        
        for (let i = 0; i < totalBars; i++) {
            const val = dataArray[i] || 5;
            const barHeight = (val / 255) * 110 + 4;
            ctx.fillStyle = accentColor + 'aa';
            ctx.fillRect(startX + i * (barWidth + gap), canvas.height - barHeight - 20, barWidth, barHeight);
        }
    }
}

