import { gaussianNoise, localToGeo, nextRandom } from './hydrology';
import {
  DistressPriorityLabel,
  DroneState,
  HumanAgentState,
  MissionConfig,
  PerceptionState,
  ScenarioDefinition,
  TargetReportMessage,
  Vec2,
} from './types';

export function createInitialPerception(): PerceptionState {
  return {
    inFov: false,
    occluded: false,
    rawDetectionScore: 0,
    trackId: null,
    trackFrames: 0,
    trackContinuityPct: 100,
    identitySwitches: 0,
    behaviourLabel: 'no_target',
    confidence: 0,
    lastSeenS: null,
    estimatedPos: null,
    uncertaintyRadiusM: null,
    geolocationErrorM: null,
    withinUncertaintyCircle: null,
    footprintCorners: [],
    evidenceWindow: [],
  };
}

// Compute ground-plane projection of drone camera FOV footprint
export function computeCameraFootprint(drone: DroneState): {
  center: Vec2;
  corners: Vec2[];
  radiusM: number;
} {
  const alt = Math.max(4, drone.position.y);
  // Gimbal pitch is negative downward from horizontal; -Math.PI/2 = straight down
  const tiltFromVertical = Math.max(0, Math.min(1.15, Math.PI / 2 + drone.gimbalPitchRad));
  const lookOffset = alt * Math.tan(tiltFromVertical);
  const lookYaw = drone.headingRad + drone.gimbalYawRad;

  const cx = drone.position.x + Math.cos(lookYaw) * lookOffset;
  const cz = drone.position.z + Math.sin(lookYaw) * lookOffset;

  const halfFovRad = ((drone.fovDeg * Math.PI) / 180) * 0.5;
  const halfSpan = alt * Math.tan(halfFovRad) * (1 + tiltFromVertical * 0.35);
  const cosY = Math.cos(lookYaw);
  const sinY = Math.sin(lookYaw);

  const localCorners: [number, number][] = [
    [-halfSpan, -halfSpan * 1.15],
    [halfSpan, -halfSpan * 1.15],
    [halfSpan, halfSpan * 1.15],
    [-halfSpan, halfSpan * 1.15],
  ];

  const corners: Vec2[] = localCorners.map(([lx, lz]) => ({
    x: cx + lx * cosY - lz * sinY,
    z: cz + lx * sinY + lz * cosY,
  }));

  return {
    center: { x: cx, z: cz },
    corners,
    radiusM: halfSpan * 1.18,
  };
}

// Check if line-of-sight from drone to target is occluded by tall obstacles
function isLineOfSightOccluded(
  drone: DroneState,
  human: HumanAgentState,
  scenario: ScenarioDefinition
): boolean {
  const dx = human.x - drone.position.x;
  const dy = human.y - drone.position.y;
  const dz = human.z - drone.position.z;
  const lenSq = dx * dx + dz * dz;
  if (lenSq < 0.01) return false;

  for (const obs of scenario.obstacles) {
    if (obs.height < 2.4) continue;
    const t = Math.max(
      0,
      Math.min(1, ((obs.x - drone.position.x) * dx + (obs.z - drone.position.z) * dz) / lenSq)
    );
    const closestX = drone.position.x + t * dx;
    const closestZ = drone.position.z + t * dz;
    const closestY = drone.position.y + t * dy;
    const distXZ = Math.hypot(closestX - obs.x, closestZ - obs.z);
    if (distXZ < obs.radius * 0.95 && closestY < obs.height) {
      return true;
    }
  }
  return false;
}

