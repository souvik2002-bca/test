import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { LoginForm } from "@/components/LoginForm";

describe("LoginForm integration", () => {
  it("submits valid credentials and calls onSuccess", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(React.createElement(LoginForm, { onSuccess }));

    await user.type(screen.getByLabelText("Email"), "qa@taskflow.io");
    await user.type(screen.getByLabelText("Password"), "password123");
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    expect(onSuccess).toHaveBeenCalledWith("qa@taskflow.io");
  });

  it("shows validation alert on empty email", async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    render(React.createElement(LoginForm, { onSuccess }));

    await user.click(screen.getByRole("button", { name: "Sign In" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Email is required");
    expect(onSuccess).not.toHaveBeenCalled();
  });
});
