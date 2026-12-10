import React, { useEffect, useRef, useState } from 'react';
import {
  Video, Moon, Sun, ShieldAlert, History, Wrench, Compass, Crosshair,
  Camera, Circle, Square, Download, RefreshCw, VideoOff, Cpu, Sparkles, Trash2,
} from 'lucide-react';
import { api, apiUrl, getToken } from '../api';
import { DemoBadge, PageHeader, StatusPill } from '../components/UI';

const CAT_COLORS = {
  person: { border: 'border-rose-400', bg: 'bg-rose-500/15', badge: 'bg-rose-500 text-white' },
  animal: { border: 'border-amber-400', bg: 'bg-amber-500/15', badge: 'bg-amber-400 text-slate-950' },
  vehicle: { border: 'border-sky-400', bg: 'bg-sky-500/15', badge: 'bg-sky-500 text-white' },
  object: { border: 'border-emerald-400', bg: 'bg-emerald-500/15', badge: 'bg-emerald-500 text-slate-950' },
};

export default function SmartMonitoring({ selectedFarmId, setSelectedFarmId }) {
  const [farms, setFarms] = useState([]);
  const [data, setData] = useState(null);
  const [activeCam, setActiveCam] = useState('CAM-1');
  const [panAngle, setPanAngle] = useState(140);
  const [nightVision, setNightVision] = useState(false);
  const [showOverlay, setShowOverlay] = useState(true);
  const [historySlot, setHistorySlot] = useState('Live (Simulated)');

  // Live Laptop / Phone Device Camera state
  const [liveCamOn, setLiveCamOn] = useState(false);
  const [camError, setCamError] = useState('');
  const [facingMode, setFacingMode] = useState('environment');
  const [recording, setRecording] = useState(false);
  const [autoRecord, setAutoRecord] = useState(true);
  const [captures, setCaptures] = useState([]);

  // YOLOv8n Computer Vision Tracking state
  const [yoloEnabled, setYoloEnabled] = useState(true);
  const [yoloStats, setYoloStats] = useState({ model: 'YOLOv8n-ONNX', inference_ms: 0, motion_pct: 0, detections: [] });
  const [yoloLog, setYoloLog] = useState([]);

  const videoRef = useRef(null);
  const imgRef = useRef(null);
  const streamRef = useRef(null);
  const recorderRef = useRef(null);
  const chunksRef = useRef([]);
  const busyDetectRef = useRef(false);
  const lastTriggerTimeRef = useRef(0);
  const recordingRef = useRef(false);
  const pendingTagsRef = useRef(new Set());

  useEffect(() => {
    recordingRef.current = recording;
  }, [recording]);

  useEffect(() => {
    (async () => {
      const fList = await api('/farms');
      setFarms(fList);
      const fid = selectedFarmId || fList[0]?.id;
      if (fid) {
        setSelectedFarmId(fid);
        setData(await api(`/monitor/${fid}`));
      }
    })();
  }, [selectedFarmId]);

  const stopRecording = () => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
    setRecording(false);
  };

  const stopLiveCamera = () => {
    stopRecording();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setLiveCamOn(false);
    setYoloStats((s) => ({ ...s, detections: [], motion_pct: 0 }));
  };

  useEffect(() => {
    return () => stopLiveCamera();
  }, []);

  const startRecording = (triggerReason = 'Manual Clip') => {
    if (!streamRef.current || recordingRef.current) return;
    try {
      chunksRef.current = [];
      pendingTagsRef.current = new Set([triggerReason]);
      const rec = new MediaRecorder(streamRef.current);
      rec.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const tags = Array.from(pendingTagsRef.current).slice(0, 3).join(', ');
        setCaptures((prev) => [
          {
            id: Date.now(),
            type: 'video',
            url,
            ts: new Date().toLocaleTimeString(),
            mode: nightVision ? 'IR Clip' : 'YOLO Smart Clip',
            tags,
          },
          ...prev,
        ]);
      };
      rec.start();
      recorderRef.current = rec;
      recordingRef.current = true;
      setRecording(true);
    } catch {
      setCamError('Video recording (MediaRecorder) is not supported on this browser.');
    }
  };

  const startLiveCamera = async (requestedFacing = facingMode) => {
    setCamError('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCamError('Camera API is not supported in this browser or context (requires localhost or HTTPS).');
      return;
    }
    try {
      stopLiveCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: requestedFacing, width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setLiveCamOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch (err) {
      setCamError(
        err?.name === 'NotAllowedError'
          ? 'Camera permission was denied. Allow camera access in your browser bar to stream live laptop/phone footage.'
          : `Unable to access device camera (${err?.message || 'no camera detected'}).`
      );
      setLiveCamOn(false);
    }
  };

  const toggleFacing = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (liveCamOn) startLiveCamera(next);
  };

  // Real-time YOLOv8n inference loop (runs when live camera or YOLO scan is active)
  const runYoloOnSource = async (sourceEl) => {
    if (!sourceEl || busyDetectRef.current) return;
    const w = sourceEl.videoWidth || sourceEl.naturalWidth || 640;
    const h = sourceEl.videoHeight || sourceEl.naturalHeight || 360;
    if (!w || !h) return;

    busyDetectRef.current = true;
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 640;
      canvas.height = Math.max(240, Math.round((640 * h) / w));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(sourceEl, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.78));
      if (!blob) return;

      const fd = new FormData();
      fd.append('file', blob, 'frame.jpg');
      fd.append('session_key', liveCamOn ? 'live_cam' : activeCam);
      fd.append('conf', '0.35');

      const res = await fetch(apiUrl('/vision/detect'), {
        method: 'POST',
        headers: { Authorization: `Bearer ${getToken()}` },
        body: fd,
      });
      if (!res.ok) return;
      const out = await res.json();
      setYoloStats(out);

      // Update live detection log & smart auto-recording
      if (out.detections && out.detections.length > 0) {
        const summary = out.detections
          .map((d) => `${d.label} #${d.track_id} (${Math.round(d.confidence * 100)}%)`)
          .join(', ');
        setYoloLog((prev) => [
          { id: Date.now(), time: new Date().toLocaleTimeString(), summary, motion: out.motion_pct },
          ...prev.slice(0, 14),
        ]);
        out.detections.forEach((d) => pendingTagsRef.current.add(`${d.label} #${d.track_id}`));
      }

      if (liveCamOn && autoRecord) {
        const now = Date.now();
        if (out.trigger_record) {
          lastTriggerTimeRef.current = now;
          if (!recordingRef.current) {
            const firstTag = out.detections?.[0]
              ? `${out.detections[0].label} #${out.detections[0].track_id}`
              : `Motion ${out.motion_pct}%`;
            startRecording(`Auto-YOLO: ${firstTag}`);
          }
        } else if (recordingRef.current && now - lastTriggerTimeRef.current > 4000) {
          // Stop smart clip cleanly after 4 seconds of calm scene
          stopRecording();
        }
      }
    } catch {
      // ignore transient frame errors
    } finally {
      busyDetectRef.current = false;
    }
  };

  useEffect(() => {
    if (!yoloEnabled) return;
    const intervalMs = liveCamOn ? 320 : 2500;
    const timer = setInterval(() => {
      if (liveCamOn && videoRef.current) {
        runYoloOnSource(videoRef.current);
      } else if (!liveCamOn && imgRef.current) {
        runYoloOnSource(imgRef.current);
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }, [yoloEnabled, liveCamOn, autoRecord, activeCam]);

  const captureSnapshot = () => {
    const srcEl = liveCamOn ? videoRef.current : imgRef.current;
    if (!srcEl) return;
    const w = srcEl.videoWidth || srcEl.naturalWidth || 1280;
    const h = srcEl.videoHeight || srcEl.naturalHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (nightVision) {
      ctx.filter = 'grayscale(100%) contrast(125%) brightness(80%) sepia(100%) hue-rotate(70deg) saturate(200%)';
    }
    ctx.drawImage(srcEl, 0, 0, w, h);
    ctx.filter = 'none';

    // Draw YOLOv8n bounding boxes onto saved snapshot
    if (yoloEnabled && yoloStats.detections?.length) {
      yoloStats.detections.forEach((d) => {
        const [nx1, ny1, nx2, ny2] = d.bbox;
        const x1 = nx1 * w;
        const y1 = ny1 * h;
        const bw = (nx2 - nx1) * w;
        const bh = (ny2 - ny1) * h;
        ctx.strokeStyle = d.category === 'person' ? '#f43f5e' : '#22c55e';
        ctx.lineWidth = 3;
        ctx.strokeRect(x1, y1, bw, bh);
        const tag = `${d.label.toUpperCase()} #${d.track_id} ${Math.round(d.confidence * 100)}%`;
        ctx.fillStyle = d.category === 'person' ? '#f43f5e' : '#22c55e';
        ctx.fillRect(x1, Math.max(0, y1 - 24), ctx.measureText(tag).width + 24, 24);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 14px monospace';
        ctx.fillText(tag, x1 + 6, Math.max(16, y1 - 7));
      });
    }

    ctx.fillStyle = 'rgba(0,0,0,0.7)';
    ctx.fillRect(14, h - 42, 460, 28);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`AGROCONNECT YOLOv8n · ${new Date().toLocaleTimeString()} · ${yoloStats.detections?.length || 0} tracked`, 22, h - 23);

    const url = canvas.toDataURL('image/png');
    setCaptures((prev) => [
      {
        id: Date.now(),
        type: 'image',
        url,
        ts: new Date().toLocaleTimeString(),
        mode: nightVision ? 'Night-Vision IR' : 'YOLOv8 Snapshot',
        tags: yoloStats.detections?.map((d) => `${d.label} #${d.track_id}`).join(', ') || 'Clean Frame',
      },
      ...prev,
    ]);
  };

  const cam = data?.cameras?.find((c) => c.id === activeCam) || data?.cameras?.[0];
  const panPct = Math.round((panAngle / 360) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Farm Security & 360° CCTV Surveillance"
        subtitle="YOLOv8n computer vision object & motion tracking, smart event-triggered recording, live laptop/phone camera capture, and 360° PTZ simulation."
        right={
          <>
            {farms.length > 0 && (
              <select
                value={selectedFarmId || farms[0]?.id}
                onChange={(e) => setSelectedFarmId(Number(e.target.value))}
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium"
              >
                {farms.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            )}
            <DemoBadge demo={!liveCamOn} label={liveCamOn ? 'LIVE DEVICE CAMERA + YOLOv8' : 'SIMULATED CAMERA FEED'} />
          </>
        }
      />

      <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-2.5 text-xs text-amber-900">
        {liveCamOn ? (
          <>
            <b>Live YOLOv8n Computer Vision Active:</b> Tracking people, animals, objects &amp; motion from your laptop/phone camera.
            {autoRecord ? ' Smart Auto-Record automatically saves video clips whenever activity is detected.' : ''}
          </>
        ) : (
          <>
            <b>Transparency Notice:</b> {data?.note || 'No physical RTSP/HLS camera connected yet.'} Click{' '}
            <b>Use Laptop / Phone Camera</b> to demonstrate real-time YOLOv8n tracking &amp; smart event clip recording.
          </>
        )}
      </div>

      {camError && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-800">
          {camError}
        </div>
      )}

      {data && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Primary Surveillance Viewport */}
          <div className="lg:col-span-8 rounded-2xl bg-slate-950 text-white p-5 border border-slate-800 shadow-elevated space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className={`h-2.5 w-2.5 rounded-full animate-pulse ${recording ? 'bg-rose-500' : 'bg-emerald-400'}`} />
                <Video className="h-4 w-4 text-emerald-400" />
                <span className="text-sm font-bold">
                  {liveCamOn ? 'LIVE DEVICE CAM · YOLOv8n Vision' : `${cam?.id} · ${cam?.label}`}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {liveCamOn ? (
                  <button
                    onClick={stopLiveCamera}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border bg-rose-600/25 border-rose-400 text-rose-200 hover:bg-rose-600/40"
                  >
                    <VideoOff className="h-3.5 w-3.5" /> Stop Device Cam
                  </button>
                ) : (
                  <button
                    onClick={() => startLiveCamera()}
                    className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold border bg-emerald-600 border-emerald-400 text-white hover:bg-emerald-500"
                  >
                    <Camera className="h-3.5 w-3.5" /> Use Laptop / Phone Camera
                  </button>
                )}
                <button
                  onClick={() => setYoloEnabled((y) => !y)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border ${
                    yoloEnabled ? 'bg-violet-500/25 border-violet-400 text-violet-200' : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  <Cpu className="h-3.5 w-3.5" /> YOLO AI {yoloEnabled ? 'ON' : 'OFF'}
                </button>
                <button
                  onClick={() => setShowOverlay((s) => !s)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border ${
                    showOverlay ? 'bg-sky-500/20 border-sky-400 text-sky-300' : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  <Crosshair className="h-3.5 w-3.5" /> Zones
                </button>
                <button
                  onClick={() => setNightVision((n) => !n)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold border ${
                    nightVision ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300' : 'bg-slate-800 border-slate-700 text-slate-300'
                  }`}
                >
                  {nightVision ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
                  {nightVision ? 'IR' : 'HD'}
                </button>
              </div>
            </div>

            {/* Video / Image Feed + Real-Time YOLOv8n Bounding Boxes */}
            <div className="relative h-72 sm:h-80 rounded-xl border border-slate-700 overflow-hidden bg-slate-900">
              {liveCamOn ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className={`h-full w-full object-fill transition-all duration-300 ${
                    nightVision ? 'grayscale contrast-125 brightness-75 sepia hue-rotate-[70deg] saturate-200' : ''
                  }`}
                />
              ) : (
                <img
                  ref={imgRef}
                  src="/assets/images/cctv-field.jpg"
                  alt="360 Simulated Field Camera"
                  style={{ objectPosition: `${panPct}% center` }}
                  className={`h-full w-full object-cover transition-all duration-300 scale-110 ${
                    nightVision ? 'grayscale contrast-125 brightness-75 sepia hue-rotate-[70deg] saturate-200' : 'brightness-95'
                  }`}
                />
              )}
              <div className="absolute inset-0 cctv-scanlines pointer-events-none" />

              {/* HUD Top Bar */}
              <div className="absolute top-3 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-10">
                <span className="font-mono text-[11px] bg-black/75 backdrop-blur px-2.5 py-1 rounded text-emerald-300 border border-emerald-500/30">
                  {liveCamOn
                    ? `● LIVE CAM · ${recording ? 'AUTO-REC ●' : 'MONITORING'} · MOTION ${yoloStats.motion_pct}%`
                    : `● SIMULATED · PAN ${panAngle}°/360° · ${historySlot}`}
                </span>
                <span className="font-mono text-[11px] text-violet-200 bg-black/75 backdrop-blur px-2.5 py-1 rounded border border-violet-500/40">
                  {yoloEnabled
                    ? `${yoloStats.model} · ${yoloStats.inference_ms}ms · ${yoloStats.detections?.length || 0} tracked`
                    : 'YOLO Paused'}
                </span>
              </div>

              {/* Real YOLOv8n Detection Boxes */}
              {yoloEnabled &&
                (yoloStats.detections || []).map((d, idx) => {
                  const [x1, y1, x2, y2] = d.bbox;
                  const style = CAT_COLORS[d.category] || CAT_COLORS.object;
                  return (
                    <div
                      key={`${d.track_id}-${idx}`}
                      style={{
                        left: `${x1 * 100}%`,
                        top: `${y1 * 100}%`,
                        width: `${Math.max(4, (x2 - x1) * 100)}%`,
                        height: `${Math.max(4, (y2 - y1) * 100)}%`,
                      }}
                      className={`absolute border-2 rounded pointer-events-none transition-all duration-150 ${style.border} ${style.bg}`}
                    >
                      <span className={`absolute -top-5 left-0 font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-t whitespace-nowrap ${style.badge}`}>
                        {d.label.toUpperCase()} #{d.track_id} · {Math.round(d.confidence * 100)}%
                      </span>
                    </div>
                  );
                })}

              {/* Static Zone Overlays (when no overlapping YOLO boxes or enabled) */}
              {showOverlay && (
                <>
                  <div className="absolute left-[14%] top-[42%] w-28 h-20 border border-emerald-400/50 rounded pointer-events-none">
                    <span className="absolute -top-4 left-0 bg-emerald-500/80 text-slate-950 font-mono text-[8px] font-bold px-1 rounded-t">
                      ZONE A
                    </span>
                  </div>
                  <div className="absolute right-[16%] bottom-[18%] w-32 h-16 border border-amber-400/50 border-dashed rounded pointer-events-none">
                    <span className="absolute -top-4 left-0 bg-amber-400/80 text-slate-950 font-mono text-[8px] font-bold px-1 rounded-t">
                      ZONE B
                    </span>
                  </div>
                </>
              )}

              {/* Center PTZ Crosshair */}
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none opacity-35">
                <div className="h-10 w-10 border border-white/60 rounded-full flex items-center justify-center">
                  <div className="h-1.5 w-1.5 bg-emerald-400 rounded-full" />
                </div>
              </div>
            </div>

            {/* Capture & Smart Auto-Record Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/90 rounded-xl p-3 border border-emerald-700/40">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={captureSnapshot}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-bold text-white"
                >
                  <Camera className="h-3.5 w-3.5" /> Capture YOLO Snapshot
                </button>
                {liveCamOn && (
                  <>
                    <button
                      onClick={() => (recording ? stopRecording() : startRecording('Manual Clip'))}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold text-white ${
                        recording ? 'bg-rose-600 hover:bg-rose-500 animate-pulse' : 'bg-sky-600 hover:bg-sky-500'
                      }`}
                    >
                      {recording ? <Square className="h-3.5 w-3.5" /> : <Circle className="h-3.5 w-3.5" />}
                      {recording ? 'Stop Recording' : 'Record Clip'}
                    </button>
                    <label className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 border border-slate-700 px-2.5 py-2 text-xs font-semibold text-violet-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoRecord}
                        onChange={(e) => setAutoRecord(e.target.checked)}
                        className="accent-violet-500"
                      />
                      <Sparkles className="h-3.5 w-3.5 text-violet-400" />
                      Smart Auto-Record on Detection
                    </label>
                  </>
                )}
              </div>
              {liveCamOn && (
                <button
                  onClick={toggleFacing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 px-3 py-2 text-xs font-semibold text-slate-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" /> Flip ({facingMode === 'environment' ? 'Back' : 'Front'})
                </button>
              )}
            </div>

            {/* Captured Footage & Snapshot Gallery */}
            {captures.length > 0 && (
              <div className="space-y-2 border-t border-slate-800 pt-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-emerald-300">
                    Captured Event Footage &amp; Snapshots ({captures.length})
                  </p>
                  <button
                    onClick={() => {
                      captures.forEach((c) => {
                        if (c.url?.startsWith('blob:')) URL.revokeObjectURL(c.url);
                      });
                      setCaptures([]);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 border border-rose-500/40 px-2.5 py-1 text-[11px] font-semibold text-rose-200"
                  >
                    <Trash2 className="h-3 w-3" /> Clear All
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {captures.map((cap) => (
                    <div key={cap.id} className="rounded-xl bg-slate-900 border border-slate-800 p-2.5 space-y-2">
                      {cap.type === 'image' ? (
                        <img src={cap.url} alt="Captured YOLO snapshot" className="w-full h-32 object-cover rounded-lg" />
                      ) : (
                        <video src={cap.url} controls className="w-full h-32 object-cover rounded-lg bg-black" />
                      )}
                      <div className="flex items-center justify-between text-[11px] gap-2">
                        <div className="min-w-0">
                          <p className="font-mono text-slate-300 truncate">{cap.mode} · {cap.ts}</p>
                          {cap.tags && <p className="text-[10px] text-violet-300 truncate">{cap.tags}</p>}
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <a
                            href={cap.url}
                            download={`agroconnect-yolo-${cap.id}.${cap.type === 'image' ? 'png' : 'webm'}`}
                            className="inline-flex items-center gap-1 text-emerald-400 font-bold hover:underline"
                          >
                            <Download className="h-3 w-3" /> Save
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              if (cap.url?.startsWith('blob:')) URL.revokeObjectURL(cap.url);
                              setCaptures((prev) => prev.filter((item) => item.id !== cap.id));
                            }}
                            title="Delete recorded footage"
                            className="inline-flex items-center gap-1 text-rose-400 font-bold hover:text-rose-300"
                          >
                            <Trash2 className="h-3 w-3" /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 360 Pan Slider & 4-Camera Multi-Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center bg-slate-900/90 rounded-xl p-3.5 border border-slate-800">
              <div className="sm:col-span-6">
                <label className="text-xs text-slate-300 flex items-center justify-between mb-1.5">
                  <span className="inline-flex items-center gap-1.5 font-semibold"><Compass className="h-3.5 w-3.5 text-emerald-400" /> 360° PTZ Camera Pan</span>
                  <span className="font-mono text-emerald-400 font-bold">{panAngle}°</span>
                </label>
                <input
                  type="range"
                  min="0"
                  max="360"
                  value={panAngle}
                  onChange={(e) => setPanAngle(Number(e.target.value))}
                  disabled={liveCamOn}
                  className="w-full accent-emerald-500 cursor-pointer disabled:opacity-40"
                />
              </div>
              <div className="sm:col-span-6 grid grid-cols-4 gap-1.5">
                {data.cameras.map((c) => (
                  <button
                    key={c.id}
                    onClick={() => { if (liveCamOn) stopLiveCamera(); setActiveCam(c.id); setPanAngle(c.pan_deg); }}
                    className={`rounded-lg px-2 py-2 text-xs font-bold border transition ${
                      !liveCamOn && activeCam === c.id
                        ? 'bg-emerald-600 border-emerald-400 text-white'
                        : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    {c.id}
                  </button>
                ))}
              </div>
            </div>

            {/* Historical Footage Selector */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-xs text-slate-400 flex items-center gap-1.5"><History className="h-3.5 w-3.5" /> Historical Clips:</span>
              {['Live (Simulated)', 'Today 06:00 AM', 'Yesterday 11:30 PM (IR)', '2 Days Ago'].map((slot) => (
                <button
                  key={slot}
                  onClick={() => { if (liveCamOn) stopLiveCamera(); setHistorySlot(slot); if (slot.includes('IR')) setNightVision(true); }}
                  className={`rounded-lg px-3 py-1.5 text-[11px] font-semibold transition ${
                    !liveCamOn && historySlot === slot ? 'bg-sky-600 text-white' : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {slot}
                </button>
              ))}
            </div>
          </div>

          {/* Right Column: Live YOLOv8 Detections + Motion Log + Equipment */}
          <div className="lg:col-span-4 space-y-5">
            {yoloEnabled && (
              <div className="rounded-2xl bg-white p-5 border border-violet-200/80 shadow-card">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="font-bold text-slate-900 flex items-center gap-2 text-sm">
                    <Cpu className="h-4 w-4 text-violet-600" /> Live YOLOv8n Detections
                  </h3>
                  <span className="font-mono text-[11px] font-bold text-violet-700 bg-violet-50 px-2 py-0.5 rounded-full">
                    {yoloStats.inference_ms} ms
                  </span>
                </div>
                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {yoloLog.length > 0 ? (
                    yoloLog.map((item) => (
                      <div key={item.id} className="rounded-xl bg-violet-50/70 border border-violet-100 p-2.5 text-xs">
                        <div className="flex justify-between font-mono text-[10px] text-violet-700 font-bold">
                          <span>{item.time}</span>
                          <span>Motion {item.motion}%</span>
                        </div>
                        <p className="font-semibold text-slate-800 mt-0.5">{item.summary}</p>
                      </div>
                    ))
                  ) : (
                    <p className="text-xs text-slate-500">
                      Turn on your laptop/phone camera to see real-time YOLOv8n tracking of people, objects, and motion.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <ShieldAlert className="h-4 w-4 text-rose-600" /> AI Intrusion &amp; Motion Log (Demo)
              </h3>
              <div className="space-y-2.5 max-h-56 overflow-y-auto">
                {data.events.map((ev) => (
                  <div key={ev.id} className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 text-xs">
                    <div className="flex items-center justify-between font-bold">
                      <span className="text-slate-900 font-mono">{ev.camera} · {ev.time}</span>
                      <span className={`uppercase text-[10px] px-2 py-0.5 rounded-full ${
                        ev.severity === 'high' ? 'bg-rose-100 text-rose-700' : 'bg-amber-100 text-amber-800'
                      }`}>{ev.severity}</span>
                    </div>
                    <p className="text-slate-700 mt-1">{ev.event}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-white p-5 border border-slate-200/80 shadow-card">
              <h3 className="font-bold text-slate-900 flex items-center gap-2 mb-3">
                <Wrench className="h-4 w-4 text-agro-600" /> Field Equipment Telemetry
              </h3>
              <div className="space-y-2">
                {data.equipment.map((eq) => (
                  <div key={eq.id} className="flex items-center justify-between rounded-xl border border-slate-100 bg-slate-50 p-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{eq.name}</p>
                      <p className="text-slate-500">{eq.location}</p>
                    </div>
                    <StatusPill status={eq.status} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
