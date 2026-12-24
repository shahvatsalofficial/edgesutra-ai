// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Command registry. To add a command: create commands/<name>.mjs, then add one import and one list entry here.
// Imports are static on purpose, so the CLI can later be bundled into a single file.
import {GLOBAL_OPTIONS} from './args.mjs';
import audit from './commands/audit.mjs';
import check from './commands/check.mjs';
import inspect from './commands/inspect.mjs';
import plan from './commands/plan.mjs';
import benchmark from './commands/benchmark.mjs';
import compare from './commands/compare.mjs';
import profile from './commands/profile.mjs';
import devices from './commands/devices.mjs';
import doctor from './commands/doctor.mjs';
import verify from './commands/verify.mjs';
import render from './commands/render.mjs';
import install from './commands/install.mjs';
import uninstall from './commands/uninstall.mjs';
import serve from './commands/serve.mjs';
import explain from './commands/explain.mjs';
import help from './commands/help.mjs';
import version from './commands/version.mjs';
import init from './commands/init.mjs';
import completion from './commands/completion.mjs';
import card from './commands/card.mjs';
import badge from './commands/badge.mjs';

function validate(c,seen){
 const text=v=>typeof v==='string'&&v.length>0;
 const reserved=new Set(GLOBAL_OPTIONS.map(o=>o.name));
 const ok=/^[a-z][a-z0-9-]*$/.test(c?.name)&&text(c.summary)&&typeof c.run==='function'
  &&Array.isArray(c.examples)&&c.examples.length>0&&text(c.exitCodes?.[0])&&text(c.exitCodes?.[2])
  &&Array.isArray(c.options)&&c.options.every(o=>text(o.name)&&!reserved.has(o.name)&&['string','boolean'].includes(o.type)&&text(o.description))
  &&[c.name,...(c.aliases??[])].every(n=>!seen.has(n));
 if(!ok)throw new Error(`Invalid command definition: ${c?.name}`);
 for(const n of [c.name,...(c.aliases??[])])seen.set(n,c);
}

export function createRegistry(list){
 const byName=new Map();
 for(const c of list)validate(c,byName);
 return Object.freeze({commands:Object.freeze([...list]),find:name=>byName.get(name)});
}

export const registry=createRegistry([audit,check,inspect,plan,benchmark,compare,card,badge,profile,devices,doctor,verify,render,install,uninstall,serve,explain,help,version,init,completion]);
export const commands=registry.commands;
