import { useState } from "react";
import { ChevronDown, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { HELP_FAQS, helpMailto } from "@/lib/help-centre";

export function HelpCentre() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div className="mt-5">
      <div className="space-y-2">
        {HELP_FAQS.map((faq, index) => {
          const isOpen = openIndex === index;
          return (
            <div key={faq.question} className="overflow-hidden rounded-2xl border border-border bg-card">
              <button
                type="button"
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : index)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left text-sm font-bold text-foreground"
              >
                <span>{faq.question}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`}
                />
              </button>
              {isOpen && <p className="px-4 pb-4 text-sm text-muted-foreground">{faq.answer}</p>}
            </div>
          );
        })}
      </div>

      <Button asChild className="bg-sidoo-gradient mt-4 w-full font-bold text-primary-foreground">
        <a href={helpMailto()}>
          <Mail className="h-4 w-4" />
          Contact Us
        </a>
      </Button>
    </div>
  );
}
