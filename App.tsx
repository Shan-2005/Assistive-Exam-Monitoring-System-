
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { Camera, RotateCcw, Users, Terminal, Loader2, AlertTriangle, ShieldCheck } from 'lucide-react';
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

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  
  const violationStartTimeRef = useRef<Record<string, number>>({});
  const lastViolationTriggeredRef = useRef<Record<string, number>>({});
  const studentPositionsRef = useRef<Record<string, { x: number, y: number }>>({});

  useEffect(() => {
    async function init() {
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
        console.error("SYS_CRITICAL_FAILURE:", err);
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
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { width: 1280, height: 720 } 
      });
      streamRef.current = stream;
      setCameraActive(true);
      setMonitorState(MonitorState.SETUP);
    } catch (err) {
      console.error("CAM_SIG_LOST");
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
  };

  const triggerViolation = useCallback(async (studentId: string, snapshot: string, pose: any) => {
    const now = Date.now();
    if (now - (lastViolationTriggeredRef.current[studentId] || 0) < 10000) return;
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
      ctx.drawImage(videoRef.current!, 0, 0);
      newStudents.push({
        id: studentId,
        name: `Student_0${studentId}`,
        anchorSnapshot: canvas.toDataURL('image/jpeg')
      });
    });

    setStudents(newStudents);
    studentPositionsRef.current = positions;
    setMonitorState(MonitorState.MONITORING);
  };

  useEffect(() => {
    let animationFrame: number;
    const processFrame = () => {
      if (monitorState !== MonitorState.IDLE && videoRef.current && landmarkerRef.current && videoRef.current.readyState >= 2) {
        const results = landmarkerRef.current.detectForVideo(videoRef.current, performance.now());
        setActiveDetections(results.faceLandmarks ? results.faceLandmarks.length : 0);

        if (results.faceLandmarks && results.faceLandmarks.length > 0) {
          results.faceLandmarks.forEach((landmarks) => {
            const pose = calculatePose(landmarks);
            const nose = landmarks[1];
            const currentPos = { x: nose.x, y: nose.y };

            let minDistance = Infinity;
            let studentId: string | null = null;

            Object.entries(studentPositionsRef.current).forEach(([id, pos]) => {
              const dist = getDistance(currentPos, pos);
              if (dist < minDistance && dist < 0.15) {
                minDistance = dist;
                studentId = id;
              }
            });

            if (studentId && monitorState === MonitorState.MONITORING) {
              studentPositionsRef.current[studentId] = currentPos;
              const isLookingAway = Math.abs(pose.yaw) > YAW_THRESHOLD || Math.abs(pose.pitch) > PITCH_THRESHOLD;

              if (isLookingAway) {
                if (!violationStartTimeRef.current[studentId]) {
                  violationStartTimeRef.current[studentId] = Date.now();
                } else {
                  const duration = Date.now() - violationStartTimeRef.current[studentId];
                  if (duration >= VIOLATION_DURATION) {
                    if (canvasRef.current && videoRef.current) {
                      canvasRef.current.width = videoRef.current.videoWidth;
                      canvasRef.current.height = videoRef.current.videoHeight;
                      canvasRef.current.getContext('2d')?.drawImage(videoRef.current, 0, 0);
                      triggerViolation(studentId, canvasRef.current.toDataURL('image/jpeg'), pose);
                    }
                    violationStartTimeRef.current[studentId] = 0;
                  }
                }
              } else {
                violationStartTimeRef.current[studentId] = 0;
              }
            }
          });
        }
      }
      animationFrame = requestAnimationFrame(processFrame);
    };
    animationFrame = requestAnimationFrame(processFrame);
    return () => cancelAnimationFrame(animationFrame);
  }, [monitorState, triggerViolation]);

  return (
    <div className="flex flex-col h-screen p-8 gap-8 overflow-hidden select-none">
      
      {/* HEADER SECTION */}
      <header className="flex items-end justify-between shrink-0">
        <div>
          <h1 className="font-dot text-5xl uppercase tracking-tighter mb-2">Classroom_Monitor</h1>
          <p className="text-[10px] uppercase tracking-[0.4em] text-white/40 font-mono flex items-center gap-4">
            <span className="font-dot">Kernel: V2.1.0_Nothing</span>
            <span className="text-white/20">|</span>
            <span>Status: {monitorState === MonitorState.MONITORING ? 'Protected' : 'Standby'}</span>
            <span className="text-white/20">|</span>
            <span>Nodes: {activeDetections}</span>
          </p>
        </div>
        
        <div className="flex gap-4">
          <button 
            onClick={stopCamera}
            className="w-12 h-12 nothing-card flex items-center justify-center hover:bg-white hover:text-black transition-all duration-500 group"
          >
            <RotateCcw className="w-5 h-5 group-active:rotate-180 transition-transform duration-500" />
          </button>
        </div>
      </header>

      <main className="flex-1 flex gap-8 overflow-hidden">
        
        {/* LEFT PANEL: LIVE FEED & GRID */}
        <div className="flex-[2] flex flex-col gap-8 overflow-hidden">
          
          {/* FEED COMPONENT */}
          <motion.div 
            layout
            className="relative flex-[1.5] nothing-card overflow-hidden"
          >
            {!cameraActive ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <motion.div 
                  animate={{ scale: [1, 1.05, 1], opacity: [0.1, 0.2, 0.1] }}
                  transition={{ repeat: Infinity, duration: 3 }}
                  className="mb-10"
                >
                  <Camera size={160} />
                </motion.div>
                <button 
                  disabled={isLoadingModel}
                  onClick={startCamera}
                  className="px-14 py-4 bg-white text-black rounded-full font-bold uppercase tracking-[0.2em] text-xs hover:scale-105 active:scale-95 transition-all disabled:opacity-20 font-dot"
                >
                  {isLoadingModel ? 'Core Init...' : 'Boot Sensor'}
                </button>
              </div>
            ) : (
              <div className="w-full h-full relative video-container">
                <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                <canvas ref={canvasRef} className="hidden" />
                <div className="scanline" />
                
                {/* HUD */}
                <div className="absolute inset-0 p-8 flex flex-col justify-between pointer-events-none">
                  <div className="flex justify-between items-start">
                    <div className="nothing-card px-4 py-2 text-[10px] font-mono tracking-widest bg-black/60 border-white/5 flex items-center gap-3">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FF0000] animate-pulse" />
                      <span className="font-dot">Live_Stream_01</span>
                    </div>
                    <div className="nothing-card px-4 py-2 text-[10px] font-mono tracking-widest bg-black/60 border-white/5">
                      MODE: FULL_COLOR_HI_FIDELITY
                    </div>
                  </div>

                  {monitorState === MonitorState.SETUP && (
                    <div className="flex justify-center pointer-events-auto">
                      <button 
                        onClick={handleCaptureAnchor}
                        className="px-12 py-4 bg-white text-black rounded-full font-bold uppercase tracking-[0.2em] text-xs hover:scale-110 active:scale-90 transition-all shadow-[0_0_30px_rgba(255,255,255,0.2)] font-dot"
                      >
                        Capture Matrix Points
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </motion.div>

          {/* STUDENT CARDS GRID */}
          <div className="flex-1 shrink-0 overflow-x-auto custom-scrollbar flex gap-6 pb-2">
            <AnimatePresence mode="popLayout">
              {students.length === 0 ? (
                <div className="w-full h-full flex items-center justify-center text-white/5 uppercase tracking-[0.6em] text-[11px] font-dot">
                  Ready_To_Analyze
                </div>
              ) : (
                students.map(s => {
                  const isViolating = !!violationStartTimeRef.current[s.id];
                  return (
                    <motion.div 
                      layout
                      key={s.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className={`w-52 shrink-0 nothing-card p-5 transition-all duration-700 relative group overflow-hidden ${
                        isViolating ? 'border-[#FF0000] alert-glow' : 'hover:border-white/30'
                      }`}
                    >
                      <div className={`relative aspect-square rounded-2xl overflow-hidden mb-4 border border-white/5 transition-all duration-500`}>
                        <img 
                          src={s.anchorSnapshot} 
                          className="w-full h-full object-cover saturate-150 contrast-110" 
                          alt={s.name} 
                        />
                        {isViolating && (
                          <div className="absolute inset-0 mischief-overlay flex flex-col justify-end p-3">
                             <span className="font-dot text-[#FF0000] text-[11px] tracking-tighter text-center uppercase animate-pulse">
                               Mischief_Detected
                             </span>
                          </div>
                        )}
                        
                        <div className="absolute top-2 left-2 px-2 py-0.5 bg-black/60 backdrop-blur-md rounded-full border border-white/10">
                          <div className="flex items-center gap-1.5">
                            <span className={`w-1.5 h-1.5 rounded-full ${isViolating ? 'bg-[#FF0000] animate-ping' : 'bg-white/40'}`} />
                            <span className="text-[8px] font-mono uppercase text-white/60 tracking-tighter">
                              {isViolating ? 'Locked' : 'Nominal'}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-col gap-1.5">
                        <h3 className="font-name text-lg font-bold tracking-tight text-white leading-none">
                          {s.name}
                        </h3>
                        <div className="flex justify-between items-center text-[9px] font-mono text-white/30 uppercase tracking-widest">
                          <span>ID: {s.id.padStart(4, '0')}</span>
                          {isViolating && <span className="text-[#FF0000] font-bold font-dot">! Flagged</span>}
                        </div>
                      </div>
                    </motion.div>
                  );
                })
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* RIGHT PANEL: RECENT ALERTS (TERMINAL STYLE) */}
        <aside className="w-[420px] flex flex-col gap-6 overflow-hidden">
          
          <div className="flex items-center justify-between">
            <h2 className="font-dot text-2xl uppercase tracking-tighter flex items-center gap-4">
              <span className="w-2.5 h-2.5 rounded-full bg-[#FF0000]" /> Recent_Alerts
            </h2>
            <div className="text-[10px] font-mono bg-white/5 px-3 py-1 rounded-full text-white/40 uppercase tracking-widest font-dot">
              {violations.length} Flags
            </div>
          </div>

          <div className="flex-1 nothing-card overflow-y-auto custom-scrollbar flex flex-col p-6 gap-6">
            <AnimatePresence initial={false}>
              {violations.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center gap-6 opacity-10">
                  <ShieldCheck size={60} />
                  <span className="text-[10px] uppercase tracking-[0.5em] font-dot">Environment_Clear</span>
                </div>
              ) : (
                violations.map(v => (
                  <motion.div 
                    initial={{ opacity: 0, y: 30 }}
                    animate={{ opacity: 1, y: 0 }}
                    key={v.id}
                    className="flex flex-col gap-5 border-b border-white/5 pb-8 last:border-0"
                  >
                    <div className="flex gap-5">
                      <div className="w-24 h-24 rounded-3xl overflow-hidden border border-white/10 bg-black shrink-0 relative">
                        <img src={v.snapshot} className="w-full h-full object-cover saturate-150 contrast-125" alt="Violation" />
                        <div className="absolute inset-0 border-[6px] border-[#FF0000]/10" />
                      </div>
                      <div className="flex-1 flex flex-col justify-between py-2">
                        <div className="flex justify-between items-start">
                          <span className="font-name text-lg font-bold text-white tracking-tight leading-none uppercase">Subj_{v.studentId.padStart(3, '0')}</span>
                          <span className="text-[10px] font-mono text-white/30">{new Date(v.timestamp).toLocaleTimeString([], { hour12: false })}</span>
                        </div>
                        <div className="flex flex-col gap-1 text-[10px] font-mono text-white/50 uppercase tracking-widest">
                          <div className="flex justify-between"><span>Yaw Axis:</span> <span className="text-white">{v.pose.yaw.toFixed(0)}°</span></div>
                          <div className="flex justify-between"><span>Pitch Axis:</span> <span className="text-white">{v.pose.pitch.toFixed(0)}°</span></div>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white/5 rounded-[24px] p-5 border border-white/5">
                      {!v.geminiAnalysis ? (
                        <div className="text-[10px] uppercase tracking-widest text-white/20 flex items-center gap-3">
                          <Loader2 className="w-4 h-4 animate-spin text-[#FF0000]" /> 
                          <span className="font-dot">Ai_Cognition_Active...</span>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                               <AlertTriangle size={14} className={v.geminiAnalysis.suspicionLevel === 'High' ? 'text-[#FF0000]' : 'text-white/40'} />
                               <span className="text-[10px] font-bold uppercase tracking-widest font-dot">
                                 Level: {v.geminiAnalysis.suspicionLevel}
                               </span>
                            </div>
                            <span className="text-[8px] font-mono text-white/20">EVENT_ID: {v.id}</span>
                          </div>
                          <p className="text-[11px] text-white/60 leading-relaxed font-mono italic border-l-2 border-[#FF0000]/30 pl-4">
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

      {/* FOOTER */}
      <footer className="shrink-0 flex justify-between items-center text-[10px] font-mono text-white/20 uppercase tracking-[0.4em]">
        <div className="flex gap-12">
          <span className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500" />
            <span className="font-dot">Sensor_Active</span>
          </span>
          <span>Buffer: Secure</span>
        </div>
        <div className="flex gap-12 items-center">
          <span className="text-[#FF0000] font-bold tracking-widest animate-pulse font-dot">Active Monitor Engine</span>
          <span className="text-white/10">© 2025 Nothing (R)</span>
        </div>
      </footer>
    </div>
  );
}
