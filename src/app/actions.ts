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

    // Mocked execution logic
    let output = "";
    let error = null;

    if (code.trim() === 'print("Hello, World!")') {
      output = "Hello, World!";
    } else if (code.includes("import pandas")) {
        output = `[Mock Execution] Code appears to use pandas.
Sample output:
   col1  col2
0     1     3
1     2     4`;
    } else if (code.includes("invalid_syntax")) {
        error = `  File "<stdin>", line 1
    invalid_syntax
           ^
SyntaxError: invalid syntax`;
    }
    else {
      output = `[Mock Execution] Your Python code would be executed here.
This is a sample output. Support for full code execution is coming soon!`;
    }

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
