// src/ai/flows/suggest-missing-libraries.ts
'use server';

/**
 * @fileOverview This file defines a Genkit flow that suggests missing Python libraries based on the provided code.
 *
 * - suggestMissingLibraries - A function that takes Python code as input and returns a list of suggested missing libraries.
 * - SuggestMissingLibrariesInput - The input type for the suggestMissingLibraries function.
 * - SuggestMissingLibrariesOutput - The return type for the suggestMissingLibraries function.
 */

import {ai} from '@/ai/genkit';
import {z} from 'zod';

const SuggestMissingLibrariesInputSchema = z.object({
  code: z.string().describe('The Python code to analyze.'),
});
export type SuggestMissingLibrariesInput = z.infer<
  typeof SuggestMissingLibrariesInputSchema
>;

const SuggestMissingLibrariesOutputSchema = z.object({
  missingLibraries: z
    .array(z.string())
    .describe('A list of suggested missing Python libraries.'),
});
export type SuggestMissingLibrariesOutput = z.infer<
  typeof SuggestMissingLibrariesOutputSchema
>;

export async function suggestMissingLibraries(
  input: SuggestMissingLibrariesInput
): Promise<SuggestMissingLibrariesOutput> {
  return suggestMissingLibrariesFlow(input);
}

const suggestMissingLibrariesPrompt = ai.definePrompt({
  name: 'suggestMissingLibrariesPrompt',
  input: { schema: SuggestMissingLibrariesInputSchema },
  output: { schema: SuggestMissingLibrariesOutputSchema },
  prompt: `You are a helpful AI assistant that identifies missing Python libraries required to run a given code snippet.
  Analyze the following Python code and suggest a list of libraries that are likely missing for the code to execute successfully.
  Return a JSON object with a "missingLibraries" field containing an array of strings, where each string is the name of a missing library.

  Code:
  {{{code}}}`,
});

const suggestMissingLibrariesFlow = ai.defineFlow(
  {
    name: 'suggestMissingLibrariesFlow',
    inputSchema: SuggestMissingLibrariesInputSchema,
    outputSchema: SuggestMissingLibrariesOutputSchema,
  },
  async input => {
    const {output} = await suggestMissingLibrariesPrompt(input);
    return output!;
  }
);
