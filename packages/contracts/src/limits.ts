/** The sim's fixed tick rate. Every time in the API is a count of these ticks. */
export const TICKS_PER_SECOND = 60;

/** The longest level run the server accepts: two hours, the Unity-era API's cap. */
export const MAX_LEVEL_RUN_TICKS = 2 * 60 * 60 * TICKS_PER_SECOND;

/** The default cap on an uploaded run log, in UTF-8 bytes. The server reads its own from env. */
export const DEFAULT_RUN_LOG_MAX_BYTES = 1024 * 1024;

/** Adventure runs a player can have going at once (the Unity game's three save slots). */
export const MAX_ACTIVE_ADVENTURES = 3;
