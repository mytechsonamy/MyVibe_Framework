/**
 * myvibe init — Interactive project creation
 *
 * Mirrors the web onboarding wizard:
 * Step 1: Project Basics (name, description, type)
 * Step 2: Project Source (folder/repo, requirement/analysis)
 * Step 3: Confirmation
 */

import chalk from "chalk";
import ora from "ora";
import { promptInit } from "../ui/prompts.js";
import { callMCPTool, closeAllClients } from "../mcp/client.js";

interface CreateProjectResult {
  success: boolean;
  project?: { id: string; name: string; status: string };
  error?: string;
}

interface InitResult {
  description?: string;
  projectType?: string;
  existingRepoPath?: string;
  steps?: Array<{ step: number; action: string; description?: string }>;
  folderStructure?: Record<string, string>;
  error?: string;
}

export async function initCommand(): Promise<void> {
  try {
    const answers = await promptInit();

    console.log("");
    const spinner = ora("Creating project...").start();

    // Determine workspace path and brownfield repo path
    const isGreenfield = answers.type === "GREENFIELD";
    const workspacePath = isGreenfield ? answers.folderPath : undefined;
    const existingRepoPath = !isGreenfield ? answers.repoUrl : undefined;

    // Step 1: Create project in state DB
    spinner.text = "Creating project record...";
    const createResult = await callMCPTool<CreateProjectResult>(
      "project-state",
      "state_create_project",
      {
        name: answers.name,
        description: answers.description || answers.name,
        type: answers.type,
        techStack: [],
        ...(existingRepoPath ? { existingRepoPath } : {}),
      }
    );

    if (!createResult.success || !createResult.project) {
      spinner.fail("Failed to create project");
      console.error(chalk.red(`  Error: ${createResult.error || "Unknown error"}`));
      await closeAllClients();
      process.exit(1);
    }

    const projectId = createResult.project.id;
    spinner.succeed(`Project record created ${chalk.dim(`(${projectId})`)}`);

    // Step 2: Initialize SDLC via orchestrator
    const initSpinner = ora("Initializing SDLC workflow...").start();
    const initResult = await callMCPTool<InitResult>(
      "sdlc-orchestrator",
      "sdlc_init",
      {
        name: answers.name,
        description: answers.description || answers.name,
        techStack: [],
        type: answers.type,
        ...(existingRepoPath ? { existingRepoPath } : {}),
      },
      { timeout: 120000 }
    );

    if (initResult.error) {
      initSpinner.fail("Failed to initialize SDLC");
      console.error(chalk.red(`  Error: ${initResult.error}`));
      await closeAllClients();
      process.exit(1);
    }

    initSpinner.succeed("SDLC workflow initialized");

    // Step 3: Create workspace (greenfield)
    if (isGreenfield && workspacePath) {
      const wsSpinner = ora("Setting up workspace...").start();
      try {
        await callMCPTool("dev-tools", "dev_create_workspace", {
          projectId,
          path: workspacePath,
        });
        wsSpinner.succeed("Workspace created");
      } catch {
        wsSpinner.warn("Workspace setup deferred (use sdlc_continue to complete)");
      }
    }

    // Step 4: Start first phase
    const phaseSpinner = ora("Starting REQUIREMENTS phase...").start();
    try {
      await callMCPTool("project-state", "state_start_phase", {
        projectId,
        phaseType: "REQUIREMENTS",
      });
      phaseSpinner.succeed("REQUIREMENTS phase started");
    } catch {
      phaseSpinner.warn("Phase start deferred (use myvibe continue to start)");
    }

    // ─── Summary ────────────────────────────────────────────────────────
    console.log("");
    console.log(chalk.green.bold("  ✅ Project ready!"));
    console.log("");
    console.log(chalk.dim("  ┌─────────────────────────────────────────────┐"));
    console.log(chalk.dim("  │ ") + chalk.white("Project:  ") + chalk.cyan(answers.name));
    console.log(chalk.dim("  │ ") + chalk.white("ID:       ") + chalk.dim(projectId));
    console.log(chalk.dim("  │ ") + chalk.white("Type:     ") + chalk.yellow(answers.type));
    if (isGreenfield && workspacePath) {
      console.log(chalk.dim("  │ ") + chalk.white("Folder:   ") + chalk.cyan(workspacePath));
    } else if (existingRepoPath) {
      console.log(chalk.dim("  │ ") + chalk.white("Repo:     ") + chalk.cyan(existingRepoPath));
      if (answers.branch) {
        console.log(chalk.dim("  │ ") + chalk.white("Branch:   ") + chalk.white(answers.branch));
      }
      if (answers.analysisDepth) {
        console.log(chalk.dim("  │ ") + chalk.white("Analysis: ") + chalk.white(answers.analysisDepth === "full" ? "Full" : "Quick"));
      }
    }
    console.log(chalk.dim("  │ ") + chalk.white("Phase:    ") + chalk.blue("REQUIREMENTS"));
    console.log(chalk.dim("  └─────────────────────────────────────────────┘"));
    console.log("");
    console.log(chalk.white("  Next step:"));
    console.log(chalk.cyan(`    myvibe continue ${projectId}`));
    console.log("");

    await closeAllClients();
  } catch (error) {
    console.error(chalk.red("\n  Error:"), error instanceof Error ? error.message : String(error));
    await closeAllClients();
    process.exit(1);
  }
}
