import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { poseAt } from "../components/chat/StudioPortrait";
import { ProjectLab } from "../components/ProjectLab";

it("locates the door and demonstrates a false match when the scan is lost", () => {
  render(<ProjectLab topic="scan" projects={[]} close={vi.fn()} />);
  expect(screen.getByText(/Door located/)).toBeVisible();
  fireEvent.change(screen.getByRole("slider"), { target: { value: 100 } });
  expect(screen.getByText(/False detection/)).toBeVisible();
});
it("matches original portfolio bullets without rewriting them", () => {
  render(
    <ProjectLab
      topic="career"
      projects={[
        {
          name: "Example",
          date: "",
          link: null,
          bullet_points: ["Used Python.", "Evaluated Stockfish."],
        },
      ]}
      close={vi.fn()}
    />,
  );
  expect(screen.getByText("Used Python.")).toBeVisible();
  fireEvent.click(screen.getByText("Stockfish chess"));
  expect(screen.getByText("Evaluated Stockfish.")).toBeVisible();
  expect(screen.queryByText("Used Python.")).toBeNull();
});
it("counts illegal moves, permits blocking, and recognizes capture with check", () => {
  render(<ProjectLab topic="chess" projects={[]} close={vi.fn()} />);
  for (const square of ["b2", "c2", "e4", "f2"]) fireEvent.click(screen.getByText(square));
  expect(screen.getByText(/Forfeit/)).toBeVisible();
  fireEvent.click(screen.getByText("Reset board"));
  fireEvent.click(screen.getByText("e8"));
  expect(screen.getByText(/Rxe8/)).toBeVisible();
});
it("blends the mouth before the next sound and rests after speech", () => {
  const timing = {
    characters: ["a", "m"],
    character_start_times_seconds: [0, 0.2],
    character_end_times_seconds: [0.2, 0.4],
  };
  expect(poseAt(timing, 0.18)).toMatchObject({ from: 5, to: 0 });
  expect(poseAt(timing, 0.18).mix).toBeGreaterThan(0);
  expect(poseAt(timing, 0.4).from).toBe(0);
});
