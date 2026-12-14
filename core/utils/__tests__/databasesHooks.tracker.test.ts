// core/utils/__tests__/databasesHooks.tracker.test.ts
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DatabasesAPI } from '../../../main/api/endpoints/databasesAPI';
import { createDatabaseTracker } from '../../../tests/hooks/databases/databasesHooks';

describe('createDatabaseTracker', { tags: ['unit'] }, () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('UNIT_DB_TRK_001 - registers unique IDs and untrack() removes only the target ID', () => {
    const tracker = createDatabaseTracker();
    tracker.track('db-1');
    tracker.track('db-1');
    tracker.track('');
    tracker.track('db-2');

    expect(tracker.ids).toEqual(['db-1', 'db-2']);

    tracker.untrack('db-1');
    expect(tracker.ids).toEqual(['db-2']);
  });

  it('UNIT_DB_TRK_002 - isolates state across independent suite trackers', () => {
    const suiteA = createDatabaseTracker();
    const suiteB = createDatabaseTracker();

    suiteA.track('db-suite-a');
    suiteB.track('db-suite-b');

    expect(suiteA.ids).toEqual(['db-suite-a']);
    expect(suiteB.ids).toEqual(['db-suite-b']);

    suiteA.untrack('db-suite-a');
    expect(suiteA.ids).toEqual([]);
    expect(suiteB.ids).toEqual(['db-suite-b']);
  });

  it('UNIT_DB_TRK_003 - archiveAll() archives tracked databases via mocked API and clears list', async () => {
    const updateSpy = vi
      .spyOn(DatabasesAPI.prototype, 'updateDatabase')
      .mockResolvedValue({ status: 200 } as Awaited<ReturnType<DatabasesAPI['updateDatabase']>>);

    const trackerA = createDatabaseTracker();
    const trackerB = createDatabaseTracker();
    trackerA.track('db-a1');
    trackerA.track('db-a2');
    trackerB.track('db-b1');

    await trackerA.archiveAll();

    expect(updateSpy).toHaveBeenCalledTimes(2);
    expect(updateSpy).toHaveBeenNthCalledWith(1, 'db-a1', { in_trash: true });
    expect(updateSpy).toHaveBeenNthCalledWith(2, 'db-a2', { in_trash: true });
    expect(trackerA.ids).toEqual([]);
    expect(trackerB.ids).toEqual(['db-b1']);
  });
});
