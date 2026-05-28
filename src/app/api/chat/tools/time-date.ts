export const timeDateSchema = {
  type: "function" as const,
  function: {
    name: "time_date",
    description: "Returns the current date, time, and timezone.",
    parameters: {
      type: "object",
      properties: {},
      required: [],
    },
  },
};

export async function execute(): Promise<string> {
  const now = new Date();
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return JSON.stringify({ datetime: now.toISOString(), timezone });
}
