import { test, expect, type Page } from "@playwright/test";
import path from "node:path";

async function login(page: Page, email: string) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("demo123");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL("**/");
}

// 1. Visiting / while unauthenticated redirects to /login.
test("unauthenticated visit redirects to login", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
});

// 2. Login as analyst succeeds and the workspace lists the 3 seeded documents.
test("analyst login shows seeded knowledge base", async ({ page }) => {
  await login(page, "analyst@demo.com");
  await expect(page.getByText("Global AML & KYC Policy (excerpt).pdf")).toBeVisible();
  await expect(page.getByText("Vendor Master Services Agreement (excerpt).docx")).toBeVisible();
  await expect(page.getByText("SOC 2 Controls Register (excerpt).xlsx")).toBeVisible();
});

// 3. Analyst visiting /admin sees Access denied (RBAC enforced).
test("analyst is denied the admin dashboard", async ({ page }) => {
  await login(page, "analyst@demo.com");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
});

// 4. Admin sees the user list and audit trail.
test("admin sees users and audit trail", async ({ page }) => {
  await login(page, "admin@demo.com");
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Admin dashboard" })).toBeVisible();
  await expect(page.getByTestId("users-table")).toContainText("analyst@demo.com");
  await expect(page.getByRole("heading", { name: "Audit trail" })).toBeVisible();
  await expect(page.getByTestId("audit-table")).toContainText("workflow.run");
});

// 5. Mock-mode answer is grounded with citations to a seeded document.
test("asking a question returns a cited answer", async ({ page }) => {
  await login(page, "analyst@demo.com");
  await page
    .getByTestId("question-input")
    .fill("What are the customer due diligence requirements?");
  await page.getByRole("button", { name: "Ask" }).click();
  await expect(page.getByTestId("answer-text")).toContainText("[1]");
  await expect(page.getByTestId("answer-sources")).toContainText("Global AML & KYC Policy");
});

// 6. Compliance review renders structured findings.
test("compliance review produces a findings table", async ({ page }) => {
  await login(page, "analyst@demo.com");
  await page.goto("/review");
  await page.getByRole("button", { name: "Run compliance review" }).click();
  const table = page.getByTestId("findings-table");
  await expect(table).toBeVisible();
  await expect(table).toContainText("Severity");
  await expect(table).toContainText("Recommendation");
  const rows = table.locator("tbody tr");
  expect(await rows.count()).toBeGreaterThanOrEqual(3);
});

const FINDINGS = [
  {
    severity: "High",
    finding: "Test finding one for the report generator.",
    citation: "Sample doc §1",
    recommendation: "Do the first thing.",
  },
  {
    severity: "Medium",
    finding: "Test finding two for the report generator.",
    citation: "Sample doc §2",
    recommendation: "Do the second thing.",
  },
  {
    severity: "Low",
    finding: "Test finding three for the report generator.",
    citation: "Sample doc §3",
    recommendation: "Do the third thing.",
  },
];

async function exportReport(page: Page, format: string) {
  return page.request.post("/api/report", {
    data: {
      format,
      title: "Compliance review — test",
      documentName: "Test document",
      generatedBy: "analyst@demo.com",
      findings: FINDINGS,
    },
  });
}

// 7. PDF export streams a real PDF.
test("report exports as PDF", async ({ page }) => {
  await login(page, "analyst@demo.com");
  const res = await exportReport(page, "pdf");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain("application/pdf");
  expect((await res.body()).length).toBeGreaterThan(500);
});

// 8. Word export streams a real DOCX.
test("report exports as Word (DOCX)", async ({ page }) => {
  await login(page, "analyst@demo.com");
  const res = await exportReport(page, "docx");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain(
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  );
  expect((await res.body()).length).toBeGreaterThan(500);
});

// 9. Excel export streams a real XLSX.
test("report exports as Excel (XLSX)", async ({ page }) => {
  await login(page, "analyst@demo.com");
  const res = await exportReport(page, "xlsx");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toContain(
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  );
  expect((await res.body()).length).toBeGreaterThan(500);
});

// 9b. The report API is session-gated: no cookie -> 401.
test("report API rejects unauthenticated calls", async ({ request }) => {
  const res = await request.post("/api/report", {
    data: { format: "pdf", findings: FINDINGS },
  });
  expect(res.status()).toBe(401);
});

// 10. BYOK gate: hint visible without a key; settings persist the blob.
test("BYOK gate and settings persistence", async ({ page }) => {
  await login(page, "analyst@demo.com");
  await expect(page.getByText("paste your API key in Settings")).toBeVisible();
  await page.goto("/settings");
  await page.getByTestId("provider-select").selectOption("anthropic");
  await page.getByTestId("apikey-input").fill("sk-test-not-a-real-key");
  await page.getByTestId("byok-save").click();
  const blob = await page.evaluate(() => window.localStorage.getItem("byok"));
  expect(blob).toContain("anthropic");
  expect(blob).toContain("sk-test-not-a-real-key");
  await page.getByTestId("byok-clear").click();
  const cleared = await page.evaluate(() => window.localStorage.getItem("byok"));
  expect(cleared).toBeNull();
});

// 11. Uploading a TXT document indexes it and records an audit event.
test("upload adds a parsed document and audit event", async ({ page }) => {
  await login(page, "analyst@demo.com");
  await page
    .getByTestId("file-input")
    .setInputFiles(path.join(__dirname, "fixtures", "sample-policy.txt"));
  const row = page.getByText("sample-policy.txt");
  await expect(row).toBeVisible();
  await expect(page.getByText(/\d+ chunks · uploaded/)).toBeVisible();
  const audit = await page.evaluate(() => window.localStorage.getItem("audit"));
  expect(audit).toContain("kb.upload");
  expect(audit).toContain("sample-policy.txt");
});
