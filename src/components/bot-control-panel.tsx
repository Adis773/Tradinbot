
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Play, Download, Terminal, Loader, Bot, Trash2, Power, Zap, DollarSign } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { runTradingBotAction } from "@/app/actions";
import { Badge } from "./ui/badge";

export function BotControlPanel() {
  const [isExecuting, setIsExecuting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const [elapsedTime, setElapsedTime] = useState(0);
  const [startCapital, setStartCapital] = useState("10000");

  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isExecuting) {
      setElapsedTime(0);
      timer = setInterval(() => {
        setElapsedTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [isExecuting]);


  const startBot = async () => {
    const capital = parseFloat(startCapital);
    if (isNaN(capital) || capital <= 0) {
      setError("Please enter a valid starting capital.");
      return;
    }

    setIsExecuting(true);
    setError(null);
    setLogs([`[System] Initializing AlphaBot v8 Quantum with a simulated capital of $${capital.toFixed(2)}. This may take up to 4 minutes.`]);

    try {
        const result = await runTradingBotAction({ startCapital: capital });
        
        if (result.error) {
            setError(result.error);
            setLogs(prev => [...prev, `[Error] ${result.error}`]);
        } else {
            const newLogs = result.log.split('\n').filter(line => line.trim() !== '');
            setLogs(prev => [...prev, ...newLogs, '[System] Bot has completed its execution cycle.']);
        }
    } catch (e: any) {
        const errText = `Failed to run bot: ${e.message}`;
        setError(errText);
        setLogs(prev => [...prev, `[Error] ${errText}`]);
    } finally {
        setIsExecuting(false);
    }
  };

  const handleClearLogs = () => {
    setLogs([]);
    setError(null);
  };

  const handleDownloadLog = () => {
    if (logs.length === 0) return;

    const logContent = logs.map(log => `[${new Date().toISOString()}] ${log}`).join('\n');
    const blob = new Blob([logContent.trim()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "alphabot_log.txt";
    document.body.appendChild(a);
a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [logs]);

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60).toString().padStart(2, '0');
    const secs = (seconds % 60).toString().padStart(2, '0');
    return `${mins}:${secs}`;
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-900 text-white font-sans">
      <header className="flex items-center justify-between gap-3 px-4 sm:px-6 py-4 border-b border-gray-700/50 shadow-lg">
        <div className="flex items-center gap-3">
          <Bot className="h-8 w-8 text-primary" />
          <h1 className="text-2xl font-semibold text-gray-100">AlphaBot v8 Quantum</h1>
        </div>
        <div className="flex items-center gap-4">
            <Badge variant={isExecuting ? "default" : "secondary"} className="h-8 text-sm gap-2 border-none bg-opacity-50">
                {isExecuting ? <Zap className="h-4 w-4 text-green-400 animate-pulse" /> : <Power className="h-4 w-4 text-red-500" />}
                {isExecuting ? 'ACTIVE' : 'OFFLINE'}
            </Badge>
            {isExecuting && (
                 <div className="font-mono text-lg text-gray-300 bg-gray-800/50 px-3 py-1 rounded-md">
                    {formatTime(elapsedTime)}
                </div>
            )}
        </div>
      </header>
      <main className="flex-1 flex flex-col gap-6 p-4 sm:p-6">
        <Card className="shadow-lg bg-gray-800/50 border-gray-700/50">
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
              <div className="mb-4 sm:mb-0">
                <CardTitle className="text-white">Control Panel</CardTitle>
                <CardDescription className="text-gray-400">
                  Configure and launch the autonomous market analysis cycle.
                </CardDescription>
              </div>
              <div className="flex items-center gap-4">
                <div className="grid w-full max-w-sm items-center gap-1.5">
                  <Label htmlFor="capital" className="text-gray-300">Simulated Start Capital</Label>
                  <div className="relative">
                    <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-gray-400" />
                    <Input 
                      type="number" 
                      id="capital" 
                      placeholder="e.g., 10000"
                      value={startCapital}
                      onChange={(e) => setStartCapital(e.target.value)}
                      disabled={isExecuting}
                      className="pl-10 bg-gray-900/50 border-gray-600 focus:ring-primary text-white"
                    />
                  </div>
                </div>
                 <Button onClick={startBot} size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground w-64 h-14 text-lg self-end shadow-lg shadow-primary/20" disabled={isExecuting}>
                  {isExecuting ? (
                    <Loader className="mr-2 h-6 w-6 animate-spin" />
                  ) : (
                    <Play className="mr-2 h-6 w-6" />
                  )}
                  {isExecuting ? "Cycle in Progress..." : "Launch Analysis Cycle"}
                </Button>
              </div>
            </div>
          </CardHeader>
        </Card>

        <Card className="flex-1 flex flex-col shadow-lg bg-black/50 border-gray-700/50">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-white flex items-center gap-2">
                  <Terminal />
                  Execution Log
                </CardTitle>
                <CardDescription className="text-gray-400 mt-1">
                  Live data stream from the bot's analysis engine.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleClearLogs}
                  disabled={logs.length === 0 || isExecuting}
                  aria-label="Clear logs"
                  className="text-gray-400 hover:text-white hover:bg-gray-700"
                >
                  <Trash2 className="h-5 w-5" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={handleDownloadLog}
                  disabled={logs.length === 0 || isExecuting}
                  aria-label="Download log"
                  className="text-gray-400 hover:text-white hover:bg-gray-700"
                >
                  <Download className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col p-0">
            <ScrollArea className="flex-1 bg-black" ref={scrollAreaRef}>
              <div className="p-4 font-mono text-sm whitespace-pre-wrap">
                {logs.length > 0 ? (
                  logs.map((log, index) => (
                    <div key={index} className="flex items-start">
                        <span className="text-gray-600 mr-4 select-none">{String(index + 1).padStart(3, ' ')}</span>
                        <span className="flex-1" dangerouslySetInnerHTML={{ __html: log.replace(/\[/g, '<span class="text-gray-500">[</span>').replace(/\]/g, '<span class="text-gray-500">]</span>').replace(/(Analyzing|BUY|SELL|PROFIT|STOP-LOSS|CONFIRMED|REJECTED|Error|System|AI Error|SKIPPING|SIMULATED BUY|SIMULATED SELL|HOLD)/g, (match) => {
                            switch(match) {
                                case 'Analyzing': return `<span class="text-cyan-400">${match}</span>`;
                                case 'SIMULATED BUY': return `<span class="text-green-400 font-bold">${match}</span>`;
                                case 'BUY': return `<span class="text-green-400 font-bold">${match}</span>`;
                                case 'SIMULATED SELL': return `<span class="text-red-400 font-bold">${match}</span>`;
                                case 'SELL': return `<span class="text-red-400 font-bold">${match}</span>`;
                                case 'PROFIT': return `<span class="text-green-300">${match}</span>`;
                                case 'STOP-LOSS': return `<span class="text-red-300">${match}</span>`;
                                case 'CONFIRMED': return `<span class="text-green-500 font-bold">${match}</span>`;
                                case 'REJECTED': return `<span class="text-yellow-500">${match}</span>`;
                                case 'HOLD': return `<span class="text-yellow-500">${match}</span>`;
                                case 'Error': return `<span class="text-red-500 font-bold">${match}</span>`;
                                case 'AI Error': return `<span class="text-red-400 font-bold">${match}</span>`;
                                case 'SKIPPING': return `<span class="text-yellow-600">${match}</span>`;
                                case 'System': return `<span class="text-purple-400">${match}</span>`;
                                default: return match;
                            }
                        }) }} />
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <p>Awaiting launch command to begin analysis cycle.</p>
                  </div>
                )}
                 {error && (
                  <div className="mt-4 p-4 bg-red-900/50 border border-red-500/50 rounded-md text-red-300">
                    <p className="font-bold">Execution Error:</p>
                    <p>{error}</p>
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
