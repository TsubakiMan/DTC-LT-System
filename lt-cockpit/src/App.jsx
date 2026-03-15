import React, { useState, useEffect, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Play, Pause, RotateCcw, Monitor, Image as ImageIcon, SkipForward, SkipBack, Settings, Maximize, Mic, Upload, X, Loader2, FileText, ExternalLink, Move, Minimize, RefreshCcw, Grip, MousePointer2, Keyboard, Minus, Plus as PlusIcon, Hash, Scaling, BoxSelect, Cast } from 'lucide-react';

/**
 * 3-SCREEN LED LT COCKPIT SYSTEM (Stable Refactored Edition)
 * * Architecture:
 * - Refactored components to be defined outside the main component to prevent crash/white screen issues.
 * - Props are passed down explicitly to ensure React reconciler works correctly.
 * - Maintains all previous features: Calibration, Screen Share, Canvas Constraints, etc.
 */

// --- UTILS ---

const formatTime = (seconds) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
};

// PDF Loader Utility
const loadPdfJs = async () => {
  if (window.pdfjsLib) return window.pdfjsLib;
  
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
    script.onload = () => {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
      resolve(window.pdfjsLib);
    };
    script.onerror = reject;
    document.head.appendChild(script);
  });
};

const convertPdfToImages = async (file) => {
  const pdfjs = await loadPdfJs();
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const images = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 }); // High quality scale
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({ canvasContext: context, viewport: viewport }).promise;
    images.push(canvas.toDataURL('image/jpeg'));
  }
  return images;
};

// --- PORTAL WINDOW COMPONENT ---
const ProjectionWindow = ({ children, onClose, onKeyDown }) => {
  const [container, setContainer] = useState(null);
  const externalWindow = useRef(null);

  useEffect(() => {
    // Open new window
    const features = 'width=1280,height=800,menubar=no,toolbar=no,location=no,status=no,directories=no';
    externalWindow.current = window.open('', 'LT_Projection_Display_3Screen', features);
    
    const win = externalWindow.current;

    if (!win) {
        alert("ポップアップがブロックされました。ブラウザの設定で許可してください。");
        onClose();
        return;
    }

    // --- STYLE SYNCHRONIZATION ---
    const head = win.document.head;
    const script = win.document.createElement('script');
    script.src = "https://cdn.tailwindcss.com";
    head.appendChild(script);

    Array.from(document.styleSheets).forEach(styleSheet => {
      try {
        if (styleSheet.href) {
          const newLink = win.document.createElement('link');
          newLink.rel = 'stylesheet';
          newLink.href = styleSheet.href;
          head.appendChild(newLink);
        } else if (styleSheet.cssRules) {
          const newStyle = win.document.createElement('style');
          Array.from(styleSheet.cssRules).forEach(rule => {
            newStyle.appendChild(win.document.createTextNode(rule.cssText));
          });
          head.appendChild(newStyle);
        }
      } catch (e) {}
    });

    // --- DOM SETUP ---
    const body = win.document.body;
    win.document.title = "LT Projection Screen (2880x2112 Layout)";
    body.style.margin = '0';
    body.style.backgroundColor = 'black';
    body.style.overflow = 'hidden';
    body.style.height = '100vh';
    body.style.display = 'flex';
    body.style.alignItems = 'flex-start';
    body.style.justifyContent = 'flex-start';

    const div = win.document.createElement('div');
    div.id = 'projection-root';
    div.style.width = '100%';
    div.style.height = '100%';
    div.style.display = 'flex';
    div.style.alignItems = 'flex-start';
    div.style.justifyContent = 'flex-start';
    body.appendChild(div);
    
    setContainer(div);

    win.onbeforeunload = () => {
        onClose();
    }

    if (onKeyDown) {
        win.addEventListener('keydown', onKeyDown);
    }

    return () => {
      if (onKeyDown && win) win.removeEventListener('keydown', onKeyDown);
      if (externalWindow.current) {
        externalWindow.current.close();
      }
    };
  }, []); 

  return container ? createPortal(children, container) : null;
};


