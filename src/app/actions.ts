"use server";

import { z } from "zod";
import { suggestMissingLibraries } from "@/ai/flows/suggest-missing-libraries";

const runCodeSchema = z.object({
  code: z.string(),
});

export async function runPythonCode(input: { code: string }) {
  const validatedInput = runCodeSchema.safeParse(input);

  if (!validatedInput.success) {
    return {
      libraries: [],
      output: "",
      error: "Invalid input.",
      executionTime: 0,
    };
  }

  const { code } = validatedInput.data;
  const startTime = Date.now();

  try {
    const { missingLibraries } = await suggestMissingLibraries({ code });

    // Simulate library installation and code execution
    await new Promise((resolve) => setTimeout(resolve, 1500 + Math.random() * 1000));

    const endTime = Date.now();
    const executionTime = (endTime - startTime) / 1000;

    // Mocked execution logic based on the provided script
    let output = `[Mock Execution] Starting smart_bot_final_v6.py...
[Mock Execution] 🤖 Live paper trading v6 started. Tickers: 27. Current Capital $10000.00
[Mock Execution] ⌛️ Загружаю данные... (1-2 минуты)
[Mock Execution] ✅ Загрузка завершена. Анализирую...
[Mock Execution] 📈 LIVE BUY (trend|MTA:bullish) BTC-USD qty=0.001560 @ 64100.5000 sl=62800.0000 tp=68000.0000
[Mock Execution] 📣 LIVE БАЛАНС: Equity: $10050.50 | Cash: $8990.00
[Mock Execution] 📊 РАСШИРЕННЫЙ ОТЧЕТ 📊
Текущий капитал: $10050.50 (Начальный: $10000.00)
Общее кол-во сделок: 1
—
**Процент побед (Win Rate):** 100.0%
**Профит-фактор (PF):** inf
**Макс. просадка (MDD):** $0.00
**Соотношение Риск/Прибыль:** 1.00
—
Динамический риск на сделку: 2.0%
[Mock Execution] Bot cycle finished. Waiting for next interval...
`;
    let error = null;

    return {
      libraries: missingLibraries,
      output,
      error,
      executionTime: parseFloat(executionTime.toFixed(2)),
    };
  } catch (e) {
    const endTime = Date.now();
    const executionTime = (endTime - startTime) / 1000;
    return {
      libraries: [],
      output: "",
      error: "An error occurred while analyzing the code with AI. Please try again.",
      executionTime: parseFloat(executionTime.toFixed(2)),
    };
  }
}
