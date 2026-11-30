export interface TidePosition {
  x: number;
  y?: number;
  z: number;
}

export const TIDE_DOCK = {
  x: 0,
  y: 0,
  z: 3.5,
  label: 'Research dock'
} as const;

export const TIDE_SAMPLES = [
  { id: 'shell-shelf', label: 'Shell shelf sample', x: -9.5, y: 0, z: -4.5 },
  { id: 'kelp-bed', label: 'Kelp bed sample', x: 9.0, y: 0, z: -7.5 },
  { id: 'coral-ridge', label: 'Coral ridge sample', x: -11.0, y: 0, z: -15.5 },
  { id: 'tide-pool', label: 'Tide pool sample', x: 10.5, y: 0, z: -18.5 },
  { id: 'deep-basin', label: 'Deep basin sample', x: 0, y: 0, z: -26.0 }
] as const;

export type TideSampleId = (typeof TIDE_SAMPLES)[number]['id'];
// Compatibility name for existing mission integrations; one canonical set of stations.
export const TIDE_SITES = TIDE_SAMPLES;
export type TideSiteId = TideSampleId;

export interface TideSurveyState {
  readonly scanned: readonly TideSampleId[];
  readonly uploaded: boolean;
}

const INTERACT_RADIUS = 2.1;

export const startTideSurvey = (): TideSurveyState => ({
  scanned: [],
  uploaded: false
});

export const allTideSamples = (s: TideSurveyState): boolean =>
  s.scanned.length === TIDE_SAMPLES.length &&
  TIDE_SAMPLES.every((sample) => s.scanned.includes(sample.id));

const flatDistance = (a: TidePosition, b: { x: number; z: number }): number =>
  Math.hypot(a.x - b.x, a.z - b.z);

export function tideGuide(s: TideSurveyState, p: TidePosition) {
  const remaining = TIDE_SAMPLES.filter((sample) => !s.scanned.includes(sample.id));
  const target =
    remaining.length === 0
      ? TIDE_DOCK
      : remaining.reduce((best, cur) =>
          flatDistance(p, cur) < flatDistance(p, best) ? cur : best
        );

  const dist = flatDistance(p, target);
  return {
    label: target.label,
    distance: Math.round(dist),
    angle: Math.atan2(target.x - p.x, -(target.z - p.z)),
    ready: !s.uploaded && dist <= INTERACT_RADIUS && Math.abs(p.y ?? 0) <= 0.9,
    action: remaining.length === 0 ? 'Upload research' : 'Scan sample'
  };
}

export function interactTide(s: TideSurveyState, p: TidePosition): TideSurveyState {
  if (s.uploaded || Math.abs(p.y ?? 0) > 0.9) return s;

  const sample = TIDE_SAMPLES.find(
    (item) => !s.scanned.includes(item.id) && flatDistance(p, item) <= INTERACT_RADIUS
  );
  if (sample) {
    return {
      ...s,
      scanned: [...s.scanned, sample.id]
    };
  }

  if (allTideSamples(s) && flatDistance(p, TIDE_DOCK) <= INTERACT_RADIUS) {
    return {
      ...s,
      uploaded: true
    };
  }

  return s;
}
