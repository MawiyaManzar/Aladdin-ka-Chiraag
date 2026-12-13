export interface Io {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

export const io: Io = {
  stdout: (text) => {
    process.stdout.write(text);
  },
  stderr: (text) => {
    process.stderr.write(text);
  },
};

export function setIo(next: Partial<Io>): void {
  if (next.stdout) {
    io.stdout = next.stdout;
  }
  if (next.stderr) {
    io.stderr = next.stderr;
  }
}

export function resetIo(): void {
  io.stdout = (text) => {
    process.stdout.write(text);
  };
  io.stderr = (text) => {
    process.stderr.write(text);
  };
}
