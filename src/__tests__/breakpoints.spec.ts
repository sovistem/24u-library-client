// @vitest-environment node
import { compileString } from 'sass';
import { describe, expect, it } from 'vitest';

function compile(source: string) {
  return compileString(`@use 'breakpoints' as bp;\n${source}`, {
    loadPaths: ['src/assets/styles/abstracts'],
  }).css;
}

describe('SCSS breakpoints', () => {
  it('exports the six layout thresholds as CSS properties', () => {
    const css = compile(':root { @include bp.breakpoint-properties; }');
    expect(css.match(/--breakpoint-\w+: \d+px/g)).toEqual([
      '--breakpoint-xs: 0px',
      '--breakpoint-sm: 576px',
      '--breakpoint-md: 768px',
      '--breakpoint-lg: 992px',
      '--breakpoint-xl: 1200px',
      '--breakpoint-xxl: 1400px',
    ]);
  });

  it('applies xs styles without a media query', () => {
    const css = compile('.test { @include bp.breakpoint-up(xs) { display: block; } }');
    expect(css).toContain('display: block');
    expect(css).not.toContain('@media');
  });

  it('uses the same threshold for the inclusive lower and exclusive upper bounds', () => {
    const css = compile(`
      .test {
        @include bp.breakpoint-down(md) { display: block; }
        @include bp.breakpoint-up(md) { display: flex; }
      }
    `);
    expect(css).toContain('@media (width < 768px)');
    expect(css).toContain('@media (min-width: 768px)');
  });

  it('rejects unknown breakpoint names at compile time', () => {
    expect(() => compile('@include bp.breakpoint-up(medium) { .test { display: flex; } }')).toThrow(
      'Unknown breakpoint "medium"',
    );
  });
});
