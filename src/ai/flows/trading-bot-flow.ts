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

const TOKEN = process.env.TELEGRAM_TOKEN || ""; // It's better to use environment variables
const CHAT_ID = process.env.TELEGRAM_CHAT_ID || "";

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

// A simplified tool to get historical data. A real implementation would use a proper financial data API.
const getStockData = ai.defineTool(
  {
      name: 'getStockData',
      description: 'Fetches historical stock data for a given ticker.',
      inputSchema: z.object({
          ticker: z.string().describe('The stock ticker symbol (e.g., AAPL, BTC-USD).'),
          period: z.string().optional().default('5d').describe('The period to fetch (e.g., 1d, 5d, 1mo, 1y).'),
          interval: z.string().optional().default('15m').describe('The data interval (e.g., 1m, 15m, 1d).'),
      }),
      outputSchema: z.any(), // In a real scenario, this would be a strict schema.
  },
  async ({ticker, period, interval}) => {
      // This is a placeholder. In a real-world scenario, you would call a real financial data API.
      // We'll simulate a response that looks like a yfinance dataframe.
      console.log(`Simulating data fetch for ${ticker} | Period: ${period}, Interval: ${interval}`);
      // Generate some random data for demonstration
      const data: any[] = [];
      let lastClose = 100 + Math.random() * 500;
      const date = new Date();
      for (let i = 0; i < 100; i++) {
          const change = (Math.random() - 0.5) * 5;
          const open = lastClose;
          const close = open + change;
          const high = Math.max(open, close) + Math.random() * 2;
          const low = Math.min(open, close) - Math.random() * 2;
          data.push({
              Date: new Date(date.getTime() - (100 - i) * 15 * 60000).toISOString(),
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

const BotInputSchema = z.object({
  ticker: z.string().describe('The ticker symbol to analyze.'),
});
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
        rsi.push(50); // Using 50 as a neutral placeholder
    }
  }
  return rsi;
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
            sma.push(0);
            std.push(0);
            upper.push(0);
            lower.push(0);
            band_width.push(0);
        }
    }

    return { upper, lower, sma, band_width };
}

const tradingBotPrompt = ai.definePrompt({
    name: 'tradingBotPrompt',
    system: `You are an expert trading bot. You will be given a ticker to analyze.
             Your role is to simulate the execution of a trading strategy for that ticker and report the actions taken.
             You have access to tools to fetch data and send messages.
             The user has started the bot for a specific ticker. You must now run the main trading loop for that ticker.
             Simulate the bot's live loop: fetch data, analyze it, manage a simulated position, and generate reports.
             Send key events like starting the bot, buying/selling, and periodic reports to Telegram.
             Your final output should be a log of all actions taken.`,
    input: {
        schema: z.object({
            ticker: z.string(),
        }),
    },
    tools: [sendTelegramMessage, getStockData],
    output: {
        schema: z.object({
            actions: z.array(z.string()).describe("A log of actions taken by the bot during its execution loop for the given ticker.")
        })
    }
});


const tradingBotFlow = ai.defineFlow(
  {
    name: 'tradingBotFlow',
    inputSchema: BotInputSchema,
    outputSchema: BotOutputSchema,
  },
  async (input) => {
    // This flow will now orchestrate the bot's logic using the prompt and tools.
    await sendTelegramMessage({text: `<b>🤖 Live paper trading v6 started for ${input.ticker}.</b>`});

    // The prompt will now handle the simulation of the loop.
    // In a real scenario, this would be a long-running process, but here we simulate one cycle.
    const llmResponse = await tradingBotPrompt(input);

    // For this example, we just return the log of simulated actions.
    const logOutput = llmResponse.output?.actions.join('\\n') || "No actions taken in this cycle.";

    await sendTelegramMessage({text: `<b>🏁 Bot cycle for ${input.ticker} complete.</b>\n${logOutput}`});

    return {
      log: `[System] Trading bot flow initiated for ${input.ticker}.\n${logOutput}`,
    };
  }
);


export async function runTradingBot(input: BotInput): Promise<BotOutput> {
  return tradingBotFlow(input);
}
