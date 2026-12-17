import { describe, expect, it } from 'vitest';
import { hidesAi, youtubeSaysAi } from './aiMusic';

const prefs = { hideAll: false, reported: ['aaaaaaaaaaa'], labeled: ['ccccccccccc'] };
describe('AI music filtering', () => {
  it('always hides reports and optionally hides labels and name signs', () => {
    expect(hidesAi('aaaaaaaaaaa', [], prefs)).toBe(true);
    expect(hidesAi('bbbbbbbbbbb', ['Suno AI cover'], prefs)).toBe(false);
    const enabled = { ...prefs, hideAll: true };
    expect(hidesAi('ccccccccccc', [], enabled)).toBe(true);
    expect(hidesAi('bbbbbbbbbbb', ['Yesterday (AI Cover)'], enabled)).toBe(true);
    expect(hidesAi(null, ['Ai Otsuka', 'Said I Love You'], enabled)).toBe(false);
  });
  it('recognizes the language-independent YouTube disclosure only', () => {
    expect(youtubeSaysAi({ items: [{ howThisWasMadeSectionViewModel: { url: 'support.google.com/youtube/answer/15447836?hl=de' } }] })).toBe(true);
    expect(youtubeSaysAi({ howThisWasMadeSectionViewModel: { url: 'answer/15569972' } })).toBe(false);
    expect(youtubeSaysAi({ title: 'answer/15447836' })).toBe(false);
  });
});
