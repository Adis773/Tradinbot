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
import { Play, StopCircle, Trash2, Download } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PythonIcon } from "@/components/icons";

// Mock log entries based on the user's script
const BOT_SCRIPT_LOGS = [
    { "type": "system", "message": "🤖 Live paper trading v6 started. Tickers: 27. Current Capital $10000.00" },
    { "type": "system", "message": "⌛️ Загружаю данные... (1-2 минуты)" },
    { "type": "system", "message": "✅ Загрузка завершена. Анализирую..." },
    { "type": "buy", "message": "📈 LIVE BUY (trend|MTA:bullish) BTC-USD qty=0.001560 @ 64100.5000 sl=62800.0000 tp=68000.0000" },
    { "type": "info", "message": "📣 LIVE БАЛАНС: Equity: $10050.50 | Cash: $8990.00" },
    { "type": "report", "message": "📊 РАСШИРЕННЫЙ ОТЧЕТ 📊\nТекущий капитал: $10050.50 (Начальный: $10000.00)\nОбщее кол-во сделок: 1\n—\n**Процент побед (Win Rate):** 100.0%\n**Профит-фактор (PF):** inf\n**Макс. просадка (MDD):** $0.00\n**Соотношение Риск/Прибыль:** 1.00\n—\nДинамический риск на сделку: 2.0%" },
    { "type": "sell", "message": "🔻 LIVE SELL_SL AAPL @ 170.2500 PnL=-$25.50. Capital: $9975.00" },
    { "type": "risk", "message": "🚨 **Риск снижен:** Обнаружена серия из 3 убытков. Новый риск на сделку: 1.0%" },
    { "type": "info", "message": "📣 LIVE БАЛАНС: Equity: $9950.00 | Cash: $9950.00" },
    { "type": "system", "message": "Bot cycle finished. Waiting for next interval..." }
];


export function PythonExecutor() {
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<{type: string, message: string}[]>([]);
  const scrollAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning) {
        setLogs([{type: 'system', message: 'Starting bot execution...'}]);
        let logIndex = 0;
        interval = setInterval(() => {
            setLogs(prev => [...prev, BOT_SCRIPT_LOGS[logIndex]]);
            logIndex = (logIndex + 1) % BOT_SCRIPT_LOGS.length; // Loop logs
        }, 3000); // Simulate logs every 3 seconds
    } else {
        if(logs.length > 1) { // Check if there's more than the initial start message
            setLogs(prev => [...prev, {type: 'system', message: 'Bot process stopped.'}]);
        }
    }

    return () => clearInterval(interval);
  }, [isRunning, logs.length]);

  useEffect(() => {
    // Auto-scroll to the bottom
    if (scrollAreaRef.current) {
        const viewport = scrollAreaRef.current.querySelector('div[data-radix-scroll-area-viewport]');
        if (viewport) {
            viewport.scrollTop = viewport.scrollHeight;
        }
    }
  }, [logs]);

  const handleToggleBot = () => {
    setIsRunning(!isRunning);
  };
    
  const handleClearLogs = () => {
    setLogs([]);
  }

  const handleDownloadLog = () => {
    if (logs.length === 0) return;

    const logContent = logs.map(log => `[${new Date().toISOString()}] [${log.type.toUpperCase()}] ${log.message.replace(/<[^>]*>?/gm, '')}`).join('\n');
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

  const getLogColor = (type: string) => {
    switch(type) {
        case 'buy': return "text-green-400";
        case 'sell': return "text-red-400";
        case 'info': return "text-blue-400";
        case 'report': return "text-cyan-400";
        case 'risk': return "text-yellow-400";
        case 'error': return "text-red-500 font-bold";
        case 'system': return "text-gray-400";
        default: return "text-gray-200";
    }
  }

  return (
    <div className="flex flex-col min-h-screen bg-gray-900 text-white">
       <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b border-gray-700">
        <PythonIcon className="h-8 w-8 text-sky-400" />
        <h1 className="text-2xl font-semibold">Python Trading Bot</h1>
      </header>
      <main className="flex-1 flex flex-col gap-6 p-4 sm:p-6">
        <Card className="shadow-lg bg-gray-800 border-gray-700">
            <CardHeader>
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle className="text-white">Bot Control</CardTitle>
                        <CardDescription className="text-gray-400">
                            Start or stop the live paper-trading bot execution.
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                         <Badge variant={isRunning ? 'default' : 'destructive'} className={isRunning ? 'bg-green-600' : 'bg-red-600'}>
                            {isRunning ? 'RUNNING' : 'STOPPED'}
                        </Badge>
                        <Button onClick={handleToggleBot} size="lg" className="bg-sky-600 hover:bg-sky-700">
                            {isRunning ? (
                                <StopCircle className="mr-2 h-5 w-5" />
                            ) : (
                                <Play className="mr-2 h-5 w-5" />
                            )}
                            {isRunning ? "Stop Bot" : "Start Bot"}
                        </Button>
                    </div>
                </div>
            </CardHeader>
        </Card>

        <Card className="flex-1 flex flex-col shadow-lg bg-black border-gray-700">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="text-white">Execution Logs</CardTitle>
                <CardDescription className="text-gray-400">
                  Real-time output from the Python script.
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
          <CardContent className="flex-1 flex flex-col">
             <ScrollArea className="flex-1 bg-black rounded-md" ref={scrollAreaRef}>
                <div className="p-4 font-mono text-sm whitespace-pre-wrap">
                    {logs.length > 0 ? (
                        logs.map((log, index) => (
                            <div key={index} className={`flex items-start gap-3 mb-1 ${getLogColor(log.type)}`}>
                                <span className="text-gray-500 select-none">{String(index + 1).padStart(3, ' ')}</span>
                                <span className="flex-1" dangerouslySetInnerHTML={{ __html: log.message.replace(/\n/g, '<br />') }} />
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
