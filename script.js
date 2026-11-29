const barraPhotos = [
  "photo-1.jpeg", "photo-2.jpeg", "photo-3.jpeg", "photo-4.jpeg",
  "photo-5.jpeg", "photo-6.jpeg", "photo-7.jpeg", "photo-8.jpeg",
  "photo-9.jpeg", "photo-10.jpeg", "photo-11.jpeg", "photo-12.jpeg",
  "photo-13.jpeg", "photo-14.jpeg", "photo-15.jpeg", "photo-16.jpeg",
  "photo-17.jpeg", "photo-18.jpeg", "photo-19.jpeg", "photo-20.jpeg",
  "photo-21.jpeg", "photo-22.jpeg", "photo-23.jpeg", "photo-24.jpeg",
  "photo-25.jpeg", "photo-26.jpeg", "photo-27.jpeg", "photo-28.jpeg",
  "photo-29.jpeg", "photo-30.jpeg", "photo-31.jpeg", "photo-32.jpeg",
  "photo-33.jpeg", "photo-34.jpeg"
];

const ayopPhotos = [
  "ayop-photo-1.jpeg", "ayop-photo-2.jpeg", "ayop-photo-3.jpeg",
  "ayop-photo-4.jpeg", "ayop-photo-5.jpeg", "ayop-photo-6.jpeg",
  "ayop-photo-7.jpeg"
];

const santosPhotos = [
  "santos-photo-1.png", "santos-photo-2.png", "santos-photo-3.png",
  "santos-photo-4.png", "santos-photo-5.png", "santos-photo-6.png",
  "santos-photo-7.png", "santos-photo-8.png", "santos-photo-9.png",
  "santos-photo-10.png",
  "krace-photo-1.png", "krace-photo-2.png", "krace-photo-3.png",
  "krace-photo-4.png", "krace-photo-5.png", "krace-photo-6.png",
  "santos-photo-17.png", "santos-photo-18.png", "santos-photo-19.png",
  "santos-photo-20.png"
];

const galleries = {
  barra: { photos: barraPhotos, element: document.getElementById("galleryGrid") },
  ayop: { photos: ayopPhotos, element: document.getElementById("ayopGalleryGrid") },
  santos: { photos: santosPhotos, element: document.getElementById("santosGalleryGrid") }
};

const photoDetails = new Map();

function randomItem(items) {
  return items[Math.floor(Math.random() * items.length)];
}

function createPhotoDetails(index) {
  const firstDate = Date.UTC(2018, 0, 1);
  const lastDate = Date.UTC(2025, 11, 31);
  const timestamp = firstDate + Math.random() * (lastDate - firstDate);

  return {
    title: String(index + 1),
    date: new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric"
    }).format(new Date(timestamp)),
  };
}

Object.values(galleries).forEach(({ photos }) => {
  photos.forEach((photo, index) => photoDetails.set(photo, createPhotoDetails(index)));
});

const lightbox = document.getElementById("lightbox");
const lightboxImage = document.getElementById("lightboxImage");
const lightboxImageFrame = document.getElementById("lightboxImageFrame");
const drawingCanvas = document.getElementById("drawingCanvas");
const drawingContext = drawingCanvas.getContext("2d");
const zoomOutButton = document.getElementById("zoomOut");
const zoomInButton = document.getElementById("zoomIn");
const zoomLevel = document.getElementById("zoomLevel");
const panToggle = document.getElementById("panToggle");
const drawingColor = document.getElementById("drawingColor");
const drawingSize = document.getElementById("drawingSize");
const photoDrawings = new Map();
const MIN_PHOTO_ZOOM = 1;
const MAX_PHOTO_ZOOM = 3;
const PHOTO_ZOOM_STEP = 0.25;
let currentIndex = 0;
let activePhotos = barraPhotos;
let drawingMode = "pen";
let photoZoom = MIN_PHOTO_ZOOM;
let photoPanX = 0;
let photoPanY = 0;
let panMode = false;
let activePan = null;
let activeStroke = null;
let activePointerId = null;

function getCurrentPhotoStrokes() {
  const photo = activePhotos[currentIndex];
  if (!photoDrawings.has(photo)) photoDrawings.set(photo, []);
  return photoDrawings.get(photo);
}

