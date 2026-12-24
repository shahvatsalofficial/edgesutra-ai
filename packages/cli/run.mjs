// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Dispatcher. It knows nothing about individual commands; they come from the registry.
import {EsError,toEsError} from '../core/errors.mjs';
import {parseArgs,splitGlobals} from './args.mjs';
import {createIo} from './io.mjs';
import {registry as defaultRegistry} from './registry.mjs';
import {unknownCommand} from './shared.mjs';

export async function run(argv,{registry=defaultRegistry,stdout=process.stdout,stderr=process.stderr,env=process.env,stdin=process.stdin}={}){
 const {flags,rest}=splitGlobals(argv);
 const io=createIo({flags,stdout,stderr,env});
 try{
  if(flags.quiet&&flags.verbose)throw new EsError('ES-E1007','--quiet and --verbose cannot be used together');
  const [name,...tail]=rest;
  let command=registry.find(name??'help'),tokens=tail;
  if(!command)throw unknownCommand(registry,name);
  // --help turns any call into "help <command>"; bare --help and "help x --help" already say what to show.
  if(flags.help&&!(command.name==='help'&&(tail.length||name===undefined))){tokens=[command.name];command=registry.find('help');}
  const {options,args}=parseArgs(command,tokens);
  io.debug(`command: ${command.name}; node ${process.version}; cwd ${process.cwd()}`);
  const result=await command.run({options,args,env,registry,stdin,stderr,stdout});
  io.emit(result);
  return result.exitCode??0;
 }catch(err){
  io.error(toEsError(err),err);
  return 2;
 }
}
