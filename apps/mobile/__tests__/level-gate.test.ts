import { lessonGate, LEGACY_LEVELS, REQUIRED_LEVELS } from '../src/core/level-gate';

describe('lessonGate', () => {
  it('exige 3 níveis, ou todos se a lição tiver menos', () => {
    expect(lessonGate({ levelCount: 7, completedLevels: 2, legacyCompleted: false })).toEqual({ passed: false, required: REQUIRED_LEVELS });
    expect(lessonGate({ levelCount: 7, completedLevels: 3, legacyCompleted: false })).toEqual({ passed: true, required: REQUIRED_LEVELS });
    expect(lessonGate({ levelCount: 2, completedLevels: 2, legacyCompleted: false })).toEqual({ passed: true, required: 2 });
  });

  it('lição concluída antes dos níveis conta como aprovada', () => {
    expect(lessonGate({ levelCount: 7, completedLevels: 0, legacyCompleted: true }).passed).toBe(true);
    expect(LEGACY_LEVELS).toBe(2);
  });

  it('lição sem níveis não é aprovada', () => {
    expect(lessonGate({ levelCount: 0, completedLevels: 0, legacyCompleted: false })).toEqual({ passed: false, required: 0 });
  });
});
