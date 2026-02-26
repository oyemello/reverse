import { NextRequest, NextResponse } from "next/server";
import { exec } from "child_process";
import { promisify } from "util";
import { writeFile, unlink, mkdtemp, rm } from "fs/promises";
import { tmpdir } from "os";
import path from "path";
import { analyzeScenes, SceneData } from "@/lib/gemini";

const execAsync = promisify(exec);

export const maxDuration = 300; // 5 min timeout for Vercel

// Resolve absolute paths at startup so Node.js child processes can find them
const PYTHON3 = "/Library/Frameworks/Python.framework/Versions/3.13/bin/python3";
const EXTRA_PATH = "/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin";

async function runPython(script: string, args: string[]): Promise<string> {
  const escapedArgs = args.map((a) => `"${a.replace(/"/g, '\\"')}"`).join(" ");
  const cmd = `"${PYTHON3}" "${script}" ${escapedArgs}`;
  const { stdout, stderr } = await execAsync(cmd, {
    maxBuffer: 200 * 1024 * 1024,
    env: { ...process.env, PATH: EXTRA_PATH },
    timeout: 240_000,
  });
  if (!stdout && stderr) {
    throw new Error(`Python error: ${stderr}`);
  }
  // Find the last line that looks like JSON — guards against yt-dlp / ffmpeg
  // progress lines leaking into stdout before our JSON output.
  const jsonLine = stdout
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("{") || l.startsWith("["))
    .pop();
  if (!jsonLine) {
    throw new Error(`No JSON found in script output. stdout: ${stdout.slice(0, 300)}`);
  }
  return jsonLine;
}

export async function POST(req: NextRequest) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "GEMINI_API_KEY not configured" }, { status: 500 });
  }

  const tmpDir = await mkdtemp(path.join(tmpdir(), "reverse-"));
  let videoPath: string | null = null;

  try {
    const formData = await req.formData();
    const file = formData.get("video") as File | null;
    const url = formData.get("url") as string | null;

    // --- Handle input ---
    if (file && file.size > 0) {
      videoPath = path.join(tmpDir, "input.mp4");
      const bytes = await file.arrayBuffer();
      await writeFile(videoPath, Buffer.from(bytes));
    } else if (url && url.trim()) {
      videoPath = path.join(tmpDir, "input.mp4");
      const scriptPath = path.join(process.cwd(), "scripts", "download_video.py");
      const dlResult = await runPython(scriptPath, [url.trim(), videoPath]);
      const dlData = JSON.parse(dlResult);

      if (dlData.error) {
        return NextResponse.json({ error: `Download failed: ${dlData.error}` }, { status: 400 });
      }
      // yt-dlp might have added extension
      if (dlData.path && dlData.path !== videoPath) {
        videoPath = dlData.path;
      }
    } else {
      return NextResponse.json({ error: "No video file or URL provided" }, { status: 400 });
    }

    // --- Scene detection ---
    const detectScript = path.join(process.cwd(), "scripts", "detect_scenes.py");
    const detectResult = await runPython(detectScript, [videoPath!, "25"]);
    const detectData = JSON.parse(detectResult);

    if (detectData.error) {
      return NextResponse.json({ error: `Scene detection failed: ${detectData.error}` }, { status: 500 });
    }

    const scenes: SceneData[] = detectData.scenes;
    if (!scenes || scenes.length === 0) {
      return NextResponse.json({ error: "No scenes could be detected" }, { status: 400 });
    }

    // --- Gemini analysis ---
    const analysis = await analyzeScenes(scenes, apiKey);

    return NextResponse.json({
      success: true,
      total_scenes: detectData.total_scenes,
      video_duration: detectData.video_duration,
      analysis,
    });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    // Trim huge stdout dumps but keep the useful part
    const trimmed = message.length > 1000 ? message.slice(0, 1000) + "…" : message;
    console.error("Analyze error:", message);
    return NextResponse.json({ error: trimmed }, { status: 500 });
  } finally {
    // Cleanup temp dir
    try {
      await rm(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}
