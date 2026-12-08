const mediaInput = document.getElementById('mediaInput');
const lyricsInput = document.getElementById('lyricsInput');
const mediaPlayer = document.getElementById('mediaPlayer');
const canvas = document.getElementById('videoCanvas');
const ctx = canvas.getContext('2d');
const syncBtn = document.getElementById('syncBtn');
const resetBtn = document.getElementById('resetBtn');
const exportBtn = document.getElementById('exportBtn');
const statusText = document.getElementById('statusText');
const syncList = document.getElementById('syncList');

let stanzas = [];
let syncedData = [];
let currentIndex = 0;
let isVideo = false;
let audioSourceConnected = false;

// ১. অডিও বা ভিডিও ফাইল লোড করা
mediaInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    mediaPlayer.src = url;
    isVideo = file.type.startsWith('video/');
    statusText.innerText = "ফাইল লোড হয়েছে। লিরিক্স লিখে Play চাপুন এবং গানের সাথে সিঙ্ক করুন।";
});

// ২. ফাঁকা লাইন (Double Enter) অনুযায়ী স্তবক ভাগ করা
function parseStanzas() {
    const rawText = lyricsInput.value.trim();
    if (!rawText) {
        stanzas = [];
        return;
    }
    stanzas = rawText.split(/\n\s*\n/).map(block => 
        block.split('\n').map(l => l.trim()).filter(l => l !== '')
    ).filter(block => block.length > 0);
}

lyricsInput.addEventListener('input', function() {
    parseStanzas();
    resetSync();
});

// রিসেট ফাংশন
function resetSync() {
    syncedData = [];
    currentIndex = 0;
    syncList.innerHTML = "সিঙ্ক করা সময়ের তালিকা এখানে দেখা যাবে...";
    statusText.innerText = `মোট ${stanzas.length}টি স্তবক পাওয়া গেছে। গান প্লে করে সিঙ্ক শুরু করুন।`;
}
resetBtn.addEventListener('click', () => {
    mediaPlayer.currentTime = 0;
    resetSync();
});

// সময়কে মিনিট:সেকেন্ড ফরম্যাটে দেখানো
function formatTime(sec) {
    const m = Math.floor(sec / 60);
    const s = (sec % 60).toFixed(1);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
}

// ৩. টাইম সিঙ্কিং ফাংশন
function syncNextStanza() {
    if (stanzas.length === 0) {
        parseStanzas();
        if (stanzas.length === 0) return alert("আগে লিরিক্স বক্সে টেক্সট লিখুন!");
    }
    if (currentIndex < stanzas.length) {
        const currentTime = mediaPlayer.currentTime;
        syncedData.push({
            time: currentTime,
            lines: stanzas[currentIndex]
        });
        
        updateSyncListUI();
        const previewLine = stanzas[currentIndex][0];
        statusText.innerText = `সিঙ্ক হয়েছে (${currentIndex + 1}/${stanzas.length}): "${previewLine}..."`;
        currentIndex++;
    } else {
        statusText.innerText = "সব স্তবক সিঙ্ক করা শেষ! এখন ভিডিও প্লে করে প্রিভিউ দেখুন বা ডাউনলোড করুন।";
    }
}

function updateSyncListUI() {
    syncList.innerHTML = syncedData.map((item, idx) => 
        `<div class="sync-item"><span><b>#${idx + 1}</b> ${item.lines[0].substring(0, 25)}...</span> <span>⏱️ ${formatTime(item.time)}</span></div>`
    ).join('');
    syncList.scrollTop = syncList.scrollHeight;
}

syncBtn.addEventListener('click', syncNextStanza);
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && document.activeElement !== lyricsInput) {
        e.preventDefault();
        syncNextStanza();
    }
});

