import { describe, expect, it } from 'vitest';
import { parseSharedContent, shoppingNameFromShare } from './shareTarget';

const params = (query: string) => new URLSearchParams(query);

describe('parseSharedContent', () => {
  it('uses the first line of shared text as the title', () => {
    expect(parseSharedContent(params('text=' + encodeURIComponent('לקנות חלב\nמהסופר')))).toEqual({
      title: 'לקנות חלב',
      description: 'מהסופר',
    });
  });

  it('prefers an explicit title and keeps the whole text as description', () => {
    const content = parseSharedContent(
      params('title=' + encodeURIComponent('מתכון') + '&text=' + encodeURIComponent('עוגה טעימה'))
    );
    expect(content).toEqual({ title: 'מתכון', description: 'עוגה טעימה' });
  });

  it('appends a shared link to the description', () => {
    const content = parseSharedContent(
      params('text=' + encodeURIComponent('שווה לקרוא') + '&url=' + encodeURIComponent('https://example.com/a'))
    );
    expect(content).toEqual({ title: 'שווה לקרוא', description: 'https://example.com/a' });
  });

  it('does not repeat a link already inside the text', () => {
    const content = parseSharedContent(
      params(
        'text=' +
          encodeURIComponent('שווה לקרוא https://example.com/a') +
          '&url=' +
          encodeURIComponent('https://example.com/a')
      )
    );
    expect(content.description).toBe('');
  });

  it('falls back to the link alone, and to empty when nothing was shared', () => {
    expect(parseSharedContent(params('url=https%3A%2F%2Fexample.com'))).toEqual({
      title: 'https://example.com',
      description: '',
    });
    expect(parseSharedContent(params(''))).toEqual({ title: '', description: '' });
  });
});

describe('shoppingNameFromShare', () => {
  it('collapses whitespace and caps the name at the API limit', () => {
    const name = shoppingNameFromShare({ title: 'חלב   ' + 'א'.repeat(200), description: '' });
    expect(name.length).toBeLessThanOrEqual(120);
    expect(name.startsWith('חלב א')).toBe(true);
  });
});
