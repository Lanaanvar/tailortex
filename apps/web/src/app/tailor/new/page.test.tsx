
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import NewTailoringPage from "./page";

describe("New Tailoring Workspace", () => {
  it("renders the guided tailoring form", () => {
    render(<NewTailoringPage />);

    expect(
      screen.getByRole("heading", {
        name: /tailor with intention/i,
      })
    ).toBeInTheDocument();

    expect(
      screen.getByRole("button", {
        name: /review draft inputs/i,
      })
    ).toBeDisabled();
  });

  it("enables review after required fields are filled", async () => {
    const user = userEvent.setup();

    render(<NewTailoringPage />);

    await user.type(
      screen.getByPlaceholderText(/e.g. ai engineer/i),
      "AI Engineer"
    );

    await user.type(
      screen.getByPlaceholderText(/paste the job requirements/i),
      "Build and deploy machine learning applications."
    );

    const reviewButton = screen.getByRole("button", {
      name: /review draft inputs/i,
    });

    expect(reviewButton).toBeEnabled();

    await user.click(reviewButton);

    expect(
      screen.getByText("Draft Review")
    ).toBeInTheDocument();

    expect(
      screen.getByText("AI Engineer")
    ).toBeInTheDocument();
  });

  it("allows changing tailoring intensity", async () => {
    const user = userEvent.setup();

    render(<NewTailoringPage />);

    const strongOption = screen.getByRole("radio", {
      name: /strong/i,
    });

    await user.click(strongOption);

    expect(strongOption).toBeChecked();
  });

  it("requires at least one selected section", async () => {
    const user = userEvent.setup();

    render(<NewTailoringPage />);

    await user.type(
      screen.getByPlaceholderText(/e.g. ai engineer/i),
      "AI Engineer"
    );

    await user.type(
      screen.getByPlaceholderText(/paste the job requirements/i),
      "Develop machine learning systems."
    );

    const reviewButton = screen.getByRole("button", {
      name: /review draft inputs/i,
    });

    expect(reviewButton).toBeEnabled();

    for (const section of [
      "Summary",
      "Experience",
      "Projects",
      "Technical Skills",
    ]) {
      await user.click(
        screen.getByRole("checkbox", { name: section })
      );
    }

    expect(reviewButton).toBeDisabled();
  });
});