function redrawPhoto() {
  const width = drawingCanvas.clientWidth;
  const height = drawingCanvas.clientHeight;
  if (!width || !height) return;

  const pixelRatio = window.devicePixelRatio || 1;
  const pixelWidth = Math.max(1, Math.round(width * pixelRatio));
  const pixelHeight = Math.max(1, Math.round(height * pixelRatio));
  if (drawingCanvas.width !== pixelWidth || drawingCanvas.height !== pixelHeight) {
    drawingCanvas.width = pixelWidth;
    drawingCanvas.height = pixelHeight;
  }

  drawingContext.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  drawingContext.clearRect(0, 0, width, height);

  const photo = activePhotos[currentIndex];
  const strokes = photoDrawings.get(photo) || [];
  strokes.forEach((stroke) => {
    drawingContext.globalCompositeOperation = stroke.mode === "eraser" ? "destination-out" : "source-over";
    drawingContext.strokeStyle = stroke.color;
    drawingContext.fillStyle = stroke.color;
    drawingContext.lineWidth = Math.max(1, stroke.size * width);
    drawingContext.lineCap = "round";
    drawingContext.lineJoin = "round";

    if (stroke.points.length === 1) {
      const point = stroke.points[0];
      drawingContext.beginPath();
      drawingContext.arc(point.x * width, point.y * height, drawingContext.lineWidth / 2, 0, Math.PI * 2);
      drawingContext.fill();
      return;
    }

    drawingContext.beginPath();
    drawingContext.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
    stroke.points.slice(1).forEach((point) => {
      drawingContext.lineTo(point.x * width, point.y * height);
    });
    drawingContext.stroke();
  });
  drawingContext.globalCompositeOperation = "source-over";
}

function resizeDrawingCanvas() {
  requestAnimationFrame(() => {
    clampPhotoPan();
    redrawPhoto();
  });
}

function updateDrawingCursor() {
  drawingCanvas.style.cursor = panMode
    ? activePan ? "grabbing" : "grab"
    : drawingMode === "eraser" ? "cell" : "crosshair";
}

function clampPhotoPan() {
  const maxX = Math.max(0, (lightboxImageFrame.clientWidth * (photoZoom - 1)) / 2);
  const maxY = Math.max(0, (lightboxImageFrame.clientHeight * (photoZoom - 1)) / 2);
  photoPanX = Math.max(-maxX, Math.min(maxX, photoPanX));
  photoPanY = Math.max(-maxY, Math.min(maxY, photoPanY));
  lightboxImageFrame.style.setProperty("--photo-pan-x", `${photoPanX}px`);
  lightboxImageFrame.style.setProperty("--photo-pan-y", `${photoPanY}px`);
}

function setPanMode(enabled) {
  panMode = enabled && photoZoom > MIN_PHOTO_ZOOM;
  panToggle.setAttribute("aria-pressed", String(panMode));
  updateDrawingCursor();
}

function setPhotoZoom(zoom) {
  photoZoom = Math.max(MIN_PHOTO_ZOOM, Math.min(MAX_PHOTO_ZOOM, zoom));
  clampPhotoPan();
  lightboxImageFrame.style.setProperty("--photo-zoom", String(photoZoom));
  zoomLevel.textContent = `${Math.round(photoZoom * 100)}%`;
  zoomOutButton.disabled = photoZoom === MIN_PHOTO_ZOOM;
  zoomInButton.disabled = photoZoom === MAX_PHOTO_ZOOM;
  panToggle.disabled = photoZoom === MIN_PHOTO_ZOOM;
  if (panToggle.disabled) setPanMode(false);
}

zoomOutButton.addEventListener("click", () => setPhotoZoom(photoZoom - PHOTO_ZOOM_STEP));
zoomInButton.addEventListener("click", () => setPhotoZoom(photoZoom + PHOTO_ZOOM_STEP));
panToggle.addEventListener("click", () => setPanMode(!panMode));

function updateLightboxPhoto() {
  const photo = activePhotos[currentIndex];
  const details = photoDetails.get(photo);
  activeStroke = null;
  activePan = null;
  activePointerId = null;
  lightboxImageFrame.classList.remove("panning");
  setPhotoZoom(MIN_PHOTO_ZOOM);
  lightboxImage.src = `assets/${photo}`;
  lightboxImage.alt = `Photo ${details.title}`;
  document.getElementById("lightboxTitle").textContent = details.title;
  document.getElementById("lightboxDate").textContent = details.date;
  resizeDrawingCanvas();
}

lightboxImage.addEventListener("load", resizeDrawingCanvas);

drawingCanvas.addEventListener("pointerdown", (event) => {
  if (event.button !== 0 || !lightbox.classList.contains("open")) return;
  const bounds = drawingCanvas.getBoundingClientRect();
  const canvasWidth = drawingCanvas.clientWidth;
  if (!bounds.width || !bounds.height || !canvasWidth) return;

  event.preventDefault();
  if (panMode && photoZoom > MIN_PHOTO_ZOOM) {
    activePan = {
      startX: event.clientX,
      startY: event.clientY,
      panX: photoPanX,
      panY: photoPanY
    };
    activePointerId = event.pointerId;
    lightboxImageFrame.classList.add("panning");
    drawingCanvas.setPointerCapture(event.pointerId);
    updateDrawingCursor();
    return;
  }

  activeStroke = {
    mode: drawingMode,
    color: drawingColor.value,
    size: Number(drawingSize.value) / canvasWidth,
    points: [{
      x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
      y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
    }]
  };
  activePointerId = event.pointerId;
  getCurrentPhotoStrokes().push(activeStroke);
  drawingCanvas.setPointerCapture(event.pointerId);
  redrawPhoto();
});

