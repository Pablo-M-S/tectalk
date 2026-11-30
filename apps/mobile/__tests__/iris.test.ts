import { IRIS_MIN_SHOWN_MS, resetIris, trackLoadingScreen, useIris } from '../src/lib/iris';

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

  it('outra tela de carregamento logo em seguida cancela a transição', () => {
    let t = 0;
    const leave = trackLoadingScreen(() => t);
    t = 1000;
    leave();
    expect(useIris.getState().phase).toBe('close');
    trackLoadingScreen(() => t);
    expect(useIris.getState().phase).toBe('idle');
  });
});
