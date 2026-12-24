// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
/**
 * Public library API of EdgeSutra AI. Import it as `edgesutra-ai`.
 * Every other file in the package is private. Functions take parsed objects or
 * file paths, return the same sealed JSON the CLI writes, and throw
 * {@link EdgeSutraError} with a stable `ES-E####` code for invalid input.
 *
 * @module edgesutra-ai
 */
import {runAudit} from '../core/audit.mjs';
import {checkCompatibility} from '../core/compat.mjs';
import {makePlan} from '../core/plan.mjs';
import {inspectOnnx} from '../core/onnx.mjs';
import {compareBenchmarks} from '../core/benchmark.mjs';
import {validateHash} from '../core/util.mjs';
import {markdownReport,htmlReport} from '../reporting/report.mjs';
import {EsError,toEsError} from '../core/errors.mjs';

/** @typedef {any} JsonValue A JSON value inside a report. Report fields listed on each type are the stable ones. */
/** @typedef {{[key:string]:any}} JsonObject */
/** @typedef {{schemaVersion:1,id:string,format:string,operators:string[],precision?:string,requiredMemoryMB?:number}&JsonObject} ModelManifest */
/** @typedef {{schemaVersion:1,id:string,format:'onnx',operators:string[],sha256:string,nodeCount:number,opsets:{domain:string,version:number|null}[],inspection:'protobuf-metadata-only'}&JsonObject} OnnxInspection */
/** @typedef {ModelManifest|OnnxInspection} ModelInput */
/** @typedef {{schemaVersion:1,id:string,architecture:string,availableMemoryMB:number,os?:string,installedRuntimes?:string[]}&JsonObject} DeviceManifest */
/** @typedef {{schemaVersion:1,id:string,formats:string[],operators:string[],precisions:string[],architectures?:string[],os?:string[]}&JsonObject} RuntimeManifest */
/** @typedef {'pass'|'fail'|'unknown'} CheckResult */
/** @typedef {{name:string,result:CheckResult,detail:string}} CompatibilityCheck */
/** @typedef {'INCOMPATIBLE'|'REQUIRES_VERIFICATION'|'STATICALLY_COMPATIBLE'} CompatibilityStatus */
/**
 * @typedef {{schemaVersion:1,kind:'compatibility-report',modelId:string,deviceId:string,runtimeId:string,status:CompatibilityStatus,checks:CompatibilityCheck[],deviceExecution:'NOT_RUN',explanation:string,integrity:string}} CompatibilityReport
 */
/** @typedef {'int8'|'float16'} TargetPrecision */
/** @typedef {{precision?:TargetPrecision}} PlanOptions */
/** @typedef {{action:string,status:'PLANNED',description:string}} PlanStage */
/**
 * @typedef {{schemaVersion:1,kind:'conversion-plan',modelId:string,deviceId:string,runtimeId:string,requestedPrecision:TargetPrecision,sourceManifestHash:string,targetManifestHash:string,runtimeManifestHash:string,compatibilityStatus:CompatibilityStatus,stages:PlanStage[],approvalRequired:true,conversionExecuted:false,noHardwareBenchmarks:true,limitations:string,integrity:string}} ConversionPlan
 */
/** @typedef {{runs?:number,iterations?:number,inputs?:number}} BenchmarkOptions */
/** @typedef {{variant:'float32'|'int8-sim',timing:{wallClock:{unit:'ms',samples:number[],mean:number,p50:number,p95:number,min:number,max:number},cpu:{unit:string,samples:number[]},memory:{unit:string,samples:number[],notPeak:true}}}} BenchmarkVariant */
/**
 * @typedef {{schemaVersion:1,kind:'toy-benchmark',status:'HOST_ONLY_TEST',recordedAt:string,host:{id:string,platform:string,architecture:string,nodeVersion:string,logicalCores:number},targetDevice:{status:'NOT_TESTED',note:string},runtime:'nodejs-toy-js',runs:number,workload:{id:string,inputs:number,iterationsPerRun:number,inputDimension:number,outputDimension:number,inputHash:string,modelHash:string},baseline:BenchmarkVariant,candidate:BenchmarkVariant,quality:{metric:string,reference:string,meanAbsoluteError:number,maxAbsoluteError:number,examplesBelowMeanError001:number,totalExamples:number},measurements:{energyWh:{status:'NOT_MEASURED'},carbonGrams:{status:'NOT_MEASURED'},peakMemoryBytes:{status:'NOT_MEASURED'},targetLatency:{status:'NOT_MEASURED'}},limitations:string[],integrity:string}} BenchmarkReport
 */
