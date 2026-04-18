import React, { useState, useEffect, useMemo } from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  LineChart, Line, AreaChart, Area 
} from 'recharts';
import { 
  Activity, Shield, Zap, Map as MapIcon, Users, Settings, 
  TrendingDown, TrendingUp, Plus, Info, RefreshCw, LogIn, ChevronRight
} from 'lucide-react';
import { auth, db, signInWithGoogle } from './lib/firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { collection, query, where, orderBy, onSnapshot, limit, addDoc } from 'firebase/firestore';
import { Cadet, PerformanceLog, AIInsights, TrainingPlan } from './types';
import { generateFitnessInsights, generateTrainingPlan } from './services/aiService';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utilities ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Components ---

const Header = ({ cadet }: { cadet: Cadet | null }) => (
  <header className="h-[60px] bg-tactical-surface border-b-2 border-tactical-border flex items-center px-6 justify-between">
    <div className="font-mono text-sm tracking-[2px] text-accent-green">
      OP-ORD // 719-ALPHA-9
    </div>
    {cadet && (
      <div className="text-right">
        <div className="text-[10px] text-text-secondary uppercase tracking-wider">
          {cadet.rank || 'Cadet First Class'}
        </div>
        <div className="text-sm font-bold text-text-primary uppercase">
          {cadet.name}
        </div>
      </div>
    )}
  </header>
);

const MetricBox = ({ label, value, trend, type = 'default' }: { label: string, value: string | number, trend?: string, type?: 'default' | 'alert' }) => (
  <div className={cn("metric-box", type === 'alert' && "border-accent-orange")}>
    <div className={cn("metric-label", type === 'alert' && "text-accent-orange")}>{label}</div>
    <div className="metric-value">{value}</div>
    {trend && (
      <div className={cn(
        "absolute top-3 right-3 text-[10px]",
        trend.includes('▲') || trend.includes('+') ? 'text-accent-green' : 'text-accent-orange'
      )}>
        {trend}
      </div>
    )}
  </div>
);

const AICard = ({ title, status, message, highlight = false }: { title?: string, status?: string, message: string, highlight?: boolean }) => (
  <div className={cn("ai-card", highlight && "border-accent-orange bg-accent-orange/5")}>
    {status && (
      <div className="flex items-center gap-2 mb-2">
        <div className="w-2 h-2 rounded-full bg-accent-green shadow-[0_0_8px_var(--accent-green)]" />
        <span className="text-xs font-bold uppercase tracking-wider">{status}</span>
      </div>
    )}
    {title && <div className="metric-label mb-1">{title}</div>}
    <p className="text-sm leading-relaxed text-[#BBB]">{message}</p>
  </div>
);

