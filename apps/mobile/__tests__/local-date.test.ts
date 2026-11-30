import { localDate, shiftDate } from '../src/lib/local-date';

describe('datas locais', () => {
  it('soma e subtrai dias, inclusive na virada do mês e do ano', () => {
    expect(shiftDate('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDate('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('respeita o fuso: 01h UTC ainda é o dia anterior em São Paulo', () => {
    const instant = new Date('2026-06-10T01:00:00Z');
    expect(localDate(instant, 'America/Sao_Paulo')).toBe('2026-06-09');
    expect(localDate(instant, 'UTC')).toBe('2026-06-10');
  });
});
