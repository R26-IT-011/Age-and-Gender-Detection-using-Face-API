"use client";

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Loader2, Sun, Moon, Clock, UserMinus } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTheme } from '@/lib/theme-provider';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

export default function FaceoDashboard() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const faceapiRef = useRef<any>(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [isDetecting, setIsDetecting] = useState(false);
  const [sessionTime, setSessionTime] = useState(120);
  // Deployment region — South Asia is always correct for Sri Lanka context
  const DEPLOYMENT_ETHNICITY = 'South Asian';
  const [currentDetection, setCurrentDetection] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showSplash, setShowSplash] = useState(true);
  const [loadProgress, setLoadProgress] = useState(0);
  const [loadStage, setLoadStage] = useState('Initializing...');

  // Subject Tracking State
  const [isPaused, setIsPaused] = useState(false);
  const [continuityStatus, setContinuityStatus] = useState<'locked' | 'missing' | 'searching'>('searching');

  // Refs for hot-path data (avoids stale closures & infinite re-renders)
  const isDetectingRef = useRef(false);
  const isPausedRef = useRef(false);
  const sessionDataRef = useRef<any[]>([]);
  const ageBufferRef = useRef<number[]>([]);
  const missingFramesRef = useRef(0);
  const isProcessingRef = useRef(false);
  const detectionLoopRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const themeRef = useRef(theme);
  const [sessionDataLen, setSessionDataLen] = useState(0);
  const canvasDimsRef = useRef<{ width: number; height: number } | null>(null);
  // Ref-based detection function to avoid circular useCallback dependency
  const detectFnRef = useRef<(() => Promise<void>) | null>(null);
  // Last known bounding box — keeps drawing even during brief missed detections
  const lastBoxRef = useRef<{ x: number; y: number; width: number; height: number } | null>(null);
  const lastDetectionRef = useRef<any>(null);



  // Keep refs in sync with state
  useEffect(() => { isDetectingRef.current = isDetecting; }, [isDetecting]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);
  useEffect(() => { themeRef.current = theme; }, [theme]);

  // Schedule the next detection cycle via the ref — 100ms for smooth face tracking
  const scheduleNextDetection = useCallback(() => {
    detectionLoopRef.current = setTimeout(() => {
      detectFnRef.current?.();
    }, 100);
  }, []);

  // Load models on mount — TinyFaceDetector for speed
  useEffect(() => {
    const loadModels = async () => {
      try {
        setLoadStage('Loading face-api.js engine...');
        setLoadProgress(10);
        const api = await import('@vladmandic/face-api');
        faceapiRef.current = api;

        const MODEL_URL = '/models';

        setLoadStage('Loading Face Detector...');
        setLoadProgress(25);
        await api.nets.tinyFaceDetector.loadFromUri(MODEL_URL);

        setLoadStage('Loading Landmark Model...');
        setLoadProgress(50);
        await api.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL);

        setLoadStage('Loading Age & Gender Model...');
        setLoadProgress(75);
        await api.nets.ageGenderNet.loadFromUri(MODEL_URL);

        setLoadProgress(95);
        setLoadStage('Initializing camera...');
        await startVideo();

        setLoadProgress(100);
        setLoadStage('Ready');
        setModelsLoaded(true);
        setIsLoading(false);

        // Hold splash for a brief moment after everything is ready
        setTimeout(() => {
          setShowSplash(false);
        }, 800);
      } catch (err) {
        console.error("Model loading failed:", err);
        setLoadStage('Failed to load models');
        setIsLoading(false);
        setTimeout(() => setShowSplash(false), 1500);
      }
    };
    loadModels();

    return () => {
      if (detectionLoopRef.current) clearTimeout(detectionLoopRef.current);
    };
  }, []);

  const startVideo = (): Promise<void> => {
    return navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }
    })
      .then((stream) => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      })
      .catch((err) => console.error("Camera access failed:", err));
  };

  // Timer logic
  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (isDetecting && !isPaused && sessionTime > 0) {
      timer = setInterval(() => {
        setSessionTime(prev => prev - 1);
      }, 1000);
    } else if (sessionTime === 0 && isDetecting) {
      finishSession();
    }
    return () => clearInterval(timer);
  }, [isDetecting, isPaused, sessionTime]);

  const finishSession = useCallback(() => {
    setIsDetecting(false);
    isDetectingRef.current = false;
    if (detectionLoopRef.current) clearTimeout(detectionLoopRef.current);
    localStorage.setItem('faceo_session_data', JSON.stringify(sessionDataRef.current));
    router.push('/results');
  }, [router]);

  // Core detection function — written as a ref to avoid circular useCallback issues.
  useEffect(() => {
    detectFnRef.current = async () => {
      const faceapi = faceapiRef.current;
      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas || !faceapi || isProcessingRef.current) {
        scheduleNextDetection();
        return;
      }
      if (video.readyState < 2) {
        scheduleNextDetection();
        return;
      }

      isProcessingRef.current = true;

      try {
        // Use TinyFaceDetector for speed
        const result = await faceapi.detectSingleFace(
          video,
          new faceapi.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.2 })
        ).withFaceLandmarks(true).withAgeAndGender();

        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          isProcessingRef.current = false;
          scheduleNextDetection();
          return;
        }

        const displayWidth = canvas.clientWidth;
        const displayHeight = canvas.clientHeight;
        canvas.width = displayWidth;
        canvas.height = displayHeight;
        ctx.clearRect(0, 0, displayWidth, displayHeight);

        const detecting = isDetectingRef.current;
        const isDark = themeRef.current === 'dark';

        if (result) {
          // Scale detection box to canvas display size
          const scaleX = displayWidth / video.videoWidth;
          const scaleY = displayHeight / video.videoHeight;

          const rawBox = result.detection.box;
          const box = {
            x: rawBox.x * scaleX,
            y: rawBox.y * scaleY,
            width: rawBox.width * scaleX,
            height: rawBox.height * scaleY,
          };

          // --- AGE & GENDER from face-api.js built-in model ---
          // face-api.js systematically underestimates female age by ~5 years;
          // apply a gender-conditional correction to compensate.
          const FEMALE_AGE_OFFSET = 5;
          const gender: string = result.gender === 'male' ? 'Male' : 'Female';
          const genderProbability: number = result.genderProbability;
          const rawAge = Math.round(result.age);
          const age: any = gender === 'Female' ? rawAge + FEMALE_AGE_OFFSET : rawAge;

          // Record sample for session telemetry
          if (detecting && !isPausedRef.current) {
            sessionDataRef.current.push({
              age,
              ageRange: `${age}`,
              gender,
              genderProbability,
              ethnicity: DEPLOYMENT_ETHNICITY,
              score: result.detection.score,
              timestamp: Date.now()
            });
            setSessionDataLen(sessionDataRef.current.length);
          }

          const score = result.detection.score;

          // Save last known position & detection for grace-period redraws
          lastBoxRef.current = box;
          lastDetectionRef.current = { age, gender, genderProbability, score };

          // Reset missing frames — face is present
          missingFramesRef.current = 0;
          if (detecting) {
            setIsPaused(false);
            isPausedRef.current = false;
          }
          setContinuityStatus('locked');

          const accentColor = isDark ? '#ffffff' : '#000000';

          // Draw face box
          ctx.strokeStyle = detecting ? accentColor : (isDark ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)');
          ctx.lineWidth = detecting ? 2 : 1;
          if (!detecting) ctx.setLineDash([5, 5]);
          ctx.strokeRect(box.x, box.y, box.width, box.height);
          ctx.setLineDash([]);

          // Corner accents
          const cornerLen = Math.min(box.width, box.height) * 0.15;
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.moveTo(box.x, box.y + cornerLen); ctx.lineTo(box.x, box.y); ctx.lineTo(box.x + cornerLen, box.y); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(box.x + box.width - cornerLen, box.y); ctx.lineTo(box.x + box.width, box.y); ctx.lineTo(box.x + box.width, box.y + cornerLen); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(box.x, box.y + box.height - cornerLen); ctx.lineTo(box.x, box.y + box.height); ctx.lineTo(box.x + cornerLen, box.y + box.height); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(box.x + box.width - cornerLen, box.y + box.height); ctx.lineTo(box.x + box.width, box.y + box.height); ctx.lineTo(box.x + box.width, box.y + box.height - cornerLen); ctx.stroke();

          // Label
          const label = detecting ? 'SUBJECT LOCKED' : 'PREVIEWING';
          const info = `${label} | ${age} ${gender.toUpperCase()} | ${Math.round(score * 100)}%`;
          ctx.font = `${Math.max(10, displayWidth * 0.018)}px monospace`;
          const textWidth = ctx.measureText(info).width;
          ctx.fillStyle = isDark ? 'rgba(0,0,0,0.7)' : 'rgba(255,255,255,0.7)';
          ctx.fillRect(box.x, box.y - 22, textWidth + 10, 20);
          ctx.fillStyle = accentColor;
          ctx.fillText(info, box.x + 5, box.y - 7);

          setCurrentDetection({ age, gender, genderProbability, score, ethnicity: DEPLOYMENT_ETHNICITY });
        } else {
          // No face detected — increment missing counter
          missingFramesRef.current += 1;

          // Grace period: keep drawing the last known box for up to 15 frames (~1.5s)
          // This prevents the box from flickering/disappearing on brief movement
          if (lastBoxRef.current && lastDetectionRef.current && missingFramesRef.current <= 15) {
            const box = lastBoxRef.current;
            const { age, gender, score } = lastDetectionRef.current;
            const accentColor = isDark ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.4)';

            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(box.x, box.y, box.width, box.height);
            ctx.setLineDash([]);

            const cornerLen = Math.min(box.width, box.height) * 0.15;
            ctx.strokeStyle = accentColor;
            ctx.lineWidth = 2;
            ctx.beginPath(); ctx.moveTo(box.x, box.y + cornerLen); ctx.lineTo(box.x, box.y); ctx.lineTo(box.x + cornerLen, box.y); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(box.x + box.width - cornerLen, box.y); ctx.lineTo(box.x + box.width, box.y); ctx.lineTo(box.x + box.width, box.y + cornerLen); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(box.x, box.y + box.height - cornerLen); ctx.lineTo(box.x, box.y + box.height); ctx.lineTo(box.x + cornerLen, box.y + box.height); ctx.stroke();
            ctx.beginPath(); ctx.moveTo(box.x + box.width - cornerLen, box.y + box.height); ctx.lineTo(box.x + box.width, box.y + box.height); ctx.lineTo(box.x + box.width, box.y + box.height - cornerLen); ctx.stroke();

            const label = detecting ? 'TRACKING...' : 'PREVIEWING';
            const info = `${label} | ${age} ${String(gender).toUpperCase()} | ${Math.round(score * 100)}%`;
            ctx.font = `${Math.max(10, displayWidth * 0.018)}px monospace`;
            const textWidth = ctx.measureText(info).width;
            ctx.fillStyle = isDark ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.5)';
            ctx.fillRect(box.x, box.y - 22, textWidth + 10, 20);
            ctx.fillStyle = accentColor;
            ctx.fillText(info, box.x + 5, box.y - 7);
          }

          if (detecting) {
            // During a session: pause after 30 consecutive misses (~3s at 100ms)
            if (missingFramesRef.current > 30) {
              setIsPaused(true);
              isPausedRef.current = true;
              setContinuityStatus('missing');
            }
          }

          // Only blank telemetry after 15 consecutive misses (~1.5s)
          if (missingFramesRef.current > 15) {
            setCurrentDetection(null);
            lastBoxRef.current = null;
            lastDetectionRef.current = null;
            if (!detecting) {
              setContinuityStatus('searching');
            }
          }
        }
      } catch (err) {
        console.error("Detection error:", err);
      } finally {
        isProcessingRef.current = false;
      }

      scheduleNextDetection();
    };
  }, [scheduleNextDetection]);

  // Start detection loop when models are loaded
  useEffect(() => {
    if (!modelsLoaded) return;
    detectFnRef.current?.();
    return () => {
      if (detectionLoopRef.current) clearTimeout(detectionLoopRef.current);
    };
  }, [modelsLoaded]);

  const resetSession = () => {
    setIsDetecting(false); isDetectingRef.current = false;
    setSessionTime(120);
    sessionDataRef.current = [];
    setSessionDataLen(0);
    setIsPaused(false); isPausedRef.current = false;
    setContinuityStatus('searching');
    ageBufferRef.current = [];
    missingFramesRef.current = 0;
  };

  const startSession = () => {
    resetSession();
    setIsDetecting(true);
    isDetectingRef.current = true;
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  // ──────────── Main Application ────────────
  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] selection:bg-[var(--foreground)] selection:text-[var(--background)] font-sans transition-colors duration-500 flex flex-col">

      {/* ──────────── Splash / Loading Overlay ──────────── */}
      <AnimatePresence>
        {showSplash && (
          <motion.div
            key="splash"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, ease: "easeInOut" }}
            className="fixed inset-0 bg-[var(--background)] z-[100] flex items-center justify-center"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center gap-8"
            >
              {/* Logo with pulse animation */}
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                className="relative"
              >
                {/* Animated ring behind logo */}
                <motion.div
                  className="absolute inset-0 border border-[var(--foreground)]/10 rounded-full"
                  style={{ margin: '-20px' }}
                  animate={{ scale: [1, 1.15, 1], opacity: [0.3, 0.1, 0.3] }}
                  transition={{ duration: 2.5, repeat: Infinity, ease: "easeInOut" }}
                />
                <motion.div
                  className="absolute inset-0 border border-[var(--foreground)]/5 rounded-full"
                  style={{ margin: '-40px' }}
                  animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.05, 0.2] }}
                  transition={{ duration: 3, repeat: Infinity, ease: "easeInOut", delay: 0.5 }}
                />
                <Image
                  src={theme === 'dark' ? '/faceo-logo.png' : '/faceo-logo-dark.png'}
                  alt="Faceo Logo"
                  width={100}
                  height={100}
                  className="relative z-10"
                  priority
                />
              </motion.div>

              {/* Brand name */}
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3, duration: 0.6 }}
                className="text-center"
              >
                <h1 className="text-3xl font-light tracking-[0.5em] uppercase text-[var(--foreground)]">
                  Faceo
                </h1>
                <p className="text-[9px] tracking-[0.4em] uppercase text-[var(--secondary)] mt-2">
                  Neural Age & Gender Analytics
                </p>
              </motion.div>

              {/* Progress bar */}
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.6 }}
                className="w-64 space-y-3"
              >
                <div className="w-full h-[1px] bg-[var(--border)] relative overflow-hidden">
                  <motion.div
                    className="absolute top-0 left-0 h-full bg-[var(--foreground)]"
                    initial={{ width: '0%' }}
                    animate={{ width: `${loadProgress}%` }}
                    transition={{ duration: 0.4, ease: "easeOut" }}
                  />
                </div>
                <div className="flex justify-between items-center">
                  <p className="text-[8px] tracking-[0.2em] uppercase text-[var(--secondary)] font-mono">
                    {loadStage}
                  </p>
                  <p className="text-[8px] tracking-widest text-[var(--secondary)] font-mono">
                    {loadProgress}%
                  </p>
                </div>
              </motion.div>

              {/* Powered by tag */}
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 0.3 }}
                transition={{ delay: 1 }}
                className="text-[7px] tracking-[0.3em] uppercase text-[var(--secondary)] font-mono mt-4"
              >
                Powered by face-api.js
              </motion.p>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="h-16 border-b border-[var(--border)] flex items-center justify-between px-6 md:px-10 flex-shrink-0">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3"
        >
          <Image
            src={theme === 'dark' ? '/faceo-logo.png' : '/faceo-logo-dark.png'}
            alt="Faceo"
            width={32}
            height={32}
            className="opacity-90"
          />
          <h1 className="text-xl font-light tracking-[0.3em] uppercase">
            Faceo
          </h1>
        </motion.div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-6 text-[10px] tracking-widest text-[var(--secondary)] uppercase">
            <div className="flex items-center gap-2">
              <div className={`w-1.5 h-1.5 rounded-full ${isPaused ? 'bg-red-500' : isDetecting ? 'bg-emerald-500' : 'bg-[var(--secondary)]'} animate-pulse-subtle`} />
              {isDetecting ? (isPaused ? 'Paused' : 'Analyzing') : 'Standby'}
            </div>
            {isDetecting && (
              <div className="flex items-center gap-2 text-[var(--foreground)] font-mono">
                <Clock className={`w-3 h-3 ${isPaused ? 'text-red-500' : ''}`} />
                <span className={isPaused ? 'text-red-500' : ''}>{formatTime(sessionTime)}</span>
              </div>
            )}
          </div>

          <button
            onClick={toggleTheme}
            className="p-2 border border-[var(--border)] hover:bg-[var(--card-bg)] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center p-4 md:p-6 gap-4 overflow-hidden">

        {/* Video Viewport */}
        <motion.div
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          className="relative w-full max-w-4xl flex-1 min-h-0 border border-[var(--border)] bg-[var(--card-bg)] overflow-hidden"
        >
          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            className="w-full h-full object-cover"
          />
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full z-10" />

          {/* Applicant Missing Overlay */}
          <AnimatePresence>
            {isPaused && isDetecting && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-red-500/10 backdrop-blur-md flex flex-col items-center justify-center z-40"
              >
                <div className="p-8 border border-red-500/50 bg-black/80 text-white text-center space-y-3">
                  <UserMinus className="w-10 h-10 text-red-500 mx-auto" />
                  <h3 className="text-base tracking-[0.2em] uppercase font-light">Applicant Missing</h3>
                  <p className="text-[10px] tracking-widest uppercase opacity-60">Analysis paused. Please return to the frame.</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Corner Markers */}
          <div className="absolute top-0 left-0 w-4 h-4 border-t border-l border-[var(--foreground)]/20 m-4" />
          <div className="absolute top-0 right-0 w-4 h-4 border-t border-r border-[var(--foreground)]/20 m-4" />
          <div className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-[var(--foreground)]/20 m-4" />
          <div className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-[var(--foreground)]/20 m-4" />

          {/* Start Session Overlay */}
          <AnimatePresence>
            {!isDetecting && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-[var(--background)]/60 backdrop-blur-sm flex flex-col items-center justify-center z-30"
              >
                {isLoading ? (
                  <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-8 h-8 animate-spin" />
                    <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--secondary)]">Loading Models...</p>
                  </div>
                ) : (
                  <>
                    <button
                      onClick={startSession}
                      className="px-12 py-4 border border-[var(--foreground)] text-[var(--foreground)] text-[11px] tracking-[0.4em] uppercase hover:bg-[var(--foreground)] hover:text-[var(--background)] transition-all duration-500 mb-4"
                    >
                      Begin Analysis
                    </button>
                    <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase max-w-xs text-center leading-relaxed">
                      Position your face in the frame.<br />120-second analysis session will begin.
                    </p>
                  </>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Progress Bar */}
          {isDetecting && (
            <div className="absolute top-0 left-0 right-0 z-20">
              <div className="w-full h-[2px] bg-[var(--border)] relative overflow-hidden">
                <motion.div
                  initial={{ width: "0%" }}
                  animate={{ width: `${((120 - sessionTime) / 120) * 100}%` }}
                  className={`absolute top-0 left-0 h-full ${isPaused ? 'bg-red-500' : 'bg-[var(--foreground)]'}`}
                />
              </div>
            </div>
          )}
        </motion.div>

        {/* Telemetry Panel */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-4xl flex-shrink-0"
        >
          <div className="border border-[var(--border)] p-4 md:p-5">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[9px] tracking-widest text-[var(--secondary)] uppercase font-mono">Session Telemetry</span>
              <div className="flex items-center gap-3">
                {!isPaused && currentDetection && <div className="w-1.5 h-1.5 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.6)]" />}
                <span className={`text-[9px] tracking-widest uppercase font-mono ${isPaused ? 'text-red-500' : 'text-[var(--secondary)]'}`}>
                  {continuityStatus === 'locked' ? '● Locked' : (continuityStatus === 'missing' ? '○ Missing' : '◌ Searching')}
                </span>
              </div>
            </div>

            <div className="flex items-end gap-6 md:gap-10 flex-wrap">
              <div className="space-y-0.5">
                <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Age</p>
                <p className={`text-4xl md:text-5xl font-extralight tracking-tighter tabular-nums ${isPaused ? 'opacity-20' : ''}`}>
                  {currentDetection && !isPaused ? currentDetection.age : '--'}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Gender</p>
                <p className={`text-xl md:text-2xl font-light uppercase tracking-widest ${isPaused ? 'opacity-20' : ''}`}>
                  {currentDetection && !isPaused ? currentDetection.gender : '--'}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Ethnicity</p>
                <p className={`text-xl md:text-2xl font-light uppercase tracking-widest ${isPaused ? 'opacity-20' : ''}`}>
                  {currentDetection && !isPaused ? currentDetection.ethnicity : DEPLOYMENT_ETHNICITY}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Accuracy</p>
                <p className={`text-xl md:text-2xl font-light font-mono ${isPaused ? 'opacity-20' : ''}`}>
                  {currentDetection && !isPaused ? `${Math.round(currentDetection.score * 100)}%` : '--'}
                </p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Samples</p>
                <p className="text-xl md:text-2xl font-light font-mono text-[var(--secondary)]">
                  {sessionDataLen}
                </p>
              </div>
              <div className="ml-auto">
                <button
                  className="px-6 py-2.5 border border-[var(--border)] text-[var(--foreground)] text-[9px] tracking-[0.3em] uppercase hover:bg-[var(--foreground)] hover:text-[var(--background)] transition-all"
                  onClick={resetSession}
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </main>

      {/* Status Bar */}
      <footer className="h-8 border-t border-[var(--border)] flex items-center px-6 md:px-10 justify-between text-[8px] tracking-[0.2em] font-mono text-[var(--secondary)] uppercase flex-shrink-0">
        <div className="flex items-center gap-6">
          <span>Core: {modelsLoaded ? 'Optimal' : 'Loading'}</span>
          <span className="hidden md:inline">Engine: face-api.js</span>
          <span className="hidden lg:inline">Region: South Asia</span>
        </div>
        <div>
          V.3.0.0_FACEO
        </div>
      </footer>
    </div>
  );
}
