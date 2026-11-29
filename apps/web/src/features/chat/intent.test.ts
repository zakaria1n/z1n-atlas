import { describe, expect, it } from "vitest";
import { classifyIntent, stepIndex } from "./intent";
describe("assistant intent", () => {
  it("routes explicit journeys without confusing general questions", () => {
    expect(
      classifyIntent("Show me the feature journey of booking", false),
    ).toBe("journey");
    expect(
      classifyIntent("Trace registration from frontend to database", false),
    ).toBe("journey");
    expect(
      classifyIntent(
        "How does booking work from the frontend to the database?",
        false,
      ),
    ).toBe("journey");
    expect(classifyIntent("What does this application do?", false)).toBe(
      "chat",
    );
    expect(classifyIntent("Explain the authentication function", false)).toBe(
      "chat",
    );
  });
  it("recognizes follow-up steps without generating a new journey", () => {
    expect(classifyIntent("Explain step three of this journey", true)).toBe(
      "journey-followup",
    );
    expect(classifyIntent("Show the journey of pricing", true)).toBe("journey");
    expect(stepIndex("Explain step three of this journey")).toBe(2);
    expect(classifyIntent("Explique la deuxième étape", true)).toBe(
      "journey-followup",
    );
    expect(stepIndex("Explique la deuxième étape")).toBe(1);
    expect(classifyIntent("اشرح الخطوة الثانية", true)).toBe(
      "journey-followup",
    );
    expect(stepIndex("اشرح الخطوة الثانية")).toBe(1);
    expect(classifyIntent("تتبع رحلة الحجز", false)).toBe("journey");
  });
});
