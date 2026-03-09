/**
 * myvibe status — Show project status
 */

import chalk from "chalk";
import ora from "ora";
import { callMCPTool, closeAllClients } from "../mcp/client.js";

interface ProjectResult {
  success: boolean;
  project?: {
    id: string;
    name: string;
    status: string;
    type: string;
    currentPhaseType: string;
    techStack: string[];
    phases: Array<{ type: string; status: string; currentIteration: number }>;
    artifacts: Array<{ type: string; version: number }>;
  };
  error?: string;
}

const PHASE_STATUS_ICON: Record<string, string> = {
  NOT_STARTED: chalk.dim("○"),
  IN_PROGRESS: chalk.yellow("◉"),
  PENDING_REVIEW: chalk.blue("◎"),
  PENDING_HUMAN_APPROVAL: chalk.magenta("◎"),
  COMPLETED: chalk.green("●"),
  FAILED: chalk.red("✗"),
};

export async function statusCommand(projectId?: string): Promise<void> {
  try {
    if (!projectId) {
      // List all projects
      const spinner = ora("Projeler yükleniyor...").start();
      const result = await callMCPTool<{ success: boolean; projects?: Array<{ id: string; name: string; status: string; currentPhaseType: string; type: string }> }>(
        "project-state",
        "state_list_projects",
        {}
      );

      spinner.stop();

      if (!result.success || !result.projects || result.projects.length === 0) {
        console.log(chalk.yellow("\n  Henüz proje yok. Yeni bir proje oluşturmak için:\n"));
        console.log(chalk.cyan("    myvibe init\n"));
        await closeAllClients();
        return;
      }

      console.log(chalk.bold("\n  Projeler:\n"));
      console.log(chalk.dim("  ID                                     Ad                    Tip          Faz            Durum"));
      console.log(chalk.dim("  " + "─".repeat(100)));

      for (const p of result.projects) {
        const statusColor = p.status === "ACTIVE" ? chalk.green : p.status === "COMPLETED" ? chalk.blue : chalk.dim;
        console.log(
          `  ${chalk.dim(p.id)}  ${chalk.white(p.name.padEnd(20))}  ${chalk.yellow(p.type.padEnd(11))}  ${chalk.cyan(p.currentPhaseType.padEnd(13))}  ${statusColor(p.status)}`
        );
      }

      console.log(chalk.dim("\n  Detay için: myvibe status <projectId>\n"));
      await closeAllClients();
      return;
    }

    // Show specific project
    const spinner = ora("Proje bilgisi yükleniyor...").start();
    const result = await callMCPTool<ProjectResult>(
      "project-state",
      "state_get_project",
      { projectId }
    );

    spinner.stop();

    if (!result.success || !result.project) {
      console.error(chalk.red(`\n  Proje bulunamadı: ${result.error || projectId}\n`));
      await closeAllClients();
      process.exit(1);
    }

    const p = result.project;

    console.log("");
    console.log(chalk.bold(`  ${p.name}`));
    console.log(chalk.dim(`  ${p.id}`));
    console.log("");
    console.log(chalk.white("  Tip:      ") + chalk.yellow(p.type));
    console.log(chalk.white("  Durum:    ") + chalk.green(p.status));
    console.log(chalk.white("  Stack:    ") + chalk.magenta(p.techStack.join(", ")));
    console.log(chalk.white("  Aktif Faz:") + chalk.cyan(` ${p.currentPhaseType}`));
    console.log("");

    // Phase table
    if (p.phases && p.phases.length > 0) {
      console.log(chalk.bold("  Fazlar:\n"));
      for (const phase of p.phases) {
        const icon = PHASE_STATUS_ICON[phase.status] || chalk.dim("?");
        const isCurrent = phase.type === p.currentPhaseType;
        const name = isCurrent ? chalk.cyan.bold(phase.type) : chalk.white(phase.type);
        const iter = phase.currentIteration > 0 ? chalk.dim(` (iter ${phase.currentIteration})`) : "";
        console.log(`    ${icon} ${name.padEnd(isCurrent ? 30 : 20)} ${chalk.dim(phase.status)}${iter}`);
      }
      console.log("");
    }

    // Artifacts
    if (p.artifacts && p.artifacts.length > 0) {
      console.log(chalk.bold("  Artifact'ler:\n"));
      for (const a of p.artifacts) {
        console.log(`    ${chalk.green("✓")} ${chalk.white(a.type)} ${chalk.dim(`v${a.version}`)}`);
      }
      console.log("");
    }

    console.log(chalk.white("  Sonraki adım:"));
    console.log(chalk.cyan(`    myvibe continue ${p.id}\n`));

    await closeAllClients();
  } catch (error) {
    console.error(chalk.red("\n  Hata:"), error instanceof Error ? error.message : String(error));
    await closeAllClients();
    process.exit(1);
  }
}
