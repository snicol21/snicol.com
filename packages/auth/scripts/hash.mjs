import { createInterface } from "node:readline";
import { stdin, stderr, stdout } from "node:process";
import { hashPassword } from "../src/password.ts";

function readPipedLines() {
  return new Promise((resolve, reject) => {
    const lines = [];
    const reader = createInterface({ input: stdin, crlfDelay: Infinity });
    reader.on("line", (line) => {
      lines.push(line);
      if (lines.length >= 2) reader.close();
    });
    reader.on("close", () => resolve(lines));
    reader.on("error", reject);
  });
}

function readHidden(prompt) {
  stderr.write(prompt);
  return new Promise((resolve) => {
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding("utf8");
    let value = "";
    const onData = (char) => {
      if (char === "\u0003") {
        stdin.setRawMode(false);
        stderr.write("\n");
        process.exit(1);
      }
      if (char === "\r" || char === "\n" || char === "\u0004") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.off("data", onData);
        stderr.write("\n");
        resolve(value);
        return;
      }
      if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
        return;
      }
      value += char;
    };
    stdin.on("data", onData);
  });
}

async function readPasswords() {
  if (stdin.isTTY) {
    return [await readHidden("Password: "), await readHidden("Repeat password: ")];
  }
  stderr.write("Password:\nRepeat password:\n");
  const lines = await readPipedLines();
  return [lines[0] ?? "", lines[1] ?? ""];
}

const [password, confirmation] = await readPasswords();

if (password.length === 0) {
  stderr.write("The password is empty.\n");
  process.exit(1);
}

if (password !== confirmation) {
  stderr.write("The passwords did not match.\n");
  process.exit(1);
}

stdout.write(`${await hashPassword(password)}\n`);
