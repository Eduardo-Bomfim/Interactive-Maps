import type { IslandId } from '@/core/types/game';

export type SaveFormatKind =
  | 'definitive-edition-gsg'
  | 'definitive-edition-gvas'
  | 'classic-renderware';

export type SaveErrorCode =
  | 'EMPTY_FILE'
  | 'INVALID_FORMAT'
  | 'CORRUPTED_BLOCK'
  | 'ENCRYPTED_OR_UNSUPPORTED'
  | 'TRUNCATED_FILE';

export interface IslandProgressBreakdown {
  packagesFound: number;
  packagesTotal: number;
  rampagesFound: number;
  rampagesTotal: number;
  stuntsFound: number;
  stuntsTotal: number;
}

export interface SaveTelemetry {
  format: SaveFormatKind;
  fileName: string;
  fileSizeBytes: number;
  parseTimeMs: number;
  lastMissionPassed: string;
  currentIsland: IslandId;
  gameClock: string;
  money: number;
  progressMade: number;
  totalProgress: number;
  progressPercent: number;
  missionsPassed: number;
  totalMissions: number;
  uniqueJumpsFound: number;
  totalUniqueJumps: number;
  rampagesPassed: number;
  totalRampages: number;
  hiddenPackagesFound: number;
  totalHiddenPackages: number;
  challengesPassed: number;
  totalChallenges: number;
  garageVehiclesDelivered: number;
  totalGarageVehicles: number;
  peopleKilled: number;
  daysPassed: number;
  byIsland: Record<IslandId, IslandProgressBreakdown>;
}

export interface ParsedSaveResult {
  collectedMarkerIds: string[];
  garageBitmasks: Record<string, number>;
  telemetry: SaveTelemetry;
  warnings: string[];
  parsedAtIso: string;
}

export class SaveParserError extends Error {
  readonly code: SaveErrorCode;

  constructor(code: SaveErrorCode, message: string) {
    super(message);
    this.name = 'SaveParserError';
    this.code = code;
    Object.setPrototypeOf(this, SaveParserError.prototype);
  }
}

export interface SaveParserAdapter {
  readonly gameId: string;
  readonly acceptedExtensions: readonly string[];
  parse(buffer: ArrayBuffer, fileName?: string): ParsedSaveResult;
}
