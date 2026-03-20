import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Activity, 
  Navigation, 
  Zap, 
  Wind, 
  Signal, 
  Wifi,
  Thermometer, 
  Battery, 
  Cpu, 
  AlertCircle,
  Play,
  Square,
  RefreshCw,
  Rocket,
  Usb,
  MapPin,
  Clock,
  Send,
  Lock,
  Unlock,
  Terminal,
  ShieldCheck,
  Database,
  Globe,
  Layers,
  Maximize2,
  X
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { motion, AnimatePresence } from 'motion/react';
import { MapContainer, TileLayer, Marker, useMap, Polyline, LayersControl } from 'react-leaflet';
import L from 'leaflet';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

const { BaseLayer } = LayersControl;

/**
 * Utility for Tailwind class merging
 */
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Leaflet Setup ---
// Fix for Leaflet marker icons in React/Vite
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// --- Types ---

interface TelemetryData {
  state: string;
  temp: number;
  hum: number;
  press: number;
  altitude: number; // converted to meters
  battery: number;
  pitch: number;
  roll: number;
  yaw: number;
  ax: number;
  ay: number;
  az: number;
  gx: number;
  gy: number;
  gz: number;
  lat: number;
  lon: number;
  gpsFix: boolean;
  sats: number;
  hdop: number;
  velocity: number; // speed_kmph
  timestamp: string;
  rssi: number;
  time: number; // Relative time for charts (seconds since start)
}

// --- Components ---

const StatCard = React.memo(({ 
  label, 
  value, 
  unit, 
  icon: Icon, 
  color = "emerald",
  trend
}: { 
  label: string; 
  value: string | number; 
  unit?: string; 
  icon: any; 
  color?: "emerald" | "amber" | "rose" | "blue" | "indigo" | "zinc";
  trend?: { value: number; positive: boolean };
}) => {
  const colors = {
    emerald: "text-emerald-400 border-emerald-500/20 bg-emerald-500/5",
    amber: "text-amber-400 border-amber-500/20 bg-amber-500/5",
    rose: "text-rose-400 border-rose-500/20 bg-rose-500/5",
    blue: "text-blue-400 border-blue-500/20 bg-blue-500/5",
    indigo: "text-indigo-400 border-indigo-500/20 bg-indigo-500/5",
    zinc: "text-zinc-400 border-zinc-500/20 bg-zinc-500/5",
  };

  return (
    <div className={cn(
      "p-4 rounded-xl border backdrop-blur-sm transition-all duration-300 hover:border-emerald-500/40 group overflow-hidden",
      colors[color as keyof typeof colors]
    )}>
      <div className="flex justify-between items-start mb-2">
        <span className="text-[10px] uppercase tracking-widest font-mono opacity-60 group-hover:opacity-100 transition-opacity truncate">{label}</span>
        <Icon size={14} className="opacity-60 group-hover:opacity-100 transition-opacity shrink-0" />
      </div>
      <div className="flex items-baseline gap-1 min-w-0">
        <span className="text-2xl font-mono font-bold tracking-tighter whitespace-nowrap">{value}</span>
        {unit && <span className="text-[10px] font-mono opacity-60 shrink-0">{unit}</span>}
      </div>
      {trend && (
        <div className={cn(
          "mt-2 text-[8px] font-mono flex items-center gap-1 whitespace-nowrap",
          trend.positive ? "text-emerald-400" : "text-rose-400"
        )}>
          {trend.positive ? "↑" : "↓"} {trend.value}%
        </div>
      )}
    </div>
  );
});

const AttitudeIndicator = React.memo(({ pitch, roll, yaw }: { pitch: number; roll: number; yaw: number }) => {
  return (
    <div className="relative w-full aspect-square bg-zinc-950 rounded-full border-4 border-zinc-800 overflow-hidden flex items-center justify-center shadow-inner">
      {/* Sky/Ground */}
      <div 
        className="absolute inset-0 transition-transform duration-100 ease-linear"
        style={{ transform: `rotate(${roll}deg)` }}
      >
        <div className="h-1/2 w-full bg-blue-500/20" />
        <div className="h-1/2 w-full bg-amber-900/20" />
      </div>

      {/* Pitch Lines */}
      <div 
        className="absolute inset-0 flex flex-col items-center justify-center gap-6 transition-transform duration-100 ease-linear"
        style={{ transform: `translateY(${pitch * 2}px) rotate(${roll}deg)` }}
      >
        {[-60, -40, -20, 0, 20, 40, 60].map((val) => (
          <div key={val} className="flex items-center gap-3">
            <div className={cn("h-px bg-zinc-600", val === 0 ? "w-24 bg-emerald-500/50" : "w-12")} />
            <span className="text-[8px] font-mono text-zinc-500 w-4 text-center">{val}</span>
            <div className={cn("h-px bg-zinc-600", val === 0 ? "w-24 bg-emerald-500/50" : "w-12")} />
          </div>
        ))}
      </div>
      
      {/* Fixed Horizon Reference */}
      <div className="absolute w-full px-4 flex items-center justify-between z-10 pointer-events-none">
        <div className="w-12 h-0.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
        <div className="w-12 h-0.5 bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]" />
      </div>
      <div className="absolute w-1 h-1 bg-emerald-500 rounded-full z-10" />
      
      {/* Rocket Icon (Center) */}
      <div className="relative z-20 text-emerald-400 drop-shadow-[0_0_10px_rgba(52,211,153,0.5)]">
        <Rocket size={24} className="rotate-[-45deg]" />
      </div>

      {/* Heading Overlay */}
      <div className="absolute top-4 left-1/2 -translate-x-1/2 bg-black/60 px-2 py-0.5 rounded border border-zinc-800 backdrop-blur-sm z-30">
        <span className="text-[10px] font-mono font-bold text-emerald-400 tracking-widest">{Math.round(yaw).toString().padStart(3, '0')}°</span>
      </div>
    </div>
  );
});

