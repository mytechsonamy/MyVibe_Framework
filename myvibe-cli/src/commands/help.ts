/**
 * myvibe help-sdlc — Show SDLC workflow help
 */

import chalk from "chalk";

export async function helpCommand(): Promise<void> {
  console.log("");
  console.log(chalk.cyan.bold("  MyVibe Framework — SDLC Workflow"));
  console.log("");
  console.log(chalk.bold("  7 Fazli Yasam Dongusu:"));
  console.log("");
  console.log(`    ${chalk.cyan("REQUIREMENTS")} → ${chalk.cyan("DESIGN")} → ${chalk.cyan("ARCHITECTURE")} → ${chalk.cyan("PLANNING")} → ${chalk.cyan("DEVELOPMENT")} → ${chalk.cyan("TESTING")} → ${chalk.cyan("DEPLOYMENT")}`);
  console.log("");
  console.log(chalk.bold("  Multi-AI Consensus:"));
  console.log(`    ${chalk.blue("Claude")} orkestra sefi — artifact uretir, workflow yonetir`);
  console.log(`    ${chalk.green("ChatGPT")} reviewer — dogruluk, tutarlilik, best practice kontrolu`);
  console.log(`    ${chalk.yellow("Gemini")} challenger — edge case, guvenlik, scalability sorgulamasi`);
  console.log("");
  console.log(chalk.bold("  Komutlar:"));
  console.log("");
  console.log(`    ${chalk.cyan("myvibe init")}                  Yeni proje olustur (interaktif)`);
  console.log(`    ${chalk.cyan("myvibe status")}                Tum projeleri listele`);
  console.log(`    ${chalk.cyan("myvibe status <id>")}           Proje detayi goster`);
  console.log(`    ${chalk.cyan("myvibe continue <id>")}         Sonraki SDLC adimina gec`);
  console.log(`    ${chalk.cyan("myvibe continue <id> -f <msg>")} Feedback ile devam et`);
  console.log(`    ${chalk.cyan("myvibe help-sdlc")}             Bu yardim mesaji`);
  console.log("");
  console.log(chalk.bold("  Quality Gates (7 Seviye):"));
  console.log(`    L1 Task Completion  │ L2 Unit Testing     │ L3 Integration Testing`);
  console.log(`    L4 E2E Testing      │ L5 Performance      │ L6 Security Scan`);
  console.log(`    L7 Regression Testing`);
  console.log("");
}