drawingCanvas.addEventListener("pointermove", (event) => {
  if (activePan && event.pointerId === activePointerId) {
    photoPanX = activePan.panX + event.clientX - activePan.startX;
    photoPanY = activePan.panY + event.clientY - activePan.startY;
    clampPhotoPan();
    return;
  }
  if (!activeStroke || event.pointerId !== activePointerId) return;
  const bounds = drawingCanvas.getBoundingClientRect();
  activeStroke.points.push({
    x: Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width)),
    y: Math.max(0, Math.min(1, (event.clientY - bounds.top) / bounds.height))
  });
  redrawPhoto();
});

function finishDrawing(event) {
  if (event.pointerId !== activePointerId) return;
  if (activePan) {
    activePan = null;
    activePointerId = null;
    lightboxImageFrame.classList.remove("panning");
    updateDrawingCursor();
    return;
  }
  if (!activeStroke) return;
  activeStroke = null;
  activePointerId = null;
}

drawingCanvas.addEventListener("pointerup", finishDrawing);
drawingCanvas.addEventListener("pointercancel", finishDrawing);
window.addEventListener("resize", resizeDrawingCanvas);

const penTool = document.getElementById("penTool");
const eraserTool = document.getElementById("eraserTool");
function setDrawingMode(mode) {
  drawingMode = mode;
  penTool.classList.toggle("active", mode === "pen");
  eraserTool.classList.toggle("active", mode === "eraser");
  penTool.setAttribute("aria-pressed", String(mode === "pen"));
  eraserTool.setAttribute("aria-pressed", String(mode === "eraser"));
  updateDrawingCursor();
}

penTool.addEventListener("click", () => setDrawingMode("pen"));
eraserTool.addEventListener("click", () => setDrawingMode("eraser"));
document.getElementById("drawingSize").addEventListener("input", (event) => {
  document.getElementById("drawingSizeValue").textContent = event.currentTarget.value;
});
document.getElementById("undoDrawing").addEventListener("click", () => {
  getCurrentPhotoStrokes().pop();
  redrawPhoto();
});
document.getElementById("clearDrawing").addEventListener("click", () => {
  photoDrawings.set(activePhotos[currentIndex], []);
  redrawPhoto();
});

function renderGallery(galleryName, filter = "") {
  const { photos, element: gallery } = galleries[galleryName];
  const query = filter.trim().toLowerCase();
  const visible = photos
    .map((file, index) => ({ file, index, title: `Portrait ${String(index + 1).padStart(2, "0")}` }))
    .filter((photo) => photo.title.toLowerCase().includes(query));

  if (!visible.length) {
    gallery.innerHTML = '<div class="empty-state">NO PORTRAITS FOUND</div>';
    return;
  }

  gallery.innerHTML = visible.map((photo) => `
    <article class="gallery-card" tabindex="0" role="button"
      aria-label="Open ${photo.title}" data-index="${photo.index}">
      <img src="assets/${photo.file}" alt="Gallery image ${photo.index + 1}" loading="lazy">
    </article>
  `).join("");

  gallery.querySelectorAll(".gallery-card").forEach((card) => {
    card.addEventListener("mouseenter", () => card.classList.add("zoomed"));
    card.addEventListener("mouseleave", () => {
      card.classList.remove("zoomed");
    });
    card.addEventListener("click", () => openLightbox(Number(card.dataset.index), photos));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox(Number(card.dataset.index), photos);
      }
    });
  });
}

function openLightbox(index, photoSet = activePhotos) {
  activePhotos = photoSet;
  currentIndex = (index + activePhotos.length) % activePhotos.length;
  lightboxImageFrame.classList.remove("slide-from-left", "slide-from-right");
  updateLightboxPhoto();
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.classList.add("no-scroll");
  document.getElementById("lightboxClose").focus();
}

function navigateLightbox(direction) {
  currentIndex = (currentIndex + direction + activePhotos.length) % activePhotos.length;
  lightboxImageFrame.classList.remove("slide-from-left", "slide-from-right");
  void lightboxImageFrame.offsetWidth;
  updateLightboxPhoto();
  lightboxImageFrame.classList.add(direction > 0 ? "slide-from-right" : "slide-from-left");
}

function closeLightbox() {
  activeStroke = null;
  activePan = null;
  activePointerId = null;
  lightboxImageFrame.classList.remove("panning");
  setPhotoZoom(MIN_PHOTO_ZOOM);
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
  document.body.classList.remove("no-scroll");
}

