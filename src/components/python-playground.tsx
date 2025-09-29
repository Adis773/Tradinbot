"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Download, Loader2, Play, Terminal } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormMessage } from "@/components/ui/form";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { runPythonCode } from "@/app/actions";
import { PythonIcon } from "@/components/icons";

const formSchema = z.object({
  code: z.string().min(1, {
    message: "Please enter some Python code to run.",
  }),
});

type ExecutionResult = {
  libraries: string[];
  output: string;
  error: string | null;
  executionTime: number;
};

export function PythonPlayground() {
  const [result, setResult] = useState<ExecutionResult | null>(null);
  const [isExecuting, setIsExecuting] = useState(false);

  const form = useForm<z.infer<typeof formSchema>>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      code: 'print("Hello, World!")',
    },
  });

  async function onSubmit(values: z.infer<typeof formSchema>) {
    setIsExecuting(true);
    setResult(null);
    try {
      const executionResult = await runPythonCode(values);
      setResult(executionResult);
    } catch (e) {
      setResult({
        libraries: [],
        output: "",
        error: "An unexpected error occurred. Please try again.",
        executionTime: 0,
      });
    } finally {
      setIsExecuting(false);
    }
  }

  const handleDownloadLog = () => {
    if (!result) return;

    const logContent = `
--- Python Code ---
${form.getValues("code")}

--- Detected Libraries ---
${result.libraries.join(", ") || "None"}

--- Execution Time ---
${result.executionTime}s

--- Output ---
${result.error ? `Error: ${result.error}` : result.output}
`;
    const blob = new Blob([logContent.trim()], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "python_playground_log.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-col min-h-screen">
      <header className="flex items-center gap-3 px-4 sm:px-6 py-4 border-b">
        <PythonIcon className="h-8 w-8 text-primary" />
        <h1 className="text-2xl font-semibold font-headline">Python Playground</h1>
      </header>
      <main className="flex-1 grid md:grid-cols-2 gap-6 p-4 sm:p-6">
        <Card className="flex flex-col shadow-lg">
          <CardHeader>
            <CardTitle className="font-headline">Code Editor</CardTitle>
            <CardDescription>
              Enter your Python code below. The AI will try to detect required libraries.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col">
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="flex-1 flex flex-col gap-4">
                <FormField
                  control={form.control}
                  name="code"
                  render={({ field }) => (
                    <FormItem className="flex-1 flex flex-col">
                      <FormControl>
                        <Textarea
                          placeholder="import pandas as pd..."
                          className="flex-1 resize-none font-mono text-sm"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <Button type="submit" disabled={isExecuting} className="w-full sm:w-auto bg-accent text-accent-foreground hover:bg-accent/90">
                  {isExecuting ? (
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  ) : (
                    <Play className="mr-2 h-4 w-4" />
                  )}
                  {isExecuting ? "Running..." : "Run Code"}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
        <Card className="flex flex-col shadow-lg">
          <CardHeader>
            <div className="flex justify-between items-start">
              <div>
                <CardTitle className="font-headline">Output</CardTitle>
                <CardDescription>
                  Results of the code execution will appear here.
                </CardDescription>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={handleDownloadLog}
                disabled={!result || isExecuting}
                aria-label="Download log"
              >
                <Download className="h-5 w-5" />
              </Button>
            </div>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col gap-4">
            {isExecuting && (
              <div className="flex items-center justify-center flex-1">
                <div className="flex flex-col items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-8 w-8 animate-spin" />
                    <p>Executing code...</p>
                </div>
              </div>
            )}
            {!isExecuting && result && (
              <>
                <div>
                  <h3 className="font-semibold mb-2 font-headline">Detected Libraries</h3>
                  <div className="flex flex-wrap gap-2">
                    {result.libraries.length > 0 ? (
                      result.libraries.map((lib) => (
                        <Badge key={lib} variant="secondary">{lib}</Badge>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No external libraries detected.</p>
                    )}
                  </div>
                </div>
                <div>
                    <h3 className="font-semibold mb-2 font-headline">Console Output</h3>
                    <div className="bg-muted rounded-md p-4 font-mono text-sm min-h-[100px] whitespace-pre-wrap overflow-x-auto">
                        <div className="flex items-center gap-2 text-muted-foreground mb-2 text-xs">
                            <Terminal size={14}/>
                            <span>Execution time: {result.executionTime}s</span>
                        </div>
                        {result.error ? (
                            <p className="text-destructive">{result.error}</p>
                        ) : (
                            <p>{result.output}</p>
                        )}
                    </div>
                </div>
              </>
            )}
            {!isExecuting && !result && (
              <div className="flex items-center justify-center flex-1 border-2 border-dashed rounded-lg">
                <div className="text-center text-muted-foreground p-8">
                  <Terminal className="mx-auto h-12 w-12" />
                  <h3 className="mt-4 text-lg font-medium font-headline">Waiting for execution</h3>
                  <p className="mt-1 text-sm">Click "Run Code" to see the output.</p>
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
