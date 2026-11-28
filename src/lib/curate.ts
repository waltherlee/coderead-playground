import { generateObject, generateText, type LanguageModel } from "ai";
import { z } from "zod";
import type { Complexity } from "./types";

export interface Candidate {
  path: string;
  fullName: string;
  language: string;
  complexity: Complexity;
  content: string;
}

export interface Curation {
  contextClue: string;
  prompts: string[];
  keep: boolean;
}

const schema = z.object({
  files: z.array(
    z.object({
      path: z.string(),
      idiomatic: z.boolean().describe("Code is idiomatic for its language and not hacky or auto-generated"),
      selfContained: z.boolean().describe("Understandable without reading many other files"),
      contextClue: z
        .string()
        .describe("ONE sentence on what the module is for in its project. Must not explain how the code works."),
      prompts: z.array(z.string()).describe("Exactly 3 review questions specific to this file's code"),
    }),
  ),
});

export function fallbackCuration(c: Candidate): Curation {
  return {
    keep: true,
    contextClue: `A ${c.complexity.toLowerCase()}-level ${c.language} source file from ${c.fullName}.`,
    prompts: [
      "What is the main responsibility of this file, and which function is the entry point?",
      "Trace how data flows through the most important function. What are the inputs and outputs?",
      `Which ${c.language}-specific features or idioms does this file rely on?`,
    ],
  };
}

export async function curate(model: LanguageModel, candidates: Candidate[]): Promise<Map<string, Curation>> {
  const body = candidates
    .map((c) => `=== FILE: ${c.path} (repo ${c.fullName}, ${c.language}, ${c.complexity}) ===\n${c.content.slice(0, 9000)}`)
    .join("\n\n");

  const system =
    "You curate real open-source code for programmers practicing code reading in an unfamiliar language. " +
    "For each file, judge whether it is idiomatic and self-contained enough for a reading exercise. " +
    "Write a single-sentence context clue naming the file's purpose in the project WITHOUT explaining how the code works or revealing any bugs. " +
    "Write exactly 3 review prompts specific to this file's code (reference concrete functions, types or lines); they must be questions that guide reading, not answers.";
  const prompt = `Language: ${candidates[0]?.language}\n\n${body}`;

  let object: z.infer<typeof schema>;
  try {
    object = (await generateObject({ model, schema, system, prompt })).object;
  } catch {
    // Some models/endpoints reject forced tool calls; fall back to plain JSON text.
    const { text } = await generateText({
      model,
      system,
      prompt:
        `${prompt}\n\nRespond with ONLY a JSON object, no markdown fences, shaped as: ` +
        `{"files":[{"path":string,"idiomatic":boolean,"selfContained":boolean,"contextClue":string,"prompts":[string,string,string]}]}`,
    });
    const start = text.indexOf("{");
    const end = text.lastIndexOf("}");
    if (start < 0 || end < start) throw new Error("model returned no JSON");
    object = schema.parse(JSON.parse(text.slice(start, end + 1)));
  }

  const out = new Map<string, Curation>();
  for (const f of object.files) {
    const cand = candidates.find((c) => c.path === f.path);
    if (!cand) continue;
    const fb = fallbackCuration(cand);
    const prompts = [...f.prompts.slice(0, 3), ...fb.prompts].slice(0, 3);
    out.set(f.path, { keep: f.idiomatic && f.selfContained, contextClue: f.contextClue || fb.contextClue, prompts });
  }
  return out;
}
