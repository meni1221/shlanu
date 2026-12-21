#!/usr/bin/env node
/* eslint-disable no-console */
/** shlanu-mcp CLI: list-tasks | list-events | list-shopping | budget. Token: SHLANU_TOKEN env (sandbox demo default is read-only). */
import { ShlanuClient } from './index.js';
const client = new ShlanuClient({ token: process.env.SHLANU_TOKEN ?? 'shlanu_sandbox_demo' });
const cmd = process.argv[2] ?? 'list-tasks';
const run = async () => {
  const out = cmd === 'list-events' ? await client.listEvents()
    : cmd === 'list-shopping' ? await client.listShopping()
    : cmd === 'budget' ? await client.budgetSummary()
    : await client.listTasks();
  console.log(JSON.stringify(out, null, 2));
};
run().catch((e) => { console.error(String(e)); process.exit(1); });
