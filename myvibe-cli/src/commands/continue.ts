/**
 * myvibe continue — Continue to next SDLC step
 */

import chalk from "chalk";
import ora from "ora";
import { callMCPTool, closeAllClients } from "../mcp/client.js";

interface ContinueResult {
  currentPhase?: string;
  status?: string;
  nextAction?: string;
  steps?: Array<{ step: number; action: string; description?: string; tool?: string }>;
  directive?: unknown;
  error?: string;
}

export async function continueCommand(
  projectId: string,
  options: { feedback?: string }
): Promise<void> {
  try {
    const spinner = ora("Sonraki adım belirleniyor...").start();

    const result = await callMCPTool<ContinueResult>(
      "sdlc-orchestrator",
      "sdlc_continue",
      {
        projectId,
        ...(options.feedback ? { feedback: options.feedback } : {}),
      },
      { timeout: 120000 }
    );

    spinner.stop();

    if (result.error) {
      console.error(chalk.red(`\n  Hata: ${result.error}\n`));
      await closeAllClients();
      process.exit(1);
    }

    console.log("");
    if (result.currentPhase) {
      console.log(chalk.white("  Aktif Faz: ") + chalk.cyan.bold(result.currentPhase));
    }
    if (result.status) {
      console.log(chalk.white("  Durum:     ") + chalk.yellow(result.status));
    }
    console.log("");

    if (result.nextAction) {
      console.log(chalk.bold("  Sonraki Aksiyon:"));
      console.log(chalk.white(`  ${result.nextAction}`));
      console.log("");
    }

    if (result.steps && result.steps.length > 0) {
      console.log(chalk.bold("  Adımlar:\n"));
      for (const step of result.steps) {
        const tool = step.tool ? chalk.dim(` → ${step.tool}`) : "";
        console.log(`    ${chalk.cyan(String(step.step).padStart(2))}. ${chalk.white(step.action)}${tool}`);
        if (step.description) {
          console.log(chalk.dim(`        ${step.description}`));
        }
      }
      console.log("");
    }

    // Show the directive if it's a complex workflow
    if (result.directive && typeof result.directive === "object") {
      console.log(chalk.dim("  Detaylı direktif mevcut. Claude orchestrator bu adımları takip edecek."));
      console.log("");
    }

    console.log(chalk.dim(`  Devam etmek için: myvibe continue ${projectId}`));
    console.log("");

    await closeAllClients();
  } catch (error) {
    console.error(chalk.red("\n  Hata:"), error instanceof Error ? error.message : String(error));
    await closeAllClients();
    process.exit(1);
  }
}
