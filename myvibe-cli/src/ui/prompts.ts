/**
 * Inquirer prompt definitions for myvibe CLI
 *
 * Mirrors the web onboarding wizard (myvibe-ui/src/app/onboarding/project/page.tsx)
 * 3-step flow: Project Basics → Project Source → Confirmation
 */

import { input, select, confirm } from "@inquirer/prompts";
import chalk from "chalk";
import path from "path";
import fs from "fs";

export interface InitAnswers {
  // Step 1: Project Basics
  name: string;
  description: string;
  type: "GREENFIELD" | "BROWNFIELD";
  // Step 2: Project Source (Greenfield)
  folderPath?: string;
  initialRequirement?: string;
  // Step 2: Project Source (Brownfield)
  repoUrl?: string;
  branch?: string;
  analysisDepth?: "quick" | "full";
}

export async function promptInit(): Promise<InitAnswers> {
  console.log("");
  console.log(chalk.cyan.bold("  ╔══════════════════════════════════════╗"));
  console.log(chalk.cyan.bold("  ║        MyVibe Framework v1.0         ║"));
  console.log(chalk.cyan.bold("  ║   AI-Orchestrated SDLC Platform      ║"));
  console.log(chalk.cyan.bold("  ╚══════════════════════════════════════╝"));
  console.log("");

  // ─── Step 1: Project Basics ───────────────────────────────────────────
  console.log(chalk.bold.underline("  Step 1/3 — Project Basics\n"));

  const name = await input({
    message: "Project Name:",
    validate: (v) => (v.trim().length > 0 ? true : "Project name is required"),
  });

  const description = await input({
    message: "Project Description (optional):",
  });

  const type = await select<"GREENFIELD" | "BROWNFIELD">({
    message: "Project Type:",
    choices: [
      {
        name: "Greenfield Project — Start from scratch with fresh requirements",
        value: "GREENFIELD",
      },
      {
        name: "Brownfield Project — Analyze and enhance an existing codebase",
        value: "BROWNFIELD",
      },
    ],
  });

  // ─── Step 2: Project Source ───────────────────────────────────────────
  console.log("");
  console.log(chalk.bold.underline("  Step 2/3 — Project Source\n"));

  let folderPath: string | undefined;
  let initialRequirement: string | undefined;
  let repoUrl: string | undefined;
  let branch: string | undefined;
  let analysisDepth: "quick" | "full" | undefined;

  if (type === "GREENFIELD") {
    // Suggest cwd/project-name as default
    const slugName = name.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const suggestedPath = path.join(process.cwd(), slugName);

    const pathChoice = await select<"suggested" | "current" | "custom">({
      message: "Project Folder:",
      choices: [
        { name: `${suggestedPath}`, value: "suggested" },
        { name: `${process.cwd()} (current directory)`, value: "current" },
        { name: "Custom path...", value: "custom" },
      ],
    });

    if (pathChoice === "suggested") {
      folderPath = suggestedPath;
    } else if (pathChoice === "current") {
      folderPath = process.cwd();
    } else {
      folderPath = await input({
        message: "Enter path:",
        default: suggestedPath,
        validate: (v) => {
          if (v.trim().length === 0) return "Path is required";
          const resolved = path.resolve(v.trim());
          const parent = path.dirname(resolved);
          if (!fs.existsSync(parent)) return `Parent directory does not exist: ${parent}`;
          return true;
        },
      });
      folderPath = path.resolve(folderPath.trim());
    }

    initialRequirement = await input({
      message: "Initial Requirement (describe what you want to build):",
    });
  } else {
    repoUrl = await input({
      message: "Git Repository URL or Local Path:",
      validate: (v) => (v.trim().length > 0 ? true : "Repository URL or path is required"),
    });

    branch = await input({
      message: "Branch:",
      default: "main",
    });

    analysisDepth = await select<"quick" | "full">({
      message: "Analysis Depth:",
      choices: [
        { name: "Quick Scan — Fast overview of project structure", value: "quick" },
        { name: "Full Analysis — Deep analysis with semantic indexing", value: "full" },
      ],
    });
  }

  // ─── Step 3: Confirmation ─────────────────────────────────────────────
  console.log("");
  console.log(chalk.bold.underline("  Step 3/3 — Confirmation\n"));

  console.log(chalk.dim("  ┌─────────────────────────────────────────────┐"));
  console.log(chalk.dim("  │ ") + chalk.white("Project Summary") + chalk.dim("                              │"));
  console.log(chalk.dim("  ├─────────────────────────────────────────────┤"));
  console.log(chalk.dim("  │ ") + chalk.gray("Name:        ") + chalk.white(name));
  if (description.trim()) {
    console.log(chalk.dim("  │ ") + chalk.gray("Description: ") + chalk.white(description.trim()));
  }
  console.log(chalk.dim("  │ ") + chalk.gray("Type:        ") + chalk.yellow(type));

  if (type === "GREENFIELD") {
    console.log(chalk.dim("  │ ") + chalk.gray("Folder:      ") + chalk.cyan(folderPath));
    if (initialRequirement?.trim()) {
      console.log(chalk.dim("  │ ") + chalk.gray("Requirement: ") + chalk.white(initialRequirement.trim().substring(0, 50) + (initialRequirement.trim().length > 50 ? "..." : "")));
    }
  } else {
    console.log(chalk.dim("  │ ") + chalk.gray("Repository:  ") + chalk.cyan(repoUrl));
    console.log(chalk.dim("  │ ") + chalk.gray("Branch:      ") + chalk.white(branch));
    console.log(chalk.dim("  │ ") + chalk.gray("Analysis:    ") + chalk.white(analysisDepth === "full" ? "Full Analysis" : "Quick Scan"));
  }
  console.log(chalk.dim("  └─────────────────────────────────────────────┘"));
  console.log("");

  console.log(chalk.dim("  Your code and data will be processed locally."));
  console.log(chalk.dim("  No data is shared with external servers."));
  console.log("");

  const confirmed = await confirm({
    message: "Create project?",
    default: true,
  });

  if (!confirmed) {
    console.log(chalk.yellow("\n  Project creation cancelled.\n"));
    process.exit(0);
  }

  return {
    name: name.trim(),
    description: description.trim(),
    type,
    folderPath,
    initialRequirement: initialRequirement?.trim(),
    repoUrl,
    branch,
    analysisDepth,
  };
}
