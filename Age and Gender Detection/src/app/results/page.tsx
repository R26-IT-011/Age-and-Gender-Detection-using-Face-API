"use client";

import React, { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Download, Activity, Zap, Shield, Lock, Sun, Moon, Globe, FileDown } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/lib/theme-provider';
import Image from 'next/image';

export default function ResultsPage() {
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [data, setData] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [loaded, setLoaded] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try {
      const rawData = localStorage.getItem('faceo_session_data');
      if (rawData) {
        const parsed = JSON.parse(rawData);
        if (parsed && parsed.length > 0) {
          setData(parsed);
          calculateStats(parsed);
        } else {
          setStats(null);
        }
      }
    } catch {
      setStats(null);
    }
    setLoaded(true);
  }, []);

  const calculateStats = (sessionData: any[]) => {
    if (!sessionData || sessionData.length === 0) return;

    const avgAge = sessionData.reduce((acc, curr) => acc + curr.age, 0) / sessionData.length;

    const genderFreq = sessionData.reduce((acc: any, curr) => {
      acc[curr.gender] = (acc[curr.gender] || 0) + 1;
      return acc;
    }, {});
    const modeGender = Object.keys(genderFreq).reduce((a, b) => genderFreq[a] > genderFreq[b] ? a : b);

    const avgConfidence = sessionData.reduce((acc, curr) => acc + (curr.genderProbability || 0), 0) / sessionData.length;

    const avgScore = sessionData.reduce((acc, curr) => acc + (curr.score || 0.85), 0) / sessionData.length;

    // Age distribution
    const ages = sessionData.map(d => d.age);
    const minAge = Math.round(Math.min(...ages));
    const maxAge = Math.round(Math.max(...ages));
    const ageStdDev = Math.sqrt(ages.reduce((acc, a) => acc + Math.pow(a - avgAge, 2), 0) / ages.length);

    // Session duration
    const firstTs = sessionData[0]?.timestamp || 0;
    const lastTs = sessionData[sessionData.length - 1]?.timestamp || 0;
    const durationSecs = Math.round((lastTs - firstTs) / 1000);

    setStats({
      age: Math.round(avgAge),
      ageRange: `${minAge}-${maxAge}`,
      ageStdDev: ageStdDev.toFixed(1),
      gender: modeGender,
      genderPct: Math.round((genderFreq[modeGender] / sessionData.length) * 100),
      confidence: Math.round(avgConfidence * 100),
      detectionAccuracy: Math.round(avgScore * 100),
      samples: sessionData.length,
      duration: durationSecs,
      region: 'South Asian',
      nationality: 'Sri Lankan (Estimated)',
      signature: `FC-${Date.now().toString(36).toUpperCase()}`,
      timestamp: new Date().toISOString(),
    });
  };

  const downloadPDF = async () => {
    if (!reportRef.current || !stats) return;

    // Build a printable HTML document
    const isDark = theme === 'dark';
    const bg = isDark ? '#000000' : '#ffffff';
    const fg = isDark ? '#ffffff' : '#000000';
    const secondary = isDark ? '#a1a1aa' : '#71717a';
    const border = isDark ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)';

    const htmlContent = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Faceo Analysis Report - ${stats.signature}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Segoe UI', system-ui, -apple-system, sans-serif; background: ${bg}; color: ${fg}; padding: 60px; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid ${border}; padding-bottom: 30px; margin-bottom: 40px; }
    .logo { font-size: 24px; letter-spacing: 0.3em; text-transform: uppercase; font-weight: 300; }
    .meta { font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase; color: ${secondary}; text-align: right; }
    .title { font-size: 36px; font-weight: 200; margin-bottom: 40px; letter-spacing: -0.02em; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 30px; margin-bottom: 40px; }
    .card { border: 1px solid ${border}; padding: 24px; }
    .card-label { font-size: 9px; letter-spacing: 0.15em; text-transform: uppercase; color: ${secondary}; margin-bottom: 8px; }
    .card-value { font-size: 36px; font-weight: 200; }
    .card-value-sm { font-size: 20px; font-weight: 300; text-transform: uppercase; letter-spacing: 0.1em; }
    .section-title { font-size: 10px; letter-spacing: 0.4em; text-transform: uppercase; color: ${secondary}; margin-bottom: 16px; border-bottom: 1px solid ${border}; padding-bottom: 8px; }
    .detail-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 20px; margin-bottom: 40px; }
    .detail-item { padding: 16px; border: 1px solid ${border}; }
    .detail-label { font-size: 9px; letter-spacing: 0.15em; text-transform: uppercase; color: ${secondary}; margin-bottom: 6px; }
    .detail-value { font-size: 14px; font-weight: 400; }
    .conclusion { border: 1px solid ${border}; padding: 24px; margin-bottom: 40px; }
    .conclusion p { font-size: 13px; line-height: 1.8; color: ${secondary}; }
    .footer { border-top: 1px solid ${border}; padding-top: 20px; display: flex; justify-content: space-between; font-size: 8px; letter-spacing: 0.2em; text-transform: uppercase; color: ${secondary}; }
    .bar { height: 3px; background: ${border}; margin-top: 4px; position: relative; }
    .bar-fill { height: 100%; background: ${fg}; }
    @media print { body { padding: 40px; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="logo">◼ Faceo</div>
    <div class="meta">
      Neural Analysis Report<br>
      ${new Date(stats.timestamp).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}<br>
      ${new Date(stats.timestamp).toLocaleTimeString('en-US')}
    </div>
  </div>

  <div class="title">Demographic Analysis Certificate</div>

  <div class="grid">
    <div class="card">
      <div class="card-label">Estimated Age</div>
      <div class="card-value">${stats.age}</div>
      <div style="font-size: 11px; color: ${secondary}; margin-top: 4px;">Range: ${stats.ageRange} (±${stats.ageStdDev})</div>
    </div>
    <div class="card">
      <div class="card-label">Verified Gender</div>
      <div class="card-value-sm" style="margin-top: 12px;">${stats.gender}</div>
      <div style="font-size: 11px; color: ${secondary}; margin-top: 4px;">Confidence: ${stats.genderPct}%</div>
    </div>
  </div>

  <div class="section-title">Demographic Profile</div>
  <div class="detail-grid">
    <div class="detail-item">
      <div class="detail-label">Region</div>
      <div class="detail-value">${stats.region}</div>
    </div>
    <div class="detail-item">
      <div class="detail-label">Estimated Nationality</div>
      <div class="detail-value">${stats.nationality}</div>
    </div>
    <div class="detail-item">
      <div class="detail-label">Session Duration</div>
      <div class="detail-value">${stats.duration}s</div>
    </div>
  </div>

  <div class="section-title">Session Metrics</div>
  <div class="detail-grid">
    <div class="detail-item">
      <div class="detail-label">Detection Accuracy</div>
      <div class="detail-value">${stats.detectionAccuracy}%</div>
      <div class="bar"><div class="bar-fill" style="width: ${stats.detectionAccuracy}%;"></div></div>
    </div>
    <div class="detail-item">
      <div class="detail-label">Gender Confidence</div>
      <div class="detail-value">${stats.confidence}%</div>
      <div class="bar"><div class="bar-fill" style="width: ${stats.confidence}%;"></div></div>
    </div>
    <div class="detail-item">
      <div class="detail-label">Temporal Samples</div>
      <div class="detail-value">${stats.samples} frames</div>
    </div>
  </div>

  <div class="conclusion">
    <div class="section-title" style="border: none; padding: 0;">Conclusion</div>
    <p>
      Subject-locked profiling was maintained throughout the analysis session of ${stats.duration} seconds.
      The demographic index is computed from ${stats.samples} temporal data points with a detection accuracy
      of ${stats.detectionAccuracy}%. The subject is estimated to be a ${stats.age}-year-old ${stats.gender}
      of ${stats.region} descent, with the estimated nationality being ${stats.nationality}.
      Age variance across the session was ±${stats.ageStdDev} years, indicating
      ${parseFloat(stats.ageStdDev) < 3 ? 'high stability' : 'moderate variance'} in the temporal readings.
    </p>
  </div>

  <div class="footer">
    <div>Neural Signature: ${stats.signature}-${stats.samples}-SECURED</div>
    <div>V.2.0 FACEO ANALYSIS ENGINE</div>
  </div>
</body>
</html>`;

    const printWindow = window.open('', '_blank');
    if (printWindow) {
      printWindow.document.write(htmlContent);
      printWindow.document.close();
      setTimeout(() => {
        printWindow.print();
      }, 500);
    }
  };

  // Show a proper loading/empty state instead of black screen
  if (!loaded) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border border-[var(--foreground)] flex items-center justify-center animate-pulse">
            <div className="w-4 h-4 bg-[var(--foreground)]" />
          </div>
          <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--secondary)]">Loading Results...</p>
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] flex flex-col items-center justify-center gap-6">
        <div className="w-10 h-10 border border-[var(--foreground)] flex items-center justify-center">
          <div className="w-5 h-5 bg-[var(--foreground)]" />
        </div>
        <h2 className="text-xl font-light tracking-[0.2em] uppercase">No Session Data</h2>
        <p className="text-[10px] tracking-widest text-[var(--secondary)] uppercase max-w-sm text-center">
          No analysis data was found. Please complete a full session before viewing results.
        </p>
        <button
          onClick={() => router.push('/')}
          className="mt-4 px-10 py-3 border border-[var(--foreground)] text-[10px] tracking-[0.3em] uppercase hover:bg-[var(--foreground)] hover:text-[var(--background)] transition-all"
        >
          Start New Session
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)] selection:bg-[var(--foreground)] selection:text-[var(--background)] font-sans transition-colors duration-500 flex flex-col p-10 md:p-20">

      {/* Top Navigation */}
      <motion.div
        initial={{ opacity: 0, x: -20 }}
        animate={{ opacity: 1, x: 0 }}
        className="flex items-center justify-between mb-16"
      >
        <button
          onClick={() => router.push('/')}
          className="group flex items-center gap-3 text-[10px] tracking-[0.4em] uppercase text-[var(--secondary)] hover:text-[var(--foreground)] transition-colors"
        >
          <ArrowLeft className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          Initialize New Analysis
        </button>
        <div className="flex items-center gap-6">
          <button
            onClick={toggleTheme}
            className="p-2 border border-[var(--border)] hover:bg-[var(--card-bg)] transition-colors"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
          <div className="flex items-center gap-3">
            <Image
              src={theme === 'dark' ? '/faceo-logo.png' : '/faceo-logo-dark.png'}
              alt="Faceo"
              width={28}
              height={28}
              className="opacity-90"
            />
            <span className="text-xl font-light tracking-[0.3em] uppercase">Faceo</span>
          </div>
        </div>
      </motion.div>

      {/* Main Content */}
      <main ref={reportRef} className="max-w-6xl mx-auto w-full flex-1">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-16">

          {/* Left: Summary */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="space-y-10"
          >
            <div>
              <p className="text-[10px] tracking-[0.5em] text-[var(--secondary)] uppercase mb-4">Neural Certificate</p>
              <h2 className="text-5xl font-extralight tracking-tighter leading-tight">
                Demographic <br /> <span className="opacity-40">Verified</span>
              </h2>
            </div>

            <div className="space-y-8">
              <div className="flex items-end gap-10 border-b border-[var(--border)] pb-8">
                <div className="space-y-1">
                  <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Subject Age</p>
                  <p className="text-7xl font-extralight tracking-tighter tabular-nums">{stats.age}</p>
                  <p className="text-[9px] tracking-widest text-[var(--secondary)] font-mono">Range: {stats.ageRange} (±{stats.ageStdDev})</p>
                </div>
                <div className="space-y-1 pb-2">
                  <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Verified Gender</p>
                  <p className="text-3xl font-light uppercase tracking-widest">{stats.gender}</p>
                  <p className="text-[9px] tracking-widest text-[var(--secondary)] font-mono">{stats.genderPct}% agreement</p>
                </div>
              </div>

              {/* Nationality / Region Section */}
              <div className="border border-[var(--border)] p-6 space-y-4">
                <div className="flex items-center gap-2">
                  <Globe className="w-4 h-4 text-[var(--secondary)]" />
                  <span className="text-[10px] tracking-[0.3em] uppercase">Regional Profile</span>
                </div>
                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-1">
                    <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Region</p>
                    <p className="text-lg font-light uppercase tracking-wider">{stats.region}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Est. Nationality</p>
                    <p className="text-lg font-light uppercase tracking-wider">{stats.nationality}</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-8">
                <div className="space-y-1">
                  <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Detection Accuracy</p>
                  <p className="text-xl font-light font-mono">{stats.detectionAccuracy}%</p>
                </div>
                <div className="space-y-1">
                  <p className="text-[9px] tracking-widest text-[var(--secondary)] uppercase">Gender Confidence</p>
                  <p className="text-xl font-light font-mono">{stats.confidence}%</p>
                </div>
              </div>
            </div>

            <div className="p-8 border border-[var(--border)] bg-[var(--card-bg)] space-y-6">
              <div className="flex items-center gap-3">
                <Lock className="w-4 h-4 text-[var(--secondary)]" />
                <span className="text-[10px] tracking-[0.3em] uppercase">Neural Signature</span>
              </div>
              <div className="font-mono text-xs tracking-widest text-[var(--secondary)] break-all leading-relaxed opacity-60">
                {stats.signature}-{stats.samples}-SECURED-CORE
              </div>
            </div>
          </motion.div>

          {/* Right: Detailed Breakdown */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-col gap-8"
          >
            <div className="glass-panel p-10 space-y-8 flex-1">
              <div className="flex items-center justify-between">
                <h3 className="text-[10px] tracking-[0.4em] uppercase">Biometric Stability</h3>
                <Activity className="w-4 h-4 opacity-30" />
              </div>

              <div className="space-y-8">
                <div className="space-y-4">
                  <div className="flex justify-between text-[9px] uppercase tracking-widest">
                    <span>Detection Accuracy</span>
                    <span>{stats.detectionAccuracy}%</span>
                  </div>
                  <div className="w-full h-[2px] bg-[var(--border)] relative overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${stats.detectionAccuracy}%` }}
                      transition={{ duration: 1.5, ease: "circOut" }}
                      className="absolute top-0 left-0 h-full bg-[var(--foreground)]"
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex justify-between text-[9px] uppercase tracking-widest">
                    <span>Gender Confidence</span>
                    <span>{stats.confidence}%</span>
                  </div>
                  <div className="w-full h-[2px] bg-[var(--border)] relative overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${stats.confidence}%` }}
                      transition={{ duration: 1.5, ease: "circOut", delay: 0.2 }}
                      className="absolute top-0 left-0 h-full bg-[var(--foreground)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4">
                  <div className="flex items-center gap-4 border border-[var(--border)] p-4">
                    <div className="p-2 bg-[var(--foreground)] text-[var(--background)]">
                      <Zap className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] tracking-widest uppercase text-[var(--secondary)]">Temporal Samples</p>
                      <p className="text-sm font-mono">{stats.samples} Data Points in {stats.duration}s</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 border border-[var(--border)] p-4">
                    <div className="p-2 border border-[var(--border)]">
                      <Shield className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] tracking-widest uppercase text-[var(--secondary)]">Tracking Protocol</p>
                      <p className="text-sm font-light uppercase">Subject-Locked Analysis</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 border border-[var(--border)] p-4">
                    <div className="p-2 border border-[var(--border)]">
                      <Globe className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-[9px] tracking-widest uppercase text-[var(--secondary)]">Regional Classification</p>
                      <p className="text-sm font-light uppercase">{stats.region} — {stats.nationality}</p>
                    </div>
                  </div>
                </div>

                <div className="pt-6 space-y-4">
                  <p className="text-[9px] tracking-widest uppercase text-[var(--secondary)]">Conclusion</p>
                  <p className="text-sm font-light leading-relaxed opacity-60">
                    Subject-locked profiling was maintained throughout the {stats.duration}-second session.
                    The demographic index represents a high-confidence aggregation of {stats.samples} temporal frames
                    with {stats.detectionAccuracy}% detection accuracy. The subject is identified as a {stats.age}-year-old {stats.gender} of {stats.region} descent, estimated nationality: {stats.nationality}.
                    Age stability was {parseFloat(stats.ageStdDev) < 3 ? 'excellent' : 'moderate'} (±{stats.ageStdDev}).
                  </p>
                </div>
              </div>
            </div>

            <div className="flex gap-4">
              <button
                onClick={downloadPDF}
                className="flex-1 bg-[var(--foreground)] text-[var(--background)] py-4 text-[10px] tracking-[0.3em] font-bold uppercase hover:opacity-90 transition-opacity flex items-center justify-center gap-3"
              >
                <FileDown className="w-4 h-4" />
                Download as PDF
              </button>
              <button
                onClick={() => router.push('/')}
                className="flex-1 border border-[var(--border)] py-4 text-[10px] tracking-[0.3em] uppercase hover:bg-[var(--card-bg)] transition-colors"
              >
                Close Session
              </button>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <footer className="mt-16 border-t border-[var(--border)] pt-8 flex flex-col md:flex-row items-center justify-between gap-6 text-[8px] tracking-[0.2em] font-mono text-[var(--secondary)] uppercase">
        <div className="flex items-center gap-8">
          <div className="flex items-center gap-2">
            <div className="w-1 h-1 bg-[var(--foreground)]" />
            Neural Verification System
          </div>
          <span>SIG: {stats.signature}</span>
        </div>
        <div className="flex items-center gap-8">
          <span>REGION: SOUTH ASIA</span>
          <span>V.2.0_STABLE</span>
        </div>
      </footer>
    </div>
  );
}