// --- VISUALIZER COMPONENT (Canvas) ---
const Visualizer = React.memo(({ type, isActive }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    
    const win = canvas.ownerDocument.defaultView || window;
    const ctx = canvas.getContext('2d');
    let animationFrameId;
    let items = [];
    let time = 0;
    let paperTexture = null; 

    const resize = () => {
      if (canvas.parentElement) {
        canvas.width = canvas.parentElement.offsetWidth;
        canvas.height = canvas.parentElement.offsetHeight;
      }
    };
    
    const resizeObserver = new ResizeObserver(() => resize());
    if (canvas.parentElement) {
        resizeObserver.observe(canvas.parentElement);
    }
    resize();

    // --- INITIALIZATION ---
    const initEffects = () => {
        items = [];
        const w = canvas.width;
        const h = canvas.height;

        // --- EFFECTS SETUP ---
        if (type === 'particles' || type === 'fireflies' || type === 'snow') {
            const count = type === 'fireflies' ? 30 : 100;
            for (let i = 0; i < count; i++) {
                items.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    vx: (Math.random() - 0.5) * (type === 'snow' ? 0.2 : 0.5),
                    vy: (Math.random() - 0.5) * 0.5 + (type === 'snow' ? 1 : 0),
                    size: Math.random() * (type === 'snow' ? 3 : 4),
                    alpha: Math.random(),
                    pulseSpeed: Math.random() * 0.05
                });
            }
        } else if (type === 'warp' || type === 'wire_city') { 
            const count = type === 'wire_city' ? 40 : 200;
            for (let i = 0; i < count; i++) {
                items.push({ 
                    x: Math.random() * w - w/2, 
                    y: Math.random() * h - h/2, 
                    z: Math.random() * w,
                    w: Math.random() * 100 + 50, // width for buildings
                    h: Math.random() * 300 + 100 // height for buildings
                });
            }
        } else if (type === 'sakura') {
            for (let i = 0; i < 50; i++) items.push({ x: Math.random() * w, y: Math.random() * h, size: Math.random() * 5 + 5, speed: Math.random() * 1 + 0.5, sway: Math.random() * 0.02, swayOffset: Math.random() * Math.PI * 2 });
        } else if (type === 'bubbles' || type === 'bokeh') {
            const count = type === 'bokeh' ? 20 : 40;
            for (let i = 0; i < count; i++) {
                items.push({ 
                    x: Math.random() * w, 
                    y: Math.random() * h, 
                    radius: type === 'bokeh' ? Math.random() * 80 + 40 : Math.random() * 20 + 5, 
                    speed: type === 'bokeh' ? Math.random() * 0.2 : Math.random() * 1 + 0.5, 
                    color: `hsla(${Math.random() * 360}, 70%, 70%, 0.3)`,
                    alpha: Math.random(),
                    pulse: Math.random() * 0.02
                });
            }
        } else if (type === 'confetti') {
            const colors = ['#f00', '#0f0', '#00f', '#ff0', '#0ff', '#f0f'];
            for (let i = 0; i < 100; i++) items.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 2 + 1, color: colors[Math.floor(Math.random() * colors.length)], rotation: Math.random() * 360, rSpeed: (Math.random() - 0.5) * 10 });
        } else if (type === 'net' || type === 'network') {
            const count = type === 'network' ? 80 : 60;
            for (let i = 0; i < count; i++) items.push({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.8, vy: (Math.random() - 0.5) * 0.8 });
        } else if (type === 'circuit' || type === 'traces') {
             const count = type === 'traces' ? 30 : 15;
             for (let i = 0; i < count; i++) items.push({ x: Math.floor(Math.random() * w), y: Math.floor(Math.random() * h), dir: Math.floor(Math.random() * 4), life: Math.random() * 100, trail: [] });
        } else if (type === 'neon') {
            for (let i = 0; i < 50; i++) items.push({ x: Math.random() * w, y: Math.random() * h, length: Math.random() * 50 + 20, speed: Math.random() * 5 + 5, color: Math.random() > 0.5 ? '#0ff' : '#f0f' });
        } else if (type === 'cascade') {
            const chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
            for (let i = 0; i < 100; i++) items.push({ x: Math.random() * w, y: Math.random() * h, speed: Math.random() * 5 + 2, text: chars[Math.floor(Math.random() * chars.length)], color: Math.random() > 0.8 ? '#0ff' : '#fff', size: Math.random() * 10 + 10 });
        } else if (type === 'fluid' || type === 'chrome') { // Chrome uses fluid logic with different coloring
            for (let i = 0; i < 5; i++) items.push({ x: Math.random() * w, y: Math.random() * h, radius: Math.random() * 300 + 200, vx: (Math.random() - 0.5) * 2, vy: (Math.random() - 0.5) * 2, color: `hsla(${Math.random() * 360}, 80%, 60%, 0.4)` });
        } else if (type === 'glass') {
            for (let i = 0; i < 8; i++) items.push({ x: Math.random() * w, y: Math.random() * h, size: Math.random() * 100 + 50, rotation: Math.random() * Math.PI * 2, rSpeed: (Math.random() - 0.5) * 0.01, vx: (Math.random() - 0.5) * 0.5, vy: (Math.random() - 0.5) * 0.5, shape: Math.random() > 0.5 ? 'rect' : 'circle' });
        } else if (type === 'typography') {
            const words = ["FUTURE", "CHANGE", "VISION", "TECH", "INNOVATION", "NEXT"];
            for (let i = 0; i < 6; i++) items.push({ text: words[i % words.length], x: -200, y: (h / 6) * i + 100, speed: Math.random() * 1 + 0.5, outline: Math.random() > 0.5 });
        } else if (type === 'memphis') {
            const colors = ['#FFD700', '#FF4500', '#1E90FF', '#32CD32'];
            for (let i = 0; i < 30; i++) items.push({ x: Math.random() * w, y: Math.random() * h, type: Math.floor(Math.random() * 3), color: colors[Math.floor(Math.random() * colors.length)], size: Math.random() * 30 + 10, vx: (Math.random() - 0.5), vy: (Math.random() - 0.5), rotation: Math.random() * Math.PI * 2, rSpeed: (Math.random() - 0.5) * 0.05 });
        } else if (type === 'ink') {
            for (let i = 0; i < 50; i++) items.push({ x: Math.random() * w, y: Math.random() * h, radius: 0, maxRadius: Math.random() * 100 + 50, growth: Math.random() * 0.5 + 0.1, alpha: 0, color: `hsla(${Math.random() * 60 + 200}, 70%, 50%, 0.1)` });
        } else if (type === 'paper') {
            const paperCanvas = document.createElement('canvas'); paperCanvas.width = 200; paperCanvas.height = 200; const pCtx = paperCanvas.getContext('2d');
            for(let i=0; i<2000; i++) { pCtx.fillStyle = `rgba(0,0,0,${Math.random() * 0.1})`; pCtx.fillRect(Math.random()*200, Math.random()*200, 2, 2); }
            paperTexture = ctx.createPattern(paperCanvas, 'repeat');
            for (let i = 0; i < 10; i++) items.push({ x: Math.random() * w, y: Math.random() * h, w: Math.random() * 100 + 50, h: Math.random() * 100 + 50, color: `hsl(${Math.random()*360}, 60%, 80%)`, rotation: Math.random() * 360, targetRotation: Math.random() * 360 });
        }
        
        // --- NEW STRUCTURE EFFECTS ---
        else if (type === 'isometric') {
            const size = 50;
            const cols = Math.ceil(w / size) + 2;
            const rows = Math.ceil(h / size * 2) + 2;
            for (let y = 0; y < rows; y++) {
                for (let x = 0; x < cols; x++) {
                    items.push({ x: x, y: y, offset: Math.random() * Math.PI * 2 });
                }
            }
        }
        else if (type === 'clay') {
            for (let i = 0; i < 8; i++) {
                items.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    radius: Math.random() * 100 + 50,
                    color: i % 2 === 0 ? '#ffb7b2' : '#b5ead7',
                    vx: (Math.random() - 0.5) * 1,
                    vy: (Math.random() - 0.5) * 1,
                    points: Array(8).fill(0).map(() => Math.random() * 20)
                });
            }
        }
        else if (type === 'ripples') {
            for (let i = 0; i < 15; i++) {
                items.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    radius: Math.random() * 50,
                    maxRadius: Math.random() * 200 + 100,
                    speed: Math.random() * 1 + 0.5,
                    alpha: Math.random()
                });
            }
        }
        else if (type === 'shadows') {
            for (let i = 0; i < 10; i++) {
                items.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    sizeX: Math.random() * 300 + 100,
                    sizeY: Math.random() * 100 + 50,
                    angle: Math.random() * Math.PI,
                    swaySpeed: Math.random() * 0.01 + 0.005,
                    swayOffset: Math.random() * Math.PI * 2
                });
            }
        }
    };

    setTimeout(initEffects, 100);

    const render = () => {
      if (!isActive) return; 
      if (canvas.width === 0 || canvas.height === 0) {
          resize();
          initEffects();
      }

      const w = canvas.width;
      const h = canvas.height;

      // --- BACKGROUND CLEAR ---
      if (['circuit', 'traces', 'warp', 'wire_city', 'fireflies', 'cascade', 'ink', 'nebula', 'ripples'].includes(type)) {
          ctx.fillStyle = 'rgba(0, 5, 16, 0.1)';
      } else if (type === 'glitch' || type === 'grain') {
          if(Math.random() > 0.1) ctx.fillStyle = 'rgba(10, 10, 15, 0.3)';
          else ctx.fillStyle = 'rgba(30, 30, 30, 0.3)';
      } else if (['fluid', 'glass', 'synthwave', 'paper', 'clay', 'shadows', 'chrome'].includes(type)) {
          if(type === 'paper' || type === 'shadows' || type === 'clay') ctx.fillStyle = '#f5f5f0'; // Off-white
          else if (type === 'chrome') ctx.fillStyle = '#111';
          else if (type === 'synthwave') ctx.fillStyle = '#100020'; 
          else ctx.fillStyle = '#000510';
      } else {
          ctx.fillStyle = 'rgba(0, 5, 16, 0.2)';
      }
      
      if (type !== 'synthwave' && type !== 'fluid' && type !== 'chrome') ctx.fillRect(0, 0, w, h);
      
      time += 0.01;

      // --- RENDERING LOGIC ---

      if (type === 'wire_city') {
          ctx.strokeStyle = 'rgba(0, 255, 255, 0.3)';
          ctx.lineWidth = 1;
          items.forEach(p => {
              p.z -= 2; // Move closer
              if (p.z <= 0) { p.z = w; p.x = Math.random() * w - w/2; p.y = Math.random() * h; }
              const k = 256.0 / p.z;
              const px = p.x * k + w/2;
              const py = (p.y * k + h/2) - (h*0.3); 
              const pw = p.w * k;
              const ph = p.h * k;
              if (px > -pw && px < w + pw && py > -ph && py < h + ph) {
                  ctx.strokeRect(px - pw/2, py - ph, pw, ph);
                  ctx.beginPath(); ctx.moveTo(px - pw/2, py - ph); ctx.lineTo(px + pw/2, py); ctx.moveTo(px + pw/2, py - ph); ctx.lineTo(px - pw/2, py); ctx.stroke();
              }
          });
      }
      else if (type === 'traces') {
          ctx.strokeStyle = '#FFA500'; // Orange traces
          ctx.lineWidth = 2;
          ctx.shadowBlur = 10;
          ctx.shadowColor = '#FF4500';
          
          items.forEach(p => {
              // Store trail
              p.trail.push({x: p.x, y: p.y});
              if(p.trail.length > 20) p.trail.shift();

              // Move logic
              if (Math.random() < 0.1) p.dir = Math.floor(Math.random() * 4);
              const speed = 4;
              if (p.dir === 0) p.y -= speed; else if (p.dir === 1) p.x += speed; else if (p.dir === 2) p.y += speed; else p.x -= speed;
              if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0;

              // Draw trail
              ctx.beginPath();
              for(let i=0; i<p.trail.length - 1; i++) {
                  const pt = p.trail[i];
                  const next = p.trail[i+1];
                  ctx.globalAlpha = i / p.trail.length;
                  ctx.moveTo(pt.x, pt.y);
                  ctx.lineTo(next.x, next.y);
              }
              ctx.stroke();
              ctx.globalAlpha = 1.0;
              
              // Head
              ctx.fillStyle = '#FFF';
              ctx.fillRect(p.x-2, p.y-2, 4, 4);
          });
          ctx.shadowBlur = 0;
      }
      else if (type === 'isometric') {
          ctx.lineWidth = 1; const tileSize = 50; const centerX = w / 2; const centerY = h / 2; items.forEach(p => { const height = Math.sin(time * 2 + p.offset) * 20; const isoX = (p.x - p.y) * tileSize + centerX - (w/2); const isoY = (p.x + p.y) * (tileSize/2) + centerY - (h); if(isoX > -100 && isoX < w + 100 && isoY > -100 && isoY < h + 100) { const c = Math.floor((Math.sin(time + p.offset) + 1) * 20 + 20); ctx.fillStyle = `rgb(${c}, ${c+40}, ${c+80})`; ctx.strokeStyle = `rgba(255,255,255,0.1)`; ctx.beginPath(); ctx.moveTo(isoX, isoY - height); ctx.lineTo(isoX + tileSize, isoY + tileSize/2 - height); ctx.lineTo(isoX, isoY + tileSize - height); ctx.lineTo(isoX - tileSize, isoY + tileSize/2 - height); ctx.closePath(); ctx.fill(); ctx.stroke(); } });
      }
      else if (type === 'clay') {
          ctx.filter = 'blur(10px) contrast(150%)'; items.forEach(p => { p.x += Math.sin(time + p.points[0]) * 0.5; p.y += Math.cos(time + p.points[1]) * 0.5; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius + Math.sin(time * 2 + p.points[2]) * 20, 0, Math.PI * 2); ctx.fill(); }); ctx.filter = 'none';
      }
      else if (type === 'chrome') {
          ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.filter = 'blur(30px)'; items.forEach(p => { p.x += p.vx; p.y += p.vy; if (p.x < -p.radius || p.x > w + p.radius) p.vx *= -1; if (p.y < -p.radius || p.y > h + p.radius) p.vy *= -1; const grad = ctx.createLinearGradient(p.x - p.radius, p.y - p.radius, p.x + p.radius, p.y + p.radius); grad.addColorStop(0, '#333'); grad.addColorStop(0.5, '#FFF'); grad.addColorStop(1, '#333'); ctx.fillStyle = grad; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); }); ctx.filter = 'none';
      }
      else if (type === 'grain') {
          const imageData = ctx.getImageData(0, 0, w, h); const data = imageData.data; for (let i = 0; i < data.length; i += 4) { const noise = (Math.random() - 0.5) * 30; data[i] += noise; data[i + 1] += noise; data[i + 2] += noise; } ctx.putImageData(imageData, 0, 0); if (Math.random() > 0.8) { ctx.strokeStyle = `rgba(255, 255, 255, ${Math.random() * 0.3})`; ctx.lineWidth = 1; const x = Math.random() * w; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + (Math.random() - 0.5) * 5, h); ctx.stroke(); } if (Math.random() > 0.5) { ctx.fillStyle = `rgba(255, 255, 255, ${Math.random() * 0.5})`; const x = Math.random() * w; const y = Math.random() * h; ctx.fillRect(x, y, 2, 2); }
      }
      else if (type === 'shadows') {
          ctx.filter = 'blur(40px)'; ctx.fillStyle = 'rgba(0, 0, 0, 0.05)'; items.forEach(p => { const sway = Math.sin(time * 2 + p.swayOffset) * 20; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle + sway * 0.01); ctx.beginPath(); ctx.ellipse(0, 0, p.sizeX, p.sizeY, 0, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }); ctx.filter = 'none';
      }
      else if (type === 'nebula') {
          ctx.globalCompositeOperation = 'screen'; const drawCloud = (x, y, radius, color, speed) => { ctx.save(); ctx.translate(x, y); ctx.rotate(time * speed); const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius); grad.addColorStop(0, color); grad.addColorStop(1, 'transparent'); ctx.fillStyle = grad; ctx.fillRect(-radius, -radius, radius*2, radius*2); ctx.restore(); }; drawCloud(w/2, h/2, 600, 'rgba(100, 0, 200, 0.1)', 0.1); drawCloud(w/2 + 200, h/2 - 100, 500, 'rgba(0, 100, 200, 0.1)', -0.15); drawCloud(w/2 - 200, h/2 + 100, 400, 'rgba(200, 0, 100, 0.1)', 0.2); ctx.globalCompositeOperation = 'source-over';
      }
      else if (type === 'ripples') {
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)'; ctx.lineWidth = 2; items.forEach(p => { p.radius += p.speed; p.alpha -= 0.005; if (p.alpha <= 0) { p.alpha = 1; p.radius = 0; p.x = Math.random() * w; p.y = Math.random() * h; } ctx.globalAlpha = p.alpha; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1.0; });
      }
      else if (type === 'bokeh') {
          ctx.globalCompositeOperation = 'screen'; items.forEach(p => { p.y -= p.speed; p.alpha += Math.sin(time * 2 + p.pulse) * 0.01; if (p.y < -100) p.y = h + 100; ctx.fillStyle = p.color.replace('0.3)', `${Math.abs(p.alpha * 0.3 + 0.1)})`); ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); }); ctx.globalCompositeOperation = 'source-over';
      }
      // Basic fallbacks for original effects
      else if (type === 'wave') { ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.strokeStyle = `hsla(${190 + i * 30}, 70%, 50%, 0.3)`; for (let x = 0; x < w; x += 10) { const y = h / 2 + Math.sin(x * 0.005 + time + i) * (40 + i * 20); if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); } }
      else if (type === 'particles' || type === 'snow') { ctx.fillStyle = type === 'snow' ? 'rgba(255, 255, 255, 0.8)' : undefined; items.forEach(p => { p.x += p.vx; p.y += p.vy; if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); if (type === 'particles') ctx.fillStyle = `hsla(${180}, 80%, 60%, 0.4)`; ctx.fill(); }); }
      else if (type === 'fireflies') { items.forEach(p => { p.x += p.vx + Math.sin(time + p.y * 0.01) * 0.5; p.y += p.vy + Math.cos(time + p.x * 0.01) * 0.5; p.alpha += p.pulseSpeed; if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0; const opacity = (Math.sin(p.alpha) + 1) / 2 * 0.8; ctx.fillStyle = `rgba(200, 255, 100, ${opacity})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = `rgba(200, 255, 100, ${opacity * 0.3})`; ctx.beginPath(); ctx.arc(p.x, p.y, p.size * 3, 0, Math.PI * 2); ctx.fill(); }); }
      else if (type === 'warp') { ctx.fillStyle = 'white'; items.forEach(p => { p.z -= 5; if (p.z <= 0) { p.z = w; p.x = Math.random() * w - w/2; p.y = Math.random() * h - h/2; } const k = 128.0 / p.z; const px = p.x * k + w/2; const py = p.y * k + h/2; const size = (1 - p.z / w) * 3; if (px >= 0 && px <= w && py >= 0 && py <= h) { ctx.beginPath(); ctx.arc(px, py, size, 0, Math.PI*2); ctx.fill(); } }); }
      else if (type === 'audio') { const bars = 40; const barWidth = w / bars; for (let i = 0; i < bars; i++) { const height = (Math.sin(time * 3 + i * 0.2) + 1) * 0.3 * h; const hue = 200 + (i / bars) * 60; const gradient = ctx.createLinearGradient(0, h, 0, h - height); gradient.addColorStop(0, `hsla(${hue}, 100%, 30%, 0.1)`); gradient.addColorStop(1, `hsla(${hue}, 100%, 60%, 0.6)`); ctx.fillStyle = gradient; ctx.fillRect(i * barWidth + 2, h - height, barWidth - 4, height); } }
      else if (type === 'matrix') {
        ctx.font = '14px monospace'; ctx.fillStyle = 'rgba(0, 255, 100, 0.5)'; for(let i = 0; i < w / 20; i++) { if(Math.random() > 0.985) { const char = String.fromCharCode(0x30A0 + Math.random() * 96); const y = (Math.random() * h); ctx.fillText(char, i * 20, y); } }
      }
      else if (type === 'grid') {
        ctx.strokeStyle = 'rgba(0, 255, 255, 0.2)'; ctx.lineWidth = 1; const centerX = w / 2; const horizon = h * 0.2; for (let i = -10; i <= 10; i++) { const x = centerX + i * 100; ctx.beginPath(); ctx.moveTo(centerX, horizon); ctx.lineTo(x + (x - centerX) * 4, h); ctx.stroke(); } const speed = (time * 50) % 100; for (let i = 0; i < 10; i++) { const y = horizon + Math.pow(i / 10, 2) * (h - horizon) + speed * (i/10); if (y > h) continue; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
      }
      else if (type === 'aurora') {
        const gradient = ctx.createLinearGradient(0, 0, w, h); const hue1 = (Math.sin(time * 0.5) * 30 + 180); const hue2 = (Math.cos(time * 0.3) * 30 + 280); gradient.addColorStop(0, `hsla(${hue1}, 60%, 20%, 0.2)`); gradient.addColorStop(0.5, `hsla(${(hue1 + hue2) / 2}, 60%, 30%, 0.4)`); gradient.addColorStop(1, `hsla(${hue2}, 60%, 20%, 0.2)`); ctx.fillStyle = gradient; ctx.fillRect(0, 0, w, h); ctx.fillStyle = `hsla(${hue1}, 80%, 80%, 0.05)`; ctx.beginPath(); ctx.arc(w/2 + Math.sin(time)*200, h/2 + Math.cos(time)*100, 300, 0, Math.PI*2); ctx.fill();
      }
      else if (type === 'sakura') {
          items.forEach(p => { p.y += p.speed; p.x += Math.sin(time + p.swayOffset) * 1; if (p.y > h) p.y = -10; if (p.x > w) p.x = 0; if (p.x < 0) p.x = w; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(time + p.swayOffset); ctx.fillStyle = 'rgba(255, 183, 197, 0.8)'; ctx.beginPath(); ctx.ellipse(0, 0, p.size, p.size/2, 0, 0, Math.PI*2); ctx.fill(); ctx.restore(); });
      }
      else if (type === 'bubbles') {
          items.forEach(p => { p.y -= p.speed; p.x += Math.sin(time * 2 + p.radius) * 0.5; if (p.y < -50) p.y = h + 50; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fillStyle = p.color; ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,0.4)'; ctx.stroke(); });
      }
      else if (type === 'net' || type === 'network') {
          ctx.strokeStyle = type === 'network' ? 'rgba(100, 150, 255, 0.3)' : 'rgba(0, 255, 255, 0.2)'; ctx.fillStyle = type === 'network' ? 'white' : 'cyan'; items.forEach(p => { p.x += p.vx; p.y += p.vy; if(p.x < 0 || p.x > w) p.vx *= -1; if(p.y < 0 || p.y > h) p.vy *= -1; ctx.beginPath(); ctx.arc(p.x, p.y, 2, 0, Math.PI*2); ctx.fill(); }); const distLimit = type === 'network' ? 150 : 100; for (let i = 0; i < items.length; i++) { for (let j = i + 1; j < items.length; j++) { const dx = items[i].x - items[j].x; const dy = items[i].y - items[j].y; const dist = Math.sqrt(dx*dx + dy*dy); if (dist < distLimit) { ctx.beginPath(); ctx.moveTo(items[i].x, items[i].y); ctx.lineTo(items[j].x, items[j].y); ctx.stroke(); } } }
      }
      else if (type === 'circuit') {
          ctx.strokeStyle = '#0F0'; ctx.lineWidth = 2; items.forEach(p => { const prevX = p.x; const prevY = p.y; if (Math.random() < 0.05) p.dir = Math.floor(Math.random() * 4); const speed = 5; if (p.dir === 0) p.y -= speed; else if (p.dir === 1) p.x += speed; else if (p.dir === 2) p.y += speed; else p.x -= speed; if (p.x < 0) p.x = w; if (p.x > w) p.x = 0; if (p.y < 0) p.y = h; if (p.y > h) p.y = 0; ctx.beginPath(); ctx.moveTo(prevX, prevY); ctx.lineTo(p.x, p.y); ctx.stroke(); });
      }
      else if (type === 'neon') {
          ctx.lineWidth = 2; items.forEach(p => { p.y += p.speed; if (p.y > h) p.y = -p.length; ctx.strokeStyle = p.color; ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y + p.length); ctx.stroke(); });
      }
      else if (type === 'hex') {
          const size = 30; const hSize = size * Math.sqrt(3); ctx.strokeStyle = '#333'; ctx.lineWidth = 1; for (let y = 0; y < h + size; y += size * 1.5) { for (let x = 0; x < w + hSize; x += hSize) { const offset = (Math.floor(y / (size * 1.5)) % 2) * (hSize / 2); const cx = x + offset; const cy = y; if (Math.random() > 0.99) { ctx.fillStyle = `hsla(200, 100%, 50%, ${Math.random()})`; ctx.beginPath(); for (let i = 0; i < 6; i++) { const angle = Math.PI / 3 * i; const px = cx + size * Math.cos(angle); const py = cy + size * Math.sin(angle); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.fill(); } ctx.beginPath(); for (let i = 0; i < 6; i++) { const angle = Math.PI / 3 * i; const px = cx + size * Math.cos(angle); const py = cy + size * Math.sin(angle); if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py); } ctx.closePath(); ctx.stroke(); } }
      }
      else if (type === 'confetti') {
          items.forEach(p => { p.y += p.vy; p.rotation += p.rSpeed; if (p.y > h) p.y = -10; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation * Math.PI / 180); ctx.fillStyle = p.color; ctx.fillRect(-5, -2, 10, 4); ctx.restore(); });
      }
      else if (type === 'glitch') {
          for (let i = 0; i < 10; i++) { const rx = Math.random() * w; const ry = Math.random() * h; const rw = Math.random() * 200; const rh = Math.random() * 5; ctx.fillStyle = Math.random() > 0.5 ? 'rgba(0,255,255,0.5)' : 'rgba(255,0,0,0.5)'; ctx.fillRect(rx, ry, rw, rh); } ctx.fillStyle = 'rgba(255,255,255,0.05)'; for (let i = 0; i < h; i += 4) ctx.fillRect(0, i, w, 1);
      }
      else if (type === 'cascade') {
          ctx.font = '16px monospace'; items.forEach(p => { p.y += p.speed; if (p.y > h) p.y = -20; ctx.fillStyle = p.color; ctx.font = `${p.size}px monospace`; ctx.fillText(p.text, p.x, p.y); if(Math.random() > 0.95) p.text = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ"[Math.floor(Math.random() * 36)]; });
      }
      else if (type === 'fluid') {
          ctx.fillStyle = '#000'; ctx.fillRect(0, 0, w, h); ctx.filter = 'blur(60px)'; items.forEach(p => { p.x += p.vx; p.y += p.vy; if (p.x < -p.radius || p.x > w + p.radius) p.vx *= -1; if (p.y < -p.radius || p.y > h + p.radius) p.vy *= -1; ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2); ctx.fill(); }); ctx.filter = 'none';
      }
      else if (type === 'glass') {
          ctx.fillStyle = '#111'; ctx.fillRect(0, 0, w, h); items.forEach(p => { p.rotation += p.rSpeed; p.x += p.vx; p.y += p.vy; if(p.x < -p.size) p.x = w + p.size; if(p.x > w + p.size) p.x = -p.size; if(p.y < -p.size) p.y = h + p.size; if(p.y > h + p.size) p.y = -p.size; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation); ctx.fillStyle = 'rgba(255, 255, 255, 0.05)'; ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'; ctx.lineWidth = 2; ctx.beginPath(); if (p.shape === 'rect') ctx.rect(-p.size/2, -p.size/2, p.size, p.size); else ctx.arc(0, 0, p.size/2, 0, Math.PI*2); ctx.fill(); ctx.stroke(); ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'; ctx.lineWidth = 1; ctx.beginPath(); if (p.shape === 'rect') { ctx.moveTo(-p.size/2, p.size/2); ctx.lineTo(-p.size/2, -p.size/2); ctx.lineTo(p.size/2, -p.size/2); } else { ctx.arc(0, 0, p.size/2, Math.PI, Math.PI * 1.5); } ctx.stroke(); ctx.restore(); });
      }
      else if (type === 'typography') {
          ctx.fillStyle = '#050505'; ctx.fillRect(0, 0, w, h); ctx.font = '900 120px sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; items.forEach(p => { p.x += p.speed; if (p.x > w) p.x = -ctx.measureText(p.text).width - 100; if (p.outline) { ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)'; ctx.lineWidth = 2; ctx.strokeText(p.text, p.x, p.y); } else { ctx.fillStyle = 'rgba(255, 255, 255, 0.1)'; ctx.fillText(p.text, p.x, p.y); } });
      }
      else if (type === 'synthwave') {
          const grad = ctx.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#200050'); grad.addColorStop(0.5, '#600040'); grad.addColorStop(0.5, '#100020'); grad.addColorStop(1, '#200040'); ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h); const sunY = h * 0.4; const sunGrad = ctx.createLinearGradient(0, sunY - 100, 0, sunY + 100); sunGrad.addColorStop(0, '#FFFF00'); sunGrad.addColorStop(1, '#FF0080'); ctx.fillStyle = sunGrad; ctx.beginPath(); ctx.arc(w/2, sunY, 150, 0, Math.PI*2); ctx.fill(); ctx.fillStyle = '#600040'; for(let i=0; i<10; i++) { ctx.fillRect(w/2 - 160, sunY + 20 + i * 15, 320, 2 + i); } ctx.strokeStyle = 'rgba(255, 0, 255, 0.5)'; ctx.lineWidth = 2; const horizon = h * 0.5; const gridSpeed = (time * 100) % 100; for(let z = 0; z < h/2; z+=20) { const y = horizon + z + gridSpeed * (z/200); if (y > h) continue; ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); } for(let x = -w; x < w * 2; x+=100) { ctx.beginPath(); ctx.moveTo(x + (w/2 - x) * 0.8, horizon); ctx.lineTo(x, h); ctx.stroke(); }
      }
      else if (type === 'memphis') {
          ctx.fillStyle = '#fff0f5'; ctx.fillRect(0, 0, w, h); items.forEach(p => { p.rotation += p.rSpeed; if (Math.floor(time * 10) % 10 === 0) { p.x += p.vx * 5; p.y += p.vy * 5; } if(p.x < 0) p.x = w; if(p.x > w) p.x = 0; if(p.y < 0) p.y = h; if(p.y > h) p.y = 0; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation); ctx.fillStyle = p.color; ctx.strokeStyle = p.color; ctx.lineWidth = 4; ctx.beginPath(); if (p.type === 0) { ctx.arc(0, 0, p.size, 0, Math.PI*2); ctx.fill(); } else if (p.type === 1) { ctx.moveTo(0, -p.size); ctx.lineTo(p.size, p.size); ctx.lineTo(-p.size, p.size); ctx.closePath(); ctx.stroke(); } else { ctx.moveTo(-p.size, 0); ctx.bezierCurveTo(-p.size/2, -p.size, p.size/2, p.size, p.size, 0); ctx.stroke(); } ctx.restore(); });
      }
      else if (type === 'ink') {
          items.forEach(p => { if (p.radius < p.maxRadius) p.radius += p.growth; if (p.alpha < 0.5) p.alpha += 0.005; p.y -= 0.2; if (p.radius >= p.maxRadius || p.y < -100) { p.x = Math.random() * w; p.y = h + 50; p.radius = 0; p.alpha = 0; } ctx.fillStyle = p.color.replace('0.1)', `${p.alpha})`); ctx.beginPath(); ctx.arc(p.x, p.y, p.radius, 0, Math.PI*2); ctx.fill(); });
      }
      else if (type === 'paper') {
          if (paperTexture) { ctx.fillStyle = paperTexture; ctx.fillRect(0, 0, w, h); } items.forEach(p => { if (Math.floor(time * 100) % 15 === 0) { p.targetRotation = Math.random() * 360; p.x += (Math.random() - 0.5) * 20; p.y += (Math.random() - 0.5) * 20; } p.rotation += (p.targetRotation - p.rotation) * 0.1; if(p.x < -100) p.x = w; if(p.x > w+100) p.x = 0; if(p.y < -100) p.y = h; if(p.y > h+100) p.y = 0; ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.rotation * Math.PI / 180); ctx.fillStyle = p.color; ctx.shadowColor = 'rgba(0,0,0,0.2)'; ctx.shadowBlur = 5; ctx.shadowOffsetY = 5; ctx.beginPath(); ctx.moveTo(-p.w/2, -p.h/2); ctx.lineTo(p.w/2 - 5, -p.h/2 + 2); ctx.lineTo(p.w/2, p.h/2 - 5); ctx.lineTo(-p.w/2 + 3, p.h/2); ctx.fill(); ctx.restore(); });
      }

      animationFrameId = win.requestAnimationFrame(render);
    };

    render();

    return () => {
      resizeObserver.disconnect();
      win.cancelAnimationFrame(animationFrameId);
    };
  }, [type, isActive]);

  return <canvas ref={canvasRef} className="w-full h-full block" />;
});

// --- SUB COMPONENTS ---

const ScreenLabel = ({ label }) => (
  <div className="absolute top-2 left-2 text-[10px] font-mono text-cyan-500/50 uppercase tracking-widest border border-cyan-500/30 px-1 rounded bg-black/40 backdrop-blur-sm z-10 pointer-events-none">
    {label}
  </div>
);

// --- VIDEO COMPONENT FOR SCREEN SHARE ---
const VideoStream = ({ stream }) => {
  const videoRef = useRef(null);
  
  useEffect(() => {
    if (videoRef.current && stream) {
      videoRef.current.srcObject = stream;
    }
  }, [stream]);

  if (!stream) return null;

  return (
    <video 
      ref={videoRef} 
      autoPlay 
      playsInline 
      muted 
      className="w-full h-full object-contain bg-black" 
    />
  );
};

// --- PROJECTION SCREENS COMPONENT (Layout Engine) ---
const ProjectionScreens = ({ isPreview = false, onSlideClick, status, config, layout, screenStream }) => {
  const isUrgent = status.timeRemaining < 60;
  const timerColor = isUrgent ? 'text-red-500 animate-pulse' : 'text-white';
  
  // Use passed layout props
  const { main, bottom, right, canvas } = layout;

  // Percentage conversion helper based on current CANVAS size
  const pctX = (val) => `${(val / canvas.w) * 100}%`;
  const pctY = (val) => `${(val / canvas.h) * 100}%`;
  const pctW = (val) => `${(val / canvas.w) * 100}%`;
  const pctH = (val) => `${(val / canvas.h) * 100}%`;

  return (
    <div 
        className={`relative bg-[#050505] overflow-hidden select-none flex ${isPreview ? 'items-center justify-center' : 'items-start justify-start'}`}
        style={{
            // Force the container to fill the available space
            width: '100%',
            height: '100%'
        }}
    >
        {/* Aspect Ratio Wrapper */}
        <div 
            className="relative bg-black shadow-2xl"
            style={{
                aspectRatio: `${canvas.w} / ${canvas.h}`,
                width: '100%',
                maxHeight: '100%',
                // If the screen is wider than the ratio, restrict width
                maxWidth: `calc(100vh * ${canvas.w} / ${canvas.h})` 
            }}
        >
            
            {/* 1. MAIN SCREEN */}
            <div 
                className="absolute bg-black flex items-center justify-center cursor-pointer overflow-hidden"
                style={{
                    top: pctY(main.y),
                    left: pctX(main.x),
                    width: pctW(main.w),
                    height: pctH(main.h),
                    zIndex: 10
                }}
                onClick={onSlideClick}
            >
                {isPreview && <ScreenLabel label={`MAIN (${main.w}x${main.h})`} />}
                
                {/* VIDEO STREAM OR SLIDES */}
                {screenStream ? (
                    <VideoStream stream={screenStream} />
                ) : (
                    config.slides.length > 0 ? (
                        <img 
                            src={config.slides[status.currentSlideIndex]} 
                            className="w-full h-full object-contain" 
                            alt="Slide"
                        />
                    ) : (
                        <div className="text-center">
                            <h1 className="text-3xl lg:text-5xl font-black text-white mb-4 tracking-tighter drop-shadow-lg">
                                {config.title}
                            </h1>
                            <p className="text-lg text-cyan-400 font-mono tracking-widest">{config.presenter}</p>
                        </div>
                    )
                )}
            </div>

            {/* 2. BOTTOM SCREEN */}
            <div 
                className="absolute bg-black overflow-hidden"
                style={{
                    top: pctY(bottom.y),
                    left: pctX(bottom.x),
                    width: pctW(bottom.w),
                    height: pctH(bottom.h),
                    zIndex: 10
                }}
            >
                {isPreview && <ScreenLabel label={`BOTTOM (${bottom.w}x${bottom.h})`} />}
                <Visualizer type={status.visualEffect} isActive={true} />
            </div>

            {/* 3. RIGHT SCREEN */}
            <div 
                className={`absolute bg-slate-900/90 flex flex-col items-center justify-center overflow-hidden`}
                style={{
                    top: pctY(right.y),
                    left: pctX(right.x),
                    width: pctW(right.w),
                    height: pctH(right.h),
                    zIndex: 10
                }}
            >
                {isPreview && <ScreenLabel label={`RIGHT (${right.w}x${right.h})`} />}
                <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px]"></div>
                
                <div className="text-center relative z-20">
                    <div className="text-cyan-500/50 text-xs font-mono mb-4 uppercase tracking-widest">Time Remaining</div>
                    <div className={`text-5xl lg:text-7xl font-mono font-bold ${timerColor} tracking-tighter`}>
                        {formatTime(status.timeRemaining)}
                    </div>
                    <div className={`h-2 w-32 mx-auto mt-6 rounded-full ${isUrgent ? 'bg-red-600' : 'bg-cyan-500'}`}></div>
                    <div className={`mt-8 text-xl font-black tracking-widest ${status.timerState === 'running' ? 'text-amber-500' : 'text-slate-700'}`}>
                        {status.timerState === 'running' ? 'LIVE' : 'STANDBY'}
                    </div>
                </div>
            </div>
            
            {/* UNUSED AREA GRID - Only visible in preview */}
            {isPreview && (
                <div className="absolute inset-0 pointer-events-none opacity-20 z-0">
                    <div className="w-full h-full border border-white/5 bg-[linear-gradient(45deg,#111_25%,transparent_25%,transparent_75%,#111_75%,#111),linear-gradient(45deg,#111_25%,transparent_25%,transparent_75%,#111_75%,#111)] bg-[size:20px_20px] bg-[position:0_0,10px_10px]"></div>
                </div>
            )}
        
        </div>
    </div>
  );
};