document.getElementById("lightboxClose").addEventListener("click", closeLightbox);
document.getElementById("prevImage").addEventListener("click", () => navigateLightbox(-1));
document.getElementById("nextImage").addEventListener("click", () => navigateLightbox(1));
lightbox.addEventListener("click", (event) => {
  if (event.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", (event) => {
  if (!lightbox.classList.contains("open")) return;
  if (event.key === "Escape") closeLightbox();
  if (event.target instanceof HTMLElement && event.target.closest(".drawing-toolkit, .lightbox-zoom-controls")) return;
  if (event.key === "ArrowLeft") navigateLightbox(-1);
  if (event.key === "ArrowRight") navigateLightbox(1);
});

const menuToggle = document.getElementById("menuToggle");
const menuPanel = document.getElementById("menuPanel");
menuToggle.addEventListener("click", () => {
  const open = menuPanel.classList.toggle("open");
  menuToggle.classList.toggle("active", open);
  menuToggle.setAttribute("aria-expanded", String(open));
  menuPanel.setAttribute("aria-hidden", String(!open));
});
menuPanel.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => {
  menuPanel.classList.remove("open");
  menuToggle.classList.remove("active");
  menuToggle.setAttribute("aria-expanded", "false");
  menuPanel.setAttribute("aria-hidden", "true");
}));

document.querySelectorAll(".wave-text").forEach((heading) => {
  const label = heading.textContent;
  heading.setAttribute("aria-label", label);
  heading.replaceChildren();
  let waveIndex = 0;

  label.split(/(\s+)/).forEach((word) => {
    if (!word) return;
    if (/^\s+$/.test(word)) {
      heading.appendChild(document.createTextNode(word));
      return;
    }

    const wordElement = document.createElement("span");
    wordElement.className = "wave-word";
    wordElement.setAttribute("aria-hidden", "true");
    for (const character of word) {
      const letter = document.createElement("span");
      letter.className = "wave-letter";
      letter.textContent = character;
      letter.style.setProperty("--wave-index", waveIndex);
      wordElement.appendChild(letter);
      waveIndex += 1;
    }
    heading.appendChild(wordElement);
  });
});

const categoryGrid = document.querySelector(".category-grid");
const categoryCards = Array.from(categoryGrid.querySelectorAll(".category-card"));
const galleryPointer = document.getElementById("galleryPointer");
let galleryPointerIndex = 0;
let galleryPointerDirection = 1;
let galleryPointerFollowing = false;
let galleryPointerTimer;

function moveGalleryPointerTo(index) {
  const card = categoryCards[index];
  galleryPointer.style.left = `${card.offsetLeft + card.offsetWidth / 2}px`;
  galleryPointer.style.top = `${card.offsetTop - 56}px`;
}

function patrolGalleryPointer() {
  if (galleryPointerFollowing) return;

  let nextIndex = galleryPointerIndex + galleryPointerDirection;
  if (nextIndex < 0 || nextIndex >= categoryCards.length) {
    galleryPointerDirection *= -1;
    nextIndex = galleryPointerIndex + galleryPointerDirection;
  }
  galleryPointerIndex = nextIndex;
  moveGalleryPointerTo(galleryPointerIndex);
  galleryPointerTimer = window.setTimeout(patrolGalleryPointer, 1500);
}

moveGalleryPointerTo(galleryPointerIndex);
galleryPointerTimer = window.setTimeout(patrolGalleryPointer, 1000);
window.addEventListener("resize", () => moveGalleryPointerTo(galleryPointerIndex));

categoryCards.forEach((card, index) => {
  card.addEventListener("mouseenter", () => {
    window.clearTimeout(galleryPointerTimer);
    galleryPointerFollowing = true;
    galleryPointerIndex = index;
    categoryGrid.classList.add("card-hovering");
    moveGalleryPointerTo(index);
  });
  card.addEventListener("mouseleave", (event) => {
    const nextCard = event.relatedTarget && typeof event.relatedTarget.closest === "function"
      ? event.relatedTarget.closest(".category-card")
      : null;
    if (!nextCard || !categoryGrid.contains(nextCard)) {
      categoryGrid.classList.remove("card-hovering");
      galleryPointerFollowing = false;
      galleryPointerTimer = window.setTimeout(patrolGalleryPointer, 700);
    }
  });
});

const musicTracks = [
  { card: ".category-barra", source: "barramusic.mp3", cover: "barraAlbumArt", name: "Barra" },
  { card: ".category-ayop", source: "ayopmusic.mp3", cover: "ayopAlbumArt", name: "Ayop" },
  { card: ".category-krace", source: "santosmusic.mp3", cover: "santosAlbumArt", name: "Santos" }
];
const MUSIC_FADE_SECONDS = 0.8;
const musicPlayerControls = new Map();
let activeMusicTrack = null;
let selectedGalleryTrack = null;
let pendingGalleryTrack = null;
let pendingGalleryNavigationTimer;

function activateMusicTrack(trackName, persistSelection = false) {
  const player = musicPlayerControls.get(trackName);
  if (!player) return;
  if (persistSelection) selectedGalleryTrack = trackName;

  if (activeMusicTrack && activeMusicTrack !== trackName) {
    musicPlayerControls.get(activeMusicTrack).pause();
  }
  activeMusicTrack = trackName;
  if (!player.isPlaying()) player.play();
}

