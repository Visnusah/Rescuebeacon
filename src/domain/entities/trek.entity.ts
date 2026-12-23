export type EscalationLevel = 'green' | 'yellow' | 'orange' | 'red';

export type DeliveryState = 'queued' | 'sent' | 'delivered' | 'failed';

export type GroupStatus = 'active' | 'returned' | 'overdue' | 'sos' | 'split';

export type ScanEventType = 'start' | 'continue' | 'return' | 'split' | 'sos';

export type TrailDifficulty = 'easy' | 'moderate' | 'challenging' | 'alpine';

export type DeclaredFitness = 'casual' | 'steady' | 'fast';

export interface Checkpoint {
  readonly id: string;
  readonly name: string;
  readonly qrCodePayload: string;
  readonly lat: number;
  readonly lng: number;
  readonly elevationM: number;
  readonly order: number;
  readonly isOvernightStop: boolean;
  readonly wardViewerUserId: string | null;
  /** Whether logs can leave from here straight away. Null or missing: nobody has checked. */
  readonly hasInternet?: boolean | null;
}

export interface Route {
  readonly id: string;
  readonly name: string;
  readonly region: string;
  readonly difficulty: TrailDifficulty;
  readonly totalDistanceKm: number;
  readonly maxElevationM: number;
  readonly checkpoints: readonly Checkpoint[];
}

export interface GroupMember {
  readonly id: string;
  readonly name: string;
  readonly hasApp: boolean;
  readonly memberUserId?: string;
  readonly verifiedAtLastScan: boolean;
  readonly role: 'leader' | 'member';
}

export interface Group {
  readonly id: string;
  readonly leaderUserId: string;
  readonly routeId: string;
  readonly members: readonly GroupMember[];
  readonly groupSize: number;
  readonly itineraryVersion: number;
  readonly status: GroupStatus;
  readonly escalationLevel: EscalationLevel;
  readonly parentGroupId: string | null;
}

export interface PlannedCheckpoint {
  readonly checkpointId: string;
  readonly etaISO: string;
  readonly isOvernightStop: boolean;
}

export interface Itinerary {
  readonly id: string;
  readonly groupId: string;
  readonly version: number;
  readonly supersedesVersion: number | null;
  readonly plannedCheckpoints: readonly PlannedCheckpoint[];
  readonly declaredFitness: DeclaredFitness;
  readonly createdAt: string;
}

export interface ScanEvent {
  readonly id: string;
  readonly groupId: string;
  readonly checkpointId: string;
  readonly event: ScanEventType;
  readonly membersDeclared: number;
  readonly membersDetected: number;
  readonly allPresent: boolean;
  readonly scannerUserId: string;
  readonly batteryPct: number;
  readonly itineraryVersion: number;
  readonly childGroupId: string | null;
  readonly deliveryState: DeliveryState;
  readonly timestamp: string;
}

export interface TransitPrediction {
  readonly id: string;
  readonly groupId: string;
  readonly segmentFromCheckpointId: string;
  readonly segmentToCheckpointId: string;
  readonly predictedMinutes: number;
  readonly lowerBoundMinutes: number;
  readonly upperBoundMinutes: number;
  readonly modelVersion: string;
  readonly predictedAt: string;
}

export interface EscalationAlert {
  readonly id: string;
  readonly groupId: string;
  readonly level: Exclude<EscalationLevel, 'green'>;
  readonly reason: 'late_transit' | 'low_battery_silence' | 'headcount_mismatch' | 'manual_sos';
  readonly overdueMinutes: number;
  readonly emailDispatched: boolean;
  readonly createdAt: string;
  readonly resolvedAt: string | null;
  readonly resolvedBy: string | null;
}

export interface GeoJsonPolygon {
  readonly type: 'Polygon';
  readonly coordinates: readonly (readonly (readonly [number, number])[])[];
}

export interface SearchZone {
  readonly id: string;
  readonly groupId: string;
  readonly alertId: string;
  readonly segmentFromCheckpointId: string;
  readonly segmentToCheckpointId: string;
  readonly confidenceRadiusM: number;
  readonly polygonGeoJSON: GeoJsonPolygon;
  readonly generatedAt: string;
}