// --- CALIBRATION MODAL COMPONENTS ---

const AdjustableInput = ({ label, value, onChange, step = 1 }) => {
    const [inputValue, setInputValue] = useState(value.toString());
    const [isFocused, setIsFocused] = useState(false);

    useEffect(() => {
        if (!isFocused) {
            setInputValue(value.toString());
        }
    }, [value, isFocused]);

    const handleAdjust = (direction) => {
        const amount = direction * step;
        const newValue = (parseInt(value) || 0) + amount;
        onChange(newValue);
        setInputValue(newValue.toString());
    };

    const handleChange = (e) => {
        const newVal = e.target.value;
        setInputValue(newVal);
        
        if (newVal === '' || newVal === '-') return;
        
        const num = parseInt(newVal);
        if (!isNaN(num)) {
            onChange(num);
        }
    };

    const handleBlur = () => {
        setIsFocused(false);
        setInputValue(value.toString());
    };

    const handleFocus = (e) => {
        setIsFocused(true);
        e.target.select();
    };

    return (
        <div className="flex flex-col gap-1">
            <label className="text-[10px] text-slate-400 uppercase font-mono">{label}</label>
            <div className="flex items-center bg-slate-900 border border-slate-600 rounded overflow-hidden">
                <button 
                    onClick={() => handleAdjust(-1)}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border-r border-slate-600 transition flex-shrink-0"
                    title={`Decrease by ${step} (Shift for x10)`}
                >
                    <Minus size={10} />
                </button>
                <input 
                    type="text" 
                    value={inputValue} 
                    onChange={handleChange}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    className="w-full bg-transparent text-center text-white text-xs py-1 focus:outline-none appearance-none font-mono"
                />
                <button 
                    onClick={() => handleAdjust(1)}
                    className="px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 border-l border-slate-600 transition flex-shrink-0"
                    title={`Increase by ${step} (Shift for x10)`}
                >
                    <PlusIcon size={10} />
                </button>
            </div>
        </div>
    );
};