function pauseActiveMusicTrack(trackName) {
  if (activeMusicTrack !== trackName) return;
  musicPlayerControls.get(trackName).pause();
  activeMusicTrack = null;
  if (selectedGalleryTrack) activateMusicTrack(selectedGalleryTrack);
}

const galleryTracksByHash = new Map([
  ["#barra-gallery", "Barra"],
  ["#ayop-gallery", "Ayop"],
  ["#santos-gallery", "Santos"]
]);

function syncMusicToGallery(hash) {
  const trackName = galleryTracksByHash.get(hash);
  if (trackName) {
    pendingGalleryTrack = trackName;
    window.clearTimeout(pendingGalleryNavigationTimer);
    pendingGalleryNavigationTimer = window.setTimeout(() => {
      pendingGalleryTrack = null;
      updateMusicForScrollPosition();
    }, 3000);
    activateMusicTrack(trackName, true);
  } else if (hash === "#galleries") {
    pendingGalleryTrack = null;
    window.clearTimeout(pendingGalleryNavigationTimer);
    selectedGalleryTrack = null;
    if (activeMusicTrack) pauseActiveMusicTrack(activeMusicTrack);
  }
}

function decodeSynchsafeSize(bytes, offset) {
  return (bytes[offset] << 21) | (bytes[offset + 1] << 14) |
    (bytes[offset + 2] << 7) | bytes[offset + 3];
}

function removeUnsynchronization(bytes) {
  const result = [];
  for (let index = 0; index < bytes.length; index += 1) {
    result.push(bytes[index]);
    if (bytes[index] === 0xff && bytes[index + 1] === 0x00) index += 1;
  }
  return new Uint8Array(result);
}

function getEmbeddedAlbumArt(buffer) {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) {
    throw new Error("No ID3 tag found in the MP3.");
  }

  const version = bytes[3];
  if (version < 2 || version > 4) throw new Error(`Unsupported ID3 version: ${version}.`);
  const tagEnd = Math.min(bytes.length, 10 + decodeSynchsafeSize(bytes, 6));
  let offset = 10;

  while (offset + (version === 2 ? 6 : 10) <= tagEnd) {
    const headerLength = version === 2 ? 6 : 10;
    const frameId = String.fromCharCode(...bytes.subarray(offset, offset + (version === 2 ? 3 : 4)));
    if (!frameId || frameId.includes("\0")) break;

    const size = version === 2
      ? (bytes[offset + 3] << 16) | (bytes[offset + 4] << 8) | bytes[offset + 5]
      : version === 4
        ? decodeSynchsafeSize(bytes, offset + 4)
        : new DataView(buffer).getUint32(offset + 4);
    const frameStart = offset + headerLength;
    const frameEnd = frameStart + size;
    if (size <= 0 || frameEnd > tagEnd) break;

    const isPicture = version === 2 ? frameId === "PIC" : frameId === "APIC";
    if (isPicture) {
      let payload = bytes.subarray(frameStart, frameEnd);
      const frameHasUnsync = version === 4 && (bytes[offset + 9] & 0x02);
      if ((bytes[5] & 0x80) || frameHasUnsync) payload = removeUnsynchronization(payload);
      const encoding = payload[0];
      let mime;
      let descriptionStart;
      if (version === 2) {
        const format = String.fromCharCode(...payload.subarray(1, 4));
        mime = format === "JPG" ? "image/jpeg" : format === "PNG" ? "image/png" : `image/${format.toLowerCase()}`;
        descriptionStart = 5;
      } else {
        let mimeEnd = 1;
        while (mimeEnd < payload.length && payload[mimeEnd] !== 0) mimeEnd += 1;
        mime = new TextDecoder().decode(payload.subarray(1, mimeEnd)) || "image/jpeg";
        descriptionStart = mimeEnd + 2;
      }

      const terminatorLength = encoding === 1 || encoding === 2 ? 2 : 1;
      let imageStart = descriptionStart;
      while (imageStart + terminatorLength <= payload.length) {
        const isTerminator = terminatorLength === 1
          ? payload[imageStart] === 0
          : payload[imageStart] === 0 && payload[imageStart + 1] === 0;
        if (isTerminator) {
          imageStart += terminatorLength;
          break;
        }
        imageStart += terminatorLength;
      }
      if (imageStart >= payload.length) throw new Error("The ID3 picture frame is empty.");
      return new Blob([payload.subarray(imageStart)], { type: mime });
    }

    offset = frameEnd;
  }
  throw new Error("No embedded album art found in the MP3.");
}

async function loadEmbeddedAlbumArt(track) {
  const response = await fetch(track.source);
  if (!response.ok) throw new Error(`Could not load ${track.source}: ${response.status}.`);
  const image = document.getElementById(track.cover);
  const objectUrl = URL.createObjectURL(getEmbeddedAlbumArt(await response.arrayBuffer()));
  image.src = objectUrl;
  image.alt = `${track.name}'s gallery album cover`;
}

