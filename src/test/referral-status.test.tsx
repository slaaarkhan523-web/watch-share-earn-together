import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ReferralStatus } from "@/components/ReferralStatus";

describe("referral activation display", () => {
  it("shows inactive with the 24-hour countdown before activation", () => {
    render(<ReferralStatus status="inactive" activationAt="2026-12-13T00:00:00Z" fetchedAt="2026-12-12T11:30:00Z" />);
    expect(screen.getByText("Inactive")).toBeInTheDocument();
    expect(screen.getByText("Active in 12h 30m")).toBeInTheDocument();
  });

  it("shows active after the activation boundary", () => {
    render(<ReferralStatus status="active" activationAt="2026-12-13T00:00:00Z" fetchedAt="2026-12-13T00:00:00Z" />);
    expect(screen.getByText("Active")).toBeInTheDocument();
    expect(screen.queryByText(/Active in/)).not.toBeInTheDocument();
  });

  it("does not restart the activation timer for a 15-day inactive referral", () => {
    render(<ReferralStatus status="inactive" activationAt="2026-12-13T00:00:00Z" fetchedAt="2026-12-28T00:00:00Z" />);
    expect(screen.getByText("Inactive")).toBeInTheDocument();
    expect(screen.queryByText(/Active in/)).not.toBeInTheDocument();
  });
});