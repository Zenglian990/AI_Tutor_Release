import React, { useRef, useState, useEffect, useCallback } from 'react';
import { authFetch, useAppStore } from '../store/useStore';
import useModalBehavior from '../hooks/useModalBehavior';

export default function ScratchpadModal({ isOpen, onClose, onSendToTutor }) {
  const { currentProfile } = useAppStore();
  const studentName = currentProfile?.name || '同学';
  const canvasRef = useRef(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [tool, setTool] = useState('pen'); // 'pen', 'line', 'triangle', 'circle', 'parabola', 'eraser'
  const [color, setColor] = useState('#2563eb'); // default blue pen
  const [lineWidth, setLineWidth] = useState(3);
  const [gridMode, setGridMode] = useState('grid'); // 'blank', 'grid', 'coordinate', 'tian'
  // 默认不持久化禁用触摸，仅在主动开启会话级「仅电容笔」开关或笔尖落屏期间防掌触，彻底杜绝手指永久锁死
  const [palmRejection, setPalmRejection] = useState(false);
  const activePenDownRef = useRef(false);
  const pointerActiveRef = useRef(false);
  const canvasSizeRef = useRef({ width: 800, height: 500, dpr: 1 });
  
  // Dynamic Geometry & Function Sandbox States
  const [dynamicSandbox, setDynamicSandbox] = useState(null); // null | 'dynamic_point' | 'parabola_slider'
  const [pointPosT, setPointPosT] = useState(0.5); // 0 to 1 along line for moving point
  const [parabolaA, setParabolaA] = useState(1); // a in y = ax^2
  const [parabolaK, setParabolaK] = useState(0); // vertical shift k
  
  // Proactive silence detection states
  const [showSilenceHint, setShowSilenceHint] = useState(false);
  const [proactiveHintText, setProactiveHintText] = useState('');
  const [fetchingHint, setFetchingHint] = useState(false);
  const silenceTimerRef = useRef(null);
  
  // History for Undo/Redo
  const [history, setHistory] = useState([]);
  const [historyStep, setHistoryStep] = useState(-1);

  // Stroke Timing Recording & Scribble Cleaning States
  const strokesRef = useRef([]); // array of strokes: { color, lineWidth, tool, points: [{x, y, t}] }
  useModalBehavior(isOpen, onClose, {
    label: '全屏互动电子草稿纸',
    beforeClose: () => {
      if ((strokesRef.current?.length || 0) > 0 && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        return window.confirm('草稿纸上还有尚未提交的手写演算过程，确定要关闭并清空吗？');
      }
      return true;
    }
  });
  const currentStrokeRef = useRef(null);
  const [isReplaying, setIsReplaying] = useState(false);
  const replayCancelRef = useRef(false);
  const [cleanMessage, setCleanMessage] = useState('');

  const startPosRef = useRef({ x: 0, y: 0 });
  const snapshotRef = useRef(null);

  // Draw background grid based on selected mode
  const drawBackground = useCallback((ctx, width, height) => {
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, width, height);

    if (gridMode === 'grid') {
      // Math square grid
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      const step = 25;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
    } else if (gridMode === 'coordinate') {
      // Cartesian coordinate plane
      ctx.strokeStyle = '#f1f5f9';
      ctx.lineWidth = 1;
      const step = 20;
      for (let x = 0; x < width; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      // Main X & Y axes
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 2;
      const midX = Math.floor(width / 2);
      const midY = Math.floor(height / 2);

      // X axis
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(width, midY);
      ctx.stroke();

      // Y axis
      ctx.beginPath();
      ctx.moveTo(midX, 0);
      ctx.lineTo(midX, height);
      ctx.stroke();

      // Origin text
      ctx.fillStyle = '#64748b';
      ctx.font = '12px sans-serif';
      ctx.fillText('O', midX + 4, midY + 14);
      ctx.fillText('x', width - 15, midY - 6);
      ctx.fillText('y', midX + 6, 15);
    } else if (gridMode === 'tian') {
      // Tian Zi Ge (Chinese character practice grid)
      const cellSize = 80;
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      for (let x = 20; x + cellSize <= width; x += cellSize + 15) {
        for (let y = 20; y + cellSize <= height; y += cellSize + 15) {
          ctx.strokeRect(x, y, cellSize, cellSize);
          // Dashed center cross
          ctx.save();
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = '#fca5a5'; // subtle red dash
          ctx.beginPath();
          ctx.moveTo(x + cellSize / 2, y);
          ctx.lineTo(x + cellSize / 2, y + cellSize);
          ctx.moveTo(x, y + cellSize / 2);
          ctx.lineTo(x + cellSize, y + cellSize / 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
    ctx.restore();
  }, [gridMode]);

  // Proactive pen-hover & silence detection logic (triggers gentle care hint if student pauses for 20s)
  const resetSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    setShowSilenceHint(false);
    silenceTimerRef.current = setTimeout(() => {
      setShowSilenceHint(true);
    }, 20000); // 20s pen hover detection (imitating real teacher observing thinking pause)
  }, []);

  const handleFetchProactiveHint = async () => {
    setFetchingHint(true);
    try {
      const res = await authFetch('/api/mentor/hint', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemText: '草稿纸停顿卡点，请给第一步画图或破题支架',
          student_name: studentName
        })
      });
      if (res.ok) {
        const data = await res.json();
        setProactiveHintText(data.hint || '');
      }
    } catch (e) {
      console.warn('Failed to fetch proactive hint:', e);
    } finally {
      setFetchingHint(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      resetSilenceTimer();
    } else {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
      setShowSilenceHint(false);
      setProactiveHintText('');
    }
    return () => {
      if (silenceTimerRef.current) clearTimeout(silenceTimerRef.current);
    };
  }, [isOpen, resetSilenceTimer]);

  // Save current canvas state to history stack (上限 20 步防止内存 OOM，并同步记录笔迹快照防撤销回放诈尸)
  const MAX_HISTORY_STEPS = 20;
  const strokesHistoryRef = useRef([[]]);

  const saveState = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dataUrl = canvas.toDataURL();
    let newHistory = history.slice(0, historyStep + 1);
    newHistory.push(dataUrl);
    let newStrokesHist = strokesHistoryRef.current.slice(0, historyStep + 1);
    newStrokesHist.push(strokesRef.current.map(s => ({ ...s, points: [...(s.points || [])] })));

    if (newHistory.length > MAX_HISTORY_STEPS) {
      newHistory = newHistory.slice(newHistory.length - MAX_HISTORY_STEPS);
      newStrokesHist = newStrokesHist.slice(newStrokesHist.length - MAX_HISTORY_STEPS);
    }
    strokesHistoryRef.current = newStrokesHist;
    setHistory(newHistory);
    setHistoryStep(newHistory.length - 1);
    resetSilenceTimer();
  }, [history, historyStep, resetSilenceTimer]);

  // Helper for cubic bezier spline segment with pressure-sensitive width (置于 useEffect 之前防 TDZ ReferenceError)
  const drawCubicBezierSplineSegment = useCallback((ctx, p0, p1, p2, p3, baseWidth, strokeColor) => {
    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    const p1Pressure = typeof p1.pressure === 'number' && p1.pressure > 0 ? p1.pressure : 0.5;
    const p2Pressure = typeof p2.pressure === 'number' && p2.pressure > 0 ? p2.pressure : 0.5;
    const avgPressure = (p1Pressure + p2Pressure) / 2;
    const segmentWidth = Math.max(1, baseWidth * (0.35 + avgPressure * 1.1));

    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.bezierCurveTo(cp1x, cp1y, cp2x, cp2y, p2.x, p2.y);
    ctx.lineWidth = segmentWidth;
    ctx.strokeStyle = strokeColor;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }, []);

  // Redraw all strokes onto context with cubic bezier smoothing & pressure width
  const redrawAllStrokes = useCallback((ctx, strokes) => {
    for (const stroke of strokes) {
      if (!stroke.points || stroke.points.length === 0) continue;
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      const pts = stroke.points;
      if (stroke.tool === 'line' && pts.length >= 2) {
        const pStart = pts[0];
        const pEnd = pts[pts.length - 1];
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();
      } else if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, stroke.lineWidth / 2, 0, Math.PI * 2);
        ctx.fillStyle = stroke.color;
        ctx.fill();
      } else if (pts.length === 2) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[1].x, pts[1].y);
        ctx.stroke();
      } else {
        for (let i = 0; i < pts.length - 1; i++) {
          const p0 = i > 0 ? pts[i - 1] : pts[0];
          const p1 = pts[i];
          const p2 = pts[i + 1];
          const p3 = i < pts.length - 2 ? pts[i + 2] : p2;
          drawCubicBezierSplineSegment(ctx, p0, p1, p2, p3, stroke.lineWidth, stroke.color);
        }
      }
      ctx.restore();
    }
  }, [drawCubicBezierSplineSegment]);

  // Init canvas size once on open (乘以 DPR 清晰渲染，切换底纹/缩放容器保留逻辑笔迹不糊化不拉伸)
  const canvasInitializedRef = useRef(false);
  const configureCanvasDpr = useCallback((canvas) => {
    const rect = canvas.getBoundingClientRect();
    const logicalW = Math.max(1, Math.round(rect.width || canvasSizeRef.current.width || 800));
    const logicalH = Math.max(1, Math.round(rect.height || canvasSizeRef.current.height || 500));
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const targetW = Math.round(logicalW * dpr);
    const targetH = Math.round(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    canvasSizeRef.current = { width: logicalW, height: logicalH, dpr };
    const ctx = canvas.getContext('2d');
    if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width: logicalW, height: logicalH, dpr };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      canvasInitializedRef.current = false;
      activePenDownRef.current = false;
      return;
    }
    const canvas = canvasRef.current;
    if (!canvas) return;

    const { ctx, width, height } = configureCanvasDpr(canvas);
    if (!canvasInitializedRef.current) {
      canvasInitializedRef.current = true;
      drawBackground(ctx, width, height);
      const initialUrl = canvas.toDataURL();
      strokesRef.current = [];
      strokesHistoryRef.current = [[]];
      setHistory([initialUrl]);
      setHistoryStep(0);
    } else {
      // 仅切换底纹：重绘背景并完整保留已写矢量笔迹
      drawBackground(ctx, width, height);
      redrawAllStrokes(ctx, strokesRef.current);
    }
  }, [isOpen, gridMode, drawBackground, redrawAllStrokes, configureCanvasDpr]);

  // 监听容器尺寸变化（旋转屏幕/软键盘弹出），离屏按矢量笔迹无损重绘防止拉伸模糊
  useEffect(() => {
    if (!isOpen || typeof ResizeObserver === 'undefined') return undefined;
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    const target = canvas.parentElement || canvas;
    let rafId = null;
    const observer = new ResizeObserver(() => {
      if (!canvasInitializedRef.current) return;
      if (rafId) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const c = canvasRef.current;
        if (!c) return;
        const rect = c.getBoundingClientRect();
        const nextW = Math.max(1, Math.round(rect.width || 0));
        const nextH = Math.max(1, Math.round(rect.height || 0));
        const nextDpr = Math.min(window.devicePixelRatio || 1, 3);
        const cur = canvasSizeRef.current;
        if (nextW === cur.width && nextH === cur.height && nextDpr === cur.dpr) return;
        const { ctx, width, height } = configureCanvasDpr(c);
        drawBackground(ctx, width, height);
        redrawAllStrokes(ctx, strokesRef.current);
      });
    });
    observer.observe(target);
    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [isOpen, configureCanvasDpr, drawBackground, redrawAllStrokes]);

  // Undo / Redo (同步回退/前进 strokesRef，消除过程回放诈尸)
  const handleUndo = () => {
    if (historyStep <= 0) return;
    const newStep = historyStep - 1;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { width, height, dpr } = canvasSizeRef.current;
    const img = new Image();
    img.src = history[newStep];
    img.onload = () => {
      if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      if (strokesHistoryRef.current[newStep]) {
        strokesRef.current = strokesHistoryRef.current[newStep].map(s => ({ ...s, points: [...(s.points || [])] }));
      }
      setHistoryStep(newStep);
    };
  };

  const handleRedo = () => {
    if (historyStep >= history.length - 1) return;
    const newStep = historyStep + 1;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const { width, height, dpr } = canvasSizeRef.current;
    const img = new Image();
    img.src = history[newStep];
    img.onload = () => {
      if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      if (strokesHistoryRef.current[newStep]) {
        strokesRef.current = strokesHistoryRef.current[newStep].map(s => ({ ...s, points: [...(s.points || [])] }));
      }
      setHistoryStep(newStep);
    };
  };

  // Detect if a stroke is a scratch-out / scribble mistake
  const isScribbleStroke = (stroke) => {
    if (!stroke.points || stroke.points.length < 10) return false;
    if (stroke.tool === 'line') return false;

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    let totalLength = 0;
    let xReversals = 0;
    let yReversals = 0;

    const pts = stroke.points;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;

      if (i > 0) {
        const dx = p.x - pts[i - 1].x;
        const dy = p.y - pts[i - 1].y;
        totalLength += Math.hypot(dx, dy);

        if (i > 1) {
          const prevDx = pts[i - 1].x - pts[i - 2].x;
          const prevDy = pts[i - 1].y - pts[i - 2].y;
          if (dx * prevDx < -4) xReversals++;
          if (dy * prevDy < -4) yReversals++;
        }
      }
    }

    const boxW = maxX - minX;
    const boxH = maxY - minY;
    const diagonal = Math.hypot(boxW, boxH);
    const totalReversals = xReversals + yReversals;
    const densityRatio = totalLength / (diagonal + 1);

    // Frequent back-and-forth direction reversals in a compact boundary
    return totalReversals >= 5 && densityRatio >= 3.2;
  };

  // Replay strokes step-by-step
  const handleReplayStrokes = () => {
    if (isReplaying) {
      replayCancelRef.current = true;
      setIsReplaying(false);
      return;
    }
    if (strokesRef.current.length === 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');

    const { width, height, dpr } = canvasSizeRef.current;
    if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    setIsReplaying(true);
    replayCancelRef.current = false;
    drawBackground(ctx, width, height);

    const strokes = [...strokesRef.current];
    let strokeIdx = 0;
    let pointIdx = 0;

    const step = () => {
      if (replayCancelRef.current) {
        drawBackground(ctx, width, height);
        redrawAllStrokes(ctx, strokes);
        setIsReplaying(false);
        return;
      }

      if (strokeIdx >= strokes.length) {
        setIsReplaying(false);
        return;
      }

      const stroke = strokes[strokeIdx];
      ctx.save();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.lineWidth;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (stroke.tool === 'line') {
        if (stroke.points.length >= 2) {
          const pStart = stroke.points[0];
          const pEnd = stroke.points[stroke.points.length - 1];
          ctx.beginPath();
          ctx.moveTo(pStart.x, pStart.y);
          ctx.lineTo(pEnd.x, pEnd.y);
          ctx.stroke();
        }
        strokeIdx++;
        pointIdx = 0;
      } else {
        const p1 = stroke.points[pointIdx];
        const p2 = stroke.points[pointIdx + 1];
        if (p1 && p2) {
          ctx.beginPath();
          ctx.moveTo(p1.x, p1.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
        pointIdx += 2;
        if (pointIdx >= stroke.points.length - 1) {
          strokeIdx++;
          pointIdx = 0;
        }
      }
      ctx.restore();

      requestAnimationFrame(step);
    };

    requestAnimationFrame(step);
  };

  // Clean scratch-outs / scribbles automatically
  const handleCleanScribbles = () => {
    const initialCount = strokesRef.current.length;
    const cleaned = strokesRef.current.filter(stroke => !isScribbleStroke(stroke));
    const removedCount = initialCount - cleaned.length;

    if (removedCount === 0) {
      setCleanMessage('画板整洁，未检测到乱涂乱画或涂改杂迹！');
      setTimeout(() => setCleanMessage(''), 3000);
      return;
    }

    strokesRef.current = cleaned;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height, dpr } = canvasSizeRef.current;
    if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(ctx, width, height);
    redrawAllStrokes(ctx, cleaned);
    saveState();

    setCleanMessage(`✨ 已智能净化 ${removedCount} 处涂改杂迹，已为您保留工整解题笔迹！`);
    setTimeout(() => setCleanMessage(''), 4000);
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const { width, height, dpr } = canvasSizeRef.current;
    if (ctx && typeof ctx.setTransform === 'function') ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawBackground(ctx, width, height);
    strokesRef.current = [];
    saveState();
  };

  // Coordinates helper in CSS logical pixel space (matches ctx.setTransform(dpr,0,0,dpr,0,0))
  const getCoordinates = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0, pressure: 0.5 };
    const rect = canvas.getBoundingClientRect();
    const isTouch = e.touches && e.touches[0];
    const clientX = isTouch ? e.touches[0].clientX : e.clientX;
    const clientY = isTouch ? e.touches[0].clientY : e.clientY;
    const pressure = (typeof e.pressure === 'number' && e.pressure > 0) ? e.pressure : 0.5;
    const logicalW = canvasSizeRef.current.width || rect.width || 1;
    const logicalH = canvasSizeRef.current.height || rect.height || 1;
    const scaleX = rect.width ? (logicalW / rect.width) : 1;
    const scaleY = rect.height ? (logicalH / rect.height) : 1;
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
      pressure
    };
  };

  // Drawing Handlers
  const startDrawing = (e) => {
    if (isReplaying) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getCoordinates(e);
    startPosRef.current = pos;
    setIsDrawing(true);

    const strokeColor = tool === 'eraser' ? '#ffffff' : color;
    const strokeWidth = tool === 'eraser' ? lineWidth * 4 : lineWidth;
    currentStrokeRef.current = {
      color: strokeColor,
      lineWidth: strokeWidth,
      tool,
      points: [{ x: pos.x, y: pos.y, pressure: pos.pressure, t: Date.now() }]
    };

    if (tool === 'line') {
      snapshotRef.current = ctx.getImageData(0, 0, canvas.width, canvas.height);
    } else {
      ctx.beginPath();
      ctx.moveTo(pos.x, pos.y);
    }
  };

  const draw = (e) => {
    if (!isDrawing || isReplaying) return;
    e.preventDefault();
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    const pos = getCoordinates(e);

    if (currentStrokeRef.current) {
      currentStrokeRef.current.points.push({ x: pos.x, y: pos.y, pressure: pos.pressure, t: Date.now() });
    }

    // Dynamic stylus pressure for Apple Pencil / S-Pen
    const activeLineWidth = (tool !== 'eraser' && pos.pressure && (e.pointerType === 'pen' || e.pointerType === 'touch'))
      ? Math.max(1, lineWidth * (0.35 + pos.pressure * 1.1))
      : lineWidth;

    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (tool === 'eraser') {
      ctx.lineWidth = lineWidth * 4;
      ctx.strokeStyle = '#ffffff';
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else if (tool === 'line') {
      if (snapshotRef.current) {
        ctx.putImageData(snapshotRef.current, 0, 0);
      }
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = color;
      ctx.beginPath();
      ctx.moveTo(startPosRef.current.x, startPosRef.current.y);
      ctx.lineTo(pos.x, pos.y);
      ctx.stroke();
    } else {
      // Pen: Cubic Bezier spline smoothing & dynamic stylus pressure
      // Each segment (p1 -> p2) is rendered sequentially without duplicate lineTo overlap
      const pts = currentStrokeRef.current ? currentStrokeRef.current.points : [];
      const len = pts.length;
      if (len >= 3) {
        const p0 = len >= 4 ? pts[len - 4] : pts[len - 3];
        const p1 = pts[len - 3];
        const p2 = pts[len - 2];
        const p3 = pts[len - 1];
        drawCubicBezierSplineSegment(ctx, p0, p1, p2, p3, lineWidth, color);
      }
    }
  };

  const stopDrawing = (e) => {
    if (!isDrawing) return;
    e.preventDefault();
    setIsDrawing(false);

    if (currentStrokeRef.current && currentStrokeRef.current.points.length > 0) {
      const canvas = canvasRef.current;
      if (canvas && tool === 'pen') {
        const ctx = canvas.getContext('2d');
        const pts = currentStrokeRef.current.points;
        const len = pts.length;
        if (len === 1) {
          // Instant dot rendering on single stylus/touch tap
          ctx.beginPath();
          ctx.arc(pts[0].x, pts[0].y, lineWidth / 2, 0, Math.PI * 2);
          ctx.fillStyle = color;
          ctx.fill();
        } else if (len >= 2) {
          // Render the final trailing segment on release
          const p0 = len >= 3 ? pts[len - 3] : pts[len - 2];
          const p1 = pts[len - 2];
          const p2 = pts[len - 1];
          const p3 = p2;
          drawCubicBezierSplineSegment(ctx, p0, p1, p2, p3, lineWidth, color);
        }
      }
      strokesRef.current.push(currentStrokeRef.current);
      currentStrokeRef.current = null;
    }

    saveState();
  };

  // Pointer Event Handlers: 仅在笔尖实际贴屏期间或手动开启会话级「仅电容笔」开关时防误触，永不写入 localStorage 锁死手指
  const handlePointerDown = (e) => {
    if (e.pointerType === 'pen') {
      activePenDownRef.current = true;
    }
    if (e.pointerType === 'touch' && (palmRejection || activePenDownRef.current)) {
      e.preventDefault();
      return;
    }
    pointerActiveRef.current = true;
    try {
      if (e.target && e.target.setPointerCapture) {
        e.target.setPointerCapture(e.pointerId);
      }
    } catch {}
    startDrawing(e);
  };

  const handlePointerMove = (e) => {
    if (e.pointerType === 'touch' && (palmRejection || activePenDownRef.current)) {
      e.preventDefault();
      return;
    }
    draw(e);
  };

  const handlePointerUp = (e) => {
    if (e.pointerType === 'pen') {
      activePenDownRef.current = false;
    }
    if (e.pointerType === 'touch' && (palmRejection || activePenDownRef.current)) {
      e.preventDefault();
      return;
    }
    pointerActiveRef.current = false;
    try {
      if (e.target && e.target.hasPointerCapture && e.target.hasPointerCapture(e.pointerId)) {
        e.target.releasePointerCapture(e.pointerId);
      }
    } catch {}
    stopDrawing(e);
  };

  const handleMouseDownFallback = (e) => {
    if (pointerActiveRef.current) return;
    startDrawing(e);
  };

  const handleMouseMoveFallback = (e) => {
    if (pointerActiveRef.current) return;
    draw(e);
  };

  const handleMouseUpFallback = (e) => {
    if (pointerActiveRef.current) return;
    stopDrawing(e);
  };

  // Export to Tutor
  const handleSendToTutor = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // Record gamification scratchpad action
    authFetch('/api/gamification/record-action', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        profile_id: currentProfile?.id || 'default',
        action_type: 'scratchpad_draw'
      })
    }).catch(err => console.warn('Failed to record scratchpad gamification action:', err));

    const safeClose = () => {
      try {
        window.getSelection?.()?.removeAllRanges();
      } catch {}
      onClose && onClose();
    };

    canvas.toBlob((blob) => {
      if (!blob) return;
      const dataUrl = canvas.toDataURL('image/png');
      if (typeof onSendToTutor === 'function') {
        onSendToTutor(blob, dataUrl);
      }
      safeClose();
    }, 'image/png');
  };

  const handleCloseSafely = () => {
    try {
      window.getSelection?.()?.removeAllRanges();
    } catch {}
    onClose && onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" role="dialog" aria-modal="true" aria-label="沉浸式演练草稿纸与白板" style={{
      position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
      background: 'rgba(15, 23, 42, 0.85)', backdropFilter: 'blur(6px)',
      display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1500,
      padding: '8px', paddingBottom: 'max(8px, env(safe-area-inset-bottom))', userSelect: 'none', WebkitUserSelect: 'none', boxSizing: 'border-box'
    }}>
      <div className="scratchpad-modal-card" style={{
        width: '100%', maxWidth: '960px', height: '94dvh', maxHeight: '780px',
        background: '#ffffff', color: '#0f172a', borderRadius: '14px', overflow: 'hidden',
        display: 'flex', flexDirection: 'column', boxShadow: '0 25px 50px -12px rgba(0,0,0,0.5)'
      }}>
        {/* Header toolbar（单行紧凑防挤占手机画布） */}
        <div style={{
          background: '#0f172a', color: 'white', padding: '8px 12px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexShrink: 0
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0, flex: 1 }}>
            <span style={{ fontSize: 'clamp(0.9rem, 3.4vw, 1.12rem)', fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>📝 沉浸式演练草稿纸与白板</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
            <button
              onClick={handleSendToTutor}
              style={{
                background: 'linear-gradient(135deg, #10b981, #059669)',
                color: 'white', border: 'none', padding: '6px 10px', borderRadius: '8px',
                fontWeight: 600, fontSize: '0.82rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap'
              }}
              title="一键将演算草稿发送给AI导师点评指点"
            >
              🚀 发给名师
            </button>
            <button
              onClick={handleCloseSafely}
              aria-label="关闭草稿纸"
              style={{ background: 'rgba(255,255,255,0.12)', border: 'none', color: '#f8fafc', fontSize: '1.1rem', cursor: 'pointer', width: '30px', height: '30px', borderRadius: '8px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
              title="关闭"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Secondary Tools Palette（紧凑自适应折行两行布局，360px 零水平截断劈半） */}
        <div className="scratchpad-toolbar-wrap" style={{
          background: '#f8fafc', borderBottom: '1px solid #e2e8f0', padding: '6px 8px',
          display: 'flex', flexDirection: 'column', gap: '5px', flexShrink: 0,
          color: '#1e293b'
        }}>
          {/* Row 1: 核心画笔、颜色、粗细与会话级仅笔开关 */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
            <button
              type="button"
              onClick={() => setTool('pen')}
              style={{
                padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', flexShrink: 0,
                background: tool === 'pen' ? '#3b82f6' : '#ffffff',
                color: tool === 'pen' ? '#ffffff' : '#334155',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem', whiteSpace: 'nowrap'
              }}
            >
              ✏️铅笔
            </button>
            <button
              type="button"
              onClick={() => setTool('line')}
              style={{
                padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', flexShrink: 0,
                background: tool === 'line' ? '#3b82f6' : '#ffffff',
                color: tool === 'line' ? '#ffffff' : '#334155',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem', whiteSpace: 'nowrap'
              }}
            >
              📏直尺
            </button>
            <button
              type="button"
              onClick={() => setTool('eraser')}
              style={{
                padding: '4px 6px', borderRadius: '6px', border: '1px solid #cbd5e1', flexShrink: 0,
                background: tool === 'eraser' ? '#3b82f6' : '#ffffff',
                color: tool === 'eraser' ? '#ffffff' : '#334155',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem', whiteSpace: 'nowrap'
              }}
            >
              🧹橡皮
            </button>

            {/* Colors */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0, padding: '0 2px' }}>
              {['#1e293b', '#2563eb', '#dc2626', '#16a34a', '#d97706'].map(c => (
                <div
                  key={c}
                  onClick={() => { setColor(c); if (tool === 'eraser') setTool('pen'); }}
                  style={{
                    width: '16px', height: '16px', borderRadius: '50%', background: c, cursor: 'pointer', flexShrink: 0,
                    border: color === c && tool !== 'eraser' ? '2px solid #000000' : '1px solid #cbd5e1',
                    transform: color === c && tool !== 'eraser' ? 'scale(1.15)' : 'scale(1)'
                  }}
                />
              ))}
            </div>

            <select
              aria-label="画笔粗细"
              value={lineWidth}
              onChange={e => setLineWidth(Number(e.target.value))}
              style={{ padding: '3px 5px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.74rem', background: '#ffffff', color: '#1e293b', flexShrink: 0 }}
            >
              <option value="2">细</option>
              <option value="3">中</option>
              <option value="5">粗</option>
              <option value="8">重点</option>
            </select>

            <button
              type="button"
              aria-pressed={palmRejection}
              onClick={() => setPalmRejection(prev => !prev)}
              style={{
                padding: '4px 6px', borderRadius: '6px', flexShrink: 0, whiteSpace: 'nowrap',
                border: palmRejection ? '1px solid #059669' : '1px solid #cbd5e1',
                background: palmRejection ? '#ecfdf5' : '#ffffff',
                color: palmRejection ? '#047857' : '#334155',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem'
              }}
              title="防掌触/仅电容笔模式（默认关闭，仅当前会话生效，不会锁死手指触摸）"
            >
              ✍️{palmRejection ? '防掌触: 开' : '防掌触: 关'}
            </button>
          </div>

          {/* Row 2: 底纹、撤销/重做、沙盘与清屏（自适应折行，无最右劈半截断） */}
          <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '4px' }}>
            <select
              aria-label="草稿纸底纹模式"
              value={gridMode}
              onChange={e => setGridMode(e.target.value)}
              style={{ padding: '3px 5px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '0.74rem', background: '#ffffff', color: '#1e293b', flexShrink: 0 }}
            >
              <option value="blank">⬜纯白</option>
              <option value="grid">📐方格</option>
              <option value="coordinate">📈坐标</option>
              <option value="tian">📝田字</option>
            </select>

            <button
              type="button"
              onClick={handleUndo}
              disabled={historyStep <= 0}
              style={{
                padding: '4px 6px', borderRadius: '6px', border: '1px solid #94a3b8', flexShrink: 0, whiteSpace: 'nowrap',
                background: historyStep <= 0 ? '#f1f5f9' : '#ffffff',
                color: historyStep <= 0 ? '#475569' : '#0f172a',
                fontWeight: 600, fontSize: '0.74rem',
                cursor: historyStep <= 0 ? 'not-allowed' : 'pointer',
                opacity: historyStep <= 0 ? 0.65 : 1
              }}
              title="撤销"
            >
              ↩撤销
            </button>
            <button
              type="button"
              onClick={handleRedo}
              disabled={historyStep >= history.length - 1}
              style={{
                padding: '4px 6px', borderRadius: '6px', border: '1px solid #94a3b8', flexShrink: 0, whiteSpace: 'nowrap',
                background: historyStep >= history.length - 1 ? '#f1f5f9' : '#ffffff',
                color: historyStep >= history.length - 1 ? '#475569' : '#0f172a',
                fontWeight: 600, fontSize: '0.74rem',
                cursor: historyStep >= history.length - 1 ? 'not-allowed' : 'pointer',
                opacity: historyStep >= history.length - 1 ? 0.65 : 1
              }}
              title="重做"
            >
              ↪重做
            </button>
            <button
              type="button"
              onClick={handleCleanScribbles}
              style={{
                padding: '4px 6px', borderRadius: '6px', border: '1px solid #f59e0b', flexShrink: 0, whiteSpace: 'nowrap',
                background: '#fffbeb', color: '#b45309', cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem'
              }}
              title="智能检测并清除涂改废迹"
            >
              🧹净化
            </button>
            <button
              type="button"
              onClick={handleReplayStrokes}
              style={{
                padding: '4px 6px', borderRadius: '6px', flexShrink: 0, whiteSpace: 'nowrap',
                border: isReplaying ? '1px solid #ef4444' : '1px solid #3b82f6',
                background: isReplaying ? '#fef2f2' : '#eff6ff',
                color: isReplaying ? '#dc2626' : '#1d4ed8',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem'
              }}
              title="按笔迹时间轨迹动态回放演算推导过程"
            >
              {isReplaying ? '⏹停止' : '▶回放'}
            </button>
            <button
              type="button"
              onClick={() => setDynamicSandbox(prev => prev === 'dynamic_point' ? null : 'dynamic_point')}
              style={{
                padding: '4px 6px', borderRadius: '6px', flexShrink: 0, whiteSpace: 'nowrap',
                border: dynamicSandbox === 'dynamic_point' ? '1px solid #8b5cf6' : '1px solid #cbd5e1',
                background: dynamicSandbox === 'dynamic_point' ? 'linear-gradient(135deg, #8b5cf6, #6366f1)' : '#ffffff',
                color: dynamicSandbox === 'dynamic_point' ? '#ffffff' : '#6d28d9',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem'
              }}
              title="开启几何动点探究沙盘"
            >
              📍动点
            </button>
            <button
              type="button"
              onClick={() => {
                setDynamicSandbox(prev => prev === 'parabola_slider' ? null : 'parabola_slider');
                setGridMode('coordinate');
              }}
              style={{
                padding: '4px 6px', borderRadius: '6px', flexShrink: 0, whiteSpace: 'nowrap',
                border: dynamicSandbox === 'parabola_slider' ? '1px solid #059669' : '1px solid #cbd5e1',
                background: dynamicSandbox === 'parabola_slider' ? 'linear-gradient(135deg, #10b981, #059669)' : '#ffffff',
                color: dynamicSandbox === 'parabola_slider' ? '#ffffff' : '#047857',
                cursor: 'pointer', fontWeight: 600, fontSize: '0.74rem'
              }}
              title="开启二次函数抛物线动态沙盘"
            >
              📈抛物线
            </button>
            <button
              type="button"
              onClick={handleClear}
              style={{ padding: '4px 6px', borderRadius: '6px', border: '1px solid #fca5a5', background: '#fff', color: '#dc2626', fontWeight: 600, fontSize: '0.74rem', cursor: 'pointer', flexShrink: 0, whiteSpace: 'nowrap' }}
              title="清空画板"
            >
              🗑清空
            </button>
          </div>
        </div>

        {/* Canvas area */}
        <div style={{ flex: 1, position: 'relative', overflow: 'hidden', background: '#f8fafc', touchAction: 'none' }}>
          {/* Clean Message Notification */}
          {cleanMessage && (
            <div style={{
              position: 'absolute', top: '16px', left: '50%', transform: 'translateX(-50%)',
              background: '#0f172a', color: '#ffffff', padding: '8px 16px', borderRadius: '8px',
              fontSize: '0.85rem', fontWeight: 500, zIndex: 30, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
              display: 'flex', alignItems: 'center', gap: '8px', animation: 'fadeIn 0.2s ease-out'
            }}>
              <span>{cleanMessage}</span>
            </div>
          )}
          {/* Proactive Silence Care Bubble */}
          {showSilenceHint && (
            <div style={{
              position: 'absolute',
              top: '16px',
              right: '16px',
              maxWidth: '320px',
              background: 'rgba(255, 255, 255, 0.95)',
              backdropFilter: 'blur(8px)',
              border: '1px solid #3b82f6',
              boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.1)',
              borderRadius: '12px',
              padding: '12px 14px',
              zIndex: 10,
              animation: 'fadeIn 0.3s ease-out'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.85rem', fontWeight: 'bold', color: '#1e40af' }}>
                  🙋 老师主动关怀：遇到卡点了吗？
                </span>
                <button
                  onClick={() => setShowSilenceHint(false)}
                  style={{ border: 'none', background: 'transparent', cursor: 'pointer', color: '#94a3b8', fontSize: '1rem', padding: 0 }}
                >
                  ×
                </button>
              </div>
              <p style={{ margin: '4px 0 8px 0', fontSize: '0.82rem', color: '#475569', lineHeight: '1.4' }}>
                {proactiveHintText || '笔尖停顿思考超过 20 秒啦，名师捕捉到可能卡在画图或列式上，点击获取微步破题支架！'}
              </p>
              {!proactiveHintText && (
                <button
                  onClick={handleFetchProactiveHint}
                  disabled={fetchingHint}
                  style={{
                    background: '#2563eb',
                    color: '#fff',
                    border: 'none',
                    borderRadius: '6px',
                    padding: '4px 10px',
                    fontSize: '0.8rem',
                    cursor: 'pointer'
                  }}
                >
                  {fetchingHint ? '思考中...' : '💡 获取名师破题支架'}
                </button>
              )}
            </div>
          )}

          {/* Dynamic Geometry / Parabola Interactive Sandbox Overlay */}
          {dynamicSandbox === 'dynamic_point' && (
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '12px',
              background: 'rgba(255, 255, 255, 0.95)',
              border: '2px solid #8b5cf6',
              boxShadow: '0 10px 25px rgba(139, 92, 246, 0.2)',
              borderRadius: '12px',
              padding: '12px 14px',
              zIndex: 15,
              width: '320px',
              maxWidth: 'calc(100% - 24px)',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontWeight: 'bold', color: '#6d28d9', fontSize: '0.9rem' }}>
                  📍 几何动点 P 探究沙盘 (Khanmigo 级)
                </span>
                <button onClick={() => setDynamicSandbox(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94a3b8' }}>✕</button>
              </div>
              <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '8px' }}>
                拖动滑块观察：动点 P 在线段 AB 上移动时，△ABP 面积变化
              </div>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={pointPosT}
                onChange={e => setPointPosT(parseFloat(e.target.value))}
                style={{ width: '100%', cursor: 'pointer' }}
              />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.78rem', color: '#6d28d9', marginTop: '4px' }}>
                <span>点 A (0%)</span>
                <span>当前位置：{(pointPosT * 100).toFixed(0)}%</span>
                <span>点 B (100%)</span>
              </div>
              <svg viewBox="0 0 290 120" style={{ width: '100%', height: 'auto', display: 'block', background: '#f5f3ff', borderRadius: '8px', marginTop: '10px' }}>
                {/* Fixed Triangle Base AB */}
                <line x1="30" y1="90" x2="260" y2="90" stroke="#475569" strokeWidth="2" />
                <text x="20" y="95" fontSize="12" fill="#1e293b">A</text>
                <text x="265" y="95" fontSize="12" fill="#1e293b">B</text>
                {/* Moving Point P and Lines */}
                {(() => {
                  const px = 30 + (260 - 30) * pointPosT;
                  const py = 90 - Math.sin(pointPosT * Math.PI) * 65; // Trajectory curve
                  return (
                    <g>
                      <polygon points={`30,90 260,90 ${px},${py}`} fill="rgba(139, 92, 246, 0.2)" stroke="#8b5cf6" strokeWidth="1.5" strokeDasharray="3 3" />
                      <circle cx={px} cy={py} r="6" fill="#7c3aed" stroke="#ffffff" strokeWidth="2" />
                      <text x={px - 5} y={py - 10} fontSize="12" fontWeight="bold" fill="#7c3aed">P</text>
                      <text x="110" y="60" fontSize="11" fill="#6d28d9">S = {(pointPosT * (1 - pointPosT) * 100).toFixed(1)} cm²</text>
                    </g>
                  );
                })()}
              </svg>
            </div>
          )}

          {dynamicSandbox === 'parabola_slider' && (
            <div style={{
              position: 'absolute',
              top: '16px',
              left: '12px',
              background: 'rgba(255, 255, 255, 0.95)',
              border: '2px solid #10b981',
              boxShadow: '0 10px 25px rgba(16, 185, 129, 0.2)',
              borderRadius: '12px',
              padding: '12px 14px',
              zIndex: 15,
              width: '320px',
              maxWidth: 'calc(100% - 24px)',
              boxSizing: 'border-box'
            }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                <span style={{ fontWeight: 'bold', color: '#047857', fontSize: '0.9rem' }}>
                  📈 二次函数 y = ax² + k 动态沙盘
                </span>
                <button onClick={() => setDynamicSandbox(null)} style={{ border: 'none', background: 'none', cursor: 'pointer', color: '#94a3b8' }}>✕</button>
              </div>
              <div style={{ fontSize: '0.8rem', color: '#475569', marginBottom: '6px' }}>
                改变系数 a 观察开口方向与胖瘦，改变 k 观察上下平移：
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
                <span style={{ fontSize: '0.8rem', color: '#047857', minWidth: '40px' }}>a: {parabolaA}</span>
                <input
                  type="range" min="-3" max="3" step="0.5" value={parabolaA}
                  onChange={e => setParabolaA(parseFloat(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                <span style={{ fontSize: '0.8rem', color: '#047857', minWidth: '40px' }}>k: {parabolaK}</span>
                <input
                  type="range" min="-4" max="4" step="1" value={parabolaK}
                  onChange={e => setParabolaK(parseFloat(e.target.value))}
                  style={{ width: '100%' }}
                />
              </div>
              <svg viewBox="0 0 290 130" style={{ width: '100%', height: 'auto', display: 'block', background: '#ecfdf5', borderRadius: '8px' }}>
                {/* Axis */}
                <line x1="0" y1="65" x2="290" y2="65" stroke="#94a3b8" strokeWidth="1" />
                <line x1="145" y1="0" x2="145" y2="130" stroke="#94a3b8" strokeWidth="1" />
                {/* Parabola Curve */}
                {(() => {
                  let path = '';
                  for (let x = -70; x <= 70; x += 2) {
                    const normX = x / 20;
                    const normY = parabolaA * normX * normX + parabolaK;
                    const canvasX = 145 + x;
                    const canvasY = 65 - normY * 12;
                    if (path === '') path += `M ${canvasX} ${canvasY}`;
                    else path += ` L ${canvasX} ${canvasY}`;
                  }
                  return (
                    <g>
                      <path d={path} fill="none" stroke="#059669" strokeWidth="2.5" />
                      <circle cx="145" cy={65 - parabolaK * 12} r="4" fill="#dc2626" />
                      <text x="152" y={65 - parabolaK * 12 - 5} fontSize="11" fill="#dc2626" fontWeight="bold">
                        顶点(0, {parabolaK})
                      </text>
                    </g>
                  );
                })()}
              </svg>
            </div>
          )}

          <canvas
            ref={canvasRef}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onPointerLeave={handlePointerUp}
            onMouseDown={handleMouseDownFallback}
            onMouseMove={handleMouseMoveFallback}
            onMouseUp={handleMouseUpFallback}
            onMouseLeave={handleMouseUpFallback}
            style={{
              display: 'block',
              width: '100%',
              height: '100%',
              touchAction: 'none',
              cursor: tool === 'eraser' ? 'cell' : 'crosshair'
            }}
          />
        </div>
      </div>
    </div>
  );
}
