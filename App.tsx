
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, RotateCcw, Users, Terminal, Loader2, AlertTriangle, ShieldCheck, Wifi, WifiOff, Settings } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision';
import { MonitorState, Student, Violation } from './types.ts';
import { calculatePose } from './utils/poseEstimation.ts';
import { analyzeViolation } from './services/geminiService.ts';

const YAW_THRESHOLD = 30;
const PITCH_THRESHOLD = 45;
const VIOLATION_DURATION = 3000;

const getDistance = (p1: { x: number, y: number }, p2: { x: number, y: number }) => {
  return Math.sqrt(Math.pow(p1.x - p2.x, 2) + Math.pow(p1.y - p2.y, 2));
};

export default function App() {
  const [monitorState, setMonitorState] = useState<MonitorState>(MonitorState.IDLE);
  const [students, setStudents] = useState<Student[]>([]);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [cameraActive, setCameraActive] = useState(false);
  const [activeDetections, setActiveDetections] = useState<number>(0);
  const [isLoadingModel, setIsLoadingModel] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const requestRef = useRef<number>(0);
<<<<<<< HEAD

=======
  
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
  const violationStartTimeRef = useRef<Record<string, number>>({});
  const lastViolationTriggeredRef = useRef<Record<string, number>>({});
  const studentPositionsRef = useRef<Record<string, { x: number, y: number }>>({});

  useEffect(() => {
    const handleStatus = () => setIsOnline(navigator.onLine);
    window.addEventListener('online', handleStatus);
    window.addEventListener('offline', handleStatus);
    return () => {
      window.removeEventListener('online', handleStatus);
      window.removeEventListener('offline', handleStatus);
    };
  }, []);

  useEffect(() => {
    async function init() {
      if (landmarkerRef.current) return;
      setIsLoadingModel(true);
      try {
        const filesetResolver = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.3/wasm"
        );
        landmarkerRef.current = await FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath: `https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task`,
            delegate: "GPU"
          },
          outputFaceBlendshapes: true,
          runningMode: "VIDEO",
          numFaces: 10
        });
      } catch (err) {
        console.error("SYS_CORE_INIT_ERROR:", err);
      } finally {
        setIsLoadingModel(false);
      }
    }
    init();
  }, []);

  useEffect(() => {
    if (cameraActive && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
    }
  }, [cameraActive]);

  const startCamera = async () => {
    try {
<<<<<<< HEAD
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, frameRate: { ideal: 30 } }
=======
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 1280, height: 720, frameRate: { ideal: 30 } } 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
      });
      streamRef.current = stream;
      setCameraActive(true);
      setMonitorState(MonitorState.SETUP);