// ৪. ক্যানভাসে অ্যানিমেশনসহ ফ্রেম আঁকা (Render Loop)
function drawFrame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // ব্যাকগ্রাউন্ড বা ভিডিও আঁকা
    if (isVideo && mediaPlayer.readyState >= 2) {
        ctx.drawImage(mediaPlayer, 0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = document.getElementById('bgColor').value;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // বর্তমান সময়ের সক্রিয় স্তবক খুঁজে বের করা
    const currentTime = mediaPlayer.currentTime;
    let activeItem = null;
    for (let i = 0; i < syncedData.length; i++) {
        if (currentTime >= syncedData[i].time) {
            activeItem = syncedData[i];
        }
    }

    // অ্যানিমেশন ক্যালকুলেশন ও টেক্সট আঁকা
    if (activeItem && activeItem.lines.length > 0) {
        const fontSize = parseInt(document.getElementById('fontSize').value) || 38;
        const lineSpacing = parseInt(document.getElementById('lineSpacing').value) || 0;
        const fontWeight = document.getElementById('fontWeight').value;
        const fontFamily = document.getElementById('fontFamily').value;
        const textColor = document.getElementById('textColor').value;
        const position = document.getElementById('textPosition').value;
        const animType = document.getElementById('animationType').value;

        // স্তবক শুরু হওয়ার পর কত সময় পার হয়েছে (অ্যানিমেশন ডিউরেশন: 0.6 সেকেন্ড)
        const elapsed = currentTime - activeItem.time;
        const animDuration = 0.6;
        const progress = Math.min(1, Math.max(0, elapsed / animDuration));
        // Smooth ease-out curve
        const ease = 1 - Math.pow(1 - progress, 3);

        ctx.save();

        // অ্যানিমেশন ইফেক্ট প্রয়োগ
        let yOffset = 0;
        if (animType === 'fade') {
            ctx.globalAlpha = ease;
        } else if (animType === 'slideUp') {
            ctx.globalAlpha = ease;
            yOffset = (1 - ease) * 35; // নিচ থেকে ৩৫ পিক্সেল উপরে উঠবে
        } else if (animType === 'zoom') {
            ctx.globalAlpha = ease;
            const scale = 0.85 + (0.15 * ease);
            ctx.translate(canvas.width / 2, canvas.height / 2);
            ctx.scale(scale, scale);
            ctx.translate(-canvas.width / 2, -canvas.height / 2);
        }

        ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 12;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        const lineHeight = fontSize + lineSpacing;
        const totalBlockHeight = activeItem.lines.length * lineHeight - lineSpacing;

        let startY;
        if (position === 'center') {
            startY = (canvas.height - totalBlockHeight) / 2 + fontSize / 2;
        } else if (position === 'top') {
            startY = 80 + fontSize / 2;
        } else {
            startY = canvas.height - totalBlockHeight - 60 + fontSize / 2;
        }

        activeItem.lines.forEach((line, index) => {
            const yPos = startY + (index * lineHeight) + yOffset;
            ctx.fillText(line, canvas.width / 2, yPos);
        });

        ctx.restore();
    }

    requestAnimationFrame(drawFrame);
}
drawFrame();

// ৫. ভিডিও এক্সপোর্ট ও ডাউনলোড
exportBtn.addEventListener('click', () => {
    if (!mediaPlayer.src) return alert("আগে অডিও বা ভিডিও আপলোড করুন!");
    if (syncedData.length === 0) return alert("আগে গানের সাথে লিরিক্স সিঙ্ক করুন!");
    
    mediaPlayer.currentTime = 0;
    mediaPlayer.play();
    statusText.innerText = "ভিডিও রেকর্ড হচ্ছে... অডিও শেষ হওয়া পর্যন্ত অপেক্ষা করুন।";

    const canvasStream = canvas.captureStream(30);
    
    if (!audioSourceConnected) {
        const audioCtx = new AudioContext();
        const source = audioCtx.createMediaElementSource(mediaPlayer);
        const dest = audioCtx.createMediaStreamDestination();
        source.connect(dest);
        source.connect(audioCtx.destination);
        window.combinedAudioTrack = dest.stream.getAudioTracks()[0];
        audioSourceConnected = true;
    }

    const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        window.combinedAudioTrack
    ]);

    const recorder = new MediaRecorder(combinedStream, { mimeType: 'video/webm' });
    const chunks = [];

    recorder.ondataavailable = e => chunks.push(e.data);
    recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'animated-lyrics-video.webm';
        a.click();
        statusText.innerText = "ডাউনলোড সম্পন্ন হয়েছে!";
    };

    recorder.start();
    mediaPlayer.onended = () => {
        recorder.stop();
    };
});
