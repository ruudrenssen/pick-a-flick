import { describe, expect, it } from 'vitest';
import { buildApp } from '../src/app.js';
import type { Deps } from '../src/service.js';

// Clients are generated from the OpenAPI document (web with openapi-typescript,
// iOS with swift-openapi-generator), which names calls by operationId.
describe('OpenAPI document', () => {
  it('names every operation with a unique operationId', async () => {
    const app = await buildApp({} as Deps);
    await app.ready();
    const doc = app.swagger() as { paths: Record<string, Record<string, { operationId?: string }>> };
    await app.close();
    const ids = Object.entries(doc.paths).flatMap(([path, ops]) =>
      Object.entries(ops).map(([method, op]) => ({ at: `${method.toUpperCase()} ${path}`, id: op.operationId })),
    );
    expect(ids.filter((o) => !o.id).map((o) => o.at)).toEqual([]);
    expect(new Set(ids.map((o) => o.id)).size).toBe(ids.length);
  });
});
