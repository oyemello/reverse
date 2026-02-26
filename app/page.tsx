"use client";

import { useState, useRef, useCallback, DragEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface SceneAnalysis {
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

interface AnalysisResult {
  success: boolean;
  total_scenes: number;
  video_duration: number;
  analysis: SceneAnalysis[];
}

function RatingBadge({ rating }: { rating: number }) {
  const color =
    rating >= 8
      ? "bg-emerald-500/20 text-emerald-400 border-emerald-500/30"
      : rating >= 6
      ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
      : rating >= 4
      ? "bg-orange-500/20 text-orange-400 border-orange-500/30"
      : "bg-red-500/20 text-red-400 border-red-500/30";

  return (
    <span
      className={`inline-flex items-center justify-center w-8 h-8 rounded-md text-sm font-bold border ${color}`}
    >
      {rating}
    </span>
  );
}

function PacingTag({ pacing }: { pacing: string }) {
  const lower = pacing.toLowerCase();
  const color =
    lower.includes("frenetic") || lower.includes("overwhelming")
      ? "text-red-400"
      : lower.includes("dynamic")
      ? "text-orange-400"
      : lower.includes("moderate")
      ? "text-yellow-400"
      : lower.includes("static") || lower.includes("boring")
      ? "text-muted-foreground"
      : "text-foreground/80";
  return <span className={`text-xs ${color}`}>{pacing}</span>;
}

function LoadingDots() {
  return (
    <span className="inline-flex gap-1 items-center">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="w-1.5 h-1.5 rounded-full bg-current animate-bounce"
          style={{ animationDelay: `${i * 0.15}s` }}
        />
      ))}
    </span>
  );
}

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "processing" | "done" | "error">("idle");
  const [statusMsg, setStatusMsg] = useState("");
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const handleDrop = useCallback((e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped && dropped.type.startsWith("video/")) {
      setFile(dropped);
      setUrl("");
    }
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0];
    if (selected) {
      setFile(selected);
      setUrl("");
    }
  };

  const handleAnalyze = async () => {
    if (!file && !url.trim()) return;
    setStatus("processing");
    setResult(null);
    setStatusMsg(file ? "Uploading & extracting scenes..." : "Downloading video...");

    const formData = new FormData();
    if (file) formData.append("video", file);
    else formData.append("url", url.trim());

    try {
      setStatusMsg("Running scene detection + AI analysis...");
      const res = await fetch("/api/analyze", { method: "POST", body: formData });
      const data = await res.json();
      if (!res.ok || data.error) throw new Error(data.error || "Analysis failed");
      setResult(data);
      setStatus("done");
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    } catch (err: unknown) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
      setStatus("error");
    }
  };

  const reset = () => {
    setFile(null);
    setUrl("");
    setStatus("idle");
    setStatusMsg("");
    setResult(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const hasInput = !!file || !!url.trim();

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Header */}
      <header className="border-b border-border/50 px-6 py-4 flex items-center gap-3">
        <div className="w-5 h-5 rounded bg-primary" />
        <span className="font-semibold tracking-tight text-sm">Reverse</span>
        <Separator orientation="vertical" className="h-4" />
        <span className="text-xs text-muted-foreground">Shot Analyzer</span>
      </header>

      <main className="max-w-6xl mx-auto px-6 py-12">
        {/* Hero */}
        <div className="mb-10">
          <h1 className="text-3xl font-bold tracking-tight mb-2">
            Upload a video.{" "}
            <span className="text-primary">Get roasted.</span>
          </h1>
          <p className="text-muted-foreground text-sm max-w-lg">
            Paste a YouTube or Google Drive link, or upload a file. We detect every scene
            and give you a shot-by-shot breakdown — shot type, camera movement, motion
            design style, and a brutally honest critique.
          </p>
        </div>

        {/* Upload Card */}
        <div className="rounded-xl border border-border bg-card p-6 mb-6 max-w-2xl">
          {/* Drop Zone */}
          <div
            onDrop={handleDrop}
            onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
            onDragLeave={() => setIsDragging(false)}
            onClick={() => fileInputRef.current?.click()}
            className={`
              flex flex-col items-center justify-center gap-3 rounded-lg border-2 border-dashed
              cursor-pointer transition-all py-10 px-6 mb-5 select-none
              ${isDragging ? "border-primary bg-primary/5 scale-[1.01]" : ""}
              ${file ? "border-primary/50 bg-primary/5" : ""}
              ${!isDragging && !file ? "border-border hover:border-muted-foreground/50 hover:bg-muted/10" : ""}
            `}
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-muted-foreground">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/>
              <line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
            {file ? (
              <div className="text-center">
                <p className="text-sm font-medium">{file.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{(file.size / 1024 / 1024).toFixed(1)} MB</p>
              </div>
            ) : (
              <div className="text-center">
                <p className="text-sm font-medium">Drop a video here</p>
                <p className="text-xs text-muted-foreground mt-0.5">or click to browse · MP4, MOV, AVI, MKV</p>
              </div>
            )}
            <input ref={fileInputRef} type="file" accept="video/*" className="hidden" onChange={handleFileChange} />
          </div>

          {/* Divider */}
          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">or paste a link</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          {/* URL */}
          <Input
            placeholder="https://youtube.com/watch?v=... or Google Drive URL"
            value={url}
            onChange={(e) => { setUrl(e.target.value); if (e.target.value) setFile(null); }}
            className="bg-input border-border text-sm mb-5"
          />

          {/* Actions */}
          <div className="flex gap-3 items-center">
            <Button
              onClick={handleAnalyze}
              disabled={!hasInput || status === "processing"}
              className="bg-primary text-primary-foreground hover:bg-primary/90 font-semibold px-8"
            >
              {status === "processing" ? (
                <span className="flex items-center gap-2"><LoadingDots /> Analyzing</span>
              ) : (
                "Analyze"
              )}
            </Button>
            {(status === "done" || status === "error") && (
              <Button variant="ghost" size="sm" onClick={reset} className="text-muted-foreground text-xs">
                Reset
              </Button>
            )}
            {status === "processing" && (
              <span className="text-xs text-muted-foreground">{statusMsg}</span>
            )}
          </div>
        </div>

        {/* Error */}
        {status === "error" && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive mb-6 max-w-2xl">
            <strong>Error:</strong> {statusMsg}
          </div>
        )}

        {/* Results */}
        {result && status === "done" && (
          <div ref={resultsRef}>
            {/* Summary */}
            <div className="flex items-center gap-5 mb-6 flex-wrap">
              <div>
                <span className="text-2xl font-bold">{result.total_scenes}</span>
                <span className="text-muted-foreground text-sm ml-2">scenes</span>
              </div>
              <Separator orientation="vertical" className="h-5" />
              <div className="text-sm">
                <span className="text-muted-foreground">Duration </span>
                <span className="font-medium">
                  {Math.floor(result.video_duration / 60)}m {Math.round(result.video_duration % 60)}s
                </span>
              </div>
              <Separator orientation="vertical" className="h-5" />
              <div className="text-sm">
                <span className="text-muted-foreground">Avg score </span>
                <span className="font-medium">
                  {(result.analysis.reduce((a, s) => a + s.rating, 0) / result.analysis.length).toFixed(1)}/10
                </span>
              </div>
              <Separator orientation="vertical" className="h-5" />
              <div className="text-sm">
                <span className="text-muted-foreground">Scenes analyzed </span>
                <span className="font-medium">{result.analysis.length}</span>
              </div>
            </div>

            {/* Download + Table */}
            <div className="flex justify-end mb-2">
              <Button
                variant="outline"
                size="sm"
                className="text-xs gap-2 border-border text-muted-foreground hover:text-foreground"
                onClick={() => {
                  const headers = ["#", "Time", "Duration", "Shot Type", "Movement", "Motion Design", "Color / Lighting", "Composition", "Pacing", "Score", "Critique"];
                  const rows = result.analysis.map((s) => [
                    s.id,
                    s.start_time.split(".")[0],
                    `${s.duration.toFixed(1)}s`,
                    s.shot_type,
                    s.camera_movement,
                    s.motion_design_style,
                    s.color_grading,
                    s.composition,
                    s.pacing,
                    s.rating,
                    `"${s.critique.replace(/"/g, '""')}"`,
                  ]);
                  const csv = [headers, ...rows].map((r) => r.join(",")).join("\n");
                  const blob = new Blob([csv], { type: "text/csv" });
                  const a = document.createElement("a");
                  a.href = URL.createObjectURL(blob);
                  a.download = "shot-analysis.csv";
                  a.click();
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>
                </svg>
                Download CSV
              </Button>
            </div>

            <div className="rounded-xl border border-border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border bg-muted/20 hover:bg-muted/20">
                    {["#", "Time", "Shot Type", "Movement", "Motion Design", "Color / Lighting", "Composition", "Pacing", "Score", "Critique"].map((h) => (
                      <TableHead key={h} className="text-[11px] uppercase tracking-wider text-muted-foreground font-medium whitespace-nowrap py-3">
                        {h}
                      </TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {result.analysis.map((scene, idx) => (
                    <TableRow
                      key={scene.id}
                      className={`border-border align-top ${idx % 2 === 0 ? "" : "bg-muted/5"} hover:bg-muted/10 transition-colors`}
                    >
                      {/* # */}
                      <TableCell className="text-xs font-mono text-muted-foreground py-3 pr-2">
                        {scene.id}
                      </TableCell>
                      {/* Time */}
                      <TableCell className="py-3 pr-3">
                        <div className="flex flex-col">
                          <span className="text-xs font-mono text-foreground/90 whitespace-nowrap">
                            {scene.start_time.split(".")[0]}
                          </span>
                          <span className="text-[10px] font-mono text-muted-foreground">
                            {scene.duration.toFixed(1)}s
                          </span>
                        </div>
                      </TableCell>
                      {/* Shot Type */}
                      <TableCell className="py-3 pr-3">
                        <Badge variant="outline" className="text-[11px] border-primary/40 text-primary bg-primary/5 whitespace-nowrap font-normal">
                          {scene.shot_type}
                        </Badge>
                      </TableCell>
                      {/* Movement */}
                      <TableCell className="py-3 pr-3">
                        <span className="text-xs text-foreground/80 whitespace-nowrap">{scene.camera_movement}</span>
                      </TableCell>
                      {/* Motion Design */}
                      <TableCell className="py-3 pr-3">
                        <span className="text-xs text-foreground/80">{scene.motion_design_style}</span>
                      </TableCell>
                      {/* Color */}
                      <TableCell className="py-3 pr-3">
                        <span className="text-xs text-foreground/80">{scene.color_grading}</span>
                      </TableCell>
                      {/* Composition */}
                      <TableCell className="py-3 pr-3">
                        <span className="text-xs text-foreground/80">{scene.composition}</span>
                      </TableCell>
                      {/* Pacing */}
                      <TableCell className="py-3 pr-3">
                        <PacingTag pacing={scene.pacing} />
                      </TableCell>
                      {/* Score — before critique */}
                      <TableCell className="py-3 text-center">
                        <RatingBadge rating={scene.rating} />
                      </TableCell>
                      {/* Critique */}
                      <TableCell className="py-3 pr-3 min-w-[260px] max-w-[340px]">
                        <p className="text-xs text-foreground/80 leading-relaxed">{scene.critique}</p>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            <p className="text-xs text-muted-foreground mt-2 text-center pb-6">
              Powered by Gemini 2.5 Flash · Scene detection via PySceneDetect + FFmpeg
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
