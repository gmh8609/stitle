const mediaInput = document.getElementById('mediaInput');
const lyricsInput = document.getElementById('lyricsInput');
const mediaPlayer = document.getElementById('mediaPlayer');
const canvas = document.getElementById('videoCanvas');
const ctx = canvas.getContext('2d');
const syncBtn = document.getElementById('syncBtn');
const exportBtn = document.getElementById('exportBtn');
const statusText = document.getElementById('statusText');

let stanzas = [];
let syncedData = [];
let currentIndex = 0;
let isVideo = false;
let audioSourceConnected = false;

// ১. মিডিয়া ফাইল লোড করা
mediaInput.addEventListener('change', function(e) {
    const file = e.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    mediaPlayer.src = url;
    isVideo = file.type.startsWith('video/');
    statusText.innerText = "ফাইল লোড হয়েছে। লিরিক্স লিখে Play চাপুন।";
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
    syncedData = [];
    currentIndex = 0;
});

// ৩. টাইম সিঙ্কিং ফাংশন
function syncNextStanza() {
    if (stanzas.length === 0) {
        alert("আগে লিরিক্স বক্সে টেক্সট লিখুন!");
        return;
    }
    if (currentIndex < stanzas.length) {
        syncedData.push({
            time: mediaPlayer.currentTime,
            lines: stanzas[currentIndex]
        });
        const previewLine = stanzas[currentIndex][0];
        statusText.innerText = `স্তবক সিঙ্ক হয়েছে (${currentIndex + 1}/${stanzas.length}): "${previewLine}..."`;
        currentIndex++;
    } else {
        statusText.innerText = "সব স্তবক সিঙ্ক করা শেষ! এখন ভিডিও ডাউনলোড করতে পারেন।";
    }
}

syncBtn.addEventListener('click', syncNextStanza);
document.addEventListener('keydown', (e) => {
    if (e.code === 'Space' && document.activeElement !== lyricsInput) {
        e.preventDefault();
        syncNextStanza();
    }
});

// ৪. ক্যানভাসে ফ্রেম আঁকা (Render Loop)
function drawFrame() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // ব্যাকগ্রাউন্ড বা ভিডিও আঁকা
    if (isVideo && mediaPlayer.readyState >= 2) {
        ctx.drawImage(mediaPlayer, 0, 0, canvas.width, canvas.height);
    } else {
        ctx.fillStyle = document.getElementById('bgColor').value;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    // বর্তমান সময়ের স্তবক খুঁজে বের করা
    const currentTime = mediaPlayer.currentTime;
    let activeLines = null;
    for (let i = 0; i < syncedData.length; i++) {
        if (currentTime >= syncedData[i].time) {
            activeLines = syncedData[i].lines;
        }
    }

    // পুরো স্তবক এবং লাইন স্পেসিং অনুযায়ী আঁকা
    if (activeLines && activeLines.length > 0) {
        const fontSize = parseInt(document.getElementById('fontSize').value) || 36;
        const lineSpacing = parseInt(document.getElementById('lineSpacing').value) || 0;
        const fontWeight = document.getElementById('fontWeight').value;
        const textColor = document.getElementById('textColor').value;
        const position = document.getElementById('textPosition').value;

        ctx.font = `${fontWeight} ${fontSize}px 'SolaimanLipi', 'Kalpurush', Arial, sans-serif`;
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.shadowColor = "rgba(0,0,0,0.85)";
        ctx.shadowBlur = 10;
        ctx.shadowOffsetX = 2;
        ctx.shadowOffsetY = 2;

        const lineHeight = fontSize + lineSpacing;
        const totalBlockHeight = activeLines.length * lineHeight - lineSpacing;

        let startY;
        if (position === 'center') {
            startY = (canvas.height - totalBlockHeight) / 2 + fontSize / 2;
        } else if (position === 'top') {
            startY = 80 + fontSize / 2;
        } else {
            startY = canvas.height - totalBlockHeight - 60 + fontSize / 2;
        }

        activeLines.forEach((line, index) => {
            const yPos = startY + (index * lineHeight);
            ctx.fillText(line, canvas.width / 2, yPos);
        });

        ctx.shadowBlur = 0;
        ctx.shadowOffsetX = 0;
        ctx.shadowOffsetY = 0;
    }

    requestAnimationFrame(drawFrame);
}
drawFrame();

// ৫. ভিডিও এক্সপোর্ট ও ডাউনলোড
exportBtn.addEventListener('click', () => {
    if (!mediaPlayer.src) return alert("আগে অডিও বা ভিডিও আপলোড করুন!");
    
    mediaPlayer.currentTime = 0;
    mediaPlayer.play();
    statusText.innerText = "ভিডিও রেকর্ড হচ্ছে... শেষ হওয়া পর্যন্ত অপেক্ষা করুন।";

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
        a.download = 'stanza-video.webm';
        a.click();
        statusText.innerText = "ডাউনলোড সম্পন্ন হয়েছে!";
    };

    recorder.start();
    mediaPlayer.onended = () => {
        recorder.stop();
    };
});
