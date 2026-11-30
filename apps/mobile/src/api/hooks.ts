import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/store';
import { useSelection } from '@/state/selection';
import { currentBasicAccuracy } from '@/lib/basic-stats';
import { dueCountLocal, getTrackLocal, listTracksLocal, statsLocal, storyLocal } from '@/db/read-model';
import { dictionaryLocal, notebookStateLocal, particlesLocal } from '@/db/feature-model';
import { levelSessionLocal, practiceSessionLocal, reviewSessionLocal } from '@/engine/local-session';
import {
  recordLevel,
  recordMark,
  recordNotebookMaster,
  recordNotebookTouch,
  recordParticleMemorize,
  recordParticlePractice,
  recordReview,
  recordStory,
} from '@/sync/actions';
import { syncProgress, refreshLocalQueries } from '@/sync/progress-sync';
import { request } from './client';
import type {
  CompleteResponse,
  DictionaryState,
  DueResponse,
  ExerciseResult,
  LessonSession,
  NotebookState,
  NotebookTouchResult,
  ParticleState,
  ProfileUpdate,
  User,
  PracticeSession,
  ReviewResponse,
  Stats,
  StoryCompleteResponse,
  StoryResponse,
  TrackDetail,
  TrackSummary,
} from './types';

export const queryKeys = {
  tracks: ['tracks'] as const,
  track: (slug: string) => ['track', slug] as const,
  stats: ['stats'] as const,
  dueCount: (slug: string) => ['due-count', slug] as const,
};

/**
 * Lê do banco do celular e só consulta a API quando o aparelho ainda não tem o dado (primeiro uso,
 * conteúdo ainda baixando). Assim as telas abrem na hora, mesmo com o servidor dormindo.
 */
async function localFirst<T>(local: () => Promise<T | null>, remote: () => Promise<T>): Promise<T> {
  try {
    const value = await local();
    if (value !== null) return value;
  } catch {
    // Banco local indisponível: segue para a API.
  }
  return remote();
}

const fetchTracks = () =>
  localFirst(listTracksLocal, () => request<TrackSummary[]>('/v1/tracks'));

/** Todas as trilhas publicadas, em qualquer idioma. */
export function useAllTracks() {
  return useQuery({
    queryKey: queryKeys.tracks,
    queryFn: fetchTracks,
  });
}

/** Trilhas do idioma que o usuário escolheu aprender. */
export function useTracks() {
  const language = useAuth((state) => state.user?.targetLanguage);
  return useQuery({
    queryKey: queryKeys.tracks,
    queryFn: fetchTracks,
    select: (tracks) => (language ? tracks.filter((track) => track.targetLanguage === language) : tracks),
  });
}

/** Área (profissão) escolhida pelo usuário na tela inicial. */
export function useActiveTrack() {
  const selected = useSelection((state) => state.slug);
  const query = useTracks();
  const summary = query.data?.find((track) => track.slug === selected);
  return {
    slug: summary?.slug,
    selected,
    summary,
    isLoading: query.isPending,
    error: query.error,
    refetch: query.refetch,
  };
}

export function useTrack(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.track(slug ?? ''),
    queryFn: () => localFirst(() => getTrackLocal(slug ?? ''), () => request<TrackDetail>(`/v1/tracks/${slug}`)),
    enabled: Boolean(slug),
  });
}

export function useStats() {
  return useQuery({
    queryKey: queryKeys.stats,
    queryFn: () =>
      localFirst(
        () => statsLocal(useAuth.getState().user?.timezone ?? 'America/Sao_Paulo'),
        () => request<Stats>('/v1/me/stats'),
      ),
  });
}

export function useDueCount(slug: string | undefined) {
  return useQuery({
    queryKey: queryKeys.dueCount(slug ?? ''),
    queryFn: () =>
      localFirst(
        async () => {
          const dueCount = await dueCountLocal(slug ?? '');
          return dueCount === null ? null : ({ dueCount, exercises: [] } satisfies DueResponse);
        },
        () => request<DueResponse>(`/v1/reviews/${slug}/due?limit=1`),
      ),
    enabled: Boolean(slug),
    staleTime: 0,
  });
}

