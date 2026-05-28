export const readMemorySchema = {
  type: "function",
  function: {
    name: "read_memory",
    description: "Read a value from the agent's persistent memory bucket. Use this to recall facts, preferences, or previous context mentioned by the user.",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "The unique key to look up in memory.",
        },
      },
      required: ["key"],
    },
  },
};

export const writeMemorySchema = {
  type: "function",
  function: {
    name: "write_memory",
    description: "Write or update a value in the agent's persistent memory bucket. Use this to store important facts, user preferences, or context that should be remembered across sessions.",
    parameters: {
      type: "object",
      properties: {
        key: {
          type: "string",
          description: "The unique key to store the information under.",
        },
        value: {
          type: "string",
          description: "The value or information to store. Should be concise.",
        },
      },
      required: ["key", "value"],
    },
  },
};

export async function executeReadMemory(key: string, memory: Record<string, any>): Promise<string> {
  const value = memory[key];
  if (value === undefined) {
    return `No information found for key "${key}".`;
  }
  return typeof value === "string" ? value : JSON.stringify(value);
}

export async function executeWriteMemory(key: string, value: any): Promise<string> {
  // In a real serverless env, we don't 'save' here, 
  // we just return a success message because the pipeline will emit the NDJSON event.
  return `Memory updated: stored "${value}" under key "${key}".`;
}
