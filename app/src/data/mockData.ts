export interface Athlete {
  id: string;
  name: string;
  sport: string;
  team: string;
  riskLevel: 'SAFE' | 'CAUTION' | 'HIGH RISK';
  fatigueScore: number;
  gsiScore: number;
  sessionDuration: string;
}

export interface Alert {
  id: string;
  type: string;
  description: string;
  timeAgo: string;
  severity: 'info' | 'warning' | 'danger';
}

export interface StrideData {
  id: string;
  strideNumber: number;
  timestamp: number;
  
  // Knee metrics
  kneeFlexion: number;
  kneeValgus: number;
  kneeImpactShock: number;
  cadence: number;
  strideVariability: number;
  
  // Vest metrics
  forwardLean: number;
  lateralTilt: number;
  verticalBounce: number;
  trunkSwayRate: number;
  leanVariability: number;

  // ML / Computed
  fatigueScore: number;
  gsiScore: number;
}

export const mockAthletes: Athlete[] = [
  { id: '1', name: 'Alex Runner', sport: 'Track & Field', team: 'Varsity A', riskLevel: 'SAFE', fatigueScore: 0.2, gsiScore: 0.95, sessionDuration: '12:45' },
  { id: '2', name: 'Sam Sprinter', sport: 'Track & Field', team: 'Varsity A', riskLevel: 'CAUTION', fatigueScore: 0.65, gsiScore: 0.86, sessionDuration: '45:12' },
  { id: '3', name: 'Jordan Marathon', sport: 'Cross Country', team: 'Varsity B', riskLevel: 'HIGH RISK', fatigueScore: 0.88, gsiScore: 0.81, sessionDuration: '01:15:30' },
];

export const mockAlerts: Alert[] = [
  { id: 'a1', type: 'Asymmetry', description: 'GSI dropped below 0.85', timeAgo: '2m ago', severity: 'warning' },
  { id: 'a2', type: 'Fatigue', description: 'Fatigue score exceeded 0.7', timeAgo: '5m ago', severity: 'danger' },
  { id: 'a3', type: 'Connection', description: 'Left insole battery low', timeAgo: '12m ago', severity: 'info' },
  { id: 'a4', type: 'Performance', description: 'Cadence optimal for past 10m', timeAgo: '15m ago', severity: 'info' },
  { id: 'a5', type: 'Asymmetry', description: 'Left stance time increased by 15%', timeAgo: '20m ago', severity: 'warning' },
];

// Generate 50 mock strides
export const generateMockStrides = (): StrideData[] => {
  const strides: StrideData[] = [];
  let currentFatigue = 0.1;
  let currentGsi = 0.98;
  const startTime = Date.now() - 50 * 1000; // 50 seconds ago

  for (let i = 1; i <= 50; i++) {
    if (i > 30) currentFatigue += Math.random() * 0.02;
    if (currentFatigue > 0.5) currentGsi -= Math.random() * 0.01;
    
    strides.push({
      id: `s${i}`,
      strideNumber: i,
      timestamp: startTime + i * 1000,
      
      kneeFlexion: 162 - currentFatigue * 15 + (Math.random() * 4 - 2),
      kneeValgus: currentFatigue * 8 + (Math.random() * 2),
      kneeImpactShock: 3.5 + currentFatigue * 2 + Math.random(),
      cadence: 170 - currentFatigue * 10,
      strideVariability: 0.02 + currentFatigue * 0.05,
      
      forwardLean: 5 + currentFatigue * 12 + Math.random() * 2,
      lateralTilt: 2 + currentFatigue * 5 + Math.random(),
      verticalBounce: 0.8 + currentFatigue * 0.4,
      trunkSwayRate: 15 + currentFatigue * 30,
      leanVariability: 1.5 + currentFatigue * 3,
      
      fatigueScore: Math.min(1.0, currentFatigue),
      gsiScore: Math.max(0.6, currentGsi),
    });
  }
  return strides.reverse(); // Most recent first
};

export const mockStrides = generateMockStrides();

// Mock data for 60 min session (1 min intervals)
export const generateMockSessionHistory = () => {
  const data = [];
  let fatigue = 0.1;
  let gsi = 0.98;
  for (let i = 0; i <= 60; i++) {
    data.push({
      minute: i,
      fatigue: fatigue,
      gsiStance: gsi,
      gsiLength: gsi - 0.02 * Math.random(),
      gsiSwing: gsi + 0.01 * Math.random(),
    });
    // Increase fatigue slowly, sometimes jump
    fatigue += Math.random() * 0.02;
    // Decrease GSI as fatigue increases
    if (fatigue > 0.5) {
      gsi -= Math.random() * 0.01;
    }
  }
  return data;
};

export const mockSessionHistory = generateMockSessionHistory();
