import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HelpCentre } from "@/components/HelpCentre";
import { HELP_CONTACT_EMAIL, HELP_FAQS, helpMailto } from "@/lib/help-centre";

describe("Help Centre", () => {
  it("answers app questions only, with nothing about cash or withdrawals", () => {
    expect(HELP_FAQS.map((faq) => faq.question)).toEqual([
      "How to get coins?",
      "How to change password?",
      "How to upload a video?",
      "How to report or block someone?",
      "How to invite friends?",
      "How to delete my account?",
    ]);
    expect(JSON.stringify(HELP_FAQS)).not.toMatch(/earn|withdraw|wallet|cash|admin/i);
  });

  it("opens an answer when its question is tapped", () => {
    render(<HelpCentre />);
    const question = screen.getByRole("button", { name: /how to delete my account\?/i });
    expect(question).toHaveAttribute("aria-expanded", "false");

    fireEvent.click(question);

    expect(question).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText(/removed permanently/i)).toBeInTheDocument();
  });

  it("sends Contact Us to the Sidoo support email", () => {
    render(<HelpCentre />);
    const link = screen.getByRole("link", { name: /contact us/i });

    expect(HELP_CONTACT_EMAIL).toBe("sidoostudio@gmail.com");
    expect(link).toHaveAttribute("href", "mailto:sidoostudio@gmail.com?subject=Sidoo%20Help");
    expect(link).toHaveAttribute("href", helpMailto());
  });
});
