// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Rule catalog: the text behind "edgesutra explain <finding id>".
const rule=(severity,title,means,why,fix,notProven)=>Object.freeze({severity,title,means,why,fix,notProven});

// Per static check: what a failure means, and when (if ever) the result is unknown.
const CHECKS={
 'model-format':{means:'The runtime manifest does not list the model format.',why:'A runtime cannot load a format it does not support.',fix:'Export the model to a format the runtime lists, or use a runtime that supports this one.',notProven:'A listed format does not prove the file loads.'},
 operators:{means:'The model declares operators that the runtime manifest does not list.',why:'One unsupported operator can stop the whole model from loading.',fix:'Replace or decompose the missing operators when exporting, or use a runtime that lists them.',notProven:'Listed operator names do not prove the same versions, shapes or data types are supported.'},
 precision:{means:'The runtime manifest does not list the model precision.',why:'Weights in an unsupported precision cannot be executed as declared.',fix:'Convert to a listed precision and re-check accuracy, or use a runtime that lists this one.',notProven:'A listed precision says nothing about accuracy or speed.'},
 'memory-estimate':{means:'The declared model memory is larger than the declared available device memory.',why:'The model would likely fail to load or be killed on the device.',fix:'Use a smaller or quantized model, or a device with more available memory.',notProven:'Declared numbers are estimates; real peak memory is not measured.',unknown:'The model manifest declares no requiredMemoryMB.',unknownFix:'Add requiredMemoryMB to the model manifest from a measurement.'},
 architecture:{means:'The device architecture is not in the runtime architecture list.',why:'A runtime binary built for another architecture does not run.',fix:'Use a runtime build for the device architecture.',notProven:'A matching architecture does not prove the binary runs on this chip.',unknown:'The runtime manifest lists no architectures.',unknownFix:'Add architectures to the runtime manifest.'},
 os:{means:'The device operating system is not in the runtime OS list.',why:'The runtime may not install or run on that system.',fix:'Use a runtime that lists the device OS.',notProven:'A matching OS name does not prove the version is supported.',unknown:'The device OS or the runtime OS list is missing.',unknownFix:'Add os to the device manifest and to the runtime manifest.'},
 'runtime-present':{means:'Reserved: the current checker reports only pass or unknown for this check.',why:'Nothing can run without the runtime.',fix:'Install the runtime on the device and record it in installedRuntimes.',notProven:'A manifest entry does not prove the runtime is installed.',unknown:'The device manifest does not list the runtime in installedRuntimes.',unknownFix:'Verify the runtime on the device, then add its id to installedRuntimes.'},
 'real-device-execution':{means:'Reserved: the current checker reports only unknown for this check.',why:'Static declarations are not execution.',fix:'Run the model on the target device and keep the evidence.',notProven:'No model has been executed on the target.',unknown:'No model execution or measurement on the target has happened. This release cannot perform one.',unknownFix:'Measure on the physical device with your own tools and attach the evidence to the release review.'},
};

const RULE_LIST={};
for(const [name,c] of Object.entries(CHECKS)){
 const up=name.toUpperCase();
 RULE_LIST[`ES-COMPAT-${up}`]=rule('blocker',`Check failed: ${name}`,c.means,c.why,c.fix,c.notProven);
 RULE_LIST[`ES-UNKNOWN-${up}`]=rule('review',`Unverified: ${name}`,
  c.unknown??'Reserved: the current checker always decides this check as pass or fail.',
  'An unknown is not a pass; it stays open until someone has evidence.',c.unknownFix??c.fix,c.notProven);
}
Object.assign(RULE_LIST,{
 'ES-NOT-RUN-DEVICE':rule('review','No target-device execution','No model was executed on the target device.','Static checks and a host-only toy benchmark cannot show that the model works there.','Run the model on the physical device and record latency, memory and accuracy.','Device support, speed, memory use and accuracy are all unproven.'),
 'ES-NOT-MEASURED-ENERGY':rule('info','Energy, carbon and peak memory not measured','These values are reported as NOT_MEASURED.','Estimates presented as measurements mislead release decisions.','Measure with a power meter or device sensors and keep that record separately.','Nothing about battery life, heat, carbon or peak memory.'),
 'ES-SYNTHETIC-INPUT':{...rule('info','Inputs are synthetic or declared','The audit used bundled synthetic fixtures, or manifests you wrote yourself.','','Supply your own manifests or ONNX file, and confirm each declared value on the device.','That the declared values match any real model, runtime or device.'),
  why:'Readers could take a declaration for an observation.'},
});
export const RULES=Object.freeze(RULE_LIST);
