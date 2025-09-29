"use client";

import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Play, StopCircle, LogIn, LogOut, Server, AlertTriangle, Download, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { PythonIcon } from "@/components/icons";

// Mock log entries - in a real scenario, this would come from the bot's execution
const MOCK_LOGS = [
    { type: "info", message: "Bot starting..." },
    { type: "info", message: "Fetching data for 27 tickers..." },
    { type: "info", message: "Data fetch complete." },
    { type: "buy", message: "LIVE BUY (trend|MTA:bullish) BTC-USD qty=0.00156 @ 64100.50 sl=62800.00 tp=68000.00" },
    { type: "info", message: "LIVE BALANCE: Equity: $10050.50 | Cash: $8990.00" },
    { type: "sell", message: "LIVE SELL_SL AAPL @ 170.25 PnL=-$25.50. Capital: $9975.00" },
    { type: "warning", message: "High correlation detected for NVDA. Signal ignored." },
    { type: "info", message: "Risk lowered to 1.0% due to loss streak." },
    { type: "error", message: "Failed to fetch data for DOGE-USD. Retrying..." },
];


export function TradingBot() {
  const [isRunning, setIsRunning] = useState(false);
  const [logs, setLogs] = useState<{type: string, message: string}[]>([]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRunning) {
        setLogs([{type: 'system', message: 'Bot process started.'}]);
        let logIndex = 0;
        interval = setInterval(() => {
            if (logIndex < MOCK_LOGS.length) {
                setLogs(prev => [...prev, MOCK_LOGS[logIndex]]);
                logIndex++;
            } else {
                 setLogs(prev => [...prev, {type: 'system', message: 'Bot cycle finished. Waiting for next interval...'}]);
                 logIndex = 0; // Loop logs for demo
            }
        }, 2000);
    } else {
        if(logs.length > 0) {
            setLogs(prev => [...prev, {type: 'system', message: 'Bot process stopped.'}]);
        }
    }

    return () => clearInterval(interval);
  }, [isRunning]);

  const handleToggleBot = () => {
    setIsRunning(!isRunning);
  };
    
  const handleClearLogs = () => {
    setLogs([]);
  }

  const handleDownloadLog = () => {
    if (logs.length === 0) return;

    const logContent = logs.map(log => `[${log.type.toUpperCase()}] ${log.message}`).join('\n');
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

  const getIcon = (type: string) => {
    switch(type) {
        case 'buy': return <LogIn className="h-4 w-4 text-green-500" />;
        case 'sell': return <LogOut className="h-4 w-4 text-red-500" />;
        case 'info': return <Server className="h-4 w-4 text-blue-500" />;
        case 'error': return <AlertTriangle className="h-4 w-4 text-red-500" />;
        case 'warning': return <AlertTriangle className="h-4 w-4 text-yellow-500" />;
        default: return <Server className="h-4 w-4 text-gray-500" />;
    }
  }


  return (
    <div className="flex flex-col min-h-screen">
       <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b">
        <PythonIcon className="h-8 w-8 text-primary" />
        <h1 className="text-2xl font-semibold font-headline">Python Trading Bot</h1>
      </header>
      <main className="flex-1 flex flex-col gap-6 p-4 sm:p-6">
        <Card className="shadow-lg">
            <CardHeader>
                <div className="flex justify-between items-center">
                    <div>
                        <CardTitle className="font-headline">Bot Control</CardTitle>
                        <CardDescription>
                        Start or stop the live paper-trading bot.
                        </CardDescription>
                    </div>
                    <div className="flex items-center gap-2">
                         <Badge variant={isRunning ? 'default' : 'destructive'} className="text-white">
                            {isRunning ? 'RUNNING' : 'STOPPED'}
                        </Badge>
                        <Button onClick={handleToggleBot} size="lg">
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

        <Card className="flex-1 flex flex-col shadow-lg">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="font-headline">Live Logs</CardTitle>
                <CardDescription>
                  Real-time messages from the trading bot will appear here.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleClearLogs}
                    disabled={logs.length === 0}
                    aria-label="Clear logs"
                    >
                    <Trash2 className="h-5 w-5" />
                </Button>
                <Button
                    variant="ghost"
                    size="icon"
                    onClick={handleDownloadLog}
                    disabled={logs.length === 0}
                    aria-label="Download log"
                    >
                    <Download className="h-5 w-5" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-4">
             <ScrollArea className="flex-1 border rounded-md">
                <div className="p-4 font-mono text-sm">
                    {logs.length > 0 ? (
                        logs.map((log, index) => (
                            <div key={index} className="flex items-start gap-3 mb-2">
                                {getIcon(log.type)}
                                <span className="flex-1">{log.message}</span>
                            </div>
                        ))
                    ) : (
                        <div className="flex items-center justify-center h-full text-muted-foreground">
                            <p>Bot is stopped. Start the bot to see logs.</p>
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
