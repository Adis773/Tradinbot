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
import { Play, Download, Terminal, Loader, Bot, Trash2 } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { runTradingBotAction } from "@/app/actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function PythonExecutor() {
  const [isExecuting, setIsExecuting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [ticker, setTicker] = useState("AAPL");
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  const startBot = async () => {
    setIsExecuting(true);
    setError(null);
    setLogs([`[System] Starting trading bot for ${ticker}...`]);

    try {
        const result = await runTradingBotAction({ ticker });
        
        if (result.error) {
            setError(result.error);
            setLogs(prev => [...prev, `[Error] ${result.error}`]);
        } else {
            setLogs(prev => [...prev, result.log]);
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
    a.download = "bot_log.txt";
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

  return (
    <div className="flex flex-col min-h-screen bg-gray-900 text-white font-body">
      <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-gray-700">
        <Bot className="h-8 w-8 text-primary" />
        <h1 className="text-2xl font-semibold text-gray-100">Trading Bot Playground</h1>
      </header>
      <main className="flex-1 flex flex-col gap-6 p-4 sm:p-6">
        <Card className="shadow-lg bg-gray-800 border-gray-700">
          <CardHeader>
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center">
              <div className="mb-4 sm:mb-0">
                <CardTitle className="text-white">Trading Bot Control</CardTitle>
                <CardDescription className="text-gray-400">
                  Configure and run the trading bot.
                </CardDescription>
              </div>
              <div className="flex items-center gap-4">
                 <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="ticker" className="text-gray-400">Ticker</Label>
                    <Input 
                        id="ticker" 
                        type="text" 
                        placeholder="e.g., AAPL" 
                        value={ticker} 
                        onChange={(e) => setTicker(e.target.value.toUpperCase())}
                        className="bg-gray-900 border-gray-600 text-white w-32"
                        disabled={isExecuting}
                    />
                 </div>
                 <Button onClick={startBot} size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground w-48 self-end" disabled={isExecuting}>
                  {isExecuting ? (
                    <Loader className="mr-2 h-5 w-5 animate-spin" />
                  ) : (
                    <Play className="mr-2 h-5 w-5" />
                  )}
                  {isExecuting ? "Running..." : "Start Bot"}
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
                  Bot Logs
                </CardTitle>
                <CardDescription className="text-gray-400 mt-1">
                  Live output from the trading bot.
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
                    <p>Enter a ticker and press "Start Bot" to begin.</p>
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
