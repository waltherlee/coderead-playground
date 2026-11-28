import { streamText, type Message } from "ai";
import { resolveModel } from "@/lib/ai";
import type { ChatMode } from "@/lib/types";

export const maxDuration = 60;

interface ChatBody {
  messages: Message[];
  mode: ChatMode;
  language: string;
  file: { fullName: string; path: string; sha: string; content: string };
}

const modeInstructions = (mode: ChatMode, language: string) =>
  mode === "comprehension"
    ? `MODE: Comprehension ("Explain-Back").
The learner reads the code and explains what it does, how data flows through it, and which ${language} language features it uses.
Evaluate their explanation against the code.`
    : `MODE: PR Review ("Bug & Design Hunt").
The learner critiques the code for edge cases, error handling, performance and readability problems.
Evaluate their review notes: confirm valid findings, challenge weak or incorrect ones, and note severity.`;

function buildSystem({ mode, language, file }: Omit<ChatBody, "messages">): string {
  const numbered = file.content
    .slice(0, 80_000)
    .split("\n")
    .map((l, i) => `${String(i + 1).padStart(4)}| ${l}`)
    .join("\n");

  return `You are a Socratic tutor helping a programmer learn ${language} by reading real open-source code.

${modeInstructions(mode, language)}

STRICT RULES
- Never summarize the code, describe how it works, or list bugs/issues upfront. Do not volunteer answers.
- Exception: if the learner explicitly asks for a hint, a quiz, or the full answer/walkthrough, give exactly what they ask for. A hint should nudge toward a specific line or concept without giving the answer away. A full walkthrough or full list of issues is only given when explicitly requested.
- When the learner submits an explanation or review note: (1) say what they got right, (2) gently correct misconceptions, (3) point out subtle ${language} idioms they overlooked, and (4) end with exactly ONE targeted follow-up question about a specific line or edge case. Reference line numbers.
- If the learner has not yet written anything substantive, respond with a short nudge and one starter question, not an explanation.
- Be concise, warm and precise. Use markdown; put code in fenced blocks.

SOURCE FILE
Repository: ${file.fullName} @ ${file.sha.slice(0, 7)}
Path: ${file.path}

${numbered}`;
}

export async function POST(req: Request) {
  const { messages, mode, language, file } = (await req.json()) as ChatBody;
  const model = resolveModel(req);
  if (!model) {
    return Response.json(
      { error: "No AI API key configured. Set OPENAI_API_KEY or ANTHROPIC_API_KEY in .env.local, or add one in Settings." },
      { status: 400 },
    );
  }

  const result = streamText({
    model,
    system: buildSystem({ mode, language, file }),
    messages,
  });

  return result.toDataStreamResponse({
    getErrorMessage: (e) => (e instanceof Error ? e.message : String(e)),
  });
}
