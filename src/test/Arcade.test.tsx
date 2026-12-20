import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ArcadeSection } from "../components/ArcadeSection";

describe("ArcadeSection", () => {
  it("renders all three tabs and defaults to Beat Dijkstra", () => {
    render(<ArcadeSection />);

    const dijkstraTab = screen.getByRole("tab", { name: /Beat Dijkstra/i });
    const bstTab = screen.getByRole("tab", { name: /BST Lab/i });
    const triviaTab = screen.getByRole("tab", { name: /Benchmark Muja/i });

    expect(dijkstraTab).toHaveAttribute("aria-selected", "true");
    expect(bstTab).toHaveAttribute("aria-selected", "false");
    expect(triviaTab).toHaveAttribute("aria-selected", "false");

    // Beat Dijkstra game is rendered initially
    expect(screen.getByText(/SHORTEST-PATH CHALLENGE/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /New Graph/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Replay Dijkstra/i })).toBeInTheDocument();

    // Click a valid neighbor of S (Node A) to verify path extension
    const nodeA = screen.getByRole("button", { name: /Node A/i });
    fireEvent.click(nodeA);
    expect(screen.getByText("S → A")).toBeInTheDocument();
  });

  it("switches to BST Lab and supports insert, rebalance, and traversals", () => {
    render(<ArcadeSection />);

    fireEvent.click(screen.getByRole("tab", { name: /BST Lab/i }));
    expect(screen.getByText(/BST Mutator & Traversal Tracer/i)).toBeInTheDocument();

    // Insert a new key
    const input = screen.getByLabelText("BST integer key");
    fireEvent.change(input, { target: { value: "42" } });
    fireEvent.click(screen.getByRole("button", { name: "Insert" }));
    expect(screen.getByText("Inserted key 42 into BST.")).toBeInTheDocument();

    // Trigger Rebalance and In-Order traversal
    fireEvent.click(screen.getByRole("button", { name: "Rebalance" }));
    expect(screen.getByText(/Rebalanced 9 keys/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "In-Order" }));
    expect(screen.getByText(/Running In-Order/i)).toBeInTheDocument();
  });

  it("switches to Benchmark Muja trivia and tracks answers and score", () => {
    render(<ArcadeSection />);

    fireEvent.click(screen.getByRole("tab", { name: /Benchmark Muja/i }));
    expect(screen.getByRole("heading", { name: /Nature Scientific Reports/i })).toBeInTheDocument();
    expect(screen.getByText("Q1/6")).toBeInTheDocument();

    // Select the correct answer (>80% pre-incubation accuracy)
    fireEvent.click(screen.getByRole("button", { name: />80% pre-incubation accuracy/i }));
    expect(screen.getByText(/PASS \/\/ VERIFIED/i)).toBeInTheDocument();

    // Advance to question 2
    fireEvent.click(screen.getByRole("button", { name: /Next Question/i }));
    expect(screen.getByText("Q2/6")).toBeInTheDocument();
    expect(screen.getByText(/At Tesla in Palo Alto/i)).toBeInTheDocument();
  });
});
