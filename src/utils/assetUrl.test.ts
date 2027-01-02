import { describe, expect, it } from 'vitest';
import { resolvePublicAssetUrl } from './assetUrl';

describe('resolvePublicAssetUrl', () => {
  it('returns undefined for empty or missing paths', () => {
    expect(resolvePublicAssetUrl(undefined, '/')).toBeUndefined();
    expect(resolvePublicAssetUrl('', '/')).toBeUndefined();
    expect(resolvePublicAssetUrl('   ', '/')).toBeUndefined();
  });

  it('prefixes root-relative paths with root or subpath base URL without double slashes', () => {
    expect(resolvePublicAssetUrl('/exercises/ex-bench-press.gif', '/')).toBe(
      '/exercises/ex-bench-press.gif'
    );
    expect(
      resolvePublicAssetUrl('/exercises/ex-bench-press.gif', '/project-kaizen-fitness/')
    ).toBe('/project-kaizen-fitness/exercises/ex-bench-press.gif');
    expect(
      resolvePublicAssetUrl('exercises/ex-bench-press.gif', '/project-kaizen-fitness')
    ).toBe('/project-kaizen-fitness/exercises/ex-bench-press.gif');
  });

  it('does not double-prefix already prefixed paths', () => {
    expect(
      resolvePublicAssetUrl(
        '/project-kaizen-fitness/exercises/ex-squat.gif',
        '/project-kaizen-fitness/'
      )
    ).toBe('/project-kaizen-fitness/exercises/ex-squat.gif');
  });

  it('leaves external, data, and blob URLs untouched', () => {
    expect(resolvePublicAssetUrl('https://cdn.example.com/a.gif', '/sub/')).toBe(
      'https://cdn.example.com/a.gif'
    );
    expect(resolvePublicAssetUrl('http://example.com/b.gif', '/sub/')).toBe(
      'http://example.com/b.gif'
    );
    expect(resolvePublicAssetUrl('data:image/png;base64,abc', '/sub/')).toBe(
      'data:image/png;base64,abc'
    );
    expect(resolvePublicAssetUrl('blob:https://example.com/123', '/sub/')).toBe(
      'blob:https://example.com/123'
    );
  });
});
