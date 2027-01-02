import { describe, expect, it } from "vitest";
import { isJobName, jobAuthorized, JOBS, jobsEnabled, jobsForHour } from "./netlify";

const SECRET = "s".repeat(40);

describe("planification Netlify", () => {
  it("lance la maintenance chaque heure et chaque autre tâche au moins une fois par jour", () => {
    const day = Array.from({ length: 24 }, (_, h) => jobsForHour(h));
    expect(day.every((j) => j.includes("maintenance"))).toBe(true);
    for (const job of JOBS) expect(day.some((j) => j.includes(job))).toBe(true);
    expect(day.filter((j) => j.includes("cj-sync"))).toHaveLength(2);
  });
  it("reste arrêtée sans activation explicite ou sans secret assez long", () => {
    expect(jobsEnabled({ JOBS_SECRET: SECRET })).toBe(false);
    expect(jobsEnabled({ SCHEDULED_JOBS_ENABLED: "1", JOBS_SECRET: "court" })).toBe(false);
    expect(jobsEnabled({ SCHEDULED_JOBS_ENABLED: "1", JOBS_SECRET: SECRET })).toBe(true);
  });
  it("refuse un appel sans le bon secret", () => {
    expect(jobAuthorized(null, SECRET)).toBe(false);
    expect(jobAuthorized("Bearer autre", SECRET)).toBe(false);
    expect(jobAuthorized("Bearer ", "")).toBe(false);
    expect(jobAuthorized(`Bearer ${SECRET}`, SECRET)).toBe(true);
    expect(isJobName("inconnue")).toBe(false);
  });
});
