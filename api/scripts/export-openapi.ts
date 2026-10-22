// Writes the OpenAPI document to openapi.json, the contract every client is
// generated from. CI fails when the committed file is out of date.
import { writeFileSync } from 'node:fs';
import { buildApp } from '../src/app.js';
import type { Deps } from '../src/service.js';

// Routes only touch their dependencies when they handle a request.
const app = await buildApp({} as Deps);
await app.ready();
writeFileSync(new URL('../openapi.json', import.meta.url), JSON.stringify(app.swagger(), null, 2) + '\n');
await app.close();
