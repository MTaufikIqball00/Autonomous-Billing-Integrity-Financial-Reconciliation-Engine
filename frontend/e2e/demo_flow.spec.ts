import { test, expect } from "@playwright/test";

test.describe("ABIFR Interactive Demo Mode Browser E2E", () => {
  test("launches demo mode, navigates modules, filters findings, inspects evidence & approves review", async ({
    page,
  }) => {
    page.on("dialog", (dialog) => dialog.accept());

    await page.goto("/");
    await expect(page.getByText("ABIFR Enterprise Platform")).toBeVisible();

    await page.getByRole("button", { name: /Launch Interactive Demo/i }).click();
    await expect(page.getByText("[DEMO MODE — SYNTHETIC DATA]")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Executive Overview" })).toBeVisible();
    await expect(page.getByText("Finding Severity & Classification Mix")).toBeVisible();
    await expect(page.getByText("Top Audit Finding Categories")).toBeVisible();

    // Theme Toggle (Dark -> Light -> Dark)
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await page.getByRole("button", { name: "Toggle color theme" }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

    // Global Command Search (Ctrl+K) Quick Jump to Document Processing
    await page.getByRole("button", { name: "Open command search" }).click();
    const cmdInput = page.getByLabel("Command search input");
    await expect(cmdInput).toBeVisible();
    await cmdInput.fill("Document Processing");
    await cmdInput.press("Enter");
    await expect(page.getByText("Document Processing Center")).toBeVisible();
    await expect(page.getByText("Processing Job Queue")).toBeVisible();

    // Audit Findings Quick Filter Presets, Export Buttons & Evidence Inspection
    await page.getByRole("button", { name: "Audit Findings" }).click();
    await expect(page.getByText("Evidence-Backed Audit Findings")).toBeVisible();
    await expect(page.getByRole("button", { name: /Export Filtered CSV/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Export Filtered JSON/i })).toBeVisible();
    await page.getByRole("button", { name: "Critical Only" }).click();
    await page.getByRole("button", { name: "All Findings" }).click();
    await page.getByLabel("Filter by category").selectOption("CONTRACT_PRICE_MISMATCH");
    await page.getByRole("button", { name: /Inspect/i }).first().click();
    await expect(page.getByText("Calculation Details")).toBeVisible();

    // Human Review Queue Simulation
    await page.getByRole("button", { name: "Human Review Queue" }).click();
    const noteInputs = page.getByPlaceholder(/Mandatory audit explanation/i);
    await expect(noteInputs.first()).toBeVisible();
    await noteInputs.first().fill("Verified synthetic variance in Playwright E2E");
    await page.getByRole("button", { name: /^Approve$/i }).first().click();
    await expect(page.getByText(/Finding updated/i)).toBeVisible();

    // Settings, Verified FX Rates & Audit Export Controls
    await page.getByRole("button", { name: "Settings & Audit Log" }).click();
    await expect(page.getByText(/Verified FX Rates Registry/i)).toBeVisible();
    await expect(page.getByRole("button", { name: /Export CSV/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Export JSON/i })).toBeVisible();
  });
});
