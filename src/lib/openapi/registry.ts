import { OpenAPIRegistry, OpenApiGeneratorV3 } from '@asteasolutions/zod-to-openapi';
import { z } from 'zod';

import { APP_VERSION } from '@/lib/version';
import { extendZodWithOpenApi } from '@asteasolutions/zod-to-openapi';

extendZodWithOpenApi(z);

export const registry = new OpenAPIRegistry();

// Browser authentication uses server-issued HttpOnly cookies, not Bearer tokens.
registry.registerComponent('securitySchemes', 'cookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: 'budgetmate_access',
  description: 'HttpOnly access cookie set by login or refresh. Mutating requests require a trusted Origin.',
});
registry.registerComponent('securitySchemes', 'refreshCookieAuth', {
  type: 'apiKey',
  in: 'cookie',
  name: 'budgetmate_refresh',
  description: 'HttpOnly refresh cookie scoped to /api/v1/auth; rotated on refresh and revoked on logout.',
});

export function generateOpenApiDocument(): ReturnType<OpenApiGeneratorV3['generateDocument']> {
  const generator = new OpenApiGeneratorV3(registry.definitions);
  return generator.generateDocument({
    openapi: '3.0.0',
    info: {
      version: APP_VERSION,
      title: 'BudgetMate API v1',
      description: 'BudgetMate API for managing finances, accounts, debts, and transactions.',
    },
    servers: [
      {
        url: '/',
        description: 'Current Environment'
      }
    ],
    security: [{ cookieAuth: [] }],
  });
}