// --- CALIBRATION MODAL ---
const CalibrationModal = ({ layout, setLayout, onClose }) => {
    
    // State
    const [dragging, setDragging] = useState(null); // 'main' | 'bottom' | 'right' | null
    const [selectedScreen, setSelectedScreen] = useState(null); // For keyboard control
    // Lift stepSize to this modal level so it persists during drag updates
    const [stepSize, setStepSize] = useState(1); 
    
    const dragStartRef = useRef({ x: 0, y: 0 }); 
    const itemStartRef = useRef({ x: 0, y: 0, w: 0, h: 0 });
    const canvasRef = useRef(null);
    const requestRef = useRef(null); // For rAF throttling
    
    const stepOptions = [1, 5, 10, 30, 50, 100];

    const handleChange = (section, field, value) => {
        setLayout(prev => ({
            ...prev,
            [section]: {
                ...prev[section],
                [field]: parseInt(value) || 0
            }
        }));
    };

    const handleDragStart = (e, section, type = 'move', handle = null) => {
        e.preventDefault();
        e.stopPropagation();
        setInteraction({ screen: section, type, handle });
        setSelectedScreen(section);
        dragStartRef.current = { x: e.clientX, y: e.clientY };
        itemStartRef.current = { ...layout[section] }; // Copy current pos/size
    };
    
    // Unified interaction state
    const [interaction, setInteraction] = useState(null);

    // --- CONSTRAIN TO CANVAS ---
    const constrainToCanvas = (rect, interactionType, handle) => {
        let { x, y, w, h } = rect;
        const cW = layout.canvas.w;
        const cH = layout.canvas.h;
        const SNAP = 20;

        if (interactionType === 'move') {
            if (Math.abs(x) < SNAP) x = 0;
            if (Math.abs(y) < SNAP) y = 0;
            if (Math.abs(x + w - cW) < SNAP) x = cW - w;
            if (Math.abs(y + h - cH) < SNAP) y = cH - h;

            x = Math.max(0, Math.min(x, cW - w));
            y = Math.max(0, Math.min(y, cH - h));
        } else if (interactionType === 'resize') {
            // Apply clamps based on handle direction
            if (handle.includes('e')) {
                if (Math.abs(x + w - cW) < SNAP) w = cW - x; 
                w = Math.min(w, cW - x); 
            }
            if (handle.includes('s')) {
                if (Math.abs(y + h - cH) < SNAP) h = cH - y;
                h = Math.min(h, cH - y);
            }
            if (handle.includes('w')) {
                if (Math.abs(x) < SNAP) { w = w + x; x = 0; }
                if (x < 0) { w = w + x; x = 0; }
            }
            if (handle.includes('n')) {
                if (Math.abs(y) < SNAP) { h = h + y; y = 0; }
                if (y < 0) { h = h + y; y = 0; }
            }
        }

        return { x, y, w, h };
    };

    // --- COLLISION RESOLUTION ---
    const resolveCollision = (targetRect, screenName) => {
        let { x, y, w, h } = targetRect;
        const others = ['main', 'bottom', 'right'].filter(s => s !== screenName);
        
        for (const otherName of others) {
            const other = layout[otherName];
            const overlapX = (x < other.x + other.w) && (x + w > other.x);
            const overlapY = (y < other.y + other.h) && (y + h > other.y);

            if (overlapX && overlapY) {
                const start = itemStartRef.current;
                
                // Left hit
                if (start.x + start.w <= other.x && x + w > other.x) {
                     x = Math.min(x, other.x - w);
                }
                // Right hit
                else if (start.x >= other.x + other.w && x < other.x + other.w) {
                     x = other.x + other.w;
                }
                
                // Top hit
                if (start.y + start.h <= other.y && y + h > other.y) {
                     y = Math.min(y, other.y - h);
                }
                // Bottom hit
                else if (start.y >= other.y + other.h && y < other.y + other.h) {
                    y = other.y + other.h;
                }
            }
        }
        return { x, y, w, h };
    };

    const checkOverlap = (candidate, other) => {
        return (candidate.x < other.x + other.w &&
                candidate.x + candidate.w > other.x &&
                candidate.y < other.y + other.h &&
                candidate.y + candidate.h > other.y);
    };

    useEffect(() => {
        const handleMouseMove = (e) => {
            if (!interaction || !canvasRef.current) return;
            if (requestRef.current) return;

            requestRef.current = requestAnimationFrame(() => {
                const rect = canvasRef.current.getBoundingClientRect();
                const scaleX = layout.canvas.w / rect.width;
                const scaleY = layout.canvas.h / rect.height;

                let deltaX = (e.clientX - dragStartRef.current.x) * scaleX;
                let deltaY = (e.clientY - dragStartRef.current.y) * scaleY;
                
                if (e.shiftKey) {
                    if (Math.abs(deltaX) > Math.abs(deltaY)) deltaY = 0;
                    else deltaX = 0;
                }
                
                const start = itemStartRef.current;
                let newLayout = { x: start.x, y: start.y, w: start.w, h: start.h };

                if (interaction.type === 'move') {
                    newLayout.x = Math.round(start.x + deltaX);
                    newLayout.y = Math.round(start.y + deltaY);
                } else if (interaction.type === 'resize') {
                    const handle = interaction.handle; 
                    if (handle.includes('e')) newLayout.w = Math.max(50, Math.round(start.w + deltaX));
                    if (handle.includes('s')) newLayout.h = Math.max(50, Math.round(start.h + deltaY));
                    if (handle.includes('w')) {
                        const maxDelta = start.w - 50; 
                        const actualDelta = Math.min(deltaX, maxDelta);
                        newLayout.x = Math.round(start.x + actualDelta);
                        newLayout.w = Math.round(start.w - actualDelta);
                    }
                    if (handle.includes('n')) {
                        const maxDelta = start.h - 50;
                        const actualDelta = Math.min(deltaY, maxDelta);
                        newLayout.y = Math.round(start.y + actualDelta);
                        newLayout.h = Math.round(start.h - actualDelta);
                    }
                }

                newLayout = constrainToCanvas(newLayout, interaction.type, interaction.handle);

                const others = ['main', 'bottom', 'right'].filter(s => s !== interaction.screen);
                for (const otherName of others) {
                    if (checkOverlap(newLayout, layout[otherName])) {
                        if (interaction.type === 'move') {
                             const resolved = resolveCollision(newLayout, interaction.screen);
                             newLayout.x = resolved.x;
                             newLayout.y = resolved.y;
                        } else {
                            return; 
                        }
                    }
                }

                setLayout(prev => ({
                    ...prev,
                    [interaction.screen]: newLayout
                }));
                requestRef.current = null;
            });
        };

        const handleMouseUp = () => {
            setInteraction(null);
            if(requestRef.current) {
                cancelAnimationFrame(requestRef.current);
                requestRef.current = null;
            }
        };

        if (interaction) {
            window.addEventListener('mousemove', handleMouseMove);
            window.addEventListener('mouseup', handleMouseUp);
        }

        return () => {
            window.removeEventListener('mousemove', handleMouseMove);
            window.removeEventListener('mouseup', handleMouseUp);
            if(requestRef.current) cancelAnimationFrame(requestRef.current);
        };
    }, [interaction, layout, setLayout]);

    useEffect(() => {
        const handleKeyDown = (e) => {
            if (!selectedScreen) return;
            if (!['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) return;
            e.preventDefault();
            const currentStep = e.shiftKey ? stepSize * 10 : stepSize;
            
            setLayout(prev => {
                const current = prev[selectedScreen];
                let { x, y } = current;
                if (e.key === 'ArrowUp') y -= currentStep;
                if (e.key === 'ArrowDown') y += currentStep;
                if (e.key === 'ArrowLeft') x -= currentStep;
                if (e.key === 'ArrowRight') x += currentStep;
                return { ...prev, [selectedScreen]: { ...current, x, y } };
            });
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [selectedScreen, setLayout, stepSize]);

    const resetLayout = () => {
        setLayout({
            main: { x: -5, y: -26, w: 1799, h: 1152 },
            bottom: { x: 0, y: 1125, w: 1920, h: 960 },
            right: { x: 1794, y: -26, w: 960, h: 1152 },
            canvas: { w: 2880, h: 2112 }
        });
    };

    return (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <div 
                className="bg-slate-900 border border-slate-700 rounded-xl w-full max-w-4xl shadow-2xl p-6 flex flex-col max-h-[90vh]"
                onClick={() => setSelectedScreen(null)}
            >
                <div className="flex justify-between items-center mb-4 flex-shrink-0">
                    <h2 className="text-xl font-bold text-white flex items-center gap-2">
                        <Move className="w-5 h-5 text-cyan-500" /> Screen Calibration
                    </h2>
                    
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2 bg-slate-800 rounded-lg p-1">
                            <span className="text-[10px] font-bold text-slate-400 px-2">STEP:</span>
                            {stepOptions.map(s => (
                                <button
                                    key={s}
                                    onClick={() => setStepSize(s)}
                                    className={`text-[10px] font-bold px-2 py-1 rounded transition ${
                                        stepSize === s 
                                        ? 'bg-cyan-600 text-white shadow-sm' 
                                        : 'text-slate-400 hover:text-white hover:bg-slate-700'
                                    }`}
                                >
                                    {s}
                                </button>
                            ))}
                        </div>

                        <button onClick={onClose} className="text-slate-400 hover:text-white transition"><X /></button>
                    </div>
                </div>

                <div className="flex-1 overflow-y-auto flex flex-col md:flex-row gap-6">
                    <div className="flex-1 bg-[#050505] border border-slate-700 rounded-lg p-4 flex items-center justify-center relative overflow-hidden min-h-[300px]">
                        <div className="absolute top-2 left-2 z-20 pointer-events-none flex flex-col gap-1">
                            <p className="text-xs text-slate-500">Visual Editor</p>
                            <p className="text-[10px] text-slate-600 flex items-center gap-1"><MousePointer2 size={10}/> Drag center to Move</p>
                            <p className="text-[10px] text-slate-600 flex items-center gap-1"><Scaling size={10}/> Drag corners to Resize</p>
                            <p className="text-[10px] text-slate-600 flex items-center gap-1"><Keyboard size={10}/> Shift+Drag to lock axis</p>
                        </div>
                        
                        <div 
                            ref={canvasRef}
                            className="relative bg-black shadow-lg border border-white/10"
                            style={{
                                aspectRatio: `${layout.canvas.w} / ${layout.canvas.h}`,
                                width: '100%',
                                maxHeight: '100%',
                                maxWidth: '100%'
                            }}
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="absolute inset-0 opacity-20 pointer-events-none bg-[linear-gradient(45deg,#333_25%,transparent_25%,transparent_75%,#333_75%,#333),linear-gradient(45deg,#333_25%,transparent_25%,transparent_75%,#333_75%,#333)] bg-[size:20px_20px] bg-[position:0_0,10px_10px]"></div>

                            {['main', 'bottom', 'right'].map(screen => (
                                <div
                                    key={screen}
                                    onMouseDown={(e) => handleDragStart(e, screen, 'move')}
                                    className={`absolute flex items-center justify-center border-2 hover:z-50 transition-colors ${
                                        (selectedScreen === screen || (interaction?.screen === screen)) 
                                        ? 'border-cyan-400 z-50 bg-cyan-900/40 shadow-[0_0_15px_rgba(0,255,255,0.3)]' 
                                        : 'border-slate-600 bg-slate-800/60 hover:border-cyan-500/50'
                                    }`}
                                    style={{
                                        left: `${(layout[screen].x / layout.canvas.w) * 100}%`,
                                        top: `${(layout[screen].y / layout.canvas.h) * 100}%`,
                                        width: `${(layout[screen].w / layout.canvas.w) * 100}%`,
                                        height: `${(layout[screen].h / layout.canvas.h) * 100}%`,
                                        cursor: 'move'
                                    }}
                                >
                                    <div className="text-center pointer-events-none select-none">
                                        <span className={`text-[10px] md:text-xs font-bold uppercase px-1 rounded block ${selectedScreen === screen ? 'text-white bg-cyan-600' : 'text-slate-300 bg-black/50'}`}>
                                            {screen}
                                        </span>
                                        <span className="text-[8px] text-cyan-300 block bg-black/30 rounded mt-1 px-1">
                                            {layout[screen].w} x {layout[screen].h}
                                        </span>
                                    </div>
                                    
                                    {(selectedScreen === screen) && (
                                        <>
                                            <div 
                                                className="absolute top-0 left-0 w-3 h-3 bg-white border border-cyan-500 -translate-x-1.5 -translate-y-1.5 cursor-nw-resize z-50 hover:bg-cyan-200"
                                                onMouseDown={(e) => handleDragStart(e, screen, 'resize', 'nw')}
                                            ></div>
                                            <div 
                                                className="absolute top-0 right-0 w-3 h-3 bg-white border border-cyan-500 translate-x-1.5 -translate-y-1.5 cursor-ne-resize z-50 hover:bg-cyan-200"
                                                onMouseDown={(e) => handleDragStart(e, screen, 'resize', 'ne')}
                                            ></div>
                                            <div 
                                                className="absolute bottom-0 left-0 w-3 h-3 bg-white border border-cyan-500 -translate-x-1.5 translate-y-1.5 cursor-sw-resize z-50 hover:bg-cyan-200"
                                                onMouseDown={(e) => handleDragStart(e, screen, 'resize', 'sw')}
                                            ></div>
                                            <div 
                                                className="absolute bottom-0 right-0 w-3 h-3 bg-white border border-cyan-500 translate-x-1.5 translate-y-1.5 cursor-se-resize z-50 hover:bg-cyan-200"
                                                onMouseDown={(e) => handleDragStart(e, screen, 'resize', 'se')}
                                            ></div>
                                        </>
                                    )}
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="w-full md:w-80 space-y-4 overflow-y-auto pr-2 custom-scrollbar flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                        
                        <div className="bg-slate-800/50 p-4 rounded-lg border border-slate-700 opacity-70 hover:opacity-100 transition">
                            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3 border-b border-slate-700 pb-1">
                                Canvas Size (Ref)
                            </h3>
                            <div className="grid grid-cols-2 gap-4">
                                <AdjustableInput 
                                    label="Width" 
                                    value={layout.canvas.w} 
                                    onChange={(val) => handleChange('canvas', 'w', val)}
                                    step={stepSize}
                                />
                                <AdjustableInput 
                                    label="Height" 
                                    value={layout.canvas.h} 
                                    onChange={(val) => handleChange('canvas', 'h', val)}
                                    step={stepSize}
                                />
                            </div>
                        </div>

                        {['main', 'bottom', 'right'].map(screen => (
                            <div 
                                key={screen} 
                                className={`bg-slate-800/50 p-4 rounded-lg border transition cursor-pointer ${selectedScreen === screen ? 'border-cyan-500 bg-slate-800 ring-1 ring-cyan-900' : 'border-slate-700 hover:bg-slate-800'}`}
                                onClick={() => setSelectedScreen(screen)}
                            >
                                <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-widest mb-3 border-b border-cyan-900/30 pb-1 flex justify-between">
                                    {screen} Monitor
                                    {selectedScreen === screen && <span className="text-[10px] text-cyan-200">SELECTED</span>}
                                </h3>
                                <div className="space-y-3">
                                    <div className="grid grid-cols-2 gap-2">
                                        <AdjustableInput 
                                            label="Pos X" 
                                            value={layout[screen].x} 
                                            onChange={(val) => handleChange(screen, 'x', val)} 
                                            step={stepSize}
                                        />
                                        <AdjustableInput 
                                            label="Pos Y" 
                                            value={layout[screen].y} 
                                            onChange={(val) => handleChange(screen, 'y', val)} 
                                            step={stepSize}
                                        />
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <AdjustableInput 
                                            label="Size W" 
                                            value={layout[screen].w} 
                                            onChange={(val) => handleChange(screen, 'w', val)} 
                                            step={stepSize}
                                        />
                                        <AdjustableInput 
                                            label="Size H" 
                                            value={layout[screen].h} 
                                            onChange={(val) => handleChange(screen, 'h', val)} 
                                            step={stepSize}
                                        />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>

                </div>

                <div className="mt-6 flex justify-between flex-shrink-0 pt-4 border-t border-slate-800">
                    <button 
                        onClick={resetLayout}
                        className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1"
                    >
                        <RefreshCcw size={12} /> Reset to Defaults
                    </button>
                    <button 
                        onClick={onClose}
                        className="bg-cyan-600 hover:bg-cyan-500 text-white px-6 py-2 rounded text-sm font-bold transition"
                    >
                        Close & Save
                    </button>
                </div>
            </div>
        </div>
    );
};

const SetupView = ({ config, handleConfigChange, setStatus, setMode, isProcessing, handleFileUpload }) => (
    <div className="min-h-screen bg-slate-900 text-cyan-500 p-8 flex items-center justify-center font-mono relative overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(rgba(0,255,255,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(0,255,255,0.05)_1px,transparent_1px)] bg-[size:40px_40px]"></div>

      <div className="w-full max-w-2xl bg-black/80 border border-cyan-500/30 p-8 rounded-xl shadow-[0_0_50px_rgba(0,255,255,0.1)] backdrop-blur-md relative z-10">
        <h1 className="text-4xl font-black text-white mb-2 tracking-tighter">LT COCKPIT SYSTEM</h1>
        <p className="text-cyan-400/60 mb-8 uppercase tracking-widest text-sm">3-Screen Presentation Controller (Stable Edition)</p>

        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div>
              <label className="block text-xs uppercase text-cyan-300 mb-2">発表者名</label>
              <input 
                type="text" 
                value={config.presenter} 
                onChange={(e) => handleConfigChange('presenter', e.target.value)}
                className="w-full bg-slate-800/50 border border-cyan-500/30 rounded p-3 text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 transition-all"
              />
            </div>
            <div>
              <label className="block text-xs uppercase text-cyan-300 mb-2">LT タイトル</label>
              <input 
                type="text" 
                value={config.title} 
                onChange={(e) => handleConfigChange('title', e.target.value)}
                className="w-full bg-slate-800/50 border border-cyan-500/30 rounded p-3 text-white focus:border-cyan-400 focus:outline-none focus:ring-1 focus:ring-cyan-400 transition-all"
              />
            </div>
          </div>

          <div>
             <label className="block text-xs uppercase text-cyan-300 mb-2">スライド資料 (PDF/Image)</label>
             <div className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors group relative cursor-pointer ${isProcessing ? 'border-amber-500/50 bg-amber-900/10' : 'border-cyan-500/30 hover:bg-cyan-900/10'}`}>
                <input 
                  type="file" 
                  multiple 
                  accept="image/*,application/pdf" 
                  onChange={handleFileUpload} 
                  disabled={isProcessing}
                  className="absolute inset-0 opacity-0 cursor-pointer disabled:cursor-not-allowed" 
                />
                
                {isProcessing ? (
                  <div className="flex flex-col items-center animate-pulse">
                    <Loader2 className="w-10 h-10 text-amber-500 mb-2 animate-spin" />
                    <p className="text-amber-400">Processing...</p>
                  </div>
                ) : (
                  <>
                    <div className="flex justify-center gap-2 mb-2">
                        <Upload className="w-8 h-8 text-cyan-500/50 group-hover:text-cyan-400 transition-colors" />
                        <FileText className="w-8 h-8 text-cyan-500/50 group-hover:text-cyan-400 transition-colors" />
                    </div>
                    <p className="text-cyan-400/80">Click to upload PDF or Images</p>
                  </>
                )}
                
                {config.slides.length > 0 && !isProcessing && (
                    <p className="mt-2 text-green-400 text-sm font-bold">{config.slides.length} slide(s) ready</p>
                )}
             </div>
          </div>

          <div>
            <label className="block text-xs uppercase text-cyan-300 mb-2">タイマー設定 (分)</label>
            <input 
              type="number" 
              value={config.durationMinutes} 
              onChange={(e) => handleConfigChange('durationMinutes', parseInt(e.target.value))}
              className="w-full bg-slate-800/50 border border-cyan-500/30 rounded p-3 text-white font-mono text-xl"
            />
          </div>

          <button 
            onClick={() => {
                setStatus(prev => ({...prev, timeRemaining: config.durationMinutes * 60}));
                setMode('operator');
            }}
            disabled={isProcessing}
            className="w-full bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-700 disabled:text-slate-500 text-white font-bold py-4 rounded shadow-[0_0_20px_rgba(0,255,255,0.3)] transition-all uppercase tracking-widest flex items-center justify-center gap-2 mt-4"
          >
            <Settings className="w-5 h-5" /> System Launch
          </button>
        </div>
      </div>
    </div>
);

const OperatorConsole = ({ mode, setMode, isProjectionOpen, setIsProjectionOpen, showCalibration, setShowCalibration, layout, setLayout, screenStream, setScreenStream, toggleScreenShare, config, status, setStatus, nextSlide, prevSlide, categories }) => (
    <div className="h-screen bg-[#050505] text-white flex flex-col font-sans overflow-hidden">
        
        {/* Header */}
        <header className="h-14 border-b border-slate-800 flex items-center justify-between px-6 bg-slate-900">
            <div className="flex items-center gap-3">
                <div className="w-3 h-3 bg-cyan-500 rounded-full animate-pulse shadow-[0_0_10px_cyan]"></div>
                <span className="font-bold tracking-wider text-cyan-500">LT COCKPIT (3-SCREEN)</span>
                <span className="bg-slate-800 text-xs px-2 py-0.5 rounded text-slate-400">OPERATOR</span>
            </div>
            <div className="flex items-center gap-4 text-sm font-mono text-slate-400">
                <span>{config.title}</span>
                <span className="text-slate-600">|</span>
                <span>{config.presenter}</span>
            </div>
            
            <div className="flex items-center gap-4">
                {/* Screen Share Button */}
                <button 
                    onClick={toggleScreenShare}
                    className={`text-xs px-3 py-1 rounded transition flex items-center gap-2 font-bold ${
                        screenStream 
                        ? 'bg-red-900 text-red-100 border border-red-500 animate-pulse' 
                        : 'bg-slate-800 text-slate-300 border border-slate-600 hover:bg-slate-700'
                    }`}
                >
                    <Cast size={12} /> {screenStream ? 'STOP SHARE' : 'SCREEN SHARE'}
                </button>

                <div className="flex items-center gap-3 border-l border-slate-700 pl-4">
                    <button 
                        onClick={() => setShowCalibration(true)}
                        className="text-xs bg-slate-800 hover:bg-cyan-900 text-cyan-400 border border-cyan-900 hover:border-cyan-500 px-3 py-1 rounded transition flex items-center gap-2"
                    >
                        <Move size={12} /> CALIBRATION
                    </button>
                    <button onClick={() => setMode('setup')} className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1 rounded transition">EXIT</button>
                </div>
            </div>
        </header>

        {/* Main Content Grid */}
        <div className="flex-1 flex overflow-hidden">
            
            {/* LEFT: Controls */}
            <div className="w-80 border-r border-slate-800 bg-slate-900/50 p-6 flex flex-col gap-8 overflow-y-auto">
                
                {/* Timer Controls */}
                <section>
                    <h3 className="text-xs uppercase text-slate-500 font-bold mb-4 tracking-wider">Time Control</h3>
                    <div className="bg-black border border-slate-800 rounded-lg p-4 text-center mb-4">
                        <div className={`text-5xl font-mono font-bold mb-2 ${status.timeRemaining < 60 ? 'text-red-500' : 'text-white'}`}>
                            {formatTime(status.timeRemaining)}
                        </div>
                        <div className="text-xs text-slate-500 uppercase tracking-widest">Remaining</div>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                        {status.timerState === 'running' ? (
                            <button onClick={() => setStatus(p => ({...p, timerState: 'stopped'}))} className="bg-amber-600 hover:bg-amber-500 text-white p-3 rounded flex items-center justify-center gap-2 font-bold transition">
                                <Pause size={18} /> PAUSE
                            </button>
                        ) : (
                            <button onClick={() => setStatus(p => ({...p, timerState: 'running'}))} className="bg-emerald-600 hover:bg-emerald-500 text-white p-3 rounded flex items-center justify-center gap-2 font-bold transition">
                                <Play size={18} /> START
                            </button>
                        )}
                        <button onClick={() => setStatus(p => ({...p, timerState: 'stopped', timeRemaining: config.durationMinutes * 60}))} className="bg-slate-700 hover:bg-slate-600 text-white p-3 rounded flex items-center justify-center gap-2 font-bold transition">
                            <RotateCcw size={18} /> RESET
                        </button>
                    </div>
                </section>

                {/* Effect Controls */}
                <section className="flex-1 overflow-y-auto mt-4 pr-1">
                    <h3 className="text-xs uppercase text-slate-500 font-bold mb-2 tracking-wider">Background Effects</h3>
                    <div className="space-y-4">
                        {Object.entries(categories).map(([category, effects]) => (
                            <div key={category}>
                                <h4 className="text-[10px] text-cyan-700 font-bold mb-1 uppercase tracking-widest border-b border-cyan-900/30 pb-1">{category}</h4>
                                <div className="grid grid-cols-2 gap-2">
                                    {effects.map((effect) => (
                                        <button 
                                            key={effect}
                                            onClick={() => setStatus(p => ({...p, visualEffect: effect}))}
                                            className={`p-2 rounded text-[10px] font-bold uppercase transition border truncate ${
                                                status.visualEffect === effect 
                                                ? 'bg-cyan-900/50 border-cyan-500 text-cyan-400' 
                                                : 'bg-slate-800 border-transparent text-slate-400 hover:bg-slate-700'
                                            }`}
                                            title={effect}
                                        >
                                            {effect}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        ))}
                    </div>
                </section>

                {/* Launch Button */}
                <section className="mt-4 pt-4 border-t border-slate-800">
                    <button 
                        onClick={() => setIsProjectionOpen(!isProjectionOpen)}
                        className={`w-full py-4 rounded-lg shadow-lg font-bold flex items-center justify-center gap-2 transition group ${
                            isProjectionOpen 
                            ? 'bg-red-900 hover:bg-red-800 text-white border border-red-500' 
                            : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                        }`}
                    >
                        {isProjectionOpen ? (
                            <>
                                <X className="w-5 h-5" /> CLOSE PROJECTION
                            </>
                        ) : (
                            <>
                                <ExternalLink className="w-5 h-5 group-hover:scale-110 transition" />
                                LAUNCH POPUP WINDOW
                            </>
                        )}
                    </button>
                    <p className="text-[10px] text-slate-500 mt-2 text-center">Opens display in a separate popup window</p>
                </section>

            </div>

            {/* RIGHT: Preview & Slides */}
            <div className="flex-1 bg-[#1a1a1a] flex flex-col">
                
                {/* Live Preview Area */}
                <div className="flex-1 p-8 flex flex-col justify-center bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')]">
                    <div className="flex justify-between items-end mb-2">
                        <span className="text-xs font-mono text-cyan-500 flex items-center gap-2"><Monitor size={14} /> LIVE PREVIEW (OPERATOR VIEW)</span>
                    </div>
                    <div className="border border-slate-700 shadow-2xl bg-black rounded overflow-hidden flex items-center justify-center">
                        {/* Passes layout props to render based on calibrated values */}
                        <ProjectionScreens isPreview={true} onSlideClick={nextSlide} status={status} config={config} layout={layout} screenStream={screenStream} />
                    </div>
                </div>

                {/* Slide Controller */}
                <div className="h-48 bg-slate-900 border-t border-slate-800 p-4 flex flex-col">
                     <div className="flex justify-between items-center mb-3">
                        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Slide Controller</h3>
                        <div className="flex gap-2">
                            <button 
                                onClick={prevSlide}
                                className="p-2 bg-slate-800 hover:bg-slate-700 rounded text-white disabled:opacity-50"
                                disabled={status.currentSlideIndex === 0}
                            >
                                <SkipBack size={20}/>
                            </button>
                            <span className="px-4 py-2 bg-black rounded font-mono text-cyan-400 border border-slate-700 min-w-[80px] text-center">
                                {status.currentSlideIndex + 1} / {Math.max(1, config.slides.length)}
                            </span>
                            <button 
                                onClick={nextSlide}
                                className="p-2 bg-slate-800 hover:bg-slate-700 rounded text-white disabled:opacity-50"
                                disabled={status.currentSlideIndex === config.slides.length - 1}
                            >
                                <SkipForward size={20}/>
                            </button>
                        </div>
                     </div>
                     
                     <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                        {config.slides.map((slide, idx) => (
                            <div 
                                key={idx} 
                                onClick={() => setStatus(p => ({...p, currentSlideIndex: idx}))}
                                className={`flex-shrink-0 w-32 h-20 bg-black rounded border-2 cursor-pointer overflow-hidden relative group transition ${
                                    status.currentSlideIndex === idx ? 'border-cyan-500 ring-2 ring-cyan-500/30' : 'border-slate-700 hover:border-slate-500'
                                }`}
                            >
                                <img src={slide} className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition" alt={`Slide ${idx+1}`} />
                                <div className="absolute bottom-1 right-1 bg-black/70 px-1 rounded text-[10px] font-mono text-white">{idx + 1}</div>
                            </div>
                        ))}
                        {config.slides.length === 0 && (
                            <div className="w-full h-20 flex items-center justify-center text-slate-600 text-sm border border-dashed border-slate-700 rounded">
                                No slides loaded
                            </div>
                        )}
                     </div>
                </div>

            </div>
        </div>
        
        {/* Calibration Modal */}
        {showCalibration && (
            <CalibrationModal layout={layout} setLayout={setLayout} onClose={() => setShowCalibration(false)} />
        )}
      </div>
);

export default function LTCockpitSystem() {
  const [mode, setMode] = useState('setup');
  const [isProjectionOpen, setIsProjectionOpen] = useState(false);
  const [showCalibration, setShowCalibration] = useState(false); 
  const [screenStream, setScreenStream] = useState(null); 
  
  // Layout State with updated default calibration
  const [layout, setLayout] = useState({
      main: { x: -5, y: -26, w: 1799, h: 1152 },
      bottom: { x: 0, y: 1125, w: 1920, h: 960 },
      right: { x: 1794, y: -26, w: 960, h: 1152 },
      canvas: { w: 2880, h: 2112 }
  });

  const [config, setConfig] = useState({
    presenter: 'TSUBAKI',
    title: '3面LEDのコンテンツ開発について',
    durationMinutes: 10,
    slides: [], 
    initialVisual: 'aurora'
  });

  const [status, setStatus] = useState({
    currentSlideIndex: 0,
    timeRemaining: 600,
    timerState: 'stopped',
    visualEffect: 'aurora',
    isProcessing: false
  });

  const handleConfigChange = (field, value) => {
    setConfig(prev => ({ ...prev, [field]: value }));
    if (field === 'durationMinutes') {
      setStatus(prev => ({ ...prev, timeRemaining: value * 60 }));
    }
  };

  useEffect(() => {
    let interval;
    if (status.timerState === 'running' && status.timeRemaining > 0) {
      interval = setInterval(() => {
        setStatus(prev => {
          if (prev.timeRemaining <= 1) {
            return { ...prev, timeRemaining: 0, timerState: 'finished' };
          }
          return { ...prev, timeRemaining: prev.timeRemaining - 1 };
        });
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [status.timerState]);

  const handleFileUpload = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    setStatus(prev => ({ ...prev, isProcessing: true }));

    try {
      let newSlides = [];
      for (const file of files) {
        if (file.type === 'application/pdf') {
          const pdfImages = await convertPdfToImages(file);
          newSlides = [...newSlides, ...pdfImages];
        } else if (file.type.startsWith('image/')) {
          newSlides.push(URL.createObjectURL(file));
        }
      }
      setConfig(prev => ({ ...prev, slides: [...prev.slides, ...newSlides] }));
    } catch (error) {
      console.error("File processing failed:", error);
      alert("ファイルの読み込みに失敗しました。");
    } finally {
      setStatus(prev => ({ ...prev, isProcessing: false }));
    }
  };

  const toggleScreenShare = async () => {
    if (screenStream) {
      screenStream.getTracks().forEach(track => track.stop());
      setScreenStream(null);
    } else {
      try {
        const stream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
        setScreenStream(stream);
        
        stream.getVideoTracks()[0].onended = () => {
           setScreenStream(null);
        };
      } catch (err) {
        console.error("Screen share cancelled", err);
      }
    }
  };

  const nextSlide = useCallback(() => {
    setStatus(p => ({...p, currentSlideIndex: Math.min(config.slides.length - 1, p.currentSlideIndex + 1)}));
  }, [config.slides.length]);
  
  const prevSlide = useCallback(() => {
    setStatus(p => ({...p, currentSlideIndex: Math.max(0, p.currentSlideIndex - 1)}));
  }, []);

  const handleKeyDown = useCallback((e) => {
    if (mode === 'setup') return;
    if (showCalibration) return; 

    if (['ArrowRight', 'ArrowDown', ' ', 'Enter'].includes(e.key)) {
        e.preventDefault();
        nextSlide();
    } else if (['ArrowLeft', 'ArrowUp'].includes(e.key)) {
        e.preventDefault();
        prevSlide();
    }
  }, [mode, showCalibration, nextSlide, prevSlide]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleKeyDown]);

  const CATEGORIES = {
      'TECH / CYBER': ['circuit', 'net', 'neon', 'hex', 'matrix', 'grid', 'glitch', 'cascade', 'traces', 'warp', 'synthwave', 'audio'],
      'DESIGN / POP': ['aurora', 'fluid', 'glass', 'typography', 'memphis', 'confetti', 'chrome', 'bokeh', 'bubbles'],
      'NATURE / ATMOSPHERE': ['wave', 'particles', 'sakura', 'snow', 'fireflies', 'ink', 'paper', 'shadows', 'nebula', 'ripples'],
      'STRUCTURE / MATERIAL': ['wire_city', 'isometric', 'clay', 'grain']
  };

  return (
    <>
      {mode === 'setup' ? (
        <SetupView 
            config={config} 
            handleConfigChange={handleConfigChange} 
            setStatus={setStatus} 
            setMode={setMode} 
            isProcessing={status.isProcessing} 
            handleFileUpload={handleFileUpload} 
        />
      ) : (
        <OperatorConsole 
            mode={mode}
            setMode={setMode}
            isProjectionOpen={isProjectionOpen}
            setIsProjectionOpen={setIsProjectionOpen}
            showCalibration={showCalibration}
            setShowCalibration={setShowCalibration}
            layout={layout}
            setLayout={setLayout}
            screenStream={screenStream}
            setScreenStream={setScreenStream}
            toggleScreenShare={toggleScreenShare}
            config={config}
            status={status}
            setStatus={setStatus}
            nextSlide={nextSlide}
            prevSlide={prevSlide}
            categories={CATEGORIES}
        />
      )}
      
      {isProjectionOpen && (
        <ProjectionWindow 
            onClose={() => setIsProjectionOpen(false)}
            onKeyDown={handleKeyDown} 
        >
            <ProjectionScreens isPreview={false} onSlideClick={nextSlide} status={status} config={config} layout={layout} screenStream={screenStream} />
        </ProjectionWindow>
      )}
    </>
  );
}
