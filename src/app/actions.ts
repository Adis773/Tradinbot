"use server";

import { suggestMissingLibraries } from "@/ai/flows/suggest-missing-libraries";
import { runTradingBot } from "@/ai/flows/trading-bot-flow";

export async function runPythonCode(input: { code: string }) {
  const startTime = Date.now();

  try {
    const result = await suggestMissingLibraries({ code: input.code });
    const endTime = Date.now();
    const executionTime = (endTime - startTime) / 1000;

    return {
      libraries: result.missingLibraries,
      output: `[AI Analysis Complete]\n\nThe following libraries were detected in the script: \n- ${result.missingLibraries.join('\n- ')}`,
      error: null,
      executionTime: parseFloat(executionTime.toFixed(2)),
    };
  } catch (e: any) {
    const endTime = Date.now();
    const executionTime = (endTime - startTime) / 1000;
    return {
      libraries: [],
      output: "",
      error: `An error occurred during AI analysis: ${e.message}`,
      executionTime: parseFloat(executionTime.toFixed(2)),
    };
  }
}

export async function runTradingBotAction(input: { ticker: string }) {
    const startTime = Date.now();
    try {
        const result = await runTradingBot({ ticker: input.ticker });
        const endTime = Date.now();
        const executionTime = (endTime - startTime) / 1000;

        return {
            log: result.log,
            error: null,
            executionTime: parseFloat(executionTime.toFixed(2)),
        };
    } catch (e: any) {
        const endTime = Date.now();
        const executionTime = (endTime - startTime) / 1000;
        return {
            log: "",
            error: `An error occurred during bot execution: ${e.message}`,
            executionTime: parseFloat(executionTime.toFixed(2)),
        };
    }
}
