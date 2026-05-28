import { evaluate } from "mathjs";

export const calculatorSchema = {
  type: "function" as const,
  function: {
    name: "calculator",
    description:
      "Evaluates a safe mathematical expression and returns the result. Never use for code execution.",
    parameters: {
      type: "object",
      properties: {
        expression: {
          type: "string",
          description: "The mathematical expression to evaluate (e.g. '12 * (3 + 4) / 2').",
        },
      },
      required: ["expression"],
    },
  },
};

export async function execute(expression: string): Promise<string> {
  try {
    const result = evaluate(expression);
    return String(result);
  } catch (err) {
    return `Error: invalid expression — ${(err as Error).message}`;
  }
}
