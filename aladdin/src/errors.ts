/** Operational failures with a process exit code. */
export class AladdinError extends Error {
  readonly exitCode: number;

  constructor(message: string, exitCode = 1) {
    super(message);
    this.name = "AladdinError";
    this.exitCode = exitCode;
  }
}
