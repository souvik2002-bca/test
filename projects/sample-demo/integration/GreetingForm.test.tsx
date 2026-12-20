import React, { useState } from "react";
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

function GreetingForm() {
  const [name, setName] = useState("");
  const [submitted, setSubmitted] = useState("");

  return React.createElement(
    "form",
    {
      onSubmit: (e: React.FormEvent) => {
        e.preventDefault();
        setSubmitted(name.trim() ? `Hello, ${name.trim()}!` : "Name is required");
      },
    },
    React.createElement("label", { htmlFor: "name-input" }, "Name"),
    React.createElement("input", {
      id: "name-input",
      value: name,
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value),
    }),
    React.createElement("button", { type: "submit" }, "Submit"),
    submitted ? React.createElement("p", { role: "status" }, submitted) : null
  );
}

describe("GreetingForm integration", () => {
  it("displays greeting when submitted with a valid name", async () => {
    const user = userEvent.setup();
    render(React.createElement(GreetingForm));

    await user.type(screen.getByLabelText("Name"), "Ada");
    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(screen.getByRole("status")).toHaveTextContent("Hello, Ada!");
  });

  it("displays validation message when submitted empty", async () => {
    const user = userEvent.setup();
    render(React.createElement(GreetingForm));

    await user.click(screen.getByRole("button", { name: "Submit" }));

    expect(screen.getByRole("status")).toHaveTextContent("Name is required");
  });
});
