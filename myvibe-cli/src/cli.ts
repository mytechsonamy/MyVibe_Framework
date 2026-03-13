#!/usr/bin/env node

import { Command } from "commander";
import { initCommand } from "./commands/init.js";
import { statusCommand } from "./commands/status.js";
import { continueCommand } from "./commands/continue.js";
import { helpCommand } from "./commands/help.js";
import { closeAllClients } from "./mcp/client.js";

const program = new Command();

program
  .name("myvibe")
  .description("MyVibe Framework — AI-Orchestrated SDLC from your terminal")
  .version("1.0.0");

program
  .command("init")
  .description("Initialize a new SDLC project")
  .action(initCommand);

program
  .command("status")
  .description("Show project status")
  .argument("[projectId]", "Project UUID")
  .action(statusCommand);

program
  .command("continue")
  .description("Continue to the next SDLC step")
  .argument("<projectId>", "Project UUID")
  .option("-f, --feedback <text>", "Provide feedback for the current phase")
  .action(continueCommand);

program
  .command("help-sdlc")
  .description("Show SDLC workflow help")
  .action(helpCommand);

// Graceful shutdown
process.on("SIGINT", async () => {
  await closeAllClients();
  process.exit(0);
});

process.on("exit", () => {
  closeAllClients().catch(() => {});
});

program.parse();