<<<<<<< HEAD
    } catch (err: any) {
      console.error("CAM_SENSOR_FAILED", err);
      let errorMessage = "Camera access denied or failed.";

      if (!navigator.mediaDevices?.getUserMedia) {
        if (!window.isSecureContext) {
          errorMessage = "Camera access requires a Secure Context (HTTPS or localhost). Please ensure you are opening the app via 'http://localhost:3000' and NOT via an IP address.";
        } else {
          errorMessage = "Your browser does not support the Camera API (navigator.mediaDevices is undefined). Please try a modern browser (Chrome, Edge, Firefox).";
        }
      } else if (err.name === 'NotAllowedError') {
        errorMessage = "Camera access denied. Please allow camera permissions in your browser settings.";
      } else if (err.name === 'NotFoundError') {
        errorMessage = "No camera device found.";
      } else if (err.name === 'NotReadableError') {
        errorMessage = "Camera is currently in use by another application.";
      } else if (err.message) {
        errorMessage = `Camera error: ${err.message}`;
      }
      alert(errorMessage);
=======
    } catch (err) {
      console.error("CAM_SENSOR_FAILED", err);
      alert("Camera access denied or failed.");
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
    setMonitorState(MonitorState.IDLE);
    setStudents([]);
    setViolations([]);
    violationStartTimeRef.current = {};
    lastViolationTriggeredRef.current = {};
    studentPositionsRef.current = {};
  };

  const triggerViolation = useCallback(async (studentId: string, snapshot: string, pose: any) => {
    const now = Date.now();
    if (now - (lastViolationTriggeredRef.current[studentId] || 0) < 8000) return;
    lastViolationTriggeredRef.current[studentId] = now;

    const newViolation: Violation = {
      id: Math.random().toString(36).substr(2, 6).toUpperCase(),
      studentId,
      timestamp: now,
      snapshot,
      pose
    };

    setViolations(prev => [newViolation, ...prev]);
    const analysis = await analyzeViolation(snapshot, pose);
    setViolations(prev => prev.map(v => v.id === newViolation.id ? { ...v, geminiAnalysis: analysis } : v));
  }, []);

  const handleCaptureAnchor = () => {
    if (!videoRef.current || !landmarkerRef.current || !canvasRef.current) return;
    const results = landmarkerRef.current.detectForVideo(videoRef.current, performance.now());
    if (!results.faceLandmarks || results.faceLandmarks.length === 0) return;

    const canvas = canvasRef.current;
    canvas.width = videoRef.current.videoWidth;
    canvas.height = videoRef.current.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const newStudents: Student[] = [];
    const positions: Record<string, { x: number, y: number }> = {};

    results.faceLandmarks.forEach((landmarks, index) => {
      const studentId = (index + 1).toString();
      const nose = landmarks[1];
      positions[studentId] = { x: nose.x, y: nose.y };
<<<<<<< HEAD

=======
      
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
      // Draw frame to canvas to get snapshot
      ctx.drawImage(videoRef.current!, 0, 0);
      newStudents.push({
        id: studentId,
        name: `Observer ${studentId.padStart(2, '0')}`,
        anchorSnapshot: canvas.toDataURL('image/jpeg', 0.8)
      });
    });

    setStudents(newStudents);
    studentPositionsRef.current = positions;
    setMonitorState(MonitorState.MONITORING);
  };

  const processFrame = useCallback(() => {
    if (monitorState !== MonitorState.IDLE && videoRef.current && landmarkerRef.current && videoRef.current.readyState >= 2) {
      try {
        const results = landmarkerRef.current.detectForVideo(videoRef.current, performance.now());
        setActiveDetections(results.faceLandmarks ? results.faceLandmarks.length : 0);

        if (results.faceLandmarks && results.faceLandmarks.length > 0) {
          results.faceLandmarks.forEach((landmarks) => {
            const pose = calculatePose(landmarks);
            const nose = landmarks[1];
            const currentPos = { x: nose.x, y: nose.y };

            let minDistance = Infinity;
            let foundStudentId: string | null = null;

            // Euclidean tracking
            Object.entries(studentPositionsRef.current).forEach(([id, pos]) => {
              const dist = getDistance(currentPos, pos);
              if (dist < minDistance && dist < 0.2) { // Slightly wider tracking radius
                minDistance = dist;
                foundStudentId = id;
              }
            });

            if (foundStudentId && monitorState === MonitorState.MONITORING) {
              studentPositionsRef.current[foundStudentId] = currentPos;
              const isLookingAway = Math.abs(pose.yaw) > YAW_THRESHOLD || Math.abs(pose.pitch) > PITCH_THRESHOLD;

              if (isLookingAway) {
                if (!violationStartTimeRef.current[foundStudentId]) {
                  violationStartTimeRef.current[foundStudentId] = Date.now();
                } else {
                  const duration = Date.now() - violationStartTimeRef.current[foundStudentId];
                  if (duration >= VIOLATION_DURATION) {
                    if (canvasRef.current && videoRef.current) {
                      canvasRef.current.width = videoRef.current.videoWidth;
                      canvasRef.current.height = videoRef.current.videoHeight;
                      canvasRef.current.getContext('2d')?.drawImage(videoRef.current, 0, 0);
                      triggerViolation(foundStudentId, canvasRef.current.toDataURL('image/jpeg', 0.7), pose);
                    }
                    violationStartTimeRef.current[foundStudentId] = 0;
                  }
                }
              } else {
                violationStartTimeRef.current[foundStudentId] = 0;
              }
            }
          });
        }
      } catch (e) {
        console.warn("Detection cycle dropped", e);
      }
    }
    requestRef.current = requestAnimationFrame(processFrame);
  }, [monitorState, triggerViolation]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(processFrame);
    return () => cancelAnimationFrame(requestRef.current);
  }, [processFrame]);

  return (
    <div className="flex flex-col h-screen p-6 gap-6 overflow-hidden select-none bg-black">
<<<<<<< HEAD

=======
      
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
      {/* HEADER */}
      <header className="flex items-end justify-between shrink-0">
        <div>
          <h1 className="font-dot text-5xl tracking-tighter mb-2 text-white">Monitoring_LIVE</h1>
          <div className="flex items-center gap-4 font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            <span className="flex items-center gap-2">
<<<<<<< HEAD
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF0000] animate-pulse" />
              <span className="font-dot text-white">System: Secure</span>