const LocalMap = React.memo(({ lat, lon, history }: { lat: number; lon: number; history: TelemetryData[] }) => {
  const RecenterMap = ({ lat, lon }: { lat: number; lon: number }) => {
    const map = useMap();
    const firstRender = useRef(true);

    useEffect(() => {
      if (firstRender.current) {
        map.setView([lat, lon], 15);
        firstRender.current = false;
      } else {
        map.panTo([lat, lon]);
      }
    }, [lat, lon, map]);
    return null;
  };

  const trackPositions = history
    .filter(h => h.lat !== 0 && h.lon !== 0)
    .map(h => [h.lat, h.lon] as [number, number]);

  return (
    <div className="h-full w-full min-h-[200px] rounded-xl border border-zinc-800/50 overflow-hidden shadow-inner relative group z-0">
      <MapContainer 
        center={[lat, lon]} 
        zoom={15} 
        scrollWheelZoom={true}
        style={{ width: '100%', height: '100%' }}
        zoomControl={true}
      >
        <LayersControl position="topright">
          <BaseLayer checked name="Satellite">
            <TileLayer
              attribution='&copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EBP, and the GIS User Community'
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            />
          </BaseLayer>
          <BaseLayer name="Streets">
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
          </BaseLayer>
        </LayersControl>
        
        {trackPositions.length > 1 && (
          <Polyline 
            positions={trackPositions} 
            pathOptions={{ 
              color: '#10b981', 
              weight: 3, 
              opacity: 0.7,
              dashArray: '5, 10'
            }} 
          />
        )}
        
        <Marker position={[lat, lon]} />
        <RecenterMap lat={lat} lon={lon} />
      </MapContainer>
      <div className="absolute bottom-4 left-4 bg-black/60 px-3 py-1.5 rounded-lg border border-zinc-800 backdrop-blur-md z-[1000] flex items-center gap-2">
        <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        <span className="text-[10px] font-mono text-emerald-400 uppercase tracking-widest font-bold">Satellite Tracking Active</span>
      </div>
    </div>
  );
});

