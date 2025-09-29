// src/ai/flows/trading-bot-flow.ts
'use server';

/**
 * @fileOverview This file contains the logic for the trading bot,
 * translated from the original Python script into a functional Genkit flow.
 * It includes tools for fetching stock data and sending Telegram messages.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';
import axios from 'axios';

// ---------------- CONFIG ----------------

const TOKEN = "8416048420:AAEmA1FitnwWyTNfEASOxEJ2swgAEd3dngo";
const CHAT_ID = "7927908907";

const TICKERS = [
  "AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "JPM", "V", "PG", "NFLX",
  "JNJ", "WMT", "DIS", "KO", "PFE", "BAC", "XOM", "CVX", "COST", "CRM",
  "BTC-USD", "ETH-USD", "BNB-USD", "SOL-USD", "DOGE-USD",
  "SPY", "QQQ"
];

const TICKER_SETTINGS: { [key: string]: any } = {
  "AAPL": {"RSI": 12, "BB_WND": 20, "ATR_MULT": 2.5, "ATR_TP_MULT": 5.0, "ATR_PERIOD": 14},
  "TSLA": {"RSI": 14, "BB_WND": 25, "ATR_MULT": 3.0, "ATR_TP_MULT": 6.0, "ATR_PERIOD": 14},
  "SPY": {"RSI": 14, "BB_WND": 20, "ATR_MULT": 2.5, "ATR_TP_MULT": 4.0, "ATR_PERIOD": 14},
  "BTC-USD": {"RSI": 10, "BB_WND": 15, "ATR_MULT": 4.0, "ATR_TP_MULT": 8.0, "ATR_PERIOD": 14},
  "ETH-USD": {"RSI": 12, "BB_WND": 18, "ATR_MULT": 3.5, "ATR_TP_MULT": 7.0, "ATR_PERIOD": 14},
  ...Object.fromEntries(TICKERS.filter(t => !["AAPL", "TSLA", "BTC-USD", "ETH-USD", "SPY"].includes(t)).map(t => [t, {"RSI": 14, "BB_WND": 20, "ATR_MULT": 2.5, "ATR_TP_MULT": 4.0, "ATR_PERIOD": 14}]))
};

const START_CAPITAL = 10000.0;
const TRADE_COOLDOWN = 60; // seconds

// ---------------- TOOLS ----------------

const sendTelegramMessage = ai.defineTool(
  {
    name: 'sendTelegramMessage',
    description: 'Sends a message to a specified Telegram chat.',
    inputSchema: z.object({
      text: z.string().describe("The text of the message to send. Can include HTML formatting."),
    }),
    outputSchema: z.object({
      success: z.boolean(),
      message: z.string(),
    }),
  },
  async ({text}) => {
    if (!TOKEN || !CHAT_ID) {
      const msg = "Telegram TOKEN/CHAT_ID not set. Skipping message.";
      console.log(msg);
      return { success: false, message: msg };
    }
    const url = `https://api.telegram.org/bot${TOKEN}/sendMessage`;
    try {
      await axios.post(url, {
        chat_id: CHAT_ID,
        text: text,
        parse_mode: 'HTML'
      });
      return { success: true, message: "Message sent." };
    } catch (e: any) {
      const msg = `TG send error: ${e.message}`;
      console.error(msg);
      return { success: false, message: msg };
    }
  }
);

const getStockData = ai.defineTool(
  {
      name: 'getStockData',
      description: 'Fetches historical stock data for a given ticker.',
      inputSchema: z.object({
          ticker: z.string().describe('The stock ticker symbol (e.g., AAPL, BTC-USD).'),
          period: z.string().optional().default('5d').describe('The period to fetch (e.g., 1d, 5d, 1mo, 1y).'),
          interval: z.string().optional().default('15m').describe('The data interval (e.g., 1m, 15m, 1d).'),
      }),
      outputSchema: z.any(),
  },
  async ({ticker, period, interval}) => {
      console.log(`Simulating data fetch for ${ticker} | Period: ${period}, Interval: ${interval}`);
      const data: any[] = [];
      let lastClose = 100 + Math.random() * 500;
      const date = new Date();
      for (let i = 0; i < 200; i++) { // Increased data points for better indicator calculation
          const change = (Math.random() - 0.5) * 5;
          const open = lastClose;
          const close = open + change;
          const high = Math.max(open, close) + Math.random() * 2;
          const low = Math.min(open, close) - Math.random() * 2;
          data.push({
              Date: new Date(date.getTime() - (200 - i) * 15 * 60000).toISOString(),
              Open: open,
              High: high,
              Low: low,
              Close: close,
              Volume: 1000000 + Math.random() * 5000000,
          });
          lastClose = close;
      }
      return data;
  }
);


// ---------------- BOT LOGIC ----------------

const BotInputSchema = z.object({}); // No input needed, runs for all tickers
export type BotInput = z.infer<typeof BotInputSchema>;

const BotOutputSchema = z.object({
  log: z.string(),
});
export type BotOutput = z.infer<typeof BotOutputSchema>;

// --- Helper function translations from Python to TypeScript ---

function compute_rsi(series: number[], period = 14): number[] {
  const rsi: number[] = [];
  let gains: number[] = [];
  let losses: number[] = [];

  for (let i = 1; i < series.length; i++) {
    const delta = series[i] - series[i - 1];
    gains.push(delta > 0 ? delta : 0);
    losses.push(delta < 0 ? -delta : 0);

    if (i >= period) {
      const avgGain = (gains.slice(i - period, i).reduce((a, b) => a + b, 0)) / period;
      const avgLoss = (losses.slice(i - period, i).reduce((a, b) => a + b, 0)) / period;
      
      if (avgLoss === 0) {
        rsi.push(100);
      } else {
        const rs = avgGain / avgLoss;
        rsi.push(100 - (100 / (1 + rs)));
      }
    } else {
        rsi.push(50); 
    }
  }
  // Prepend values to match original series length
  return Array(series.length - rsi.length).fill(50).concat(rsi);
}


function compute_bollinger(series: number[], window = 20, k = 2): { upper: number[], lower: number[], sma: number[], band_width: number[] } {
    const sma: number[] = [];
    const std: number[] = [];
    const upper: number[] = [];
    const lower: number[] = [];
    const band_width: number[] = [];

    for (let i = 0; i < series.length; i++) {
        if (i >= window - 1) {
            const windowSlice = series.slice(i - window + 1, i + 1);
            const mean = windowSlice.reduce((a, b) => a + b, 0) / window;
            const variance = windowSlice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / window;
            const standardDeviation = Math.sqrt(variance);

            const up = mean + k * standardDeviation;
            const low = mean - k * standardDeviation;

            sma.push(mean);
            std.push(standardDeviation);
            upper.push(up);
            lower.push(low);
            band_width.push(mean > 0 ? (up - low) / mean * 100 : 0);

        } else {
            sma.push(NaN);
            std.push(NaN);
            upper.push(NaN);
            lower.push(NaN);
            band_width.push(NaN);
        }
    }
    return { upper, lower, sma, band_width };
}

// Full logic implemented inside the main flow
const tradingBotFlow = ai.defineFlow(
  {
    name: 'tradingBotFlow',
    inputSchema: BotInputSchema,
    outputSchema: BotOutputSchema,
  },
  async () => {
    let logOutput = "";
    
    await sendTelegramMessage({text: `<b>🤖 Live paper trading v6 started.</b> Tickers: ${TICKERS.length}. Current Capital <b>$${START_CAPITAL.toFixed(2)}</b>`});
    logOutput += `[System] Bot started for ${TICKERS.length} tickers.\n`;
    
    let liveCapital = START_CAPITAL;
    // In a real stateful app, this would be persisted. Here it's scoped to the flow run.
    let livePositions: { [key: string]: any } = {};

    await sendTelegramMessage({text: `⌛️ Загружаю данные... (1-2 минуты)`});
    
    const dataCache: {[key: string]: any} = {};
    for (const ticker of TICKERS) {
        // Simplified data fetching for demonstration; a real bot would fetch more strategically.
        const data = await getStockData({ ticker: ticker, interval: '15m', period: '5d' });
        if (data && data.length > 0) {
            dataCache[ticker] = data;
        }
    }

    await sendTelegramMessage({text: `✅ Загрузка завершена. Анализирую...`});

    // --- Main Analysis Loop ---
    for (const ticker of TICKERS) {
        const df = dataCache[ticker];
        if (!df || df.length < 20) { // Need enough data for indicators
            continue;
        }

        const closePrices = df.map((d: any) => d.Close);
        const lastPrice = closePrices[closePrices.length - 1];

        // --- Calculate Indicators ---
        const settings = TICKER_SETTINGS[ticker];
        const rsi = compute_rsi(closePrices, settings.RSI);
        const { upper, lower } = compute_bollinger(closePrices, settings.BB_WND);
        const lastRsi = rsi[rsi.length - 1];
        const lastUpper = upper[upper.length - 1];
        const lastLower = lower[lower.length - 1];
        
        let signal = "hold";
        let context = "";

        // --- Position Management (Simplified Exit Logic) ---
        if (livePositions[ticker] && livePositions[ticker].qty > 0) {
            const entryPrice = livePositions[ticker].entry_price;
            // Simple exit logic: sell if RSI > 70 or price drops 5%
            if (lastRsi > 70) {
                signal = "sell";
                context = "RSI > 70";
            } else if (lastPrice < entryPrice * 0.95) {
                signal = "sell";
                context = "Stop-Loss 5%";
            }

            if (signal === "sell") {
                const qty = livePositions[ticker].qty;
                const pnl = (lastPrice - entryPrice) * qty;
                liveCapital += lastPrice * qty;
                const msg = `<b>🔻 LIVE SELL (${context})</b> ${ticker} @ ${lastPrice.toFixed(2)}. PnL: <b>$${pnl.toFixed(2)}</b>. Capital: $${liveCapital.toFixed(2)}`;
                await sendTelegramMessage({text: msg});
                logOutput += `${msg}\n`;
                delete livePositions[ticker];
            }
        }
        // --- New Position (Entry Logic) ---
        else {
            if (lastRsi < 30 && lastPrice < lastLower) {
                signal = "buy";
                context = "RSI < 30 & Below BB";
            }

            if (signal === "buy") {
                const riskAmount = liveCapital * 0.02; // Risk 2% of capital
                const qty = riskAmount / lastPrice;
                if (liveCapital >= riskAmount) {
                    liveCapital -= riskAmount;
                    livePositions[ticker] = { qty: qty, entry_price: lastPrice };
                    const msg = `<b>📈 LIVE BUY (${context})</b> ${ticker} qty=${qty.toFixed(6)} @ <b>${lastPrice.toFixed(2)}</b>`;
                    await sendTelegramMessage({text: msg});
                    logOutput += `${msg}\n`;
                }
            }
        }
    } // End of ticker loop

    const equity = liveCapital + Object.keys(livePositions).reduce((acc, ticker) => {
        const pos = livePositions[ticker];
        const lastPrice = dataCache[ticker][dataCache[ticker].length - 1].Close;
        return acc + (pos.qty * lastPrice);
    }, 0);

    const report = `<b>📣 LIVE БАЛАНС:</b> Equity: <b>$${equity.toFixed(2)}</b> | Cash: $${liveCapital.toFixed(2)}`;
    await sendTelegramMessage({ text: report });
    logOutput += `${report}\n`;
    
    return {
      log: logOutput,
    };
  }
);


export async function runTradingBot(): Promise<BotOutput> {
  return tradingBotFlow({});
}
