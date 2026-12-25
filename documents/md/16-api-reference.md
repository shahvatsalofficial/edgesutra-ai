# Library API

EdgeSutra AI can be imported as `edgesutra-ai`. The supported functions are `audit`, `inspect`, `check`, `plan`, `compare`, `verify` and `render`. Other files in the package are private.

The full reference, the semver rules and the examples live in the repository at [docs/API.md](https://github.com/shahvatsalofficial/edgesutra-ai/blob/main/docs/API.md).

```js
import {check, verify} from 'edgesutra-ai';

const report = check(model, device, runtime);
console.log(report.status, verify(report).verified);
```

Invalid input throws an `EsError` with a stable `ES-E####` code. A static result is not evidence that a model ran on a device. Types ship with the package.
