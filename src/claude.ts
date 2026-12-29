import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { z } from "zod";
import { MODEL } from "./config.ts";

export type Ask = <T extends z.ZodType>(system: string, input: unknown, schema: T) => Promise<z.infer<T>>;

const Reply = z.object({
  is_error: z.boolean(),
  result: z.string().optional(),
  structured_output: z.unknown(),
  usage: z.object({ output_tokens: z.number() }).optional(),
});

/** ใช้โควตาแผน Claude ผ่าน Claude Code ไม่ใช่ API ที่คิดเงินแยก */
export const canAsk = Boolean(process.env.CLAUDE_CODE_OAUTH_TOKEN || process.env.CLAUDE_BIN);

function run(args: string[], input: string): Promise<string> {
  // ถ้ามี API key อยู่ Claude Code จะใช้ key นั้นก่อนและคิดเงิน จึงต้องลบออก
  const { ANTHROPIC_API_KEY: _key, ANTHROPIC_AUTH_TOKEN: _token, ...env } = process.env;
  return new Promise((resolve, reject) => {
    // cwd อยู่นอกโปรเจกต์ เพื่อไม่ให้โหลด CLAUDE.md
    const child = spawn(process.env.CLAUDE_BIN || "claude", args, { cwd: tmpdir(), env, timeout: 8 * 60_000, windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.setEncoding("utf8").on("data", (chunk) => (stdout += chunk));
    child.stderr.setEncoding("utf8").on("data", (chunk) => (stderr += chunk));
    child.on("error", reject);
    child.on("close", (code) => (stdout ? resolve(stdout) : reject(new Error(`Claude Code จบด้วยรหัส ${code}: ${stderr.slice(0, 500)}`))));
    child.stdin.on("error", () => {}); // ถ้าโปรแกรมปิดก่อนอ่านจบ close จะรายงานเอง
    child.stdin.end(input);
  });
}

export const askClaude: Ask = async (system, input, schema) => {
  const { $schema: _, ...jsonSchema } = z.toJSONSchema(schema);
  const stdout = await run(
    [
      "-p",
      "--model", MODEL,
      "--effort", "medium",
      "--system-prompt", system,
      "--json-schema", JSON.stringify(jsonSchema),
      "--output-format", "json",
      // ข่าวเป็นข้อความจากภายนอก จึงไม่ให้เครื่องมือใดๆ
      "--tools", "",
      "--strict-mcp-config",
      "--safe-mode",
      "--no-session-persistence",
    ],
    JSON.stringify(input),
  );
  const reply = Reply.parse(JSON.parse(stdout));
  if (reply.is_error || !reply.structured_output) {
    throw new Error(`Claude ไม่ได้ส่งคำตอบที่ใช้ได้: ${reply.result?.slice(0, 500)}`);
  }
  console.log(`Claude: output ${reply.usage?.output_tokens} tokens`);
  return schema.parse(reply.structured_output);
};
