"use client";

import { useState, useEffect, useRef } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, StopCircle, Trash2, Download, Terminal, Loader } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PythonIcon } from "@/components/icons";
import { runPythonCode } from "@/app/actions";
import { smartBotScript } from "@/lib/smart-bot-script";

export function PythonExecutor() {
  const [isExecuting, setIsExecuting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [detectedLibraries, setDetectedLibraries] = useState<string[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const startAnalysis = async () => {
    setIsExecuting(true);
    setError(null);
    setDetectedLibraries([]);
    setLogs(['[System] Analyzing Python script with AI...']);

    try {
        const result = await runPythonCode({ code: smartBotScript });
        
        if (result.error) {
            setError(result.error);
            setLogs(prev => [...prev, `[Error] ${result.error}`]);
        } else {
            setLogs(prev => [...prev, result.output]);
            setDetectedLibraries(result.libraries);
        }
    } catch (e: any) {
        setError("Failed to run script analysis.");
        setLogs(prev => [...prev, `[Error] Failed to run script analysis: ${e.message}`]);
    } finally {
        setIsExecuting(false);
    }
  };

  const handleClearLogs = () => {
    setLogs([]);
    setError(null);
    setDetectedLibraries([]);
  };

  const handleDownloadLog = () => {
    if (logs.length === 0) return;

    const logContent = logs.map(log => `[${new Date().toISOString()}] ${log}`).join('\n');
    const blob = new Blob([logContent.trim()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "analysis_log.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    // Auto-scroll to the bottom
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [logs]);

  return (
    <div className="flex flex-col min-h-screen bg-gray-900 text-white font-body">
      <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-gray-700">
        <PythonIcon className="h-8 w-8 text-primary" />
        <h1 className="text-2xl font-semibold text-gray-100">Python Playground</h1>
      </header>
      <main className="flex-1 flex flex-col gap-6 p-4 sm:p-6">
        <Card className="shadow-lg bg-gray-800 border-gray-700">
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
              <div className="mb-4 sm:mb-0">
                <CardTitle className="text-white">AI Code Analysis</CardTitle>
                <CardDescription className="text-gray-400">
                  Analyze the Python script to detect required libraries.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                 <Button onClick={startAnalysis} size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground w-48" disabled={isExecuting}>
                  {isExecuting ? (
                    <Loader className="mr-2 h-5 w-5 animate-spin" />
                  ) : (
                    <Play className="mr-2 h-5 w-5" />
                  )}
                  {isExecuting ? "Analyzing..." : "Analyze Script"}
                </Button>
              </div>
            </div>
          </CardHeader>
        </Card>

        <Card className="flex-1 flex flex-col shadow-lg bg-black border-gray-700">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-white flex items-center gap-2">
                  <Terminal />
                  Analysis Logs
                </CardTitle>
                <CardDescription className="text-gray-400 mt-1">
                  Output from the AI analysis process.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleClearLogs}
                  disabled={logs.length === 0}
                  aria-label="Clear logs"
                  className="text-gray-400 hover:text-white hover:bg-gray-700"
                >
                  <Trash2 className="h-5 w-5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleDownloadLog}
                  disabled={logs.length === 0}
                  aria-label="Download log"
                  className="text-gray-400 hover:text-white hover:bg-gray-700"
                >
                  <Download className="h-5 w-5" />
                </Button>
              </div>
            </div>
             {detectedLibraries.length > 0 && (
                <div className="mt-4">
                    <p className="text-sm text-gray-400 mb-2">Detected libraries:</p>
                    <div className="flex flex-wrap gap-2">
                        {detectedLibraries.map(lib => (
                            <Badge key={lib} variant="secondary" className="bg-gray-700 text-gray-300">{lib}</Badge>
                        ))}
                    </div>
                </div>
            )}
          </CardHeader>
          <CardContent className="flex-1 flex flex-col p-0">
            <ScrollArea className="flex-1 bg-black" ref={scrollAreaRef}>
              <div className="p-4 font-mono text-sm whitespace-pre-wrap">
                {logs.length > 0 ? (
                  logs.map((log, index) => (
                    <div key={index} className="flex items-start">
                        <span className="text-gray-500 mr-4 select-none">{String(index + 1).padStart(3, ' ')}</span>
                        <span className="flex-1" dangerouslySetInnerHTML={{ __html: log.replace(/\\n/g, '<br />') }} />
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <p>Press "Analyze Script" to begin.</p>
                  </div>
                )}
              </div>
            </ScrollArea>
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