function setupMusicPlayer(track) {
  const card = document.querySelector(track.card);
  const playButton = card.querySelector(".music-play");
  const pauseButton = card.querySelector(".music-pause");
  const vinyl = card.querySelector(".vinyl-record");
  const status = card.querySelector(".music-status");
  const audio = new Audio(track.source);
  audio.preload = "none";
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  let audioContext;
  let gainNode;
  let sourceNode;
  let pauseTimer;
  let vinylFrame = null;
  let vinylLastFrame = 0;
  let vinylAngle = 0;
  let vinylSpeed = 0;
  let vinylTargetSpeed = 0;
  let wantsPlayback = false;
  let loopFadeScheduled = false;
  let gainRamp = { from: 0, to: 0, start: 0, duration: 0 };

  function animateVinyl(timestamp) {
    const elapsed = vinylLastFrame ? Math.min((timestamp - vinylLastFrame) / 1000, 0.05) : 0;
    vinylLastFrame = timestamp;

    const difference = vinylTargetSpeed - vinylSpeed;
    const speedChange = Math.min(Math.abs(difference), elapsed * 2.5);
    vinylSpeed += Math.sign(difference) * speedChange;
    vinylAngle = (vinylAngle + vinylSpeed * elapsed * 360) % 360;
    vinyl.style.transform = `rotate(${vinylAngle}deg)`;

    if (vinylSpeed !== 0 || vinylTargetSpeed !== 0) {
      vinylFrame = window.requestAnimationFrame(animateVinyl);
    } else {
      vinylFrame = null;
      vinylLastFrame = 0;
    }
  }

  function setVinylPlaying(playing) {
    if (reducedMotion.matches) return;
    vinylTargetSpeed = playing ? 1 : 0;
    if (vinylFrame === null) {
      vinylLastFrame = 0;
      vinylFrame = window.requestAnimationFrame(animateVinyl);
    }
  }

  function setGain(value, duration) {
    if (!gainNode || !audioContext) return;
    const now = audioContext.currentTime;
    const elapsed = Math.max(0, now - gainRamp.start);
    const progress = gainRamp.duration
      ? Math.min(1, elapsed / gainRamp.duration)
      : 1;
    const currentValue = gainRamp.from + (gainRamp.to - gainRamp.from) * progress;
    gainNode.gain.cancelScheduledValues(now);
    if (duration > 0) {
      gainNode.gain.setValueAtTime(currentValue, now);
      gainNode.gain.linearRampToValueAtTime(value, now + duration);
    } else {
      gainNode.gain.setValueAtTime(value, now);
    }
    gainRamp = { from: currentValue, to: value, start: now, duration };
  }

  function prepareAudioContext() {
    if (audioContext) return;
    const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextConstructor) throw new Error("This browser does not support audio fades.");
    audioContext = new AudioContextConstructor();
    sourceNode = audioContext.createMediaElementSource(audio);
    gainNode = audioContext.createGain();
    sourceNode.connect(gainNode);
    gainNode.connect(audioContext.destination);
  }

  async function playWithFade() {
    window.clearTimeout(pauseTimer);
    wantsPlayback = true;
    status.textContent = "";
    try {
      prepareAudioContext();
      await audioContext.resume();
      if (audio.paused && wantsPlayback) {
        setGain(0, 0);
        await audio.play();
      }
      if (wantsPlayback && !audio.paused) {
        setVinylPlaying(true);
        setGain(1, MUSIC_FADE_SECONDS);
      } else {
        pauseWithFade();
      }
    } catch (error) {
      wantsPlayback = false;
      setVinylPlaying(false);
      status.textContent = "Playback could not start.";
      console.error(`Could not play ${track.source}.`, error);
    }
  }

  function pauseWithFade() {
    wantsPlayback = false;
    setVinylPlaying(false);
    if (audio.paused) return;
    setGain(0, MUSIC_FADE_SECONDS / 2);
    window.clearTimeout(pauseTimer);
    pauseTimer = window.setTimeout(() => {
      audio.pause();
      loopFadeScheduled = false;
    }, MUSIC_FADE_SECONDS * 500);
  }

  playButton.addEventListener("click", () => activateMusicTrack(track.name));
  pauseButton.addEventListener("click", () => {
    if (selectedGalleryTrack === track.name) selectedGalleryTrack = null;
    pauseActiveMusicTrack(track.name);
  });
  card.addEventListener("mouseenter", () => activateMusicTrack(track.name));
  card.addEventListener("mouseleave", () => {
    if (selectedGalleryTrack !== track.name) pauseActiveMusicTrack(track.name);
  });

  audio.addEventListener("timeupdate", () => {
    if (!wantsPlayback || loopFadeScheduled || !Number.isFinite(audio.duration)) return;
    const remaining = audio.duration - audio.currentTime;
    if (remaining > 0 && remaining <= MUSIC_FADE_SECONDS) {
      loopFadeScheduled = true;
      setGain(0, remaining);
    }
  });

  audio.addEventListener("ended", async () => {
    if (!wantsPlayback) return;
    loopFadeScheduled = false;
    audio.currentTime = 0;
    try {
      setGain(0, 0);
      await audio.play();
      if (wantsPlayback) setGain(1, MUSIC_FADE_SECONDS);
      else pauseWithFade();
    } catch (error) {
      wantsPlayback = false;
      setVinylPlaying(false);
      status.textContent = "Playback could not continue.";
      console.error(`Could not repeat ${track.source}.`, error);
    }
  });

  musicPlayerControls.set(track.name, {
    play: playWithFade,
    pause: pauseWithFade,
    isPlaying: () => wantsPlayback
  });

  loadEmbeddedAlbumArt(track).catch((error) => {
    status.textContent = "Album art is unavailable.";
    console.error(`Could not read album art from ${track.source}.`, error);
  });
}

