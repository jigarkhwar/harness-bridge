#!/usr/bin/env node
import process from "node:process";

import { main } from "../src/cli.mjs";

process.exitCode = await main(process.argv.slice(2), {
  env: process.env,
  stdout: process.stdout,
  stderr: process.stderr,
});
