import { IRIS_MIN_SHOWN_MS, irisGo, RECENT_MS, loadingWasRecent, resetIris, trackLoadingScreen, useIris } from '../src/lib/iris';

describe('vinheta de carregamento', () => {
  beforeEach(resetIris);

  it('fecha ao sair a tela de carregamento depois de ser notada', () => {
    let t = 0;
    const leave = trackLoadingScreen(() => t);
    t = IRIS_MIN_SHOWN_MS + 1;
    leave();
    expect(useIris.getState().phase).toBe('close');
  });

  it('não anima quando o carregamento durou quase nada', () => {
    let t = 0;
    const leave = trackLoadingScreen(() => t);
    t = 50;
    leave();
    expect(useIris.getState().phase).toBe('idle');
  });

  it('segue para a abertura e termina em repouso', () => {
    useIris.getState().begin();
    useIris.getState().toOpen();
    expect(useIris.getState().phase).toBe('open');
    useIris.getState().finish();
    expect(useIris.getState().phase).toBe('idle');
  });

  it('outra tela de carregamento durante a vinheta não a interrompe', () => {
    let t = 0;
    const leave = trackLoadingScreen(() => t);
    t = 1000;
    leave();
    trackLoadingScreen(() => t);
    expect(useIris.getState().phase).toBe('close');
  });

  it('lembra que uma tela de carregamento acabou de fechar', () => {
    let t = 0;
    const leave = trackLoadingScreen(() => t);
    t = 1000;
    leave();
    expect(loadingWasRecent(() => t + 500)).toBe(true);
    expect(loadingWasRecent(() => t + RECENT_MS + 1)).toBe(false);
  });

  it('troca de tela: fecha sem fundo guardando a ação para quando cobrir', () => {
    const action = jest.fn();
    irisGo(action);
    expect(useIris.getState().phase).toBe('close');
    expect(useIris.getState().backdrop).toBe(false);
    expect(useIris.getState().onCovered).toBe(action);
  });

  it('guarda o som próprio da vinheta e o limpa ao reiniciar', () => {
    irisGo(jest.fn(), 'gameStart');
    expect(useIris.getState().sound).toBe('gameStart');
    resetIris();
    expect(useIris.getState().sound).toBeNull();
  });

  it('não começa outra vinheta enquanto uma está rodando', () => {
    useIris.getState().begin();
    const action = jest.fn();
    irisGo(action);
    expect(useIris.getState().backdrop).toBe(true);
    expect(useIris.getState().onCovered).toBeNull();
  });
});
