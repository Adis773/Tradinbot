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
  const [isRunning, setIsRunning] = useState(false);
  const [isExecuting, setIsExecuting] = useState(false);
  const [logs, setLogs] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [detectedLibraries, setDetectedLibraries] = useState<string[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const botIntervalRef = useRef<NodeJS.Timeout | null>(null);

  const BOT_SCRIPT_LOGS = [
      "🤖 Live paper trading v6 started. Tickers: 27. Current Capital $10000.00",
      "⌛️ Загружаю данные... (1-2 минуты)",
      "✅ Загрузка завершена. Анализирую...",
      "📈 LIVE BUY (trend|MTA:bullish) BTC-USD qty=0.001560 @ 64100.5000 sl=62800.0000 tp=68000.0000",
      "📣 LIVE БАЛАНС: Equity: $10050.50 | Cash: $8990.00",
      "📊 РАСШИРЕННЫЙ ОТЧЕТ 📊\nТекущий капитал: $10050.50 (Начальный: $10000.00)\nОбщее кол-во сделок: 1\n—\n**Процент побед (Win Rate):** 100.0%\n**Профит-фактор (PF):** inf\n**Макс. просадка (MDD):** $0.00\n**Соотношение Риск/Прибыль:** 1.00\n—\nДинамический риск на сделку: 2.0%",
      "🔻 LIVE SELL_SL AAPL @ 170.2500 PnL=-$25.50. Capital: $9975.00",
      "🚨 **Риск снижен:** Обнаружена серия из 3 убытков. Новый риск на сделку: 1.0%",
      "📣 LIVE БАЛАНС: Equity: $9950.00 | Cash: $9950.00",
      "Bot cycle finished. Waiting for next interval..."
  ];

  const startBot = async () => {
    setIsExecuting(true);
    setError(null);
    setLogs(['[System] Starting bot execution...']);
    
    try {
        const result = await runPythonCode({ code: smartBotScript });
        setIsExecuting(false);
        if(result.error) {
            setError(result.error);
            setLogs(prev => [...prev, `[Error] ${result.error}`]);
            setIsRunning(false);
        } else {
            setDetectedLibraries(result.libraries);
            setLogs(prev => [...prev, '[System] AI analysis complete. Required libraries detected.']);
            setLogs(prev => [...prev, '[System] Simulating bot execution...']);
            setIsRunning(true);

            let logIndex = 0;
            botIntervalRef.current = setInterval(() => {
                setLogs(prev => [...prev, `[Bot] ${BOT_SCRIPT_LOGS[logIndex]}`]);
                logIndex = (logIndex + 1) % BOT_SCRIPT_LOGS.length; // Loop logs
            }, 3000); // Simulate logs every 3 seconds
        }
    } catch (e: any) {
        setIsExecuting(false);
        setError("Failed to run script.");
        setLogs(prev => [...prev, `[Error] Failed to run script: ${e.message}`]);
        setIsRunning(false);
    }
  };

  const stopBot = () => {
    if (botIntervalRef.current) {
        clearInterval(botIntervalRef.current);
        botIntervalRef.current = null;
    }
    if (logs.length > 1 && isRunning) { // Only add stop message if it was running
        setLogs(prev => [...prev, '[System] Bot process stopped.']);
    }
    setIsRunning(false);
  }

  const handleToggleBot = () => {
    if (isRunning) {
        stopBot();
    } else {
        startBot();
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
    a.download = "trading_bot_log.txt";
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

  useEffect(() => {
    // Cleanup interval on component unmount
    return () => {
      if (botIntervalRef.current) {
        clearInterval(botIntervalRef.current);
      }
    };
  }, []);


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
                <CardTitle className="text-white">Bot Control</CardTitle>
                <CardDescription className="text-gray-400">
                  Start or stop the live paper-trading bot simulation.
                </CardDescription>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={isRunning ? 'default' : 'destructive'} className={isRunning ? 'bg-green-600' : 'bg-red-600'}>
                  {isRunning ? 'RUNNING' : 'STOPPED'}
                </Badge>
                <Button onClick={handleToggleBot} size="lg" className="bg-primary hover:bg-primary/90 text-primary-foreground w-36" disabled={isExecuting}>
                  {isExecuting ? (
                    <Loader className="mr-2 h-5 w-5 animate-spin" />
                  ) : isRunning ? (
                    <StopCircle className="mr-2 h-5 w-5" />
                  ) : (
                    <Play className="mr-2 h-5 w-5" />
                  )}
                  {isExecuting ? "Starting..." : isRunning ? "Stop Bot" : "Start Bot"}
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
                  Execution Logs
                </CardTitle>
                <CardDescription className="text-gray-400 mt-1">
                  Real-time output from the Python script simulation.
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
                        <span className="flex-1" dangerouslySetInnerHTML={{ __html: log.replace(/\n/g, '<br />') }} />
                    </div>
                  ))
                ) : (
                  <div className="flex items-center justify-center h-full text-gray-500">
                    <p>Bot is stopped. Press "Start Bot" to begin execution.</p>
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
