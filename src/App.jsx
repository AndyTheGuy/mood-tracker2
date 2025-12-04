import React, { useState, useEffect } from 'react';
import { Calendar, TrendingUp, Settings, Home } from 'lucide-react';

// ============================================
// DATABASE LAYER (IndexedDB via Dexie-like wrapper)
// ============================================

class MoodDatabase {
  constructor() {
    this.dbName = 'MoodTrackerDB';
    this.version = 1;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        if (!db.objectStoreNames.contains('entries')) {
          const store = db.createObjectStore('entries', { keyPath: 'id', autoIncrement: true });
          store.createIndex('timestamp', 'timestamp', { unique: false });
          store.createIndex('date', 'date', { unique: false });
        }
        
        if (!db.objectStoreNames.contains('medications')) {
          db.createObjectStore('medications', { keyPath: 'id', autoIncrement: true });
        }
      };
    });
  }

  async addEntry(entry) {
    const transaction = this.db.transaction(['entries'], 'readwrite');
    const store = transaction.objectStore('entries');
    return new Promise((resolve, reject) => {
      const request = store.add(entry);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllEntries() {
    const transaction = this.db.transaction(['entries'], 'readonly');
    const store = transaction.objectStore('entries');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getEntriesByDate(dateString) {
    const transaction = this.db.transaction(['entries'], 'readonly');
    const store = transaction.objectStore('entries');
    const index = store.index('date');
    return new Promise((resolve, reject) => {
      const request = index.getAll(dateString);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getMedications() {
    const transaction = this.db.transaction(['medications'], 'readonly');
    const store = transaction.objectStore('medications');
    return new Promise((resolve, reject) => {
      const request = store.getAll();
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async addMedication(medication) {
    const transaction = this.db.transaction(['medications'], 'readwrite');
    const store = transaction.objectStore('medications');
    return new Promise((resolve, reject) => {
      const request = store.add(medication);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}

const db = new MoodDatabase();

// ============================================
// WEATHER MAP COMPONENT
// ============================================

const WeatherMap = ({ onMoodSelect, selectedMood }) => {
  const [position, setPosition] = useState(selectedMood || { x: 0.5, y: 0.5 });
  const size = 280;
  const radius = size / 2;

  const handleClick = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - radius;
    const y = e.clientY - rect.top - radius;
    
    const distance = Math.sqrt(x * x + y * y);
    const maxDistance = radius - 20;
    
    let finalX = x;
    let finalY = y;
    
    if (distance > maxDistance) {
      const angle = Math.atan2(y, x);
      finalX = Math.cos(angle) * maxDistance;
      finalY = Math.sin(angle) * maxDistance;
    }
    
    const normalizedX = (finalX + radius) / size;
    const normalizedY = (finalY + radius) / size;
    
    setPosition({ x: normalizedX, y: normalizedY });
    onMoodSelect({ x: normalizedX, y: normalizedY });
  };

  const getColorAtPosition = (x, y) => {
    const centerX = 0.5;
    const centerY = 0.5;
    
    const verticalInfluence = (y - centerY) * 2;
    const horizontalInfluence = (x - centerX) * 2;
    
    let r, g, b;
    
    if (verticalInfluence < 0) {
      const yellowAmount = Math.abs(verticalInfluence);
      r = 243 * yellowAmount + 149 * (1 - yellowAmount);
      g = 156 * yellowAmount + 165 * (1 - yellowAmount);
      b = 18 * yellowAmount + 166 * (1 - yellowAmount);
    } else {
      const blueAmount = verticalInfluence;
      r = 149 * (1 - blueAmount) + 52 * blueAmount;
      g = 165 * (1 - blueAmount) + 152 * blueAmount;
      b = 166 * (1 - blueAmount) + 219 * blueAmount;
    }
    
    const saturation = Math.abs(horizontalInfluence);
    if (horizontalInfluence < 0) {
      r = r * (1 - saturation * 0.4) + 149 * (saturation * 0.4);
      g = g * (1 - saturation * 0.4) + 165 * (saturation * 0.4);
      b = b * (1 - saturation * 0.4) + 166 * (saturation * 0.4);
    } else {
      r = Math.min(255, r + (255 - r) * saturation * 0.3);
      g = Math.min(255, g + (255 - g) * saturation * 0.2);
      b = Math.min(255, b + (255 - b) * saturation * 0.1);
    }
    
    return `rgb(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)})`;
  };

  const dotX = position.x * size;
  const dotY = position.y * size;
  const dotColor = getColorAtPosition(position.x, position.y);

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="text-center mb-2">
        <h3 className="text-lg font-semibold text-gray-700 mb-1">How are you feeling?</h3>
        <p className="text-sm text-gray-500">Tap anywhere on the map</p>
      </div>
      
      <div className="relative" style={{ width: size, height: size }}>
        <svg
          width={size}
          height={size}
          onClick={handleClick}
          className="cursor-pointer rounded-full shadow-lg"
          style={{ touchAction: 'none' }}
        >
          <defs>
            <radialGradient id="weatherGradient">
              <stop offset="0%" stopColor="#95A5A6" />
              <stop offset="100%" stopColor="#7F8C8D" />
            </radialGradient>
            
            {Array.from({ length: 20 }, (_, i) => {
              const angle = (i / 20) * 2 * Math.PI;
              const x1 = 0.5 + Math.cos(angle) * 0.5;
              const y1 = 0.5 + Math.sin(angle) * 0.5;
              
              return (
                <linearGradient key={i} id={`grad${i}`} x1="50%" y1="50%" x2={`${x1 * 100}%`} y2={`${y1 * 100}%`}>
                  <stop offset="0%" stopColor="#95A5A6" />
                  <stop offset="100%" stopColor={getColorAtPosition(x1, y1)} />
                </linearGradient>
              );
            })}
          </defs>
          
          <circle cx={radius} cy={radius} r={radius} fill="url(#weatherGradient)" />
          
          {Array.from({ length: 20 }, (_, i) => {
            const angle = (i / 20) * 2 * Math.PI;
            const nextAngle = ((i + 1) / 20) * 2 * Math.PI;
            const x1 = radius + Math.cos(angle) * radius;
            const y1 = radius + Math.sin(angle) * radius;
            const x2 = radius + Math.cos(nextAngle) * radius;
            const y2 = radius + Math.sin(nextAngle) * radius;
            
            return (
              <path
                key={i}
                d={`M ${radius} ${radius} L ${x1} ${y1} A ${radius} ${radius} 0 0 1 ${x2} ${y2} Z`}
                fill={`url(#grad${i})`}
                opacity="0.8"
              />
            );
          })}
          
          <circle
            cx={dotX}
            cy={dotY}
            r="12"
            fill={dotColor}
            stroke="white"
            strokeWidth="3"
            className="animate-pulse"
            style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.3))' }}
          />
        </svg>
        
        <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-8 text-xs font-medium text-gray-600">
          Elevated
        </div>
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 translate-y-8 text-xs font-medium text-gray-600">
          Depressed
        </div>
        <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-16 text-xs font-medium text-gray-600">
          Low Energy
        </div>
        <div className="absolute right-0 top-1/2 -translate-y-1/2 translate-x-16 text-xs font-medium text-gray-600">
          High Energy
        </div>
      </div>
    </div>
  );
};

// ============================================
// TOGGLE BUTTON COMPONENT
// ============================================

const ToggleButton = ({ icon, label, value, onChange, color }) => {
  const levels = ['None', 'Some', 'High'];
  
  return (
    <div className="flex flex-col items-center gap-2">
      <button
        onClick={() => onChange((value + 1) % 3)}
        className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${
          value === 0 ? 'bg-gray-200' : value === 1 ? `bg-${color}-300` : `bg-${color}-500`
        }`}
        style={{
          backgroundColor: value === 0 ? '#E5E7EB' : value === 1 ? (color === 'red' ? '#FCA5A5' : '#C4B5FD') : (color === 'red' ? '#EF4444' : '#8B5CF6')
        }}
      >
        {icon}
      </button>
      <div className="text-center">
        <div className="text-xs font-medium text-gray-700">{label}</div>
        <div className="text-xs text-gray-500">{levels[value]}</div>
      </div>
    </div>
  );
};

// ============================================
// TIME PICKER COMPONENT
// ============================================

const TimePicker = ({ label, value, onChange, icon }) => {
  return (
    <div className="flex items-center gap-3 bg-white p-3 rounded-lg border border-gray-200">
      <div className="text-gray-600">{icon}</div>
      <div className="flex-1">
        <div className="text-xs text-gray-500 mb-1">{label}</div>
        <input
          type="time"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full text-sm font-medium text-gray-700 bg-transparent outline-none"
        />
      </div>
    </div>
  );
};

// ============================================
// MAIN CHECK-IN SCREEN
// ============================================

const CheckInScreen = ({ onSave }) => {
  const [mood, setMood] = useState({ x: 0.5, y: 0.5 });
  const [stress, setStress] = useState(0);
  const [anxiety, setAnxiety] = useState(0);
  const [sleepTime, setSleepTime] = useState('23:00');
  const [wakeTime, setWakeTime] = useState('07:00');
  const [medications, setMedications] = useState([]);
  const [takenMeds, setTakenMeds] = useState({});
  const [note, setNote] = useState('');
  const [showNote, setShowNote] = useState(false);

  useEffect(() => {
    db.getMedications().then(meds => {
      setMedications(meds);
      const taken = {};
      meds.forEach(med => taken[med.id] = false);
      setTakenMeds(taken);
    });
  }, []);

  const calculateSleepDuration = () => {
    const sleep = new Date(`2000-01-01T${sleepTime}`);
    let wake = new Date(`2000-01-01T${wakeTime}`);
    
    if (wake < sleep) {
      wake = new Date(`2000-01-02T${wakeTime}`);
    }
    
    const diff = wake - sleep;
    const hours = diff / (1000 * 60 * 60);
    return hours.toFixed(1);
  };

  const handleSave = async () => {
    const entry = {
      timestamp: Date.now(),
      date: new Date().toISOString().split('T')[0],
      mood: mood,
      stress: stress,
      anxiety: anxiety,
      sleep: {
        bedtime: sleepTime,
        waketime: wakeTime,
        duration: parseFloat(calculateSleepDuration())
      },
      medications: takenMeds,
      note: note
    };

    await db.addEntry(entry);
    onSave();
    
    // Reset form
    setMood({ x: 0.5, y: 0.5 });
    setStress(0);
    setAnxiety(0);
    setNote('');
    setShowNote(false);
    const resetMeds = {};
    medications.forEach(med => resetMeds[med.id] = false);
    setTakenMeds(resetMeds);
  };

  return (
    <div className="max-w-md mx-auto p-6 pb-24">
      <div className="text-center mb-8">
        <h1 className="text-2xl font-bold text-gray-800 mb-2">Daily Check-in</h1>
        <p className="text-sm text-gray-500">Track your mood in seconds</p>
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
        <WeatherMap onMoodSelect={setMood} selectedMood={mood} />
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-4 text-center">Quick Check</h3>
        <div className="flex justify-center gap-8">
          <ToggleButton
            icon={<span className="text-2xl">⚡</span>}
            label="Stress"
            value={stress}
            onChange={setStress}
            color="red"
          />
          <ToggleButton
            icon={<span className="text-2xl">〰️</span>}
            label="Anxiety"
            value={anxiety}
            onChange={setAnxiety}
            color="purple"
          />
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Sleep</h3>
        <div className="space-y-3">
          <TimePicker
            label="Bedtime"
            value={sleepTime}
            onChange={setSleepTime}
            icon={<span className="text-xl">🌙</span>}
          />
          <TimePicker
            label="Wake time"
            value={wakeTime}
            onChange={setWakeTime}
            icon={<span className="text-xl">☀️</span>}
          />
          <div className="text-center py-2 bg-gray-50 rounded-lg">
            <span className="text-sm text-gray-600">Duration: </span>
            <span className="text-sm font-semibold text-gray-800">{calculateSleepDuration()} hours</span>
          </div>
        </div>
      </div>

      {medications.length > 0 && (
        <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
          <h3 className="text-sm font-semibold text-gray-700 mb-4">Medications</h3>
          <div className="flex flex-wrap gap-2">
            {medications.map(med => (
              <button
                key={med.id}
                onClick={() => setTakenMeds({ ...takenMeds, [med.id]: !takenMeds[med.id] })}
                className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                  takenMeds[med.id]
                    ? 'bg-green-500 text-white'
                    : 'bg-gray-200 text-gray-700'
                }`}
              >
                💊 {med.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
        {!showNote ? (
          <button
            onClick={() => setShowNote(true)}
            className="w-full text-sm text-gray-500 text-left"
          >
            + Add a note (optional)
          </button>
        ) : (
          <textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Anything notable today?"
            className="w-full p-3 text-sm text-gray-700 border border-gray-200 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-400"
            rows="3"
          />
        )}
      </div>

      <button
        onClick={handleSave}
        className="w-full bg-gradient-to-r from-blue-500 to-purple-500 text-white font-semibold py-4 rounded-xl shadow-lg hover:shadow-xl transition-all"
      >
        Save Entry ☁️
      </button>
    </div>
  );
};

// ============================================
// PLACEHOLDER SCREENS
// ============================================

const HistoryScreen = () => {
  const [entries, setEntries] = useState([]);

  useEffect(() => {
    db.getAllEntries().then(setEntries);
  }, []);

  return (
    <div className="max-w-md mx-auto p-6 pb-24">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">History</h1>
      <div className="text-gray-500 text-center py-12">
        <Calendar size={48} className="mx-auto mb-4 opacity-50" />
        <p>Calendar view coming in Phase 2</p>
        <p className="text-sm mt-4">Entries saved: {entries.length}</p>
      </div>
    </div>
  );
};

const InsightsScreen = () => (
  <div className="max-w-md mx-auto p-6 pb-24">
    <h1 className="text-2xl font-bold text-gray-800 mb-6">Insights</h1>
    <div className="text-gray-500 text-center py-12">
      <TrendingUp size={48} className="mx-auto mb-4 opacity-50" />
      <p>Graphs and visualizations</p>
      <p className="text-sm mt-2">Coming in Phase 3</p>
    </div>
  </div>
);

const SettingsScreen = () => {
  const [medications, setMedications] = useState([]);
  const [newMed, setNewMed] = useState('');

  useEffect(() => {
    db.getMedications().then(setMedications);
  }, []);

  const addMedication = async () => {
    if (newMed.trim()) {
      await db.addMedication({ name: newMed.trim() });
      setNewMed('');
      const meds = await db.getMedications();
      setMedications(meds);
    }
  };

  return (
    <div className="max-w-md mx-auto p-6 pb-24">
      <h1 className="text-2xl font-bold text-gray-800 mb-6">Settings</h1>
      
      <div className="bg-white rounded-2xl shadow-lg p-6 mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-4">Medications</h3>
        <div className="space-y-2 mb-4">
          {medications.map(med => (
            <div key={med.id} className="px-4 py-2 bg-gray-100 rounded-lg text-sm">
              💊 {med.name}
            </div>
          ))}
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newMed}
            onChange={(e) => setNewMed(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && addMedication()}
            placeholder="Add medication..."
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
          />
          <button
            onClick={addMedication}
            className="px-4 py-2 bg-blue-500 text-white rounded-lg text-sm font-medium"
          >
            Add
          </button>
        </div>
      </div>

      <div className="text-gray-500 text-sm text-center py-6">
        More settings coming in future phases
      </div>
    </div>
  );
};

// ============================================
// BOTTOM NAVIGATION
// ============================================

const BottomNav = ({ activeTab, setActiveTab }) => {
  const tabs = [
    { id: 'checkin', icon: Home, label: 'Today' },
    { id: 'history', icon: Calendar, label: 'History' },
    { id: 'insights', icon: TrendingUp, label: 'Insights' },
    { id: 'settings', icon: Settings, label: 'Settings' },
  ];

  return (
    <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 shadow-lg">
      <div className="max-w-md mx-auto flex justify-around">
        {tabs.map(tab => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex-1 flex flex-col items-center py-3 transition-colors ${
                isActive ? 'text-blue-500' : 'text-gray-400'
              }`}
            >
              <Icon size={24} />
              <span className="text-xs mt-1">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// ============================================
// MAIN APP
// ============================================

export default function App() {
  const [activeTab, setActiveTab] = useState('checkin');
  const [initialized, setInitialized] = useState(false);
  const [saveCount, setSaveCount] = useState(0);

  useEffect(() => {
    db.init().then(() => setInitialized(true));
  }, []);

  const handleSave = () => {
    setSaveCount(prev => prev + 1);
    // Show success feedback
    alert('Entry saved! ☁️');
  };

  if (!initialized) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="text-4xl mb-4">☁️</div>
          <p className="text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {activeTab === 'checkin' && <CheckInScreen onSave={handleSave} />}
      {activeTab === 'history' && <HistoryScreen key={saveCount} />}
      {activeTab === 'insights' && <InsightsScreen />}
      {activeTab === 'settings' && <SettingsScreen />}
      
      <BottomNav activeTab={activeTab} setActiveTab={setActiveTab} />
    </div>
  );
}