/** Sessões ficam congeladas enquanto a tela está aberta e não são guardadas em cache. */
/** Precisão recente em inglês básico, que o servidor usa para ajustar o foco técnico. */
function basicQuery(): string {
  const accuracy = currentBasicAccuracy();
  return accuracy === undefined ? '' : `?basic=${accuracy.toFixed(2)}`;
}

/** O id recebido é o de um nível: cada sessão ensina 3 ou 4 termos. */
export function useLessonSession(lessonId: string) {
  return useQuery({
    queryKey: ['session', lessonId],
    queryFn: () =>
      localFirst(
        () => levelSessionLocal(lessonId),
        () => request<LessonSession>(`/v1/levels/${lessonId}/session${basicQuery()}`),
      ),
    staleTime: Infinity,
    gcTime: 0,
    retry: 1,
  });
}

/** Prática livre: cada abertura gera uma sessão nova, com tipos de exercício variados. */
export function usePracticeSession(slug: string | undefined) {
  return useQuery({
    queryKey: ['practice-session', slug],
    queryFn: () =>
      localFirst(
        () => practiceSessionLocal(slug ?? ''),
        () => request<PracticeSession>(`/v1/tracks/${slug}/practice${basicQuery()}`),
      ),
    enabled: Boolean(slug),
    staleTime: Infinity,
    gcTime: 0,
    retry: 1,
  });
}

export function useReviewSession(slug: string | undefined) {
  return useQuery({
    queryKey: ['review-session', slug],
    queryFn: () =>
      localFirst(
        () => reviewSessionLocal(slug ?? '', 15),
        () => request<DueResponse>(`/v1/reviews/${slug}/due?limit=15`),
      ),
    enabled: Boolean(slug),
    staleTime: Infinity,
    gcTime: 0,
    retry: 1,
  });
}

/** Depois de gravar progresso no servidor, traz o retrato novo para o celular e atualiza as telas. */
function refreshProgress(): void {
  syncProgress()
    .catch(() => {})
    .finally(refreshLocalQueries);
}

function useRefreshProgress() {
  return refreshProgress;
}

export function useCompleteLesson() {
  const refresh = useRefreshProgress();
  return useMutation({
    mutationFn: async (input: { lessonId: string; results: ExerciseResult[] }) =>
      (await recordLevel(input.lessonId, input.results)) ??
      request<CompleteResponse>(`/v1/levels/${input.lessonId}/complete`, {
        method: 'POST',
        body: { results: input.results },
      }),
    onSuccess: refresh,
  });
}

export function useSubmitReview(slug: string | undefined) {
  const refresh = useRefreshProgress();
  return useMutation({
    mutationFn: async (results: ExerciseResult[]) =>
      (slug ? await recordReview(slug, results) : null) ??
      request<ReviewResponse>(`/v1/reviews/${slug}/submit`, {
        method: 'POST',
        body: { results },
      }),
    onSuccess: refresh,
  });
}

export function useUpdateProfile() {
  return useMutation({
    mutationFn: (input: ProfileUpdate) =>
      request<User>('/v1/auth/me', { method: 'PATCH', body: input }),
    onSuccess: (user) => useAuth.getState().setUser(user),
  });
}

export function useNotebook(slug: string | undefined) {
  return useQuery({
    queryKey: ['notebook', slug ?? ''] as const,
    queryFn: () =>
      localFirst(
        () => notebookStateLocal(slug ?? '', useAuth.getState().user?.timezone ?? 'America/Sao_Paulo'),
        () => request<NotebookState>(`/v1/notebook/${slug}`),
      ),
    enabled: Boolean(slug),
  });
}

export function useNotebookTouch(slug: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (input: { termId: string; answer: string }) =>
      (slug ? await recordNotebookTouch(slug, input.termId, input.answer) : null) ??
      request<NotebookTouchResult>(`/v1/notebook/${slug}/touch`, { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: ['notebook', slug ?? ''] }),
  });
}

