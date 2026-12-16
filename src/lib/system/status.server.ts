import { createServerFn } from "@tanstack/react-start";
import { requireStaff } from "@/lib/actions/access.server";
export const getSystemStatus = createServerFn({ method: "GET" }).handler(async () => {
  const user = await requireStaff();
  return {
    role: user.role,
    notion: Boolean(process.env.NOTION_TOKEN),
    ai: Boolean(process.env.NVIDIA_API_KEY || process.env.OPENROUTER_API_KEY),
    version: "1.0"
  };
});