export const TrainingItem = ({ time, title, sub }: { time: string, title: string, sub: string, key?: any }) => (
  <div className="flex gap-4 p-3 border-b border-tactical-border">
    <div className="font-mono text-xs text-accent-orange w-12">{time}</div>
    <div>
      <div className="text-sm font-bold">{title}</div>
      <div className="text-[11px] text-text-secondary">{sub}</div>
    </div>
  </div>
);

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [cadet, setCadet] = useState<Cadet | null>(null);
  const [logs, setLogs] = useState<PerformanceLog[]>([]);
  const [insights, setInsights] = useState<AIInsights | null>(null);
  const [plan, setPlan] = useState<TrainingPlan | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [showLogForm, setShowLogForm] = useState(false);
  const [formData, setFormData] = useState({
    pushUps: 0,
    sitUps: 0,
    benchMax: 0,
    runDistance: 2400,
    runDuration: 552,
    fatigue: 3
  });

  const handleAddLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    try {
      await addDoc(collection(db, 'performance_logs'), {
        cadetUid: user.uid,
        date: new Date().toISOString().split('T')[0],
        pushUps: Number(formData.pushUps),
        sitUps: Number(formData.sitUps),
        benchPressMax: Number(formData.benchMax),
        runDistance: Number(formData.runDistance),
        runDuration: Number(formData.runDuration),
        fatigueLevel: Number(formData.fatigue)
      });
      setShowLogForm(false);
      triggerAIUpdate();
    } catch (err) {
      console.error('Error adding log:', err);
    }
  };
  useEffect(() => {
    return onAuthStateChanged(auth, (u) => {
      setUser(u);
      if (!u) {
        setLoading(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!user) return;
    
    // Mock or fetch cadet profile
    setCadet({
      uid: user.uid,
      name: user.displayName || 'MILLER, JONATHAN S.',
      rank: 'CDT 1ST CLASS',
      gender: 'male',
      age: 21,
      unit: '719-ALPHA',
      joinedAt: new Date().toISOString()
    });

    const q = query(
      collection(db, 'performance_logs'),
      where('cadetUid', '==', user.uid),
      orderBy('date', 'asc'),
      limit(20)
    );

    return onSnapshot(q, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as PerformanceLog[];
      setLogs(data);
      setLoading(false);
    }, (error) => {
      console.error('Logs sync error:', error);
      setLoading(false);
    });
  }, [user]);

  // AI Generation Trigger
  const triggerAIUpdate = async () => {
    if (!cadet || logs.length === 0) return;
    try {
      const newsInsights = await generateFitnessInsights(cadet, logs);
      setInsights(newsInsights);
      const newPlan = await generateTrainingPlan(cadet, logs);
      setPlan(newPlan);
    } catch (e) {
      console.error('AI Update Failed:', e);
    }
  };

  // Initial AI trigger
  useEffect(() => {
    if (cadet && logs.length > 0 && !insights) {
      triggerAIUpdate();
    }
  }, [cadet, logs]);

  if (loading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-tactical-bg"> 
        <div className="flex flex-col items-center gap-4">
          <RefreshCw className="animate-spin text-accent-green w-8 h-8" />
          <div className="font-mono text-xs tracking-widest text-accent-green">LOADING SYSTEM...</div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-tactical-bg">
        <div className="w-full max-w-sm tactical-panel border border-tactical-border">
          <div className="panel-header border-accent-orange">
            <h2 className="panel-title text-accent-orange">System Access</h2>
          </div>
          <AICard message="Authentication required for tactical performance telemetry. Secured via RSA-4096." />
          <button 
            onClick={signInWithGoogle}
            className="flex items-center justify-center gap-2 bg-accent-green text-tactical-bg p-4 rounded-sm font-bold uppercase transition hover:bg-white"
          >
            <Shield className="w-5 h-5" />
            Initialize Google Auth
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      <Header cadet={cadet} />

      <main className="flex-1 grid grid-cols-[320px_1fr_300px] gap-0.5 bg-tactical-border overflow-hidden">
        {/* PANEL 1: AI Tactical Intel */}
        <section className="bg-tactical-bg p-5 flex flex-col gap-6 overflow-y-auto">
          <div className="panel-header">
            <h2 className="panel-title">AI Tactical Intel</h2>
          </div>
          
          <AICard 
            status={insights?.status || "OPTIMIZED STATE"}
            message={insights?.message || "VO2 Max trend suggests peak aerobic capacity reached. Suggest shifting focus to Anaerobic Threshold for upcoming training."} 
          />

          <AICard 
            highlight
            title="Recovery Advisory"
            message={insights?.recoveryAdvise || "Detected 12% increase in muscle fatigue. Reduce volume by 1 set. Increase rest duration."} 
          />

          <div className="panel-header mt-4">
            <h2 className="panel-title">Readiness</h2>
          </div>
          <div className="metric-box">
            <div className="metric-label">Combat Effectiveness Score</div>
            <div className="metric-value">{insights?.readinessScore || 84}%</div>
            <div className="h-1.5 bg-[#333] rounded-full mt-3 overflow-hidden">
              <div 
                className="h-full bg-accent-green transition-all duration-1000" 
                style={{ width: `${insights?.readinessScore || 84}%` }} 
              />
            </div>
          </div>

          <button 
            onClick={triggerAIUpdate}
            className="mt-auto flex items-center justify-center gap-2 border border-accent-green/20 text-accent-green p-2 text-[10px] uppercase font-bold tracking-widest hover:bg-accent-green/10"
          >
            <RefreshCw className="w-3 h-3" />
            Synchronize AI Engine
          </button>
        </section>

        {/* PANEL 2: Performance Telemetry (Charts) */}
        <section className="bg-tactical-bg p-5 flex flex-col gap-6 overflow-y-auto">
          <div className="panel-header">
            <h2 className="panel-title">Performance Telemetry</h2>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <MetricBox label="Avg Run Time" value="09:12" trend="-00:15 ▼" />
            <MetricBox label="Push-Ups (2m)" value="78" trend="+4 ▲" />
            <MetricBox label="Bench Max" value="105 kg" trend="+2.5 ▲" />
            <MetricBox label="Sit-Ups (2m)" value="82" trend="=" />
          </div>

          <div className="panel-header mt-4">
            <h2 className="panel-title">Progressive Overload Tracking</h2>
          </div>
          
          <div className="h-[240px] border border-tactical-border bg-tactical-surface p-4">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={logs.length ? logs : [
                { date: '04/01', pushUps: 65 },
                { date: '04/02', pushUps: 68 },
                { date: '04/03', pushUps: 70 },
                { date: '04/04', pushUps: 69 },
                { date: '04/05', pushUps: 72 },
                { date: '04/06', pushUps: 75 },
                { date: '04/07', pushUps: 78 },
              ]}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a2e33" vertical={false} />
                <XAxis 
                  dataKey="date" 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#909499', fontSize: 10 }}
                />
                <YAxis 
                  axisLine={false} 
                  tickLine={false} 
                  tick={{ fill: '#909499', fontSize: 10 }}
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1A1C1E', border: '1px solid #313539', fontSize: '10px' }}
                  cursor={{ fill: 'rgba(151,192,92,0.1)' }}
                />
                <Bar 
                  dataKey="pushUps" 
                  fill="#97C05C" 
                  fillOpacity={0.6} 
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="flex justify-between items-center mt-auto">
             <div className="text-[10px] text-text-secondary uppercase">Last sync: {new Date().toLocaleTimeString()}</div>
             <button 
              onClick={() => setShowLogForm(true)}
              className="flex items-center gap-2 bg-accent-green/10 border border-accent-green/20 text-accent-green px-4 py-2 text-xs font-bold rounded-sm uppercase transition hover:bg-accent-green/20"
             >
               <Plus className="w-3 h-3" /> Add Performance Log
             </button>
          </div>
        </section>

        {/* PANEL 3: Adaptive Training Plan */}
        <section className="bg-tactical-bg p-5 flex flex-col gap-1 overflow-y-auto">
          <div className="panel-header">
            <h2 className="panel-title">Adaptive Training Plan</h2>
          </div>
          <div className="text-[10px] text-accent-green font-bold mb-4 tracking-tighter">
            SESSION: 04-B // STRENGTH & STAMINA
          </div>

          <div className="flex flex-col">
            {(plan?.sessions || [
              { time: '05:30', title: 'Warm-up', sub: '15m Dynamic Stretching' },
              { time: '05:45', title: 'Strength Block A', sub: 'Back Squat: 3x5 @ 140kg' },
              { time: '06:20', title: 'Conditioning', sub: '800m Repeats (x4) - Target: 2:55' },
              { time: '06:50', title: 'Cooldown', sub: 'Foam Roll & Hydration' }
            ]).map((s, idx) => (
              <TrainingItem key={idx} time={s.time} title={s.title} sub={(s as any).sub || s.description} />
            ))}
          </div>

          <div className="mt-8 p-4 bg-accent-green/5 border border-accent-green/20">
             <div className="metric-label">AI Logic</div>
             <p className="text-[11px] text-[#BBB] leading-relaxed italic">
               {plan?.explanation || "Overload protocol initiated. Focus on concentric speed during Squat phase to build explosive power for upcoming PT test."}
             </p>
          </div>

          <div className="mt-auto ai-card bg-accent-green/5">
            <div className="metric-label">Next Benchmark</div>
            <div className="text-sm font-bold">ACFT Simulator</div>
            <div className="text-[10px] text-text-secondary mt-1">Scheduled: In 72 Hours</div>
          </div>
        </section>
      </main>

      {/* MODALS & OVERLAYS */}
      {showLogForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md bg-tactical-surface border border-tactical-border p-6 shadow-2xl">
            <div className="panel-header mb-6">
              <h2 className="panel-title">Telemetry Upload</h2>
            </div>
            <form onSubmit={handleAddLog} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="metric-label">Push-Ups</label>
                  <input type="number" value={formData.pushUps} onChange={e => setFormData({...formData, pushUps: Number(e.target.value)})} className="w-full bg-tactical-bg border border-tactical-border p-2 text-accent-green focus:outline-accent-green font-mono" />
                </div>
                <div>
                  <label className="metric-label">Sit-Ups</label>
                  <input type="number" value={formData.sitUps} onChange={e => setFormData({...formData, sitUps: Number(e.target.value)})} className="w-full bg-tactical-bg border border-tactical-border p-2 text-accent-green focus:outline-accent-green font-mono" />
                </div>
                <div>
                  <label className="metric-label">Bench Max (kg)</label>
                  <input type="number" value={formData.benchMax} onChange={e => setFormData({...formData, benchMax: Number(e.target.value)})} className="w-full bg-tactical-bg border border-tactical-border p-2 text-accent-green focus:outline-accent-green font-mono" />
                </div>
                <div>
                  <label className="metric-label">Fatigue (1-10)</label>
                  <input type="range" min="1" max="10" value={formData.fatigue} onChange={e => setFormData({...formData, fatigue: Number(e.target.value)})} className="w-full accent-accent-green" />
                </div>
              </div>
              <div className="flex gap-2 pt-4">
                <button type="submit" className="flex-1 bg-accent-green text-tactical-bg font-bold p-3 uppercase hover:opacity-90">Confirm Upload</button>
                <button type="button" onClick={() => setShowLogForm(false)} className="px-6 border border-tactical-border font-bold uppercase text-[10px]">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {activeTab === 'map tracker' && (
        <div className="fixed inset-0 z-40 bg-tactical-bg top-[60px] mb-[50px] p-6 flex flex-col gap-6">
           <div className="panel-header">
            <h2 className="panel-title text-accent-green">Real-Time Tactical Nav</h2>
          </div>
          <div className="flex-1 border border-tactical-border relative bg-[#1c1e21] overflow-hidden group">
             {/* SIMULATED MAP */}
             <div className="absolute inset-0 opacity-20 pointer-events-none" style={{ backgroundImage: 'radial-gradient(#313539 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
             <div className="absolute top-1/2 left-1/2 w-32 h-32 border-2 border-accent-green/30 rounded-full animate-ping -translate-x-16 -translate-y-16" />
             <div className="absolute top-1/2 left-1/2 w-2 h-2 bg-accent-green rounded-full shadow-[0_0_15px_var(--accent-green)] -translate-x-1 -translate-y-1" />
             
             <div className="absolute top-4 left-4 p-4 ai-card flex flex-col gap-2">
                <div className="metric-label">Signal Intensity</div>
                <div className="flex gap-1 h-3">
                   {[1,2,3,4,5].map(i => <div key={i} className="w-1 bg-accent-green h-full" />)}
                </div>
                <div className="text-[10px] mono text-accent-green">ENCRYPTED SAT-LINK ACTIVE</div>
             </div>

             <div className="absolute bottom-4 right-4 p-4 bg-tactical-bg/80 border border-tactical-border backdrop-blur-md">
                <div className="flex gap-8">
                   <div>
                      <div className="metric-label">Distance</div>
                      <div className="text-xl mono text-accent-green">4.82km</div>
                   </div>
                   <div>
                      <div className="metric-label">Est. Calories</div>
                      <div className="text-xl mono text-accent-orange">342 kcal</div>
                   </div>
                   <div>
                      <button className="bg-accent-orange text-tactical-bg font-bold px-6 py-2 uppercase text-xs mt-2">Initialize Log</button>
                   </div>
                </div>
             </div>
          </div>
        </div>
      )}

      {activeTab === 'leaderboard' && (
        <div className="fixed inset-0 z-40 bg-tactical-bg top-[60px] mb-[50px] p-6 flex flex-col gap-6 overflow-y-auto">
           <div className="panel-header">
            <h2 className="panel-title">Unit Leaderboard // ALPHA-9</h2>
          </div>
          <div className="border border-tactical-border">
             <div className="grid grid-cols-[80px_1fr_120px] bg-tactical-surface p-3 font-mono text-[10px] text-text-secondary border-b border-tactical-border">
                <div>RANK</div>
                <div>IDENTIFIER</div>
                <div>EFF. SCORE</div>
             </div>
             {[
               { pos: '01', name: 'ANDERSON, T.', score: 96 },
               { pos: '02', name: 'MILLER, J. (YOU)', score: 84 },
               { pos: '03', name: 'CHAUDHARY, R.', score: 81 },
               { pos: '04', name: 'SMITH, L.', score: 78 },
               { pos: '05', name: 'GARCIA, M.', score: 72 },
             ].map((u, i) => (
                <div key={i} className={cn("grid grid-cols-[80px_1fr_120px] p-4 border-b border-tactical-border last:border-0", u.pos === '02' && 'bg-accent-green/5')}>
                   <div className="mono text-accent-orange">{u.pos}</div>
                   <div className="font-bold text-sm uppercase">{u.name}</div>
                   <div className="mono text-accent-green">{u.score}%</div>
                </div>
             ))}
          </div>
        </div>
      )}

      <footer className="h-[50px] bg-tactical-surface border-t border-tactical-border flex items-center px-6 gap-8 text-[11px] text-text-secondary font-bold uppercase tracking-widest">
        {['Dashboard', 'Training', 'Map Tracker', 'Leaderboard', 'Unit Stats'].map((tab) => (
          <div 
            key={tab}
            onClick={() => setActiveTab(tab.toLowerCase())}
            className={cn(
              "cursor-pointer px-3 py-1 border border-transparent transition-all",
              activeTab === tab.toLowerCase() ? "text-accent-green border-accent-green" : "hover:text-text-primary"
            )}
          >
            {tab}
          </div>
        ))}
        <div className="ml-auto text-accent-orange font-mono">
          SYSTEM SECURE // ENCRYPTION AES-256
        </div>
      </footer>
    </div>
  );
}
