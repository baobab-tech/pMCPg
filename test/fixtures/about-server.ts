// Stdio MCP server that describes itself: serverInfo.description and instructions (argv[2] picks which).
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import { z } from "zod";

const mode = process.argv[2] ?? "both";
const info =
  mode === "instructions" || mode === "none"
    ? { name: "about", version: "0.0.1" }
    : { name: "about", version: "0.0.1", description: "Short links and upload links. Second sentence." };
const server = new McpServer(
  info,
  mode === "none" ? {} : { instructions: "Use shorten_url for links.\nMore rules here." },
);
server.registerTool(
  "shorten_url",
  { description: "Shorten a URL", inputSchema: z.object({ url: z.string() }) },
  async ({ url }) => ({ content: [{ type: "text", text: `short: ${url}` }] }),
);
await server.connect(new StdioServerTransport());
