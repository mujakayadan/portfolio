import { afterEach, describe, expect, it, vi } from "vitest";
import { buildWall, highlight, playlist } from "../lib/wall";
import { fetchPublicActivity, fetchPublicRepos } from "../services/githubApi";

const repo = {
  name: "sky",
  html_url: "https://github.com/ada/sky",
  language: "C++",
  size: 31,
  fork: false,
  stargazers_count: 7,
};
const page = (data: unknown[], next = false) =>
  new Response(JSON.stringify(data), { headers: next ? { Link: '<page2>; rel="next"' } : {} });
afterEach(() => vi.unstubAllGlobals());

describe("Activity wall", () => {
  it("shows measured outcomes with context and skips unrelated numbers", () => {
    expect(
      highlight(["Lifted object detection from 32.8% (baseline) to 89.7% using YOLO."]),
    ).toEqual({ value: "32.8% → 89.7%", note: "Object detection · YOLO" });
    expect(highlight(["Raised activation PR-AUC from 0.168 to 0.383"])).toEqual({
      value: "0.168 → 0.383",
      note: "activation PR-AUC",
    });
    expect(highlight(["Led a five-engineer team."])?.value).toBe("5 engineers");
    expect(highlight(["Used React 19 across 130 endpoints."])?.value).toBe("130 endpoints");
    expect(highlight(["Used Python 3.12 in 2026."])).toBeNull();
  });
  it("keeps the public repo total complete across pages and drops forks and private entries", async () => {
    const get = vi
      .fn()
      .mockResolvedValueOnce(
        page(
          [repo, { ...repo, name: "fork", fork: true }, { ...repo, name: "secret", private: true }],
          true,
        ),
      )
      .mockResolvedValueOnce(page([repo, { ...repo, name: "night", language: null }]));
    vi.stubGlobal("fetch", get);
    const repos = await fetchPublicRepos("ada");
    expect(get.mock.calls[1][0]).toContain("&page=2");
    expect(repos.map((r) => r.name)).toEqual(["sky", "night"]);
    const list = buildWall(null, repos, [
      { title: "Detection", date: "2026", href: "/papers/detection", minutes: 4, tags: ["Lidar"] },
    ]);
    expect(list[0]).toMatchObject({ value: "C++", weight: 5, note: "7 stars · 31 KB" });
    expect(list[2]).toMatchObject({ value: "4 min read", note: "Lidar" });
    expect(playlist(list).map((i) => i.id)).toEqual([
      "repo-sky",
      "/papers/detection",
      "repo-night",
    ]);
  });
  it("returns no partial totals on rate limits", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(page([repo], true))
        .mockResolvedValueOnce(new Response(null, { status: 403 })),
    );
    expect(await fetchPublicRepos("ada")).toEqual([]);
  });
  it("links recent public events, newest first, without exposing private payloads", async () => {
    const push = {
      public: true,
      type: "PushEvent",
      id: "1",
      created_at: "2026-01-01T10:00:00Z",
      repo: { name: "ada/sky" },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce(
        page([
          push,
          push,
          { ...push, id: "2", public: false },
          { ...push, id: "3", repo: { name: "../secret" } },
          {
            ...push,
            id: "4",
            type: "PullRequestEvent",
            created_at: "2026-01-02T10:00:00Z",
            payload: { action: "closed", pull_request: { merged: true, number: 9 } },
          },
        ]),
      ),
    );
    const feed = await fetchPublicActivity("ada");
    expect(feed?.items.map((i) => i.action)).toEqual(["Merged PR #9", "Pushed"]);
    expect(feed?.items[0].href).toBe("https://github.com/ada/sky/pull/9");
  });
});
