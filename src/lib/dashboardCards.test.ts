import { describe, expect, it } from 'vitest';
import { appRoutes, dashboardCards } from './dashboardCards';

describe('dashboard cards', () => {
  it('has six cards, each with a unique title', () => {
    expect(dashboardCards).toHaveLength(6);
    expect(new Set(dashboardCards.map((card) => card.title)).size).toBe(dashboardCards.length);
  });

  it('points every card at a registered application route', () => {
    for (const card of dashboardCards) {
      expect(appRoutes, card.title).toContain(card.to);
    }
  });

  it('opens the dedicated pages for prompts, audits, exports, manuscript and protocol', () => {
    const byTitle = Object.fromEntries(dashboardCards.map((card) => [card.title, card.to]));
    expect(byTitle['Prompt bank']).toBe('/prompts');
    expect(byTitle['Citation audits']).toBe('/audits');
    expect(byTitle['Export packages']).toBe('/exports');
    expect(byTitle['Research manuscript']).toBe('/manuscript');
    expect(byTitle['Collection protocol']).toBe('/protocol');
  });
});