export function useNotebookMaster(slug: string | undefined) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (termId: string) =>
      (slug ? await recordNotebookMaster(slug, termId) : null) ??
      request<NotebookState>(`/v1/notebook/${slug}/master`, { method: 'POST', body: { termId } }),
    onSuccess: (state) => {
      client.setQueryData(['notebook', slug ?? ''], state);
      void client.invalidateQueries({ queryKey: ['dictionary'] });
      refreshProgress();
    },
  });
}

export function useDictionary(slug: string | undefined) {
  return useQuery({
    queryKey: ['dictionary', slug ?? ''] as const,
    queryFn: () => localFirst(() => dictionaryLocal(slug ?? ''), () => request<DictionaryState>(`/v1/dictionary/${slug}`)),
    enabled: Boolean(slug),
  });
}

/** Marca ou desmarca uma palavra. A lista muda na hora; se o servidor recusar, volta ao que estava. */
export function useDictionaryMark(slug: string | undefined) {
  const client = useQueryClient();
  const key = ['dictionary', slug ?? ''] as const;
  return useMutation({
    mutationFn: async (input: { termId: string; memorized: boolean }) =>
      (slug ? await recordMark(slug, input.termId, input.memorized) : null) ??
      request<{ termId: string; memorized: boolean; total: number }>(`/v1/dictionary/${slug}/mark`, {
        method: 'POST',
        body: input,
      }),
    onMutate: async (input) => {
      await client.cancelQueries({ queryKey: key });
      const previous = client.getQueryData<DictionaryState>(key);
      if (previous) {
        const entries = previous.entries.map((e) => (e.termId === input.termId ? { ...e, memorized: input.memorized } : e));
        client.setQueryData<DictionaryState>(key, {
          ...previous,
          entries,
          memorizedCount: entries.filter((e) => e.memorized).length,
        });
      }
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
    },
    onSettled: () => {
      refreshProgress();
    },
  });
}

export function useParticles(enabled = true) {
  return useQuery({
    queryKey: ['particles'] as const,
    queryFn: () => localFirst(particlesLocal, () => request<ParticleState>('/v1/particles')),
    enabled,
  });
}

export function useParticleMemorize() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (termId: string) =>
      (await recordParticleMemorize(termId)) ??
      request<ParticleState>('/v1/particles/memorize', { method: 'POST', body: { termId } }),
    onSuccess: (state) => {
      client.setQueryData(['particles'], state);
      refreshProgress();
    },
  });
}

/** Registra um ciclo de prática das partículas (sequência de dias e XP). */
export function useParticlePractice() {
  return useMutation({
    mutationFn: async (input: { correct: number; total: number }) =>
      (await recordParticlePractice(input.correct, input.total)) ??
      request<{ correct: number; total: number; xpEarned: number; stats: Stats }>('/v1/particles/practice', {
        method: 'POST',
        body: input,
      }),
    onSuccess: () => {
      refreshProgress();
    },
  });
}

/** História da lição; `story` vem nulo quando a lição ainda não tem uma. */
export function useLessonStory(lessonId: string | undefined) {
  return useQuery({
    queryKey: ['story', lessonId],
    queryFn: () => localFirst(() => storyLocal(lessonId ?? ''), () => request<StoryResponse>(`/v1/lessons/${lessonId}/story`)),
    enabled: Boolean(lessonId),
    staleTime: 5 * 60_000,
    retry: 1,
  });
}

export function useCompleteStory(lessonId: string | undefined) {
  const refresh = useRefreshProgress();
  return useMutation({
    mutationFn: async (input: { storyId: string; correct: number }) =>
      (await recordStory(input.storyId, input.correct)) ??
      request<StoryCompleteResponse>(`/v1/stories/${input.storyId}/complete`, {
        method: 'POST',
        body: { correct: input.correct },
      }),
    onSuccess: refresh,
  });
}
