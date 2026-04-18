export interface Cadet {
  uid: string;
  name: string;
  rank: string;
  gender: 'male' | 'female' | 'other';
  age: number;
  unit: string;
  joinedAt: string;
}

export interface PerformanceLog {
  id?: string;
  cadetUid: string;
  date: string;
  runDistance: number;
  runDuration: number;
  pushUps: number;
  sitUps: number;
  pullUps: number;
  benchPressMax: number;
  squatMax: number;
  deadliftMax: number;
  caloriesBurned?: number;
  fatigueLevel: number;
}

export interface TrainingSession {
  time: string;
  title: string;
  description: string;
  intensity: 'low' | 'moderate' | 'high' | 'peak';
}

export interface TrainingPlan {
  id?: string;
  cadetUid: string;
  generatedAt: string;
  sessions: TrainingSession[];
  explanation: string;
  targetDate: string;
}

export interface AIInsights {
  status: string;
  message: string;
  recoveryAdvise: string;
  readinessScore: number;
}
