import { GoogleGenAI, Type } from "@google/genai";
import { PerformanceLog, Cadet, AIInsights, TrainingPlan, TrainingSession } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function generateFitnessInsights(cadet: Cadet, logs: PerformanceLog[]): Promise<AIInsights> {
  const model = "gemini-3-flash-preview";
  
  const recentLogs = logs.slice(-7);
  const prompt = `Analyze the fitness performance of Cadet ${cadet.name}.
  Rank: ${cadet.rank}, Age: ${cadet.age}, Gender: ${cadet.gender}.
  Recent Logs (Last 7 entries): ${JSON.stringify(recentLogs)}
  
  Provide a tactical performance summary including status, core message, recovery advice, and a readiness score (0-100).
  Focus on:
  - VO2 Max trends from run data.
  - Strength progression in lifts.
  - Fatigue detection based on performance dips.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          status: { type: Type.STRING },
          message: { type: Type.STRING },
          recoveryAdvise: { type: Type.STRING },
          readinessScore: { type: Type.NUMBER }
        },
        required: ["status", "message", "recoveryAdvise", "readinessScore"]
      }
    }
  });

  return JSON.parse(response.text || "{}") as AIInsights;
}

export async function generateTrainingPlan(cadet: Cadet, logs: PerformanceLog[]): Promise<TrainingPlan> {
  const model = "gemini-3-flash-preview";
  
  const latestLog = logs[logs.length - 1];
  const prompt = `Generate a tactical training split for Cadet ${cadet.name}.
  Recent performance: ${JSON.stringify(latestLog)}
  Provide 4 sessions for the day/week with military precision.
  `;

  const response = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          sessions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                time: { type: Type.STRING },
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                intensity: { type: Type.STRING, enum: ["low", "moderate", "high", "peak"] }
              },
              required: ["time", "title", "description", "intensity"]
            }
          },
          explanation: { type: Type.STRING },
          targetDate: { type: Type.STRING }
        },
        required: ["sessions", "explanation", "targetDate"]
      }
    }
  });

  const raw = JSON.parse(response.text || "{}");
  return {
    cadetUid: cadet.uid,
    generatedAt: new Date().toISOString(),
    sessions: raw.sessions,
    explanation: raw.explanation,
    targetDate: raw.targetDate
  };
}
