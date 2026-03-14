import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { registerPoolTools } from "./tools/pools.js";
import { registerTokenTools } from "./tools/tokens.js";
import { registerTradingTools } from "./tools/trading.js";
import { registerReportingTools } from "./tools/reporting.js";

const server = new McpServer({
  name: "tinyman-mcp",
  version: "0.1.0",
});

registerPoolTools(server);
registerTokenTools(server);
registerTradingTools(server);
registerReportingTools(server);

const transport = new StdioServerTransport();
await server.connect(transport);
