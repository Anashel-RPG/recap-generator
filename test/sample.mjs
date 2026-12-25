export const counts = (more = {}) => ({
  format: 2, year: 2026, name: "Tester", since: 11, until: 12, days: 42, unit: "week",
  total: { prompts: 800, words: 24000, back: 160000, questions: 300, swears: 30, praise: 90, manners: 60, right: 70, claims: 200, steps: 16000, code: 9000, stops: 9 },
  trend: { prompts: [60, 90, 120, 150, 180, 200], swears: [0, 1, 4, 6, 9, 10], manners: [8, 9, 10, 11, 11, 11], praise: [10, 12, 14, 16, 18, 20] },
  best: { day: 90, dayMonth: 12, longest: 640, run: 75 },
  code: [["Python", 6000], ["CSS", 3000]], cast: [["Opus 5.5", 4000], ["Opus 5.6", 600]], ...more,
});
export const fresh = (more = {}) => {
  const old = counts();
  return { ...old, total: { ...old.total, claims: 210, still: 14, sorry: 40, ones: 31 }, best: { ...old.best, runUsual: 6, dayTogether: 4 }, short: [["go", 14], ["yes", 6]], runs: [[75, 12], [60, 12], [41, 11]], swearing: [["damn", 18], ["shit", 9], ["crap", 3]], ...more };
};
