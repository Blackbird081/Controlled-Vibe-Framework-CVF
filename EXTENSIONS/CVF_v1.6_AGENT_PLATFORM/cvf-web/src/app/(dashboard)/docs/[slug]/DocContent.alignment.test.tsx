import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { DOCS } from '@/data/docs-data';
import { DocContent } from './DocContent';
vi.mock('@/lib/i18n', () => ({ useLanguage: () => ({ language:'en' }) }));
vi.mock('@/components', () => ({ SurfaceTopBar: () => null }));
it('routes local document links and application links', () => {
 render(<DocContent slug="core-philosophy" contentEn="[Risk](../concepts/risk-model.md) [Setup](/help/setup)" contentVi="" hasContent meta={null}/>);
 expect(screen.getByRole('link',{name:'Risk'}).getAttribute('href')).toBe('/docs/risk-model');
 expect(screen.getByRole('link',{name:'Setup'}).getAttribute('href')).toBe('/help/setup');
});
it('lists the current lifecycle document rather than a missing five-phase file', () => {
 const slugs=DOCS.flatMap(category=>category.items.map(item=>item.slug));
 expect(slugs).toContain('lifecycle'); expect(slugs).not.toContain('5-phase-process');
});
it('gives section headings working fragment targets', () => {
 const { container } = render(<DocContent slug="lifecycle" contentEn={'[Jump](#review-result)\n\n## Review result'} contentVi="" hasContent meta={null}/>);
 expect(screen.getByRole('link',{name:'Jump'}).getAttribute('href')).toBe('#review-result');
 expect(container.querySelector('#review-result')?.textContent).toBe('Review result');
});

it('resolves old bookmarks to a live bilingual guide', async () => {
 const { canonicalDocSlug, DOC_META } = await import('@/data/docs-data');
 for (const old of ['skill-system', '4-phase-process', '5-phase-process', 'using-new-skills-v2']) {
  expect(Object.hasOwn(DOC_META, canonicalDocSlug(old))).toBe(true);
 }
});
