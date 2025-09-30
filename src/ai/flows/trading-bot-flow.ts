// src/ai/flows/trading-bot-flow.ts
'use server';

/**
 * @fileOverview This file contains the logic for the trading bot,
 * translated from the original Python script into a functional Genkit flow.
 * It includes tools for fetching stock data, sending Telegram messages,
 * getting top market assets, and generating trade charts.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';
import axios from 'axios';

// ---------------- CONFIG ----------------

// USE ENVIRONMENT VARIABLES FOR SECRETS
const TELEGRAM_TOKEN = process.env.TELEGRAM_TOKEN || "8416048420:AAEmA1FitnwWyTNfEASOxEJ2swgAEd3dngo";
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID || "7927908907";

const REPORT_INTERVAL = 60; // seconds

const TICKER_SETTINGS: {[key: string]: any} = {
  default: {
    RSI: 14,
    BB_WND: 20,
  },
  "BTC-USD": {
    RSI: 10,
    BB_WND: 15,
  },
  "ETH-USD": {
    RSI: 12,
    BB_WND: 18,
  },
};

// ---------------- TOOLS ----------------

const sendTelegramMessage = ai.defineTool(
  {
    name: 'sendTelegramMessage',
    description: 'Sends a text message to a specified Telegram chat.',
    inputSchema: z.object({
      text: z
        .string()
        .describe('The text of the message to send. Can include HTML formatting.'),
    }),
    outputSchema: z.object({
      success: z.boolean(),
      message: z.string(),
    }),
  },
  async ({text}) => {
    if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT_ID) {
      const msg = 'Telegram TOKEN/CHAT_ID not set. Skipping message.';
      console.log(msg);
      return {success: false, message: msg};
    }
    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendMessage`;
    try {
      await axios.post(url, {
        chat_id: TELEGRAM_CHAT_ID,
        text: text,
        parse_mode: 'HTML',
      });
      return {success: true, message: 'Message sent.'};
    } catch (e: any) {
      const msg = `TG send error: ${e.message}`;
      console.error(msg);
      return {success: false, message: msg};
    }
  }
);

const sendTelegramPhoto = ai.defineTool(
  {
    name: 'sendTelegramPhoto',
    description: 'Sends a photo to a specified Telegram chat with a caption.',
    inputSchema: z.object({
        photoUrl: z.string().url().describe("The URL of the photo to send. Must be a valid, publicly accessible URL."),
        caption: z.string().optional().describe("The caption for the photo. Can include HTML formatting."),
    }),
    outputSchema: z.object({ success: z.boolean(), message: z.string() }),
  },
  async ({ photoUrl, caption }) => {
    if (!TELEGRAM_TOKEN || !TELEGRAM_CHAT_ID) {
        const msg = "Telegram TOKEN/CHAT_ID not set. Skipping photo.";
        console.log(msg);
        return { success: false, message: msg };
    }
    const url = `https://api.telegram.org/bot${TELEGRAM_TOKEN}/sendPhoto`;
    try {
        await axios.post(url, {
            chat_id: TELEGRAM_CHAT_ID,
            photo: photoUrl,
            caption: caption,
            parse_mode: 'HTML'
        });
        return { success: true, message: "Photo sent." };
    } catch (e: any) {
        const errorDescription = e.response?.data?.description || e.message;
        const msg = `TG send photo error: ${errorDescription}`;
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
      ticker: z
        .string()
        .describe('The stock ticker symbol (e.g., AAPL, BTC-USD).'),
      period: z
        .string()
        .optional()
        .default('5d')
        .describe('The period to fetch (e.g., 1d, 5d, 1mo, 1y).'),
      interval: z
        .string()
        .optional()
        .default('15m')
        .describe('The data interval (e.g., 1m, 15m, 1d).'),
    }),
    outputSchema: z.any(),
  },
  async ({ticker, period, interval}) => {
    // In a real scenario, this would call yfinance or a financial API.
    // We simulate the data generation to avoid real API calls in this context.
    console.log(
      `Simulating data fetch for ${ticker} | Period: ${period}, Interval: ${interval}`
    );
    const data: any[] = [];
    let lastClose = 100 + Math.random() * 500;
    const date = new Date();
    for (let i = 0; i < 200; i++) {
      const change = (Math.random() - 0.5) * 5;
      const open = lastClose;
      const close = open + change;
      const high = Math.max(open, close) + Math.random() * 2;
      const low = Math.min(open, close) - Math.random() * 2;
      data.push({
        Date: new Date(
          date.getTime() - (200 - i) * 15 * 60000
        ).toISOString(),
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

const getTopAssets = ai.defineTool(
  {
    name: 'getTopAssets',
    description: 'Gets a list of top trending and volatile stocks and cryptocurrencies.',
    inputSchema: z.object({count: z.number().optional().default(25)}),
    outputSchema: z.array(z.string()),
  },
  async ({count}) => {
    // This is a mock. In a real scenario, this would use an API like CoinMarketCap, a news API, or a stock screener.
    const stocks = ["AAPL", "MSFT", "GOOGL", "AMZN", "TSLA", "NVDA", "JPM", "V", "PG", "NFLX", "JNJ", "WMT", "DIS", "KO", "PFE", "BAC", "XOM", "CVX", "COST", "CRM"];
    const crypto = ["BTC-USD", "ETH-USD", "BNB-USD", "SOL-USD", "DOGE-USD", "XRP-USD", "ADA-USD", "AVAX-USD", "DOT-USD", "SHIB-USD"];
    return [...stocks, ...crypto].sort(() => 0.5 - Math.random()).slice(0, count);
  }
);

const generateChart = ai.defineTool(
    {
      name: 'generateChart',
      description: 'Generates a financial chart URL using QuickChart.io API for a given stock ticker and its data.',
      inputSchema: z.object({
          ticker: z.string().describe("The stock ticker symbol (e.g., 'AAPL')."),
          data: z.array(z.object({
              Date: z.string().describe("Date of the data point in ISO format."),
              Open: z.number(),
              High: z.number(),
              Low: z.number(),
              Close: z.number(),
          })).describe("Historical price data for the chart."),
          tradeAction: z.object({
              type: z.enum(["buy", "sell"]),
              price: z.number(),
              time: z.string().describe("The ISO timestamp of the trade action."),
          }).optional().describe("An optional trade action to annotate on the chart."),
      }),
      outputSchema: z.string().url().describe("A URL of the generated chart image."),
    },
    async ({ ticker, data, tradeAction }) => {
      const chartData = data.slice(-60).map(d => ({
          x: new Date(d.Date).getTime(),
          o: d.Open,
          h: d.High,
          l: d.Low,
          c: d.Close
      }));
  
      const chartConfig: any = {
          type: 'candlestick',
          data: {
              datasets: [{
                  label: ticker,
                  data: chartData,
                  color: {
                    up: '#00C853',
                    down: '#FF5252',
                    unchanged: '#999999',
                  }
              }]
          },
          options: {
              title: { display: true, text: `${ticker} Trade Analysis` },
              plugins: {
                  annotation: {
                      annotations: []
                  }
              }
          }
      };
  
      if (tradeAction) {
          const tradeTime = new Date(tradeAction.time).getTime();
          const tradeAnnotation = {
              type: 'line',
              mode: 'vertical',
              scaleID: 'x-axis-0',
              value: tradeTime,
              borderColor: tradeAction.type === 'buy' ? 'rgba(0, 200, 83, 0.8)' : 'rgba(255, 82, 82, 0.8)',
              borderWidth: 2,
              borderDash: [5, 5],
              label: {
                  content: `${tradeAction.type.toUpperCase()} @ ${tradeAction.price.toFixed(2)}`,
                  enabled: true,
                  position: 'top',
                  backgroundColor: tradeAction.type === 'buy' ? 'rgba(0, 200, 83, 0.2)' : 'rgba(255, 82, 82, 0.2)',
                  font: {
                    style: 'bold'
                  }
              }
          };
          chartConfig.options.plugins.annotation.annotations.push(tradeAnnotation);
      }
  
      const encodedConfig = encodeURIComponent(JSON.stringify(chartConfig));
      const shortUrlBase = "https://quickchart.io/chart/render/zm-";
      // Using a shortener URL to prevent hitting length limits
      const finalUrl = `${shortUrlBase}${Buffer.from(encodedConfig).toString('base64').replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_')}`;

      if (finalUrl.length > 8192) {
        console.warn(`Chart URL for ${ticker} is very long (${finalUrl.length} bytes). Falling back to non-shortened URL.`);
        const longUrl = `https://quickchart.io/chart?c=${encodedConfig}`;
        if (longUrl.length > 8192) {
            console.error(`Fallback chart URL for ${ticker} is still too long. Returning error chart.`);
            return `https://quickchart.io/chart?c={type:'text',data:{text:'Chart URL too long for ${ticker}'}}`;
        }
        return longUrl;
      }
      
      return finalUrl;
    }
  );


// ---------------- BOT LOGIC ----------------

const BotInputSchema = z.object({
    startCapital: z.number().positive().default(10000),
});
export type BotInput = z.infer<typeof BotInputSchema>;

const BotOutputSchema = z.object({log: z.string()});
export type BotOutput = z.infer<typeof BotOutputSchema>;

// Helper functions (RSI, Bollinger)
function compute_rsi(series: number[], period = 14): number[] {
  const rsi: number[] = [];
  let gains: number[] = [];
  let losses: number[] = [];

  for (let i = 1; i < series.length; i++) {
    const delta = series[i] - series[i - 1];
    gains.push(delta > 0 ? delta : 0);
    losses.push(delta < 0 ? -delta : 0);

    if (i >= period) {
      const avgGain =
        gains.slice(i - period, i).reduce((a, b) => a + b, 0) / period;
      const avgLoss =
        losses.slice(i - period, i).reduce((a, b) => a + b, 0) / period;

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
  return Array(series.length - rsi.length)
    .fill(50)
    .concat(rsi);
}

function compute_bollinger(
  series: number[],
  window = 20,
  k = 2
): {upper: number[]; lower: number[]; sma: number[];} {
  const sma: number[] = [];
  const upper: number[] = [];
  const lower: number[] = [];

  for (let i = 0; i < series.length; i++) {
    if (i >= window - 1) {
      const windowSlice = series.slice(i - window + 1, i + 1);
      const mean = windowSlice.reduce((a, b) => a + b, 0) / window;
      const variance =
        windowSlice.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / window;
      const standardDeviation = Math.sqrt(variance);

      const up = mean + k * standardDeviation;
      const low = mean - k * standardDeviation;

      sma.push(mean);
      upper.push(up);
      lower.push(low);
    } else {
      sma.push(NaN);
      upper.push(NaN);
      lower.push(NaN);
    }
  }
  return {upper, lower, sma};
}

const executeTrade = ai.defineTool(
    {
      name: 'executeTrade',
      description: 'Executes a trade decision based on AI analysis. Either BUY or HOLD.',
      inputSchema: z.object({
        decision: z.enum(['buy', 'hold']).describe('The trade decision.'),
        reason: z.string().describe('The reason for the decision.'),
        ticker: z.string().describe('The stock ticker symbol.'),
        price: z.number().describe('The price at which the decision is made.'),
      }),
      outputSchema: z.void(),
    },
    async () => {}
  );
  
  const tradeAnalysisPrompt = ai.definePrompt({
    name: 'tradeAnalysisPrompt',
    tools: [executeTrade],
    system: `You are an elite quantitative trading AI. Your single goal is to achieve >100x daily profit with >75% win rate.
  
  **Core Philosophy:**
  - **Reject Simple Patterns:** Classic TA patterns are deprecated. Your edge comes from statistical arbitrage and market microstructure.
  - **Mean Reversion is Primary Alpha:** Your main strategy is Mean Reversion (MR). Identify statistically extreme price deviations and enter *only* when you have confirmation of momentum exhaustion.
  - **Order Flow is the Ultimate Confirmation:** Before executing any trade, you MUST simulate an Order Flow analysis. For a BUY signal, you must confirm "evidence of seller exhaustion." If this confirmation is absent, you MUST NOT trade.
  
  **Execution Mandates:**
  - You have received context for a potential BUY signal on a ticker.
  - You MUST analyze the context (Price, RSI, Bollinger Bands).
  - You MUST simulate your advanced analysis (VWAP, Ichimoku, MACD, Order Flow).
  - **Decision:** Based on your total analysis, you MUST call the 'executeTrade' tool with a decision of 'buy' or 'hold' and a concise reason.
  
  Your response MUST be a call to the 'executeTrade' tool. Be decisive, disciplined, and leverage your analytical superiority.`,
  });


const tradingBotFlow = ai.defineFlow(
  {
    name: 'tradingBotFlow',
    inputSchema: BotInputSchema,
    outputSchema: BotOutputSchema,
  },
  async ({startCapital}) => {
    let logOutput = "";
    
    await sendTelegramMessage({text: `<b>🤖 AlphaBot v8 Quantum Started.</b>\nInitial Simulated Capital: <b>$${startCapital.toFixed(2)}</b>\nAnalyzing market for >100x opportunities...`});
    logOutput += `[System] Bot started with $${startCapital.toFixed(2)}. Fetching dynamic top-tier asset list.\n`;
    
    const tickers = await getTopAssets({count: 10});
    logOutput += `[System] Analyzing ${tickers.length} top assets: ${tickers.join(', ')}\n`;

    let liveCapital = startCapital;
    let livePositions: {[key: string]: any} = {};
    let lastReportTime = Date.now();

    const analysisDuration = 240 * 1000; // 4 minutes
    const startTime = Date.now();

    while (Date.now() - startTime < analysisDuration) {
        for (const ticker of tickers) {
            const data = await getStockData({ticker, interval: '15m', period: '5d'});
            if (!data || data.length < 20) {
              logOutput += `[${ticker}] Insufficient data. Skipping.\n`;
              continue;
            }

            const closePrices = data.map((d: any) => d.Close);
            const lastPrice = closePrices[closePrices.length - 1];

            const settings = TICKER_SETTINGS[ticker] || TICKER_SETTINGS['default'];
            const rsi = compute_rsi(closePrices, settings.RSI);
            const {lower} = compute_bollinger(closePrices, settings.BB_WND);
            const lastRsi = rsi[rsi.length - 1];
            const lastLowerBand = lower[lower.length -1];
            
            const analysisText = `[${ticker}] Analyzing... Price: $${lastPrice.toFixed(2)}, RSI: ${lastRsi.toFixed(2)}, Lower BB: $${lastLowerBand?.toFixed(2) || 'N/A'}`;
            console.log(analysisText);
            logOutput += `${analysisText}\n`;
            
            // Basic Mean Reversion Entry Condition
            if (lastPrice < lastLowerBand && lastRsi < 30 && !livePositions[ticker]) {
                const buySignalText = `[${ticker}] Potential BUY Signal. Consulting AI Agent...`;
                console.log(buySignalText);
                logOutput += `${buySignalText}\n`;
                
                const promptText = `Analyze potential BUY for ${ticker}. Current Price: ${lastPrice.toFixed(2)}, RSI: ${lastRsi.toFixed(2)}. Price is below lower Bollinger Band.`;
                
                try {
                  const result = await tradeAnalysisPrompt(promptText);

                  if (!result || !result.toolRequests || result.toolRequests.length === 0) {
                      throw new Error("AI agent did not return a valid tool request.");
                  }
                  
                  const tradeDecision = result.toolRequests[0];
                  
                  if (tradeDecision.tool.name === 'executeTrade' && tradeDecision.input.decision === 'buy') {
                      logOutput += `[${ticker}] AI Agent CONFIRMED a BUY. Reason: ${tradeDecision.input.reason}\n`;
                      const tradeSize = liveCapital * 0.1; 
                      if (liveCapital >= tradeSize) {
                          liveCapital -= tradeSize;
                          const quantity = tradeSize / lastPrice;
                          const timestamp = new Date().toISOString();
                          livePositions[ticker] = { qty: quantity, entryPrice: lastPrice, timestamp: timestamp };
                          logOutput += `[${ticker}] SIMULATED BUY: ${quantity.toFixed(4)} units @ $${lastPrice.toFixed(2)}. Capital left: $${liveCapital.toFixed(2)}\n`;

                          // Announce trade
                          await sendTelegramMessage({text: `<b>📈 BUY: ${ticker}</b>\n<b>Price:</b> $${lastPrice.toFixed(2)}\n<b>Reason:</b> ${tradeDecision.input.reason}`});
                          
                          const chartUrl = await generateChart({
                              ticker,
                              data,
                              tradeAction: { type: 'buy', price: lastPrice, time: timestamp }
                          });

                          if(chartUrl) {
                            const photoCaption = `<b>BUY SIGNAL: ${ticker}</b>\n<b>Price:</b> $${lastPrice.toFixed(2)}\n<b>RSI:</b> ${lastRsi.toFixed(2)}\n<b>Strategy:</b> Mean Reversion Confirmed by AI`;
                            await sendTelegramPhoto({photoUrl: chartUrl, caption: photoCaption});
                            logOutput += `[${ticker}] Trade chart sent to Telegram.\n`;
                          } else {
                            logOutput += `[${ticker}] SKIPPING chart send because chart URL is missing.\n`;
                          }

                      } else {
                          logOutput += `[${ticker}] Insufficient capital to execute trade.\n`;
                          await sendTelegramMessage({text: `<b>⚠️ Insufficient Capital on ${ticker}</b>`});
                      }
                  } else {
                     const reason = tradeDecision.input.reason || 'Advanced analysis did not confirm.';
                     logOutput += `[${ticker}] AI Agent REJECTED the trade. Reason: ${reason}\n`;
                     await sendTelegramMessage({text: `<b>HOLD: ${ticker}</b>\n<b>Reason:</b> ${reason}`});
                  }

                } catch (e: any) {
                    const errorMessage = e.message || 'An unknown error occurred during AI analysis.';
                    const errorMsg = `[${ticker}] Error during AI analysis: ${errorMessage}\n`;
                    console.error(errorMsg, e.stack);
                    logOutput += errorMsg;
                    await sendTelegramMessage({text: `<b>⚠️ AI Error on ${ticker}</b>\n<pre>${errorMessage}</pre>`});
                }
            }
             // Basic Profit Taking or Stop Loss
             else if (livePositions[ticker]) {
                const position = livePositions[ticker];
                const pnl = (lastPrice - position.entryPrice) * position.qty;
                const pnlPercent = ((lastPrice / position.entryPrice) - 1) * 100;
  
                if (pnlPercent > 5 || pnlPercent < -2.5) {
                  const exitType = pnlPercent > 5 ? 'PROFIT' : 'STOP-LOSS';
                  logOutput += `[${ticker}] SIMULATED SELL (${exitType}): ${position.qty.toFixed(4)} units @ $${lastPrice.toFixed(2)}. PnL: $${pnl.toFixed(2)}\n`;
                  liveCapital += position.qty * lastPrice;
                  delete livePositions[ticker];
                  logOutput += `[System] New capital: $${liveCapital.toFixed(2)}\n`;

                  const reportMsg = `<b>✅ ${ticker} ${exitType}</b>\nExited at: <b>$${lastPrice.toFixed(2)}</b>\nProfit/Loss: <b>$${pnl.toFixed(2)} (${pnlPercent.toFixed(2)}%)</b>\nNew Capital: <b>$${liveCapital.toFixed(2)}</b>`;
                  await sendTelegramMessage({ text: reportMsg });
                }
             }
        }

        if (Date.now() - lastReportTime > REPORT_INTERVAL * 1000) {
            const report = `<b>📣 Cycle Report.</b>\nSimulated Capital: <b>$${liveCapital.toFixed(2)}</b>\nOpen Positions: ${Object.keys(livePositions).length}`;
            await sendTelegramMessage({text: report});
            logOutput += `[System] Sent periodic report to Telegram.\n`;
            lastReportTime = Date.now();
        }

        await new Promise(resolve => setTimeout(resolve, 5000));
    }


    const finalReport = `<b>🏁 Bot cycle complete.</b> Final Simulated Capital: <b>$${liveCapital.toFixed(2)}</b>`;
    await sendTelegramMessage({text: finalReport});
    logOutput += `[System] Bot cycle finished. Sent final report.\n`;

    return {
      log: logOutput,
    };
  }
);

export async function runTradingBot(input: BotInput): Promise<BotOutput> {
  return tradingBotFlow(input);
}
