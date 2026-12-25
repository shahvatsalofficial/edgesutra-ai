// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// @ts-nocheck
// Stable error catalog. A code is never renumbered or reused; add new ones at the end of their group.
// 1xxx command line, 2xxx files and documents, 3xxx command settings, 9999 internal.
const e=(code,title,cause,fix)=>Object.freeze({code,title,cause,fix});

export const ERRORS=Object.freeze([
 e('ES-E1001','Unknown command','The first argument is not a command this version provides.','Run "edgesutra help" to list commands.'),
 e('ES-E1002','Unknown option','The command does not accept this option.','Run "edgesutra help <command>" to see its options.'),
 e('ES-E1003','Unexpected argument','A value was given without an option name, or too many arguments were given.','Check the usage line in "edgesutra help <command>". Quote paths that contain spaces.'),
 e('ES-E1004','Missing option value','An option that needs a value was given without one.','Put the value right after the option, for example --runs 5.'),
 e('ES-E1005','Missing required option or argument','The command cannot run without it.','Run "edgesutra help <command>" and supply every required option.'),
 e('ES-E1006','Invalid option value','The value is not one of the accepted values.','Use one of the values listed in "edgesutra help <command>".'),
 e('ES-E1007','Conflicting options','Two options that cancel each other were both given.','Remove one of them.'),
 e('ES-E1008','Unknown explain topic','There is no finding id or error code with that name.','Run "edgesutra explain" to list every id and code.'),
 e('ES-E2001','File or directory cannot be read','The path does not exist, is the wrong type, or access is denied.','Check the path and its permissions.'),
 e('ES-E2002','Unsafe or oversized input file','The input is not a regular file, is a symbolic link, or exceeds the size limit.','Pass a regular file within the limit (JSON 2 MB, ONNX 32 MiB).'),
 e('ES-E2003','Invalid JSON','The file could not be parsed as JSON.','Fix the syntax at the position in the message.'),
 e('ES-E2004','Invalid manifest','A model, device or runtime manifest is missing a required field or has a wrong type.','Compare the file with the examples in fixtures/ and the technical reference.'),
 e('ES-E2005','Invalid ONNX metadata','The bytes are not a readable ONNX protobuf within the reader limits.','Export the model again and pass the .onnx file itself.'),
 e('ES-E2006','Report integrity check failed','The SHA-256 integrity field is missing or does not match the content.','Regenerate the report from its inputs; do not edit reports by hand.'),
 e('ES-E2007','Not a comparable benchmark document','compare needs two toy-benchmark reports written by "edgesutra benchmark".','Pass the JSON files written by "edgesutra benchmark --out".'),
 e('ES-E2008','Output cannot be written','The output path is not writable or a parent is not a directory.','Choose a writable path.'),
 e('ES-E2009','Unsupported report structure','The report is sealed but lacks fields the renderer needs.','Render a report written by this tool.'),
 e('ES-E2010','Device gallery is not valid','A devices/ folder failed schema, provenance, README or snapshot checks.','Run "node scripts/check-devices.mjs" and fix every listed problem. Numbers need a cited https source.'),
 e('ES-E3001','Benchmark setting out of range','--runs, --iterations or --inputs is not an integer in its allowed range.','Use runs 2..100, iterations 1..10000, inputs 2..100.'),
 e('ES-E3002','Unsupported target precision','plan proposes only int8 or float16.','Use --precision int8 or --precision float16.'),
 e('ES-E3003','Unsupported IDE','install has no skill path for that IDE name.','Use claude, cursor, codex, gemini, copilot, opencode or antigravity.'),
 e('ES-E3004','Install destination refused','A skill already exists, the project path is invalid, or the destination is a symlink or not a directory.','Use --update to upgrade an earlier install, or move the existing item yourself. Nothing is overwritten.'),
 e('ES-E3005','Invalid server setting','The bearer token or port is missing or invalid.','Set EDGESUTRA_BEARER_TOKEN to at least 16 random characters and use --port 0..65535.'),
 e('ES-E3006','Server cannot listen','The port is in use or cannot be opened.','Stop the other process or pass a different --port.'),
 e('ES-E3007','Update refused: files were edited','An installed file was changed after installation.','Keep your copy elsewhere, then repeat with --force to replace it.'),
 e('ES-E3008','No recorded install','The project has no .edgesutra-install.json entry for that IDE.','Run "edgesutra install --ide <name> --project <directory>" first.'),
 e('ES-E3009','Invalid install record','.edgesutra-install.json is malformed or names a path this tool does not own.','Restore the file from version control, or delete it and the installed skills, then install again.'),
 e('ES-E3010','Init refused','Init would overwrite a file, follow a symlink, write outside the project, or prompt when stdin is not a terminal.','Pass --yes and --model for CI, --force only when you intend to replace files, and a --dir without .. segments.'),
 e('ES-E3011','Unsupported completion shell','completion prints scripts only for powershell, bash and zsh.','Run edgesutra completion powershell, bash or zsh.'),
 e('ES-E9999','Unexpected internal error','The tool hit a condition it does not handle.','Run again with --verbose and report the output in a GitHub issue.'),
]);

export const errorInfo=code=>ERRORS.find(x=>x.code===code);

export class EsError extends Error{
 constructor(code,message,{suggestion}={}){
  super(message);
  const info=errorInfo(code);
  if(!info)throw new Error(`Unknown error code: ${code}`);
  this.name='EsError';this.code=code;this.fix=info.fix;this.reason=info.cause;this.suggestion=suggestion;
 }
 toJSON(){return {code:this.code,message:this.message,cause:this.reason,fix:this.fix,...(this.suggestion?{suggestion:this.suggestion}:{})};}
}

const FILE_CODES=new Set(['ENOENT','EACCES','EPERM','EISDIR','ENOTDIR','ENAMETOOLONG','ELOOP','EBUSY','EMFILE','ERR_INVALID_ARG_VALUE']);
export function toEsError(err){
 if(err instanceof EsError)return err;
 const message=err?.message??String(err);
 if(err?.syscall==='listen'||err?.code==='EADDRINUSE')return new EsError('ES-E3006',message);
 return new EsError(FILE_CODES.has(err?.code)?'ES-E2001':'ES-E9999',message);
}
