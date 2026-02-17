import { spawn } from "child_process";

export interface CLIExecOptions {
  command: string;
  args: string[];
  stdin?: string;
  env?: Record<string, string>;
  timeoutMs?: number;
}

export interface CLIExecResult {
  stdout: string;
  stderr: string;
  exitCode: number;
}

const DEFAULT_TIMEOUT_MS = parseInt(process.env.CLI_TIMEOUT_MS || "120000", 10);

/**
 * Execute a CLI command as a subprocess with stdin piping and timeout support.
 */
export async function execCLI(options: CLIExecOptions): Promise<CLIExecResult> {
  const { command, args, stdin, env, timeoutMs = DEFAULT_TIMEOUT_MS } = options;

  return new Promise((resolve, reject) => {
    const proc = spawn(command, args, {
      env: { ...process.env, ...env },
      stdio: ["pipe", "pipe", "pipe"],
    });

    let stdout = "";
    let stderr = "";
    let killed = false;

    const timer = setTimeout(() => {
      killed = true;
      proc.kill("SIGTERM");
      reject(new Error(`CLI command '${command}' timed out after ${timeoutMs}ms`));
    }, timeoutMs);

    proc.stdout.on("data", (data: Buffer) => {
      stdout += data.toString();
    });

    proc.stderr.on("data", (data: Buffer) => {
      stderr += data.toString();
    });

    proc.on("error", (err) => {
      clearTimeout(timer);
      if (err && "code" in err && (err as NodeJS.ErrnoException).code === "ENOENT") {
        reject(new Error(`CLI command '${command}' not found. Is it installed and in PATH?`));
      } else {
        reject(new Error(`CLI command '${command}' failed to spawn: ${err.message}`));
      }
    });

    proc.on("close", (exitCode) => {
      clearTimeout(timer);
      if (killed) return; // Already rejected by timeout
      resolve({
        stdout,
        stderr,
        exitCode: exitCode ?? 1,
      });
    });

    // Write stdin and close
    if (stdin) {
      proc.stdin.write(stdin);
    }
    proc.stdin.end();
  });
}

/**
 * Check if a CLI command is available on the system.
 */
export async function checkCLIAvailable(command: string): Promise<boolean> {
  try {
    const result = await execCLI({
      command,
      args: ["--version"],
      timeoutMs: 10000,
    });
    return result.exitCode === 0;
  } catch {
    return false;
  }
}