/**
 * @typedef {{schemaVersion:1,kind:'benchmark-comparison',status:'NOT_COMPARABLE'|'COMPARABLE_WITH_CAVEATS',performanceChangePercent:number|null,reason?:string,baselineP50Ms?:number,candidateP50Ms?:number,qualityDeltaMeanAbs?:number,qualityAndLatencyAreSeparate?:true,disclaimer?:string,integrity:string}} ComparisonReport
 */
/**
 * @typedef {{model?:string,device?:string,runtime?:string,onnx?:string,bench?:BenchmarkOptions}} AuditOptions Paths to manifests or to an ONNX file; omitted inputs use the bundled synthetic fixtures.
 */
/** @typedef {'blocker'|'review'|'info'} Severity */
/** @typedef {{id:string,severity:Severity,title:string,detail:string}} Finding */
/**
 * @typedef {{schemaVersion:1,kind:'audit-report',tool:string,toolVersion:string,status:'BLOCKED'|'REVIEW_REQUIRED',recordedAt:string,environment:{node:string,platform:string,architecture:string},subject:{modelId:string,deviceId:string,runtimeId:string,modelSha256:string|null,inputs:'bundled-synthetic-fixtures'|'user-supplied'},compatibilityStatus:CompatibilityStatus,verdict:'BLOCKED'|'REVIEW_REQUIRED',verdictRule:string,findings:Finding[],evidence:{artifact:string,tier:string,proves:string,doesNotProve:string}[],notTested:string[],artifacts:{[file:string]:{sha256:string,integrity:string}},humanApprovalRequired:true,integrity:string}} AuditReport
 */
/**
 * @typedef {{schemaVersion:1,kind:'host-profile',source:'node:os',host:JsonObject,accelerators:JsonObject,storage:JsonObject,note:string,integrity:string}} HostProfile
 */
/**
 * @typedef {{summary:AuditReport,artifacts:{'host-profile.json':HostProfile,'compatibility.json':CompatibilityReport,'conversion-plan.json':ConversionPlan,'benchmark-results.json':BenchmarkReport,'model-inspection.json'?:OnnxInspection}}} AuditResult
 */
/** @typedef {{verified:boolean,kind:string}} VerifyResult */
/** @typedef {'md'|'html'} RenderFormat */
/** @typedef {{format?:RenderFormat}} RenderOptions */
/**
 * @typedef {Error&{name:'EsError',code:string,fix:string,reason:string,suggestion?:string}} EdgeSutraError
 */

/** Longest accepted path, in UTF-16 code units. */
const MAX_PATH=4096;

/** @param {unknown} value */
const isObject=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);

/**
 * Rejects any key outside `allowed`.
 * @param {object} value @param {string[]} allowed @param {string} what
 */
function onlyKeys(value,allowed,what){
 const unknown=Object.keys(value).find(k=>!allowed.includes(k));
 if(unknown!==undefined)throw new EsError('ES-E1002',`Unknown ${what}: ${unknown}`,{suggestion:allowed.find(k=>k.toLowerCase()===unknown.toLowerCase())});
}

/**
 * A file path: a non-empty string within {@link MAX_PATH}.
 * @param {unknown} value @param {string} what @returns {string}
 */
function filePath(value,what){
 if(typeof value!=='string'||value.length===0||value.length>MAX_PATH||value.includes('\0'))throw new EsError('ES-E1006',`${what} must be a non-empty file path of at most ${MAX_PATH} characters`);
 return value;
}

/**
 * Runs `fn` and turns any failure into an {@link EsError}.
 * @template T @param {()=>T} fn @returns {T}
 */
function guarded(fn){try{return fn();}catch(err){throw toEsError(err);}}

/**
 * Static model, device and runtime contract check. Nothing is executed.
 * @param {ModelInput} model A model manifest, or the result of {@link inspect}.
 * @param {DeviceManifest} device
 * @param {RuntimeManifest} runtime
 * @returns {CompatibilityReport}
 * @throws {EsError} ES-E2004 when a manifest is missing a required field or has a wrong type.
 */
export function check(model,device,runtime){
 return guarded(()=>checkCompatibility(model,device,runtime));
}