const TelemetryChart = React.memo(({ 
  data, 
  dataKey, 
  color, 
  label, 
  unit,
  height = 120 
}: { 
  data: any[]; 
  dataKey: string | string[]; 
  color: string | string[]; 
  label: string; 
  unit?: string;
  height?: number;
}) => {
  const keys = Array.isArray(dataKey) ? dataKey : [dataKey];
  const colors = Array.isArray(color) ? color : [color];

  return (
    <div className="space-y-2">
      <div className="flex justify-between items-center">
        <span className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest">{label}</span>
        {unit && <span className="text-[8px] font-mono text-zinc-600 uppercase">{unit}</span>}
      </div>
      <div style={{ height }} className="w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data.slice(-50)}>
            <defs>
              {keys.map((key, i) => (
                <linearGradient key={key} id={`grad-${key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={colors[i]} stopOpacity={0.3}/>
                  <stop offset="95%" stopColor={colors[i]} stopOpacity={0}/>
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#18181b" vertical={false} />
            <XAxis 
              dataKey="time" 
              hide 
            />
            <YAxis 
              hide 
              domain={['auto', 'auto']}
            />
            <Tooltip 
              contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '8px', fontSize: '10px', fontFamily: 'monospace' }}
              itemStyle={{ padding: '0px' }}
              labelStyle={{ color: '#71717a', marginBottom: '4px' }}
            />
            {keys.map((key, i) => (
              <Area 
                key={key}
                type="monotone" 
                dataKey={key} 
                stroke={colors[i]} 
                fillOpacity={1} 
                fill={`url(#grad-${key})`} 
                strokeWidth={2}
                isAnimationActive={false}
              />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});

const ExpandableSection = ({ 
  title, 
  icon: Icon, 
  children, 
  isExpanded, 
  onToggle,
  className,
  iconColor = "text-emerald-400"
}: { 
  title: string; 
  icon: any; 
  children: React.ReactNode; 
  isExpanded: boolean; 
  onToggle: () => void;
  className?: string;
  iconColor?: string;
}) => {
  return (
    <>
      <section 
        onClick={(e) => {
          e.stopPropagation();
          onToggle();
        }}
        className={cn(
          "bg-zinc-900/20 p-4 rounded-2xl border border-zinc-800/50 cursor-pointer transition-all hover:border-emerald-500/30 group relative overflow-hidden flex flex-col",
          className
        )}
      >
        <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity z-10">
          <Maximize2 size={12} className="text-zinc-500" />
        </div>
        <h2 className="text-xs font-mono text-zinc-500 uppercase tracking-widest mb-4 flex items-center gap-2 shrink-0 min-w-0">
          <Icon size={12} className={cn(iconColor, "shrink-0")} /> 
          <span className="truncate">{title}</span>
        </h2>
        <div className="flex-1 min-h-0 min-w-0">
          {children}
        </div>
      </section>

      <AnimatePresence>
        {isExpanded && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-12">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={onToggle}
              className="absolute inset-0 bg-black/90 backdrop-blur-xl"
            />
            <motion.div 
              layoutId={`section-${title}`}
              className="relative w-full max-w-6xl h-full max-h-[85vh] bg-zinc-950 border border-zinc-800 rounded-3xl p-6 md:p-10 shadow-2xl flex flex-col overflow-hidden"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
            >
              <button 
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                className="absolute top-6 right-6 p-3 rounded-full bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white transition-colors z-50"
              >
                <X size={24} />
              </button>
              <h2 className="text-sm md:text-lg font-mono text-zinc-400 uppercase tracking-[0.3em] mb-8 flex items-center gap-3 shrink-0 min-w-0">
                <Icon size={24} className={cn(iconColor, "shrink-0")} /> 
                <span className="truncate">{title}</span>
                <span className="text-[10px] text-zinc-600 tracking-normal normal-case font-normal ml-auto mr-12 hidden md:inline shrink-0">Expanded View Mode</span>
              </h2>
              <div className="flex-1 min-h-0 overflow-y-auto custom-scrollbar pr-2">
                {children}
              </div>
              
              <div className="mt-8 pt-6 border-t border-zinc-800/50 flex justify-between items-center shrink-0">
                <div className="flex gap-4">
                  <div className="flex flex-col">
                    <span className="text-[8px] font-mono text-zinc-600 uppercase">System Status</span>
                    <span className="text-[10px] font-mono text-emerald-500 uppercase font-bold">Nominal</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-[8px] font-mono text-zinc-600 uppercase">Data Stream</span>
                    <span className="text-[10px] font-mono text-blue-500 uppercase font-bold">Encrypted</span>
                  </div>
                </div>
                <p className="text-[8px] font-mono text-zinc-700 uppercase">Cosmic Tower Ground Control Station v3.0.0</p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default function App() {
  const [activeTab, setActiveTab] = useState<'dashboard' | 'analytics'>('dashboard');
  const [port, setPort] = useState<any>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [history, setHistory] = useState<TelemetryData[]>([]);
  const [current, setCurrent] = useState<TelemetryData | null>(null);
  const [rawLogs, setRawLogs] = useState<string[]>([]);
  const [pps, setPps] = useState(0);
  const [startTime, setStartTime] = useState<number | null>(null);
  const [customCmd, setCustomCmd] = useState("");
  const [expandedSection, setExpandedSection] = useState<string | null>(null);
  
  const readerRef = useRef<ReadableStreamDefaultReader | null>(null);
  const writerRef = useRef<WritableStreamDefaultWriter | null>(null);
  const isReadingRef = useRef<boolean>(false);
  const telemetryBufferRef = useRef<TelemetryData[]>([]);
  const logBufferRef = useRef<string[]>([]);
  const packetCountRef = useRef(0);
  const logEndRef = useRef<HTMLDivElement>(null);
  const logContainerRef = useRef<HTMLDivElement>(null);

  // --- Performance Optimization: Buffered Updates ---
  useEffect(() => {
    const interval = setInterval(() => {
      const hasTelemetry = telemetryBufferRef.current.length > 0;
      const hasLogs = logBufferRef.current.length > 0;

      // Update PPS
      setPps(packetCountRef.current * 10);
      packetCountRef.current = 0;

      if (hasTelemetry || hasLogs) {
        if (hasTelemetry) {
          const latest = telemetryBufferRef.current[telemetryBufferRef.current.length - 1];
          const newBatch = telemetryBufferRef.current;
          telemetryBufferRef.current = [];
          setCurrent(latest);
          setHistory(prev => [...prev, ...newBatch].slice(-1000));
        }

        if (hasLogs) {
          const newLogs = logBufferRef.current;
          logBufferRef.current = [];
          setRawLogs(prev => [...prev, ...newLogs].slice(-30));
        }
      }
    }, 100); // Update UI 10 times per second

    return () => clearInterval(interval);
  }, []);

  // Auto-scroll logs
  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [rawLogs]);

  // --- Utilities ---
  const safeFloat = (val: string, fallback = 0) => {
    if (!val) return fallback;
    const cleaned = val.trim().replace(',', '.');
    const parsed = parseFloat(cleaned);
    return isNaN(parsed) ? fallback : parsed;
  };

  const safeInt = (val: string, fallback = 0) => {
    if (!val) return fallback;
    const cleaned = val.trim();
    const parsed = parseInt(cleaned, 10);
    return isNaN(parsed) ? fallback : parsed;
  };

  // --- Web Serial Integration ---

  const connectSerial = async () => {
    try {
      const selectedPort = await (navigator as any).serial.requestPort();
      await selectedPort.open({ baudRate: 115200 });
      
      setPort(selectedPort);
      setIsConnected(true);
      setStartTime(Date.now());

      const reader = selectedPort.readable.getReader();
      readerRef.current = reader;

      const writer = selectedPort.writable.getWriter();
      writerRef.current = writer;

      // Read loop
      const decoder = new TextDecoder();
      let buffer = "";
      isReadingRef.current = true;
      try {
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            parseTelemetryLine(line.trim());
          }
        }
      } catch (err) {
        if ((err as any).name !== 'AbortError') {
          console.error("Read error:", err);
        }
      } finally {
        isReadingRef.current = false;
        reader.releaseLock();
      }
    } catch (err) {
      console.error("Serial Connection Error:", err);
      setIsConnected(false);
    }
  };

  const disconnectSerial = async () => {
    try {
      if (readerRef.current) {
        await readerRef.current.cancel();
        readerRef.current = null;
      }
      
      if (writerRef.current) {
        writerRef.current.releaseLock();
        writerRef.current = null;
      }

      // Wait a bit for the read loop to actually exit and release the lock
      let attempts = 0;
      while (isReadingRef.current && attempts < 10) {
        await new Promise(r => setTimeout(r, 50));
        attempts++;
      }

      if (port) {
        try {
          await port.close();
        } catch (e) {
          console.error("Port close error:", e);
        }
        setPort(null);
      }
    } catch (err) {
      console.error("Disconnect error:", err);
    } finally {
      setIsConnected(false);
    }
  };

  const sendCommand = async (cmd: string) => {
    if (!writerRef.current || !isConnected) return;
    try {
      const encoder = new TextEncoder();
      await writerRef.current.write(encoder.encode(cmd + "\n"));
    } catch (err) {
      console.error("Failed to send command:", err);
    }
  };

  const parseTelemetryLine = (line: string) => {
    if (!line) return;
    
    // Add to raw logs buffer
    const timestamp = new Date().toLocaleTimeString([], { hour12: false });
    logBufferRef.current.push(`${timestamp}|${line}`);

    if (line.startsWith("SENT") || line.startsWith("TXRX_OK") || line.startsWith("ACK") || line.startsWith("STATE,")) return;
    
    const fields = line.split(",");
    if (fields.length < 23) return;

    const now = Date.now();
    const relativeTime = startTime ? (now - startTime) / 1000 : 0;

    const rawLatStr = fields[15] || "0";
    const rawLonStr = fields[16] || "0";
    const rawLat = safeFloat(rawLatStr);
    const rawLon = safeFloat(rawLonStr);
    
    // Advanced Coordinate Processing
    const processCoord = (val: number, str: string) => {
      let num = val;
      const absVal = Math.abs(num);
      
      // 1. Handle NMEA DDMM.MMMM format (e.g., 4042.1234 -> 40.702056)
      // NMEA latitude is typically 4 digits before decimal (DDMM.MMMM)
      // NMEA longitude is typically 5 digits before decimal (DDDMM.MMMM)
      const decimalIdx = str.indexOf('.');
      if (absVal > 100 && decimalIdx > 0 && decimalIdx <= 5) {
        const degrees = Math.floor(absVal / 100);
        const minutes = absVal - (degrees * 100);
        num = (degrees + (minutes / 60)) * (num < 0 ? -1 : 1);
      } 
      // 2. Handle scaling (10^7, 10^6, 10^5)
      else if (absVal > 1000) {
        if (absVal > 10000000) num = num / 10000000;
        else if (absVal > 1000000) num = num / 1000000;
        else if (absVal > 100000) num = num / 100000;
      }
      return num;
    };

    let lat = processCoord(rawLat, rawLatStr);
    let lon = processCoord(rawLon, rawLonStr);

    // 3. Final sanity check: Swapped coordinates
    // If lat is > 90 and lon is < 90, they are almost certainly swapped
    if (Math.abs(lat) > 90 && Math.abs(lon) <= 90) {
      [lat, lon] = [lon, lat];
    }

    const data: TelemetryData = {
      state: fields[0],
      temp: safeFloat(fields[1]),
      hum: safeFloat(fields[2]),
      press: safeFloat(fields[3]),
      altitude: safeFloat(fields[4]) / 100,
      battery: safeFloat(fields[5]),
      pitch: safeFloat(fields[6]),
      roll: safeFloat(fields[7]),
      yaw: safeFloat(fields[8]),
      ax: safeFloat(fields[9]),
      ay: safeFloat(fields[10]),
      az: safeFloat(fields[11]),
      gx: safeFloat(fields[12]),
      gy: safeFloat(fields[13]),
      gz: safeFloat(fields[14]),
      lat: lat,
      lon: lon,
      gpsFix: fields[17] === "1",
      sats: safeInt(fields[18]),
      hdop: safeFloat(fields[19]),
      velocity: safeFloat(fields[20]),
      timestamp: fields[21],
      rssi: safeInt(fields[22]),
      time: Number(relativeTime.toFixed(1))
    };

    telemetryBufferRef.current.push(data);
    packetCountRef.current++;
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-100 font-sans selection:bg-emerald-500/30">
      {/* Header */}
      <header className="border-b border-zinc-800/50 bg-zinc-900/20 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-emerald-500 rounded flex items-center justify-center shadow-[0_0_15px_rgba(16,185,129,0.4)]">
              <Rocket size={16} className="text-black" />
            </div>
            <div>
              <h1 className="text-sm font-mono font-bold tracking-widest uppercase">Cosmic Tower</h1>
              <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-tighter">Ground Control Station v3.0.0 (Actual)</p>
            </div>
          </div>

          <div className="flex items-center gap-6">
            {/* Tab Switcher */}
            <div className="flex bg-zinc-800/50 p-1 rounded-lg border border-zinc-700/50">
              <button
                onClick={() => setActiveTab('dashboard')}
                className={cn(
                  "px-4 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-all",
                  activeTab === 'dashboard' ? "bg-emerald-500 text-black font-bold" : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                Dashboard
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                className={cn(
                  "px-4 py-1.5 rounded-md text-xs font-mono uppercase tracking-wider transition-all",
                  activeTab === 'analytics' ? "bg-emerald-500 text-black font-bold" : "text-zinc-400 hover:text-zinc-200"
                )}
              >
                Analytics
              </button>
            </div>

            <div className="hidden md:flex items-center gap-4 px-4 py-1.5 bg-zinc-800/30 rounded-full border border-zinc-700/50">
              <div className="flex items-center gap-2">
                <div className={cn("w-2.5 h-2.5 rounded-full animate-pulse", isConnected ? "bg-emerald-500" : "bg-rose-500")} />
                <span className="text-xs font-mono uppercase tracking-wider">{isConnected ? "Link Established" : "Disconnected"}</span>
              </div>
              <div className="w-px h-3 bg-zinc-700" />
              <div className="flex items-center gap-2">
                <Wifi size={12} className={isConnected ? "text-emerald-400" : "text-zinc-500"} />
                <span className="text-xs font-mono text-zinc-400">{pps} Hz</span>
              </div>
              <div className="w-px h-3 bg-zinc-700" />
              <div className="flex items-center gap-2">
                <Signal size={12} className={isConnected ? "text-blue-400" : "text-zinc-500"} />
                <span className="text-xs font-mono text-zinc-400">{current?.rssi || 0} dBm</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {!isConnected ? (
                <button 
                  onClick={connectSerial}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-500 text-black font-bold font-mono text-[10px] uppercase tracking-wider hover:bg-emerald-400 transition-all shadow-[0_0_20px_rgba(16,185,129,0.2)]"
                >
                  <Usb size={12} /> Connect Ground Station
                </button>
              ) : (
                <button 
                  onClick={disconnectSerial}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-500/10 text-rose-400 border border-rose-500/20 font-mono text-[10px] uppercase tracking-wider hover:bg-rose-500/20 transition-all"
                >
                  <Square size={12} fill="currentColor" /> Disconnect
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-[1600px] mx-auto p-4 md:p-6 pb-20 md:pb-6">
        <AnimatePresence mode="wait">
          {activeTab === 'dashboard' ? (
            <motion.div 
              key="dashboard"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6"
            >
              {/* Left Column: Primary Stats & Attitude */}
              <div className="lg:col-span-3 space-y-4 md:space-y-6">
                <ExpandableSection 
                  title="Primary Telemetry" 
                  icon={Activity} 
                  isExpanded={expandedSection === 'primary'} 
                  onToggle={() => setExpandedSection(expandedSection === 'primary' ? null : 'primary')}
                >
                  <div className="grid grid-cols-1 gap-3">
                    <StatCard 
                      label="Flight State" 
                      value={current?.state || "IDLE"} 
                      icon={Cpu} 
                      color="indigo"
                    />
                    <StatCard 
                      label="Altitude" 
                      value={(current?.altitude ?? 0).toFixed(1)} 
                      unit="m" 
                      icon={Navigation} 
                      color="blue"
                    />
                    <StatCard 
                      label="Velocity" 
                      value={(current?.velocity ?? 0).toFixed(1)} 
                      unit="km/h" 
                      icon={Wind} 
                      color="emerald"
                    />
                  </div>
                </ExpandableSection>

                <ExpandableSection 
                  title="Attitude Indicator" 
                  icon={Layers} 
                  iconColor="text-amber-400"
                  isExpanded={expandedSection === 'attitude'} 
                  onToggle={() => setExpandedSection(expandedSection === 'attitude' ? null : 'attitude')}
                >
                  <div className={cn(
                    "bg-zinc-950 p-6 rounded-xl border border-zinc-800/50 shadow-inner mx-auto transition-all duration-500",
                    expandedSection === 'attitude' ? "max-w-md" : "w-full"
                  )}>
                    <AttitudeIndicator 
                      pitch={current?.pitch || 0} 
                      roll={current?.roll || 0} 
                      yaw={current?.yaw || 0} 
                    />
                    <div className="grid grid-cols-3 gap-2 mt-6">
                      <div className="text-center p-2 bg-zinc-900/50 rounded-lg border border-zinc-800/50">
                        <p className="text-[8px] font-mono text-zinc-500 uppercase">Pitch</p>
                        <p className="text-xs font-mono font-bold text-zinc-300">{Math.round(current?.pitch || 0)}°</p>
                      </div>
                      <div className="text-center p-2 bg-zinc-900/50 rounded-lg border border-zinc-800/50">
                        <p className="text-[8px] font-mono text-zinc-500 uppercase">Roll</p>
                        <p className="text-xs font-mono font-bold text-zinc-300">{Math.round(current?.roll || 0)}°</p>
                      </div>
                      <div className="text-center p-2 bg-zinc-900/50 rounded-lg border border-zinc-800/50">
                        <p className="text-[8px] font-mono text-zinc-500 uppercase">Yaw</p>
                        <p className="text-xs font-mono font-bold text-zinc-300">{Math.round(current?.yaw || 0)}°</p>
                      </div>
                    </div>
                  </div>
                </ExpandableSection>
              </div>

              {/* Center Column: Full Systems Data & Controls */}
              <div className="lg:col-span-6 space-y-4 md:space-y-6">
                <ExpandableSection 
                  title="Full Systems Telemetry" 
                  icon={Database} 
                  iconColor="text-blue-400"
                  isExpanded={expandedSection === 'systems'} 
                  onToggle={() => setExpandedSection(expandedSection === 'systems' ? null : 'systems')}
                >
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* IMU Data */}
                    <div className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/50 space-y-6 overflow-hidden">
                      <div className="flex justify-between items-center gap-2">
                        <h3 className="text-[10px] font-mono text-zinc-400 uppercase flex items-center gap-2 truncate min-w-0">
                          <Activity size={10} className="text-indigo-400 shrink-0" /> Inertial (IMU)
                        </h3>
                        <div className="flex gap-1 shrink-0">
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                          <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        </div>
                      </div>
                      <div className="grid grid-cols-3 gap-4">
                        <div className="space-y-1 min-w-0">
                          <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Acc X</p>
                          <p className="text-sm font-mono font-bold whitespace-nowrap">{(current?.ax || 0).toFixed(2)}<span className="text-[8px] opacity-40 ml-0.5">g</span></p>
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Acc Y</p>
                          <p className="text-sm font-mono font-bold whitespace-nowrap">{(current?.ay || 0).toFixed(2)}<span className="text-[8px] opacity-40 ml-0.5">g</span></p>
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Acc Z</p>
                          <p className="text-sm font-mono font-bold whitespace-nowrap">{(current?.az || 0).toFixed(2)}<span className="text-[8px] opacity-40 ml-0.5">g</span></p>
                        </div>
                      </div>
                      
                      {expandedSection === 'systems' && (
                        <div className="grid grid-cols-1 gap-4 pt-4 border-t border-zinc-800/50">
                          <TelemetryChart 
                            data={history} 
                            dataKey={['ax', 'ay', 'az']} 
                            color={['#818cf8', '#34d399', '#fbbf24']} 
                            label="Accelerometer History" 
                            unit="g"
                            height={160}
                          />
                        </div>
                      )}

                      <div className="grid grid-cols-3 gap-4 pt-4 border-t border-zinc-800/50">
                        <div className="space-y-1 min-w-0">
                          <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Gyro X</p>
                          <p className="text-sm font-mono font-bold whitespace-nowrap">{Math.round(current?.gx || 0)}<span className="text-[8px] opacity-40 ml-0.5">°/s</span></p>
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Gyro Y</p>
                          <p className="text-sm font-mono font-bold whitespace-nowrap">{Math.round(current?.gy || 0)}<span className="text-[8px] opacity-40 ml-0.5">°/s</span></p>
                        </div>
                        <div className="space-y-1 min-w-0">
                          <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Gyro Z</p>
                          <p className="text-sm font-mono font-bold whitespace-nowrap">{Math.round(current?.gz || 0)}<span className="text-[8px] opacity-40 ml-0.5">°/s</span></p>
                        </div>
                      </div>

                      {expandedSection === 'systems' && (
                        <div className="grid grid-cols-1 gap-4 pt-4 border-t border-zinc-800/50">
                          <TelemetryChart 
                            data={history} 
                            dataKey={['gx', 'gy', 'gz']} 
                            color={['#a78bfa', '#f472b6', '#fb923c']} 
                            label="Gyroscope History" 
                            unit="°/s"
                            height={160}
                          />
                        </div>
                      )}
                    </div>

                    {/* GPS & Environment */}
                    <div className="space-y-6">
                      <div className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/50 space-y-4">
                        <h3 className="text-[10px] font-mono text-zinc-400 uppercase flex items-center gap-2">
                          <Globe size={10} className="text-blue-400" /> Positioning (GPS)
                        </h3>
                        <div className="grid grid-cols-2 gap-2 sm:gap-4">
                          <div className="space-y-1 min-w-0">
                            <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Latitude</p>
                            <p className="text-xs font-mono font-bold whitespace-nowrap">{(current?.lat || 0).toFixed(6)}°</p>
                          </div>
                          <div className="space-y-1 min-w-0">
                            <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Longitude</p>
                            <p className="text-xs font-mono font-bold whitespace-nowrap">{(current?.lon || 0).toFixed(6)}°</p>
                          </div>
                        </div>
                        <div className="flex justify-between items-center pt-4 border-t border-zinc-800/50 gap-2">
                          <div className="flex items-center gap-4 min-w-0">
                            <div className="space-y-1 min-w-0">
                              <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Sats</p>
                              <p className="text-xs font-mono font-bold text-blue-400 whitespace-nowrap">{current?.sats || 0}</p>
                            </div>
                            <div className="space-y-1 min-w-0">
                              <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">HDOP</p>
                              <p className="text-xs font-mono font-bold whitespace-nowrap">{(current?.hdop || 0).toFixed(2)}</p>
                            </div>
                          </div>
                          <div className={cn(
                            "px-2 py-1 rounded text-[9px] font-mono font-bold uppercase border shrink-0 whitespace-nowrap", 
                            current?.gpsFix ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20" : "bg-rose-500/10 text-rose-400 border-rose-500/20"
                          )}>
                            {current?.gpsFix ? "3D Fix" : "No Fix"}
                          </div>
                        </div>
                      </div>

                      <div className="bg-zinc-900/40 p-5 rounded-xl border border-zinc-800/50 space-y-4 overflow-hidden">
                        <h3 className="text-[10px] font-mono text-zinc-400 uppercase flex items-center gap-2 truncate">
                          <Thermometer size={10} className="text-amber-400 shrink-0" /> Environment
                        </h3>
                        <div className="grid grid-cols-3 gap-2">
                          <div className="space-y-1 min-w-0">
                            <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Temp</p>
                            <p className="text-xs font-mono font-bold whitespace-nowrap">{(current?.temp || 0).toFixed(1)}°C</p>
                          </div>
                          <div className="space-y-1 min-w-0">
                            <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Press</p>
                            <p className="text-xs font-mono font-bold whitespace-nowrap">{(current?.press || 0).toFixed(0)}<span className="text-[8px] opacity-40 ml-0.5">hPa</span></p>
                          </div>
                          <div className="space-y-1 min-w-0">
                            <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Humid</p>
                            <p className="text-xs font-mono font-bold whitespace-nowrap">{(current?.hum || 0).toFixed(0)}%</p>
                          </div>
                        </div>
                        
                        {expandedSection === 'systems' && (
                          <div className="grid grid-cols-1 gap-4 pt-4 border-t border-zinc-800/50">
                            <TelemetryChart 
                              data={history} 
                              dataKey="temp" 
                              color="#fbbf24" 
                              label="Temperature History" 
                              unit="°C"
                              height={120}
                            />
                            <TelemetryChart 
                              data={history} 
                              dataKey="press" 
                              color="#60a5fa" 
                              label="Pressure History" 
                              unit="hPa"
                              height={120}
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </ExpandableSection>

                <ExpandableSection 
                  title="Real-Time Local Map" 
                  icon={Globe} 
                  isExpanded={expandedSection === 'map'} 
                  onToggle={() => setExpandedSection(expandedSection === 'map' ? null : 'map')}
                >
                  <div className={cn("transition-all duration-500", expandedSection === 'map' ? "h-[600px]" : "h-[280px]")}>
                    <LocalMap lat={current?.lat || 0} lon={current?.lon || 0} history={history} />
                  </div>
                </ExpandableSection>
              </div>

                {/* Right Column: System Health & Control Unit */}
                <div className="lg:col-span-3 flex flex-col gap-4 md:gap-6">
                  <ExpandableSection 
                    title="System Health" 
                    icon={ShieldCheck} 
                    iconColor="text-emerald-400"
                    isExpanded={expandedSection === 'health'} 
                    onToggle={() => setExpandedSection(expandedSection === 'health' ? null : 'health')}
                  >
                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                      <div className="bg-zinc-900/40 p-3 sm:p-5 rounded-xl border border-zinc-800/50 space-y-6 overflow-hidden">
                        <div className="flex justify-between items-center gap-2 min-w-0">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 bg-emerald-500/10 rounded-lg shrink-0">
                              <Battery size={16} className={cn((current?.battery || 0) < 20 ? "text-rose-400" : "text-emerald-400")} />
                            </div>
                            <div className="min-w-0">
                              {expandedSection === 'health' && <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Power</p>}
                              <p className="text-sm font-mono font-bold whitespace-nowrap">{current?.battery || 0}%</p>
                            </div>
                          </div>
                          {expandedSection === 'health' && (
                            <div className="text-right shrink-0">
                              <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Status</p>
                              <p className={cn("text-[10px] font-mono font-bold whitespace-nowrap", (current?.battery || 0) < 20 ? "text-rose-400" : "text-emerald-400")}>
                                {(current?.battery || 0) < 20 ? "CRITICAL" : "NOMINAL"}
                              </p>
                            </div>
                          )}
                        </div>
                        
                        {expandedSection === 'health' && (
                          <TelemetryChart 
                            data={history} 
                            dataKey="battery" 
                            color="#10b981" 
                            label="Battery Level" 
                            unit="%"
                            height={150}
                          />
                        )}
                      </div>

                      <div className="bg-zinc-900/40 p-3 sm:p-5 rounded-xl border border-zinc-800/50 space-y-6 overflow-hidden">
                        <div className="flex justify-between items-center gap-2 min-w-0">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 bg-blue-500/10 rounded-lg shrink-0">
                              <Signal size={16} className="text-blue-400" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Link Speed</p>
                              <p className="text-sm font-mono font-bold whitespace-nowrap">{current?.rssi || 0} dBm</p>
                            </div>
                          </div>
                          {expandedSection === 'health' && (
                            <div className="text-right shrink-0">
                              <p className="text-[8px] font-mono text-zinc-500 uppercase truncate">Link</p>
                              <p className="text-[10px] font-mono font-bold text-blue-400 whitespace-nowrap">ENCRYPTED</p>
                            </div>
                          )}
                        </div>

                        {expandedSection === 'health' && (
                          <TelemetryChart 
                            data={history} 
                            dataKey="rssi" 
                            color="#3b82f6" 
                            label="Link Speed (RSSI)" 
                            unit="dBm"
                            height={150}
                          />
                        )}
                      </div>
                    </div>
                  </ExpandableSection>

                  <ExpandableSection 
                    title="Control & Feed" 
                    icon={Terminal} 
                    isExpanded={expandedSection === 'control'} 
                    onToggle={() => setExpandedSection(expandedSection === 'control' ? null : 'control')}
                    className={cn("flex flex-col overflow-hidden", expandedSection === 'control' ? "h-[600px]" : "h-[420px] lg:h-[480px]")}
                  >
                    <div className="flex flex-col flex-1 min-h-0 gap-3">
                      <div className="flex justify-end mb-1">
                        <button 
                          onClick={(e) => { e.stopPropagation(); setRawLogs([]); }}
                          className="text-[8px] font-mono text-zinc-600 hover:text-zinc-400 uppercase tracking-tighter"
                        >
                          [Clear Feed]
                        </button>
                      </div>
                      
                      {/* Command Center Part */}
                      <div className="bg-zinc-900/40 p-3 rounded-xl border border-zinc-800/50 space-y-2 shrink-0">
                        <div className="grid grid-cols-2 gap-2">
                          <button 
                            onClick={(e) => { e.stopPropagation(); sendCommand("PING"); }}
                            className="flex items-center justify-center gap-2 py-1.5 rounded-lg bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 transition-all text-[9px] font-mono uppercase font-bold group"
                          >
                            <RefreshCw size={10} className="group-hover:rotate-180 transition-transform duration-500" /> Ping
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); sendCommand("HOLD"); }}
                            className="flex items-center justify-center gap-2 py-1.5 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/20 hover:bg-amber-500/20 transition-all text-[9px] font-mono uppercase font-bold"
                          >
                            <Lock size={10} /> Hold
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); sendCommand("RELEASE"); }}
                            className="flex items-center justify-center gap-2 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 hover:bg-emerald-400/20 transition-all text-[9px] font-mono uppercase font-bold"
                          >
                            <Unlock size={10} /> Release
                          </button>
                          <button 
                            onClick={(e) => { e.stopPropagation(); sendCommand(customCmd); setCustomCmd(""); }}
                            className="flex items-center justify-center gap-2 py-1.5 rounded-lg bg-emerald-500 text-black hover:bg-emerald-400 transition-all text-[9px] font-mono uppercase font-bold"
                          >
                            <Send size={10} /> Send
                          </button>
                        </div>
                        <input 
                          type="text" 
                          placeholder="CUSTOM COMMAND..."
                          value={customCmd}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => setCustomCmd(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-lg px-2 py-1.5 text-[9px] font-mono focus:outline-none focus:border-emerald-500 transition-colors"
                        />
                      </div>

                      {/* Raw Feed Part */}
                      <div className="flex-1 min-h-0 bg-zinc-950 rounded-xl border border-zinc-800/50 overflow-hidden flex flex-col shadow-inner">
                        <div 
                          ref={logContainerRef}
                          className="flex-1 overflow-y-auto p-2 font-mono text-[8px] leading-tight custom-scrollbar"
                        >
                          {rawLogs.map((log, i) => {
                            const [time, ...rest] = log.split('|');
                            const data = rest.join('|');
                            return (
                              <div key={i} className="py-0.5 border-b border-zinc-900/30 last:border-0 opacity-80 hover:opacity-100 transition-opacity break-all flex gap-2">
                                <span className="text-zinc-500 shrink-0">[{time}]</span>
                                <span className="text-zinc-400 leading-normal">{data}</span>
                              </div>
                            );
                          })}
                          <div ref={logEndRef} />
                          {rawLogs.length === 0 && (
                            <div className="h-full flex flex-col items-center justify-center text-zinc-700 italic text-center px-4 gap-2 py-6">
                              <Database size={16} className="opacity-10" />
                              <span className="text-[10px] uppercase tracking-widest">Awaiting Stream</span>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </ExpandableSection>
                </div>
            </motion.div>
          ) : (
            <motion.div 
              key="analytics"
              initial={{ opacity: 0, scale: 0.98 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.98 }}
              className="space-y-6"
            >
              {/* Mission Summary Stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="bg-zinc-900/20 p-5 rounded-2xl border border-zinc-800/50 backdrop-blur-sm">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Apogee</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-mono font-bold text-blue-400">
                      {history.length > 0 ? Math.max(...history.map(h => h.altitude)).toFixed(1) : "0.0"}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">m</span>
                  </div>
                </div>
                <div className="bg-zinc-900/20 p-5 rounded-2xl border border-zinc-800/50 backdrop-blur-sm">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Max Velocity</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-mono font-bold text-emerald-400">
                      {history.length > 0 ? Math.max(...history.map(h => h.velocity)).toFixed(1) : "0.0"}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">km/h</span>
                  </div>
                </div>
                <div className="bg-zinc-900/20 p-5 rounded-2xl border border-zinc-800/50 backdrop-blur-sm">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Packets</p>
                  <span className="text-2xl font-mono font-bold text-indigo-400">
                    {history.length}
                  </span>
                </div>
                <div className="bg-zinc-900/20 p-5 rounded-2xl border border-zinc-800/50 backdrop-blur-sm">
                  <p className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest mb-2">Duration</p>
                  <div className="flex items-baseline gap-1">
                    <span className="text-2xl font-mono font-bold text-zinc-200">
                      {history.length > 0 ? history[history.length - 1].time.toFixed(1) : "0.0"}
                    </span>
                    <span className="text-[10px] font-mono text-zinc-500">s</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-zinc-900/20 p-6 rounded-2xl border border-zinc-800/50 h-[450px] backdrop-blur-sm">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xs font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                      <Activity size={12} className="text-blue-400" /> Altitude Profile
                    </h2>
                    <div className="flex gap-2">
                      <div className="w-2 h-2 rounded-full bg-blue-500/20 border border-blue-500/40" />
                    </div>
                  </div>
                  <div className="h-[340px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={history}>
                        <defs>
                          <linearGradient id="colorAlt" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} opacity={0.5} />
                        <XAxis 
                          dataKey="time" 
                          stroke="#52525b" 
                          fontSize={10} 
                          tickFormatter={(val) => `${val}s`}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis stroke="#52525b" fontSize={10} axisLine={false} tickLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '12px', fontSize: '10px', fontFamily: 'monospace', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                        />
                        <Area 
                          type="monotone" 
                          dataKey="altitude" 
                          stroke="#3b82f6" 
                          strokeWidth={2}
                          fillOpacity={1} 
                          fill="url(#colorAlt)" 
                          isAnimationActive={false}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-zinc-900/20 p-6 rounded-2xl border border-zinc-800/50 h-[450px] backdrop-blur-sm">
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xs font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                      <Wind size={12} className="text-emerald-400" /> Velocity Profile
                    </h2>
                    <div className="flex gap-2">
                      <div className="w-2 h-2 rounded-full bg-emerald-500/20 border border-emerald-500/40" />
                    </div>
                  </div>
                  <div className="h-[340px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={history}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#27272a" vertical={false} opacity={0.5} />
                        <XAxis 
                          dataKey="time" 
                          stroke="#52525b" 
                          fontSize={10} 
                          tickFormatter={(val) => `${val}s`}
                          axisLine={false}
                          tickLine={false}
                        />
                        <YAxis stroke="#52525b" fontSize={10} axisLine={false} tickLine={false} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#09090b', border: '1px solid #27272a', borderRadius: '12px', fontSize: '10px', fontFamily: 'monospace', boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1)' }}
                        />
                        <Line 
                          type="monotone" 
                          dataKey="velocity" 
                          stroke="#10b981" 
                          strokeWidth={2} 
                          dot={false}
                          isAnimationActive={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Live Data Table */}
              <section className="bg-zinc-900/20 p-6 rounded-2xl border border-zinc-800/50 backdrop-blur-sm">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-[10px] font-mono text-zinc-500 uppercase tracking-widest flex items-center gap-2">
                    <Database size={12} className="text-indigo-400" /> Recent Telemetry Packets
                  </h2>
                  <button 
                    onClick={() => setHistory([])}
                    className="text-[8px] font-mono text-zinc-600 hover:text-zinc-400 uppercase tracking-tighter"
                  >
                    [Reset History]
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left font-mono text-[9px]">
                    <thead>
                      <tr className="text-zinc-500 border-b border-zinc-800">
                        <th className="pb-3 font-medium">REL TIME</th>
                        <th className="pb-3 font-medium">REAL TIME</th>
                        <th className="pb-3 font-medium">STATE</th>
                        <th className="pb-3 font-medium">ALT (m)</th>
                        <th className="pb-3 font-medium">VEL (km/h)</th>
                        <th className="pb-3 font-medium">TEMP (°C)</th>
                        <th className="pb-3 font-medium">PRESS (hPa)</th>
                        <th className="pb-3 font-medium">BATT (%)</th>
                        <th className="pb-3 font-medium">GPS</th>
                        <th className="pb-3 font-medium">RSSI</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900">
                      {history.slice(-10).reverse().map((h, i) => (
                        <tr key={i} className="text-zinc-400 hover:bg-zinc-800/30 transition-colors">
                          <td className="py-2 text-zinc-500">{h.time.toFixed(1)}s</td>
                          <td className="py-2 text-zinc-500">{h.timestamp}</td>
                          <td className="py-2"><span className="px-1.5 py-0.5 bg-zinc-800 rounded text-[8px] text-zinc-300">{h.state}</span></td>
                          <td className="py-2 text-blue-400">{h.altitude.toFixed(1)}</td>
                          <td className="py-2 text-emerald-400">{h.velocity.toFixed(1)}</td>
                          <td className="py-2">{h.temp.toFixed(1)}</td>
                          <td className="py-2">{h.press.toFixed(0)}</td>
                          <td className="py-2">
                            <span className={cn(h.battery < 20 ? "text-rose-400" : "text-emerald-400")}>
                              {h.battery}%
                            </span>
                          </td>
                          <td className="py-2">
                            <span className={cn(h.gpsFix ? "text-emerald-500" : "text-rose-500")}>
                              {h.gpsFix ? "FIX" : "NO"}
                            </span>
                          </td>
                          <td className="py-2 text-indigo-400">{h.rssi}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {history.length === 0 && (
                    <div className="py-10 text-center text-zinc-700 italic">No historical data available</div>
                  )}
                </div>
              </section>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer Status Bar */}
      <footer className="fixed bottom-0 left-0 right-0 h-8 bg-zinc-900 border-t border-zinc-800 flex items-center px-6 justify-between text-[9px] font-mono text-zinc-500 uppercase tracking-widest z-50">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className={cn("w-1.5 h-1.5 rounded-full", current?.gpsFix ? "bg-emerald-500" : "bg-rose-500")} />
            <span>GPS: {current?.gpsFix ? `Locked (${current.sats} Sats)` : "Searching..."}</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>IMU: Active</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            <span>RSSI: {current?.rssi || 0} dBm</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <span className="text-zinc-400">Mission Clock: {current?.timestamp || "00:00:00"}</span>
        </div>
      </footer>
    </div>
  );
}