=======
               <span className="w-1.5 h-1.5 rounded-full bg-[#FF0000] animate-pulse" />
               <span className="font-dot text-white">System: Secure</span>
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
            </span>
            <span className="text-white/20">|</span>
            <span>OS: Nothing_Pro_v2.5</span>
            <span className="text-white/20">|</span>
            <span className="font-dot text-white/60">Active_Nodes: {activeDetections}</span>
          </div>
        </div>
<<<<<<< HEAD

        <div className="flex gap-4">
          <button
=======
        
        <div className="flex gap-4">
          <button 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
            onClick={stopCamera}
            title="Reset System"
            className="w-12 h-12 nothing-card flex items-center justify-center hover:bg-white hover:text-black hover:scale-105 active:scale-90 transition-all group"
          >
            <RotateCcw className="w-5 h-5 group-hover:rotate-180 transition-transform duration-700" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex gap-6 overflow-hidden">
<<<<<<< HEAD

        {/* PRIMARY FEED & STUDENT GRID */}
        <div className="flex-[3] flex flex-col gap-6 overflow-hidden">

          {/* CLASS FEED (MAXIMIZED) */}
          <motion.div
=======
        
        {/* PRIMARY FEED & STUDENT GRID */}
        <div className="flex-[3] flex flex-col gap-6 overflow-hidden">
          
          {/* CLASS FEED (MAXIMIZED) */}
          <motion.div 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
            layout
            className="relative flex-[4] nothing-card overflow-hidden shadow-2xl border-white/5 bg-zinc-950"
          >
            {!cameraActive ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-10">
<<<<<<< HEAD
                <motion.div
=======
                <motion.div 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                  animate={{ scale: [1, 1.02, 1], opacity: [0.05, 0.15, 0.05] }}
                  transition={{ repeat: Infinity, duration: 4 }}
                  className="mb-10 text-white"
                >
                  <Camera size={140} strokeWidth={0.5} />
                </motion.div>
<<<<<<< HEAD
                <button
=======
                <button 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                  disabled={isLoadingModel}
                  onClick={startCamera}
                  className="px-14 py-4 bg-white text-black rounded-full font-dot text-sm tracking-[0.1em] hover:scale-110 active:scale-95 transition-all shadow-white/10 shadow-xl disabled:opacity-20 mb-6"
                >
                  {isLoadingModel ? 'Core_Booting...' : 'Boot Optical Sensor'}
                </button>
                {!isOnline && (
                  <p className="text-[10px] uppercase tracking-[0.3em] text-white/20 font-dot animate-pulse">
                    * Isolated Environment: Heuristic AI Enabled
                  </p>
                )}
              </div>
            ) : (
              <div className="w-full h-full relative video-container">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <canvas ref={canvasRef} className="hidden" />
                <div className="scanline" />
<<<<<<< HEAD

=======
                
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                {/* HUD OVERLAY */}
                <div className="absolute inset-0 p-8 flex flex-col justify-between pointer-events-none">
                  <div className="flex justify-between items-start">
                    <div className="nothing-card px-4 py-2 text-[10px] font-dot bg-black/60 border-white/10 flex items-center gap-3">
                      <span className="w-2 h-2 rounded-full bg-[#FF0000] animate-pulse" />
                      Live_Capture_Stream // 720p_Pro
                    </div>
                    <div className="nothing-card px-4 py-2 text-[10px] font-dot bg-black/60 border-white/10 flex items-center gap-2">
                      {!isOnline && <WifiOff size={12} className="text-[#FF0000]" />}
                      {isOnline ? 'Vision_v4.8_Cognitive' : 'Local_Heuristics_Active'}
                    </div>
                  </div>

                  {monitorState === MonitorState.SETUP && (
                    <div className="flex flex-col items-center gap-4 pointer-events-auto">
                      <p className="text-[11px] font-dot text-white/40 tracking-[0.2em]">Ready to map environment</p>
<<<<<<< HEAD
                      <button
=======
                      <button 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                        onClick={handleCaptureAnchor}
                        className="px-14 py-4 bg-white text-black rounded-full font-dot text-sm hover:scale-110 active:scale-90 shadow-[0_0_40px_rgba(255,255,255,0.25)]"
                      >
                        Register_Subject_Matrix
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          {/* STUDENT PROFILES GRID */}
          <div className="flex-1 shrink-0 overflow-x-auto custom-scrollbar flex gap-6 pb-2 px-1">
            <AnimatePresence mode="popLayout">
              {students.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-white/5 uppercase tracking-[0.5em] text-[10px] font-dot border border-white/5 rounded-[32px]">
                  Awaiting_optical_data
                </div>
              ) : (
                students.map(s => {
                  const isViolating = !!violationStartTimeRef.current[s.id];
                  return (
<<<<<<< HEAD
                    <motion.div
=======
                    <motion.div 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                      layout
                      key={`student-${s.id}`}
                      initial={{ opacity: 0, scale: 0.85, y: 20 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
<<<<<<< HEAD
                      className={`w-48 shrink-0 nothing-card p-4 transition-all duration-700 relative group overflow-hidden ${isViolating ? 'border-[#FF0000] alert-glow' : 'hover:border-white/40'
                        }`}
                    >
                      <div className="relative aspect-square rounded-[20px] overflow-hidden mb-4 border border-white/5 bg-zinc-900">
                        <img
                          src={s.anchorSnapshot}
                          className={`w-full h-full object-cover saturate-[1.6] contrast-[1.2] transition-transform duration-700 ${isViolating ? 'scale-110' : 'group-hover:scale-105'}`}
                          alt={s.name}
                        />
                        {isViolating && (
                          <div className="absolute inset-0 mischief-overlay flex flex-col justify-end p-3">
                            <span className="font-dot text-[#FF0000] text-[10px] tracking-tight text-center animate-pulse">
                              MISCHIEF_DETECTED
                            </span>
                          </div>
                        )}

=======
                      className={`w-48 shrink-0 nothing-card p-4 transition-all duration-700 relative group overflow-hidden ${
                        isViolating ? 'border-[#FF0000] alert-glow' : 'hover:border-white/40'
                      }`}
                    >
                      <div className="relative aspect-square rounded-[20px] overflow-hidden mb-4 border border-white/5 bg-zinc-900">
                        <img 
                          src={s.anchorSnapshot} 
                          className={`w-full h-full object-cover saturate-[1.6] contrast-[1.2] transition-transform duration-700 ${isViolating ? 'scale-110' : 'group-hover:scale-105'}`} 
                          alt={s.name} 
                        />
                        {isViolating && (
                          <div className="absolute inset-0 mischief-overlay flex flex-col justify-end p-3">
                             <span className="font-dot text-[#FF0000] text-[10px] tracking-tight text-center animate-pulse">
                               MISCHIEF_DETECTED
                             </span>
                          </div>
                        )}
                        
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                        <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/70 backdrop-blur-lg rounded-full border border-white/10">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-1 h-1 rounded-full ${isViolating ? 'bg-[#FF0000] animate-ping' : 'bg-green-500 animate-pulse'}`} />
                            <span className="text-[8px] font-mono uppercase text-white tracking-widest">
                              {isViolating ? 'Flagged' : 'Secure'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <h3 className="font-name text-lg tracking-tight text-white group-hover:text-[#FF0000] transition-colors truncate">
                          {s.name}
                        </h3>
                        <div className="flex justify-between items-center text-[9px] font-mono text-white/30 uppercase tracking-[0.1em]">
                          <span className="font-dot">Node_{s.id.padStart(2, '0')}</span>
                          {isViolating && <span className="text-[#FF0000] font-bold font-dot">! ALERT</span>}
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* SIDEBAR: RECENT ALERTS */}
        <aside className="w-[380px] flex flex-col gap-6 overflow-hidden">
<<<<<<< HEAD

=======
          
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
          <div className="flex items-center justify-between">
            <h2 className="font-dot text-2xl tracking-tighter flex items-center gap-4 text-white">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF0000]" /> Recent_Flags
            </h2>
            <div className="text-[10px] font-dot bg-white/10 px-3 py-1 rounded-full text-white/50 tracking-widest">
              {violations.length} Flags
            </div>
          </div>

          <div className="flex-1 nothing-card overflow-y-auto custom-scrollbar flex flex-col p-6 gap-6 border-white/5 bg-zinc-950/40">
            <AnimatePresence initial={false}>
              {violations.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-6 opacity-5">
                  <ShieldCheck size={80} strokeWidth={0.5} color="white" />
                  <span className="text-[12px] uppercase tracking-[0.5em] font-dot text-white">Environment_Clear</span>
                </div>
              ) : (
                violations.map(v => (
<<<<<<< HEAD
                  <motion.div
=======
                  <motion.div 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                    initial={{ opacity: 0, x: 30 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={`violation-${v.id}`}
                    className="flex flex-col gap-4 border-b border-white/5 pb-8 last:border-0"
                  >
                    <div className="flex gap-4">
                      <div className="w-20 h-20 rounded-[24px] overflow-hidden border border-white/10 bg-black shrink-0 relative shadow-lg">
                        <img src={v.snapshot} className="w-full h-full object-cover saturate-[1.8] contrast-[1.3]" alt="Violation" />
                        <div className="absolute inset-0 border-[4px] border-[#FF0000]/20 pointer-events-none" />
                      </div>
                      <div className="flex-1 flex flex-col justify-between py-1">
                        <div className="flex justify-between items-start">
                          <span className="font-name text-xl text-white tracking-tighter leading-none uppercase">Subj_{v.studentId.padStart(2, '0')}</span>
                          <span className="text-[9px] font-mono text-white/30">{new Date(v.timestamp).toLocaleTimeString([], { hour12: false })}</span>
                        </div>
                        <div className="flex flex-col gap-1 text-[9px] font-mono text-white/50 uppercase tracking-[0.2em]">
                          <div className="flex justify-between"><span>Yaw (H):</span> <span className="text-white font-dot">{v.pose.yaw.toFixed(0)}°</span></div>
                          <div className="flex justify-between"><span>Pitch (V):</span> <span className="text-white font-dot">{v.pose.pitch.toFixed(0)}°</span></div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white/5 rounded-[20px] p-4 border border-white/10 shadow-inner">
                      {!v.geminiAnalysis ? (
                        <div className="text-[9px] uppercase tracking-widest text-white/30 flex items-center gap-3">
<<<<<<< HEAD
                          <Loader2 className="w-4 h-4 animate-spin text-[#FF0000]" />
=======
                          <Loader2 className="w-4 h-4 animate-spin text-[#FF0000]" /> 
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                          <span className="font-dot">Cognitive_Processing...</span>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
<<<<<<< HEAD
                              <AlertTriangle size={14} className={v.geminiAnalysis.suspicionLevel === 'High' ? 'text-[#FF0000]' : 'text-white/50'} />
                              <span className="text-[10px] font-dot text-white tracking-widest">
                                Risk: {v.geminiAnalysis.suspicionLevel}
                              </span>
=======
                               <AlertTriangle size={14} className={v.geminiAnalysis.suspicionLevel === 'High' ? 'text-[#FF0000]' : 'text-white/50'} />
                               <span className="text-[10px] font-dot text-white tracking-widest">
                                 Risk: {v.geminiAnalysis.suspicionLevel}
                               </span>
>>>>>>> edf621ae6e0e1c09f726657900174661b4a52351
                            </div>
                            <span className="text-[9px] font-mono text-white/20">LOG_{v.id}</span>
                          </div>
                          <p className="text-[11px] text-white/60 leading-relaxed font-mono italic border-l-2 border-[#FF0000]/40 pl-4 py-1">
                            "{v.geminiAnalysis.reasoning}"
                          </p>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))
              )}
            </AnimatePresence>
          </div>
        </aside>
      </main>

      {/* SYSTEM FOOTER */}
      <footer className="shrink-0 flex justify-between items-center text-[10px] font-mono text-white/20 uppercase tracking-[0.4em]">
        <div className="flex gap-12">
          <span className="flex items-center gap-2">
            <span className={`w-1.5 h-1.5 rounded-full ${isOnline ? 'bg-green-500' : 'bg-orange-500'} shadow-[0_0_10px_rgba(255,255,255,0.1)]`} />
            <span className="font-dot text-white/40">{isOnline ? 'Core_Link_Online' : 'Core_Isolated'}</span>
          </span>
          <span className="flex items-center gap-2">
            {isOnline ? <Wifi size={12} className="text-green-500/50" /> : <WifiOff size={12} className="text-orange-500/50" />}
            {isOnline ? 'Sync_Active' : 'Local_Buffer'}
          </span>
        </div>
        <div className="flex gap-12 items-center">
          <span className="text-[#FF0000] font-dot tracking-widest animate-pulse text-[12px]">Cognitive_Monitor_Active</span>
          <span className="text-white/10 font-mono tracking-tighter">Nothing Technology Limited // 2025</span>
        </div>
      </footer>
    </div>
  );
}
