// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Vatsal Shah
// Writes the release tarball, a CycloneDX SBOM and SHA256SUMS into one new directory.
import fs from 'node:fs';
import path from 'node:path';
import {execSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {sha256,assert} from '../packages/core/util.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const [name='']=process.argv.slice(2);
assert(/^[A-Za-z0-9_-]{1,64}$/.test(name),'Output must be a plain directory name inside the repository');
const pkg=JSON.parse(fs.readFileSync(path.join(root,'package.json'),'utf8'));
const {GITHUB_REF_TYPE:refType,GITHUB_REF_NAME:ref}=process.env;
assert(refType!=='tag'||ref===`v${pkg.version}`,`Tag ${ref} does not match package.json version ${pkg.version}`);

const out=path.join(root,name);
assert(!fs.existsSync(out),`${name} already exists; remove it first`);
fs.mkdirSync(out);
// execSync with a fixed command line: npm is a .cmd shim on Windows and needs a shell.
const npm=args=>execSync(`npm ${args}`,{cwd:root,encoding:'utf8',stdio:['ignore','pipe','inherit']});
npm(`pack --silent --pack-destination ${name}`);
const sbom=JSON.parse(npm('sbom --sbom-format cyclonedx --sbom-type library --omit=dev'));
sbom.metadata.component.name=pkg.name; // npm takes the name from the checkout folder
fs.writeFileSync(path.join(out,`${pkg.name}.cdx.json`),JSON.stringify(sbom,null,2)+'\n');
const sums=fs.readdirSync(out).sort().map(f=>`${sha256(fs.readFileSync(path.join(out,f)))}  ${f}`);
fs.writeFileSync(path.join(out,'SHA256SUMS'),sums.join('\n')+'\n');
console.log(sums.join('\n'));
