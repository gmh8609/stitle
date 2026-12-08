// লিরিক্স সিঙ্কিং, টেক্সট অ্যানিমেশন ও ভিডিও এক্সপোর্ট ইঞ্জিন
const mediaInput = document.getElementById('mediaInput');
const lyricsInput = document.getElementById('lyricsInput');
const syncBtn = document.getElementById('syncBtn');
const resetBtn = document.getElementById('resetBtn');
const exportBtn = document.getElementById('exportBtn');
const statusText = document.getElementById('statusText');
const syncList = document.getElementById('syncList');

let stanzas = [];
let syncedData = [];
let currentIndex = 0;
let isVideo = false;

mediaInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    mediaPlayer.src = URL.createObjectURL(file);
    isVideo = file.type.startsWith('video/');
    statusText.innerText = "ফাইল লোড হয়েছে! লিরিক্স লিখে Play চাপুন এবং গানের সাথে সিঙ্ক করুন।";
});

function parseStanzas() {
    const rawText = lyricsInput.value.trim();
    if (!rawText) { stanzas = []; return; }
    stanzas = rawText.split(/\n\s*\n/).map(block => 
        block.split('\n').map(l => l.trim()).filter(l => l !== '')
    ).filter(block => block.length > 0);
}

lyricsInput.addEventListener('input', () => { parseStanzas(); resetSync(); });

function resetSync() {
    syncedData = [];
    currentIndex = 0;
    syncList.innerHTML = "সিঙ্ক করা সময়ের তালিকা এখানে দেখা যাবে...";
    statusText.innerText = `মোট ${stanzas.length}টি স্তবক প্রস্তুত। গান প্লে করে সিঙ্ক শুরু করুন।`;
}
resetBtn.addEventListener('click', () => { mediaPlayer.currentTime = 0; resetSync(); });

function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

function syncNextStanza() {
    if (stanzas.length === 0) {
        parseStanzas();
        if (stanzas.length === 0) return alert("আগে লিরিক্স বক্সে টেক্সট লিখুন!");
    }
    if (currentIndex < stanzas.length) {
        syncedData.push({ time: mediaPlayer.currentTime, lines: stanzas[currentIndex] });
        syncList.innerHTML = syncedData.map((item, idx) => 
            `<div class="sync-item"><span><b>#${idx + 1}</b> ${item.lines[0].substring(0, 26)}...</span> <span>⏱️ ${formatTime(item.time)}</span></div>`
        ).join('');
        syncList.scrollTop = syncList.scrollHeight;
        statusText.innerText = `সিঙ্ক হয়েছে (${currentIndex + 1}/${stanzas.length}): "${stanzas[currentIndex][0]}..."`;
        currentIndex++;
    } else {
        statusText.innerText = "সব স্তবক সিঙ্ক শেষ! প্রিভিউ দেখুন বা HD ভিডিও ডাউনলোড করুন।";
    }
}

syncBtn.addEventListener('click', syncNextStanza);
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && document.activeElement !== lyricsInput) {
        e.preventDefault();
        syncNextStanza();
    }
});

// মেইন রেন্ডার ও টেক্সট অ্যানিমেশন লুপ
function drawFrame(timeNow) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (isVideo && mediaPlayer.readyState >= 2) {
        ctx.drawImage(mediaPlayer, 0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    } else {
        drawGraphicsBackground(timeNow);
    }

    const currentTime = mediaPlayer.currentTime;
    let activeItem = null;
    for (let i = 0; i < syncedData.length; i++) {
        if (currentTime >= syncedData[i].time) activeItem = syncedData[i];
    }

    if (activeItem && activeItem.lines.length > 0) {
        const fontSize = parseInt(document.getElementById('fontSize').value) || 40;
        const lineSpacing = parseInt(document.getElementById('lineSpacing').value) || 20;
        const fontFamily = document.getElementById('fontFamily').value;
        const textColor = document.getElementById('textColor').value;
        const accentColor = document.getElementById('accentColor').value;
        const position = document.getElementById('textPosition').value;
        const animType = document.getElementById('animationType').value;

        const elapsed = currentTime - activeItem.time;
        const lineHeight = fontSize + lineSpacing;
        const totalBlockHeight = activeItem.lines.length * lineHeight - lineSpacing;

        let startY;
        if (position === 'center') startY = (canvas.height - totalBlockHeight) / 2 + fontSize / 2;
        else if (position === 'top') startY = 85 + fontSize / 2;
        else startY = canvas.height - totalBlockHeight - 75 + fontSize / 2;

        ctx.font = `700 ${fontSize}px ${fontFamily}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        activeItem.lines.forEach((line, index) => {
            ctx.save();
            const lineDelay = index * 0.25;
            const lineElapsed = Math.max(0, elapsed - lineDelay);
            const progress = Math.min(1, lineElapsed / 0.65);
            const ease = 1 - Math.pow(1 - progress, 3);

            let yPos = startY + (index * lineHeight);
            let displayText = line;

            if (animType === 'staggerSlide') {
                ctx.globalAlpha = ease;
                yPos += (1 - ease) * 35;
            } else if (animType === 'typewriter') {
                const charCount = Math.floor(line.length * Math.min(1, lineElapsed / 0.9));
                displayText = line.substring(0, charCount);
            } else if (animType === 'cinematicBlur') {
                ctx.globalAlpha = ease;
                ctx.filter = `blur(${(1 - ease) * 8}px)`;
            } else if (animType === 'zoomGlow') {
                ctx.globalAlpha = ease;
                const scale = 0.88 + (0.12 * ease);
                ctx.translate(canvas.width / 2, yPos);
                ctx.scale(scale, scale);
                ctx.translate(-canvas.width / 2, -yPos);
                ctx.shadowColor = accentColor;
                ctx.shadowBlur = 18;
            }

            if (animType !== 'zoomGlow') {
                ctx.shadowColor = "rgba(0,0,0,0.9)";
                ctx.shadowBlur = 12;
                ctx.shadowOffsetX = 2;
                ctx.shadowOffsetY = 2;
            }

            ctx.fillStyle = textColor;
            ctx.fillText(displayText, canvas.width / 2, yPos);
            ctx.restore();
        });
    }

    requestAnimationFrame(drawFrame);
}
requestAnimationFrame(drawFrame);

// ভিডিও এক্সপোর্ট ও ডাউনলোড
exportBtn.addEventListener('click', () => {
    if (!mediaPlayer.src) return alert("আগে MP3 বা MP4 ফাইল আপলোড করুন!");
    if (syncedData.length === 0) return alert("আগে গানের সাথে লিরিক্স সিঙ্ক করুন!");
    
    setupAudioContext();
    mediaPlayer.currentTime = 0;
    mediaPlayer.play();
    statusText.innerText = "HD ভিডিও রেকর্ড হচ্ছে... গান শেষ হওয়া পর্যন্ত অপেক্ষা করুন।";

    const canvasStream = canvas.captureStream(30);
    const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioDest.stream.getAudioTracks()
    ]);

    const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm' });
    const chunks = [];

    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'cinematic-lyrics-video.webm';
        a.click();
        statusText.innerText = "ডাউনলোড সম্পন্ন হয়েছে!";
    };

    recorder.start();
    mediaPlayer.onended = () => recorder.stop();
});