/**
 * Non-executing conversion plan with manifest fingerprints.
 * @param {ModelInput} model
 * @param {DeviceManifest} device
 * @param {RuntimeManifest} runtime
 * @param {PlanOptions} [options] `precision` defaults to `int8`.
 * @returns {ConversionPlan}
 * @throws {EsError} ES-E1002 for an unknown option, ES-E1006 for a non-object option, ES-E2004 or ES-E3002 for invalid input.
 */
export function plan(model,device,runtime,options={}){
 return guarded(()=>{
  if(!isObject(options))throw new EsError('ES-E1006','plan options must be an object');
  onlyKeys(options,['precision'],'plan option');
  const compatibility=checkCompatibility(model,device,runtime);
  return makePlan(model,device,runtime,compatibility,{targetPrecision:options.precision??'int8'});
 });
}

/**
 * Reads operators, opsets and SHA-256 from an ONNX file (at most 32 MiB) without executing it.
 * @param {string} file Path to the `.onnx` file.
 * @returns {Promise<OnnxInspection>}
 * @throws {EsError} ES-E1006 for a bad path, ES-E2001 or ES-E2002 for an unreadable file, ES-E2005 for unreadable ONNX bytes.
 */
export async function inspect(file){
 try{return await inspectOnnx(filePath(file,'inspect file'));}catch(err){throw toEsError(err);}
}

/**
 * Full audit: host profile, static check, conversion plan and host-only toy benchmark.
 * @param {AuditOptions} [options] Defaults to the bundled synthetic fixtures.
 * @returns {Promise<AuditResult>}
 * @throws {EsError} ES-E1002 for an unknown option, ES-E1006 for a bad option, ES-E2001 to ES-E2005 for bad input files, ES-E3001 for benchmark settings out of range.
 */
export async function audit(options={}){
 try{
  if(!isObject(options))throw new EsError('ES-E1006','audit options must be an object');
  onlyKeys(options,['model','device','runtime','onnx','bench'],'audit option');
  /** @type {AuditOptions} */
  const clean={};
  for(const key of /** @type {const} */ (['model','device','runtime','onnx']))if(options[key]!==undefined)clean[key]=filePath(options[key],`audit option ${key}`);
  if(options.bench!==undefined){
   if(!isObject(options.bench))throw new EsError('ES-E1006','audit option bench must be an object');
   onlyKeys(options.bench,['runs','iterations','inputs'],'benchmark option');
   clean.bench={};
   for(const key of /** @type {const} */ (['runs','iterations','inputs']))if(options.bench[key]!==undefined)clean.bench[key]=options.bench[key];
  }
  return await runAudit(clean);
 }catch(err){throw toEsError(err);}
}

/**
 * Compares two toy benchmark reports and refuses unlike workloads.
 * @param {BenchmarkReport} baseline
 * @param {BenchmarkReport} candidate
 * @returns {ComparisonReport}
 * @throws {EsError} ES-E2007 when a report is not a toy benchmark with the required sections.
 */
export function compare(baseline,candidate){
 return guarded(()=>compareBenchmarks(baseline,candidate));
}

/**
 * Recomputes the SHA-256 integrity field of a report. Integrity detects edits; it is not a signature.
 * @param {unknown} report Any report object written by EdgeSutra.
 * @returns {VerifyResult} `kind` is `unknown` when the value has no string `kind`.
 */
export function verify(report){
 const kind=isObject(report)&&typeof (/** @type {JsonObject} */ (report).kind)==='string'?/** @type {string} */ (/** @type {JsonObject} */ (report).kind):'unknown';
 return {verified:validateHash(report),kind};
}

/**
 * Renders a report whose integrity checks out as Markdown or HTML.
 * @param {JsonObject} report
 * @param {RenderOptions} [options] `format` defaults to `md`.
 * @returns {string}
 * @throws {EsError} ES-E1002 for an unknown option, ES-E1006 for a bad format, ES-E2006 for failed integrity, ES-E2009 for a report structure the renderer cannot use.
 */
export function render(report,options={}){
 return guarded(()=>{
  if(!isObject(options))throw new EsError('ES-E1006','render options must be an object');
  onlyKeys(options,['format'],'render option');
  const format=options.format??'md';
  if(!validateHash(report))throw new EsError('ES-E2006','Report integrity invalid');
  if(format!=='md'&&format!=='html')throw new EsError('ES-E1006','Format must be md or html');
  try{return format==='md'?markdownReport(report):htmlReport(report);}
  catch(err){throw new EsError('ES-E2009',`Cannot render this report: ${/** @type {Error} */ (err).message}`);}
 });
}
