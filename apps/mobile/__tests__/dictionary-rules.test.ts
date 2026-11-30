import { sortEntries, studiedIds } from '../src/core/dictionary-rules';

describe('regras do dicionário', () => {
  it('ordena ignorando acentos e maiúsculas', () => {
    const rows = [{ text: 'zebra' }, { text: 'Árvore' }, { text: 'arte' }, { text: 'Banco' }];
    expect(sortEntries(rows, 'pt').map((r) => r.text)).toEqual(['arte', 'Árvore', 'Banco', 'zebra']);
  });

  it('não altera a lista original', () => {
    const rows = [{ text: 'b' }, { text: 'a' }];
    sortEntries(rows, 'en');
    expect(rows.map((r) => r.text)).toEqual(['b', 'a']);
  });

  it('junta cartões e caderno sem repetir termos', () => {
    expect([...studiedIds(['a', 'b'], ['b', 'c'])].sort()).toEqual(['a', 'b', 'c']);
    expect(studiedIds([], []).size).toBe(0);
  });
});
