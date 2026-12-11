import type { LogEntry } from "../../src/modules/logs/log.js";
import type { LogsRepository } from "../../src/modules/logs/logs-repository.js";

// In-memory stand-in for the SQL repository. Real SQL is tested against a
// test database in sub-phase 2.6.
export function createFakeLogsRepository(): LogsRepository {
  const rows: LogEntry[] = [];
  let nextId = 1;

  return {
    insert: (entry) => {
      rows.push({
        id: nextId,
        ...entry,
        createdAt: new Date().toISOString(),
      });
      nextId += 1;
      return Promise.resolve();
    },

    list: (filter) =>
      Promise.resolve(
        rows
          .filter(
            (row) =>
              (filter.source === undefined || row.source === filter.source) &&
              (filter.status === undefined || row.status === filter.status),
          )
          .sort((a, b) => b.id - a.id)
          .slice(0, filter.limit),
      ),
  };
}
