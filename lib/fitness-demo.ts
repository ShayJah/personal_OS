import {
  DEFAULT_GOALS,
  type FitnessData,
  type FitnessDay,
  type FitnessWorkout,
  type SleepStage,
} from "@/lib/fitness-types";

const DAY_MS = 86_400_000;

function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Example data shown until the first real sync. Deterministic for a given day. */
export function buildDemoFitness(today: Date, days = 30): FitnessData {
  const rand = rng(Math.floor(today.getTime() / DAY_MS));
  const noise = (amp: number) => (rand() - 0.5) * 2 * amp;
  const todayStr = today.toISOString().slice(0, 10);

  const series: FitnessDay[] = [];
  for (let i = 0; i < days; i++) {
    const date = new Date(today.getTime() - (days - 1 - i) * DAY_MS);
    const dow = date.getUTCDay();
    const weekend = dow === 0 || dow === 6;
    const isToday = i === days - 1;

    const sleepMin = Math.round(Math.min(540, Math.max(330, 438 + (weekend ? 22 : 0) + noise(55))));
    const awake = Math.round(18 + rand() * 22);
    const deep = Math.round(sleepMin * (0.15 + rand() * 0.05));
    const rem = Math.round(sleepMin * (0.19 + rand() * 0.06));
    const bedMin = Math.round(305 + (weekend ? 40 : 0) + noise(40));
    const hasRun = dow === 2 || dow === 4 || (dow === 6 && rand() > 0.4);
    const km = hasRun ? Math.round((5 + rand() * 5 + (dow === 6 ? 3 : 0)) * 10) / 10 : 0;
    const dev = (sleepMin - 438) / 60;

    series.push({
      date: date.toISOString().slice(0, 10),
      steps: Math.round((isToday ? 6932 : 9100 + (weekend ? -600 : 500) + noise(2800)) / 10) * 10,
      sleepMin: isToday ? sleepMin : sleepMin,
      sleep: {
        bedMin,
        wakeMin: bedMin + sleepMin + awake,
        deepMin: deep,
        remMin: rem,
        lightMin: sleepMin - deep - rem,
        awakeMin: awake,
        segments: isToday ? demoSegments(sleepMin, awake, deep, rem) : null,
      },
      restingHr: Math.round(57 - dev * 1.4 + noise(1.3)),
      hrv: Math.round(62 + dev * 6 + noise(5)),
      activeMin: Math.round(Math.max(8, 42 + noise(20))),
      calories: Math.round(2300 + noise(260)),
      run: hasRun ? { km, durationMin: Math.round(km * (5.6 + rand() * 0.5)), avgHr: Math.round(150 + noise(6)) } : null,
    });
  }

  const templates: { title: string; lifts: [string, number][] }[] = [
    { title: "Upper body A", lifts: [["Bench Press", 80], ["Barbell Row", 70], ["Overhead Press", 50]] },
    { title: "Legs", lifts: [["Back Squat", 110], ["Romanian Deadlift", 100], ["Leg Press", 180]] },
    { title: "Upper body B", lifts: [["Bench Press", 80], ["Pull-up", 20], ["Overhead Press", 50]] },
  ];
  const workouts: FitnessWorkout[] = [];
  let n = 0;
  for (let back = 0; back < 56; back++) {
    const date = new Date(today.getTime() - back * DAY_MS);
    const dow = date.getUTCDay();
    if (![1, 3, 5].includes(dow) && !(dow === 0 && back % 14 < 7)) continue;
    if (back === 0 && dow !== 1) continue;
    const tpl = templates[n++ % templates.length];
    const progress = (56 - back) / 56;
    const exercises = tpl.lifts.map(([name, base]) => {
      const w = Math.round((base * (0.92 + progress * 0.1)) / 2.5) * 2.5;
      return { name, sets: [0, 1, 2, 3].map(() => ({ weightKg: w, reps: 6 + Math.round(rand() * 3) })) };
    });
    const volumeKg = exercises.reduce((a, e) => a + e.sets.reduce((s, x) => s + x.weightKg * x.reps, 0), 0);
    workouts.push({
      id: `demo-${back}`,
      title: tpl.title,
      startAt: new Date(date.getTime() + 17 * 3600_000).toISOString(),
      durationMin: Math.round(55 + rand() * 20),
      volumeKg: Math.round(volumeKg),
      exercises,
    });
  }

  void todayStr;
  return {
    days: series,
    goals: DEFAULT_GOALS,
    workouts,
    syncedMinutesAgo: 8,
    deviceLabel: "Fitbit Air",
    isSample: true,
  };
}

function demoSegments(sleep: number, awake: number, deep: number, rem: number): [SleepStage, number][] {
  const total = sleep + awake;
  const cycles = 5;
  const out: [SleepStage, number][] = [["awake", Math.round(awake * 0.25)]];
  let deepLeft = deep;
  let remLeft = rem;
  let awakeLeft = awake - out[0][1];
  let used = out[0][1];
  for (let c = 0; c < cycles; c++) {
    const share = (total - out[0][1]) / cycles;
    const d = Math.round(c < 2 ? deepLeft * 0.5 : deepLeft / (cycles - c));
    const r = Math.round(c >= 2 ? remLeft / (cycles - c) : remLeft * 0.12);
    const a = c === cycles - 1 ? awakeLeft : Math.round(awakeLeft * 0.25);
    const light1 = Math.max(10, Math.round(share * 0.3));
    const light2 = Math.max(10, Math.round(share - d - r - a - light1));
    for (const seg of [["light", light1], ["deep", d], ["light", light2], ["rem", r], ["awake", a]] as [SleepStage, number][]) {
      if (seg[1] > 0) out.push(seg);
    }
    deepLeft -= d;
    remLeft -= r;
    awakeLeft -= a;
    used += share;
  }
  void used;
  return out;
}