musicTracks.forEach(setupMusicPlayer);
document.querySelectorAll(".category-action, .menu-panel a").forEach((link) => {
  link.addEventListener("click", () => syncMusicToGallery(link.hash));
});
window.addEventListener("hashchange", () => syncMusicToGallery(window.location.hash));

const gallerySections = Array.from(document.querySelectorAll(".gallery-section")).map((section) => ({
  element: section,
  trackName: galleryTracksByHash.get(`#${section.id}`)
}));

function updateMusicForScrollPosition() {
  const focusPosition = window.innerHeight * 0.35;
  const activeSection = gallerySections.find(({ element }) => {
    const bounds = element.getBoundingClientRect();
    return bounds.top <= focusPosition && bounds.bottom > focusPosition;
  });

  if (pendingGalleryTrack) {
    if (!activeSection || activeSection.trackName !== pendingGalleryTrack) return;
    pendingGalleryTrack = null;
    window.clearTimeout(pendingGalleryNavigationTimer);
  }

  if (activeSection) {
    activateMusicTrack(activeSection.trackName, true);
    return;
  }

  const firstSection = gallerySections[0].element.getBoundingClientRect();
  const lastSection = gallerySections[gallerySections.length - 1].element.getBoundingClientRect();
  if (focusPosition < firstSection.top || focusPosition >= lastSection.bottom) {
    selectedGalleryTrack = null;
    if (activeMusicTrack) pauseActiveMusicTrack(activeMusicTrack);
  }
}

let musicScrollFrame;
window.addEventListener("scroll", () => {
  if (musicScrollFrame) return;
  musicScrollFrame = window.requestAnimationFrame(() => {
    musicScrollFrame = null;
    updateMusicForScrollPosition();
  });
}, { passive: true });
window.addEventListener("resize", updateMusicForScrollPosition);

function setupGallerySearch(toggleId, wrapId, inputId, galleryName) {
  const toggle = document.getElementById(toggleId);
  const wrap = document.getElementById(wrapId);
  const input = document.getElementById(inputId);

  toggle.addEventListener("click", () => {
    const open = wrap.classList.toggle("open");
    toggle.setAttribute("aria-expanded", String(open));
    if (open) input.focus();
  });
  input.addEventListener("input", () => renderGallery(galleryName, input.value));
}

setupGallerySearch("searchToggle", "searchWrap", "searchInput", "barra");
setupGallerySearch("ayopSearchToggle", "ayopSearchWrap", "ayopSearchInput", "ayop");
setupGallerySearch("santosSearchToggle", "santosSearchWrap", "santosSearchInput", "santos");
renderGallery("barra");
renderGallery("ayop");
renderGallery("santos");

async function animateAyopGalleryIcon() {
  const icon = document.getElementById("ayopGalleryIcon");
  const switchOverlay = document.getElementById("ayopNintendoSwitch");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  if (reducedMotion.matches) return;

  const wait = (milliseconds) => new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });

  while (true) {
    icon.classList.add("is-rocking");
    await wait(1350);
    icon.classList.remove("is-rocking");

    icon.classList.add("is-shaking");
    await wait(480);
    icon.classList.remove("is-shaking");

    switchOverlay.classList.add("is-popping");
    await wait(340);
    switchOverlay.classList.remove("is-popping");
    switchOverlay.classList.add("is-visible", "is-playing");
    icon.classList.add("is-playing");

    await wait(2240);
    icon.classList.remove("is-playing");
    switchOverlay.classList.remove("is-visible", "is-playing");
    switchOverlay.classList.add("is-hiding");
    await wait(240);
    switchOverlay.classList.remove("is-hiding");
    await wait(280);
  }
}

