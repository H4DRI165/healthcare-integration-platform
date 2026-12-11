import type { LogEntry, LogEntryInput, LogFilter } from "./log.js";
import type { LogsRepository } from "./logs-repository.js";

export interface LogsService {
  // Best effort: never rejects. A failed log write must not break the
  // operation that is being logged.
  record(entry: LogEntryInput): Promise<void>;
  list(filter: LogFilter): Promise<LogEntry[]>;
}

export function createLogsService(repository: LogsRepository): LogsService {
  return {
    async record(entry) {
      try {
        await repository.insert(entry);
      } catch (error) {
        const reason = error instanceof Error ? error.message : "unknown error";
        console.error("Could not write integration log:", reason);
      }
    },

    list: (filter) => repository.list(filter),
  };
}
