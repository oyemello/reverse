import { GoogleGenerativeAI, Part } from "@google/generative-ai";

export interface SceneData {
  id: number;
  start_time: string;
  end_time: string;
  start_seconds: number;
  end_seconds: number;
  duration: number;
  frame_b64: string | null;
}

export interface SceneAnalysis {
  id: number;
  start_time: string;
  end_time: string;
  duration: number;
  shot_type: string;
  camera_movement: string;
  motion_design_style: string;
  color_grading: string;
  composition: string;
  pacing: string;
  critique: string;
  rating: number;
}

const ANALYSIS_PROMPT = `You are a senior creative director, motion designer, and film critic with 20+ years of experience. You are known for your brutally honest, unfiltered critiques.

You will receive a series of video frames, each labeled with a scene number and timestamp. Analyze EACH scene and respond with a JSON array.

For each scene, provide:
- shot_type: Specific shot type (e.g. "Extreme Close-Up", "Medium Shot", "Wide/Establishing", "Over-the-Shoulder", "Dutch Angle", "POV", "Bird's Eye", "Worm's Eye", "Two-Shot", "Insert Shot")
- camera_movement: (e.g. "Static/Locked", "Pan Left/Right", "Tilt Up/Down", "Zoom In/Out", "Dolly/Track", "Crane/Jib", "Handheld/Shaky", "Aerial/Drone", "360° Orbit")
- motion_design_style: If motion graphics/design is present: "Kinetic Typography", "3D Animation", "Flat Design", "Particle System", "Liquid/Organic Motion", "Glitch/Digital", "Isometric", "Cel Animation", "Stop Motion", "Minimalist", "Brutalist", "Bauhaus", "Vaporwave/Retro", "Corporate Safe", "None" — be very specific
- color_grading: Describe the color treatment honestly (e.g. "Teal & Orange cliché", "High-contrast B&W", "Bleach Bypass", "Warm golden hour", "Flat/Underexposed", "Neon-saturated", "Muted/Desaturated", "Natural/Ungraded")
- composition: How elements are arranged (e.g. "Rule of Thirds", "Centered/Symmetrical", "Leading Lines", "Frame within Frame", "Negative Space", "Cluttered/Unclear", "Headroom Issues", "Off-balance")
- pacing: "Static/Boring", "Slow burn", "Moderate", "Dynamic", "Frenetic/Overwhelming"
- critique: 2-4 sentences of BRUTALLY honest feedback. Call out lazy design choices, overused trends, poor execution, weak concept, strong moments. Do NOT sugarcoat. Be specific about what works and what fails. Name clichés by name. Compare to what a skilled director would do differently.
- rating: Integer 1-10 (1=unwatchable, 5=mediocre but functional, 8=solid professional work, 10=exceptional)

Return ONLY a valid JSON array, no markdown, no explanation:
[{"scene_id": 1, "shot_type": "...", "camera_movement": "...", "motion_design_style": "...", "color_grading": "...", "composition": "...", "pacing": "...", "critique": "...", "rating": 7}, ...]`;

export async function analyzeScenes(
  scenes: SceneData[],
  apiKey: string
): Promise<SceneAnalysis[]> {
  const genAI = new GoogleGenerativeAI(apiKey);
  const model = genAI.getGenerativeModel({
    model: "gemini-2.5-flash",
    generationConfig: { temperature: 0.4, maxOutputTokens: 8192 },
  });

  const parts: Part[] = [{ text: ANALYSIS_PROMPT + "\n\n" }];

  // Add each scene frame with label
  const scenesWithFrames = scenes.filter((s) => s.frame_b64);
  if (scenesWithFrames.length === 0) {
    throw new Error("No frames could be extracted from the video");
  }

  for (const scene of scenesWithFrames) {
    parts.push({
      text: `\n--- SCENE ${scene.id} | ${scene.start_time} → ${scene.end_time} (${scene.duration.toFixed(2)}s) ---\n`,
    });
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: scene.frame_b64!,
      },
    });
  }

  parts.push({
    text: `\nAnalyze all ${scenesWithFrames.length} scenes above. Return JSON array only.`,
  });

  const result = await model.generateContent({ contents: [{ role: "user", parts }] });
  const text = result.response.text().trim();

  // Strip markdown code fences if present
  const cleaned = text
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  let parsed: Array<{
    scene_id: number;
    shot_type: string;
    camera_movement: string;
    motion_design_style: string;
    color_grading: string;
    composition: string;
    pacing: string;
    critique: string;
    rating: number;
  }>;

  try {
    parsed = JSON.parse(cleaned);
  } catch {
    throw new Error(`Failed to parse Gemini response: ${text.slice(0, 200)}`);
  }

  return parsed.map((item, idx) => {
    const scene = scenesWithFrames[idx] || scenesWithFrames[0];
    return {
      id: item.scene_id ?? scene.id,
      start_time: scene.start_time,
      end_time: scene.end_time,
      duration: scene.duration,
      shot_type: item.shot_type ?? "Unknown",
      camera_movement: item.camera_movement ?? "Unknown",
      motion_design_style: item.motion_design_style ?? "None",
      color_grading: item.color_grading ?? "Unknown",
      composition: item.composition ?? "Unknown",
      pacing: item.pacing ?? "Unknown",
      critique: item.critique ?? "",
      rating: typeof item.rating === "number" ? item.rating : 5,
    };
  });
}
