import '@/lib/openapi/schemas';
import { generateOpenApiDocument } from '@/lib/openapi/registry';

const doc = generateOpenApiDocument();

describe('OpenAPI cookie authentication contract', () => {
  it('uses an access cookie globally and never advertises Bearer authentication', () => {
    expect(doc.security).toEqual([{ cookieAuth: [] }]);
    expect(doc.components?.securitySchemes?.['cookieAuth']).toMatchObject({
      type: 'apiKey', in: 'cookie', name: 'budgetmate_access',
    });
    expect(doc.components?.securitySchemes?.['refreshCookieAuth']).toMatchObject({
      type: 'apiKey', in: 'cookie', name: 'budgetmate_refresh',
    });
    expect(JSON.stringify(doc)).not.toContain('bearerAuth');
  });

  it.each(['login', 'register', 'logout'])('does not require an access cookie for %s', (endpoint) => {
    expect(doc.paths[`/api/v1/auth/${endpoint}`]?.post?.security).toEqual([]);
  });

  it('requires a refresh cookie rather than an access cookie to rotate', () => {
    expect(doc.paths['/api/v1/auth/refresh']?.post?.security).toEqual([{ refreshCookieAuth: [] }]);
    expect(doc.paths['/api/v1/auth/refresh']?.post?.requestBody).toBeUndefined();
  });

  it('documents a profile response with no token body', () => {
    expect(JSON.stringify(doc.paths['/api/v1/auth/login']?.post?.responses)).not.toMatch(/access_token|refresh_token/);
    expect(JSON.stringify(doc.components?.schemas?.['AuthProfile'])).toContain('has_ai_access');
  });

  it('documents has_ai_access as a required boolean on both user schemas', () => {
    for (const name of ['User', 'AuthProfile']) {
      const schema = doc.components?.schemas?.[name] as { properties?: Record<string, { type?: string }>; required?: string[] } | undefined;
      expect(schema?.properties?.['has_ai_access']).toMatchObject({ type: 'boolean' });
      expect(schema?.required).toContain('has_ai_access');
    }
  });
});
