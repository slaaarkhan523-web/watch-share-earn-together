import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HelpCentre } from "@/components/HelpCentre";
import { HELP_CONTACT_EMAIL, HELP_FAQS, helpMailto } from "@/lib/help-centre";

describe("Help Centre", () => {
  it("lists the FAQ questions the user asked for", () => {
    expect(HELP_FAQS.map((faq) => faq.question)).toEqual([
      "How to earn coins?",
      "How to withdraw earnings?",
      "How to change password?",
      "How to upload a video?",
      "How to invite friends?",
    ]);
  });

  it("opens an answer when its question is tapped", () => {
    render(<HelpCentre />);
    const question = screen.getByRole("button", { name: /how to withdraw earnings\?/i });
    expect(question).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(question);

    expect(question).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/minimum withdrawal is \$2/i)).toBeInTheDocument();
  });

  it("sends Contact Us to the Sidoo support email", () => {
    render(<HelpCentre />);
    const link = screen.getByRole("link", { name: /contact us/i });

    expect(HELP_CONTACT_EMAIL).toBe("sidoostudio@gmail.com");
    expect(link).toHaveAttribute("href", "mailto:sidoostudio@gmail.com?subject=Sidoo%20Help");
    expect(link).toHaveAttribute("href", helpMailto());
  });
});
