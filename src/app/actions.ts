"use server";

import { z } from "zod";
import { runTradingBot } from "@/ai/flows/trading-bot-flow";


export async function runPythonCode(input: { code: string }) {
  // This function will now call the real (translated) bot logic.
  // The 'code' input is no longer directly used, but kept for compatibility
  // with the frontend component for now.

  const startTime = Date.now();

  try {
    // We will expand the input and output types as we build the flow.
    const result = await runTradingBot({});
    const endTime = Date.now();
    const executionTime = (endTime - startTime) / 1000;

    return {
      libraries: [], // This is now handled within the TypeScript flow.
      output: result.log,
      error: null,
      executionTime: parseFloat(executionTime.toFixed(2)),
    };
  } catch (e) {
    const endTime = Date.now();
    const executionTime = (endTime - startTime) / 1000;
    return {
      libraries: [],
      output: "",
      error: "An error occurred while running the trading bot flow.",
      executionTime: parseFloat(executionTime.toFixed(2)),
    };
  }
}