async function animateSantosGalleryIcon() {
  const section = document.getElementById("santos-gallery");
  const slot = section.querySelector(".santos-icon-slot");
  const toolbar = section.querySelector(".gallery-toolbar");
  const title = toolbar.querySelector(".gallery-title");
  const titleText = toolbar.querySelector(".santos-title-text");
  const searchToggle = document.getElementById("santosSearchToggle");
  const icon = document.getElementById("santosGalleryIcon");
  const lightning = document.getElementById("santosLightning");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  await document.fonts.ready;

  const sectionRect = section.getBoundingClientRect();
  const slotRect = slot.getBoundingClientRect();
  const startPosition = {
    x: slotRect.left - sectionRect.left + section.scrollLeft - section.clientLeft,
    y: slotRect.top - sectionRect.top + section.scrollTop - section.clientTop
  };
  const setIconPosition = ({ x, y }) => {
    icon.style.left = `${x}px`;
    icon.style.top = `${y}px`;
  };
  const getAreaBounds = () => {
    const sectionRect = section.getBoundingClientRect();
    const titleRect = title.getBoundingClientRect();
    const titleTextRect = titleText.getBoundingClientRect();
    const searchToggleRect = searchToggle.getBoundingClientRect();
    const sectionX = (rect) => rect.left - sectionRect.left + section.scrollLeft - section.clientLeft;
    const sectionY = (rect) => rect.top - sectionRect.top + section.scrollTop - section.clientTop;
    const minX = sectionX(titleTextRect) + titleTextRect.width + 8;
    const searchEdge = Math.min(sectionX(searchToggleRect), section.clientWidth - section.clientLeft);
    const titleTop = sectionY(titleRect);
    const minY = Math.max(0, titleTop - 6);
    return {
      minX,
      maxX: Math.max(minX, searchEdge - icon.offsetWidth),
      minY,
      maxY: Math.max(minY, titleTop + titleRect.height - icon.offsetHeight + 6),
      rightEdge: searchEdge
    };
  };
  const randomPosition = () => {
    const bounds = getAreaBounds();
    const maxX = Math.max(bounds.minX, bounds.maxX - icon.offsetWidth * 0.1);
    return {
      x: Math.round(bounds.minX + Math.random() * (maxX - bounds.minX)),
      y: Math.round(bounds.minY + Math.random() * (bounds.maxY - bounds.minY))
    };
  };
  const wait = (milliseconds) => new Promise((resolve) => {
    window.setTimeout(resolve, milliseconds);
  });

  const teleportTo = async (destination) => {
    const bounds = getAreaBounds();
    const minLightningLeft = bounds.minX;
    const maxLightningLeft = Math.max(minLightningLeft, bounds.rightEdge - lightning.offsetWidth);
    const lightningLeft = Math.min(
      maxLightningLeft,
      Math.max(minLightningLeft, destination.x + (icon.offsetWidth - lightning.offsetWidth) / 2)
    );
    const lightningTop = Math.max(
      0,
      destination.y + (icon.offsetHeight - lightning.offsetHeight) / 2
    );
    lightning.style.left = `${lightningLeft}px`;
    lightning.style.top = `${lightningTop}px`;
    lightning.classList.remove("is-flashing");
    void lightning.offsetWidth;
    lightning.classList.add("is-flashing");
    await wait(50);

    icon.classList.add("is-vanishing");
    await wait(150);
    setIconPosition(destination);
    icon.classList.remove("is-vanishing");
    icon.classList.add("is-arriving");
    await wait(180);
    icon.classList.remove("is-arriving");
    lightning.classList.remove("is-flashing");
  };
  const shake = async () => {
    icon.classList.add("is-shaking");
    await wait(760);
    icon.classList.remove("is-shaking");
  };
  const idleSlide = async () => {
    const bounds = getAreaBounds();
    const currentX = Number.parseFloat(icon.style.left);
    const leftRoom = Math.max(0, currentX - bounds.minX);
    const rightRoom = Math.max(0, bounds.maxX - currentX - icon.offsetWidth * 0.1);
    icon.style.setProperty("--idle-left-distance", `${-Math.min(6, leftRoom)}px`);
    icon.style.setProperty("--idle-right-distance", `${Math.min(22, rightRoom)}px`);
    icon.classList.add("is-idling");
    await wait(520);
    icon.classList.remove("is-idling");
    icon.style.removeProperty("--idle-left-distance");
    icon.style.removeProperty("--idle-right-distance");
  };

  setIconPosition(startPosition);
  icon.style.visibility = "visible";
  if (reducedMotion.matches) {
    icon.style.opacity = "1";
    return;
  }

  await new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      icon.style.opacity = "1";
      resolve();
    });
  });
  await wait(650);
  while (true) {
    await shake();
    await idleSlide();
    await teleportTo(randomPosition());
    await wait(250);
    await idleSlide();
    await teleportTo(startPosition);
    await shake();
    await wait(900);
  }
}

animateAyopGalleryIcon();
animateSantosGalleryIcon();