export function stepPerceptionAndGeolocation(
  prev: PerceptionState,
  drone: DroneState,
  human: HumanAgentState,
  config: MissionConfig,
  scenario: ScenarioDefinition,
  timeS: number,
  rngState: number
): {
  perception: PerceptionState;
  report: TargetReportMessage | null;
  rngState: number;
  truePositive: boolean;
  falsePositive: boolean;
  attempted: boolean;
} {
  let curRng = rngState;
  const footprint = computeCameraFootprint(drone);

  // If no person is present, verify false positive rate under strong glare/waves
  if (!human.present) {
    const r = nextRandom(curRng);
    curRng = r.nextState;
    const glareTrigger = config.sunGlare > 0.88 && r.value < 0.02;
    return {
      perception: {
        ...prev,
        inFov: false,
        occluded: false,
        rawDetectionScore: glareTrigger ? 0.22 : 0,
        behaviourLabel: 'no_target',
        confidence: 0,
        footprintCorners: footprint.corners,
      },
      report: null,
      rngState: curRng,
      truePositive: false,
      falsePositive: glareTrigger,
      attempted: true,
    };
  }

  const distToCenter = Math.hypot(
    human.x - footprint.center.x,
    human.z - footprint.center.z
  );
  const inFov = distToCenter <= footprint.radiusM;
  const occluded = inFov ? isLineOfSightOccluded(drone, human, scenario) : false;

  // Detection probability scales with human visibility, slant range, sun glare, and occlusion
  const slantRangeM = Math.hypot(
    human.x - drone.position.x,
    drone.position.y - human.y,
    human.z - drone.position.z
  );
  const rangePenalty = Math.min(0.42, Math.max(0, (slantRangeM - 18) * 0.012));
  const glarePenalty = config.sunGlare * 0.22;
  const occlusionPenalty = occluded ? 0.58 : 0;

  const rawDetectionScore = inFov
    ? Math.max(
        0,
        Math.min(
          0.99,
          human.visibility * (1 - rangePenalty - glarePenalty - occlusionPenalty)
        )
      )
    : 0;

  const r = nextRandom(curRng);
  curRng = r.nextState;
  const detectedThisTick = inFov && rawDetectionScore > 0.28 && r.value < rawDetectionScore + 0.22;

  const evidenceWindow = [...prev.evidenceWindow, detectedThisTick ? rawDetectionScore : 0].slice(-20);

  let trackId = prev.trackId;
  let trackFrames = prev.trackFrames;
  let identitySwitches = prev.identitySwitches;

  if (detectedThisTick) {
    if (!trackId) {
      trackId = 'TRK-01';
    } else if (prev.lastSeenS !== null && timeS - prev.lastSeenS > 4.5) {
      // Prolonged loss causes track re-ID risk
      identitySwitches += 1;
      trackId = `TRK-0${1 + identitySwitches}`;
    }
    trackFrames += 1;
  }

  // Temporal behaviour classification (cautious labels only — never claim medical drowning fact)
  let behaviourLabel: DistressPriorityLabel = prev.behaviourLabel;
  const avgEvidence =
    evidenceWindow.length > 0
      ? evidenceWindow.reduce((a, b) => a + b, 0) / evidenceWindow.length
      : 0;

  if (!trackId || (prev.lastSeenS !== null && timeS - prev.lastSeenS > 5.0 && !detectedThisTick)) {
    behaviourLabel = 'no_target';
  } else if (occluded || avgEvidence < 0.42) {
    behaviourLabel = 'uncertain';
  } else if (
    human.behaviourState === 'fatigue' ||
    human.behaviourState === 'passive_floating' ||
    human.behaviourState === 'partial_submersion' ||
    human.behaviourState === 'submerged' ||
    human.behaviourState === 'rescue_interaction' ||
    human.behaviourState === 'rescued'
  ) {
    behaviourLabel = trackFrames >= 3 ? 'high_priority_review' : 'possible_distress';
  } else if (human.behaviourState === 'distress') {
    behaviourLabel = 'possible_distress';
  } else {
    behaviourLabel = 'active_swimming';
  }

  // Camera-geometry geolocation & uncertainty ellipse calculation
  let estimatedPos = prev.estimatedPos;
  let uncertaintyRadiusM = prev.uncertaintyRadiusM;
  let geolocationErrorM = prev.geolocationErrorM;
  let withinUncertaintyCircle = prev.withinUncertaintyCircle;
  let report: TargetReportMessage | null = null;

  if (detectedThisTick) {
    // Error sources: gimbal attitude error (~0.9 deg), pixel quantization, and range estimation error
    const attitudeSigmaM = slantRangeM * 0.016 * (1 + config.windSpeedMps * 0.08);
    const rangeSigmaM = config.rangeSensorAvailable
      ? 0.45 + slantRangeM * 0.015
      : 3.8 + slantRangeM * 0.14; // Monocular without rangefinder has much higher uncertainty

    const totalSigmaM = Math.hypot(attitudeSigmaM, rangeSigmaM) * (occluded ? 1.6 : 1.0);
    const nx = gaussianNoise(curRng, 0, totalSigmaM * 0.52);
    const nz = gaussianNoise(nx.nextState, 0, totalSigmaM * 0.52);
    curRng = nz.nextState;

    const estX = human.x + nx.value;
    const estZ = human.z + nz.value;

    estimatedPos = { x: estX, z: estZ };
    // 95% circular error probable (~2.45 * sigma_1d)
    uncertaintyRadiusM = Number(Math.max(1.2, totalSigmaM * 1.75).toFixed(2));
    geolocationErrorM = Number(Math.hypot(estX - human.x, estZ - human.z).toFixed(2));
    withinUncertaintyCircle = geolocationErrorM <= uncertaintyRadiusM;

    const confidence = Number(
      Math.max(0.15, Math.min(0.98, rawDetectionScore * (trackFrames >= 3 ? 1 : 0.72))).toFixed(2)
    );

    if (drone.commsOk) {
      report = {
        schema_version: '1.0.0',
        message_id: `MSG-${Math.round(timeS * 100)}`,
        timestamp_s: Number(timeS.toFixed(2)),
        valid_until_s: Number((timeS + 2.5).toFixed(2)),
        stale: false,
        target_id: trackId,
        local_xy: { x: Number(estX.toFixed(2)), z: Number(estZ.toFixed(2)) },
        geo_lat_lng: localToGeo({ x: estX, z: estZ }, scenario.originGeo),
        crs: scenario.crs,
        uncertainty_radius_m: uncertaintyRadiusM,
        confidence,
        behaviour_label: behaviourLabel,
        source_asset_id: drone.id,
        observation_ref: `cam-frame-${Math.round(timeS * 10)}`,
        range_available: config.rangeSensorAvailable,
      };
    }

    const totalChecks = Math.max(1, trackFrames + identitySwitches);
    const trackContinuityPct = Number(
      Math.min(100, (trackFrames / totalChecks) * 100).toFixed(1)
    );

    return {
      perception: {
        inFov,
        occluded,
        rawDetectionScore,
        trackId,
        trackFrames,
        trackContinuityPct,
        identitySwitches,
        behaviourLabel,
        confidence,
        lastSeenS: Number(timeS.toFixed(2)),
        estimatedPos,
        uncertaintyRadiusM,
        geolocationErrorM,
        withinUncertaintyCircle,
        footprintCorners: footprint.corners,
        evidenceWindow,
      },
      report,
      rngState: curRng,
      truePositive: true,
      falsePositive: false,
      attempted: true,
    };
  }

  return {
    perception: {
      ...prev,
      inFov,
      occluded,
      rawDetectionScore,
      behaviourLabel,
      confidence: Number(Math.max(0, prev.confidence * 0.94).toFixed(2)),
      footprintCorners: footprint.corners,
      evidenceWindow,
    },
    report: null,
    rngState: curRng,
    truePositive: false,
    falsePositive: false,
    attempted: inFov,
  };
}
