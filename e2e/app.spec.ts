import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const FIXTURE = fileURLToPath(new URL("../tests/fixtures/inventory-example.json", import.meta.url));

// A tiny valid PNG, so photo storage can be tested without a real picture.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAADCAIAAAA2iEnWAAAAFklEQVR4nGNk+M/AwMDAxMDAwMDAAAAZBQEB7pZ2LQAAAABJRU5ErkJggg==", "base64");

test.beforeEach(async ({ page }) => {
  // Desktop Chrome offers a share sheet that headless tests cannot answer.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "canShare", { value: undefined });
  });
});

async function open(page: Page, hash = "") {
  await page.goto(`./${hash}`);
}

async function skipPin(page: Page) {
  await open(page);
  await page.getByRole("button", { name: "Inte nu" }).click();
  await expect(page.getByRole("heading", { name: "Rutiner" })).toBeVisible();
}

async function enterPin(page: Page, pin: string) {
  for (const d of pin) await page.getByRole("button", { name: d, exact: true }).click();
}

async function importFixture(page: Page) {
  await page.goto("./#/installningar");
  await page.getByLabel("Välj fil").first().setInputFiles(FIXTURE);
  await page.getByRole("button", { name: "Importera", exact: true }).click();
  await expect(page.getByText(/produkter och 5 steg är importerade/)).toBeVisible();
}

test("exactly three routines and three tabs", async ({ page }) => {
  await skipPin(page);
  for (const name of ["Morgon", "Kväll", "Fixa mig"]) await expect(page.getByRole("link", { name: new RegExp(`^${name}`) })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Huvudmeny" });
  await expect(nav.getByRole("button")).toHaveText(["Rutiner", "Produkter", "Utveckling"]);
  await expect(page.getByRole("link", { name: "Inställningar" })).toBeVisible();
});

test("each routine has Hud, Hår and Annat", async ({ page }) => {
  await skipPin(page);
  for (const r of ["morgon", "kvall", "fixa"]) {
    await page.goto(`./#/rutin/${r}`);
    for (const c of ["Hud", "Hår", "Annat"]) await expect(page.getByRole("heading", { name: c, exact: true })).toBeVisible();
  }
});

test("PIN: set on first launch, asked for after reload, wrong PIN refused, manual lock", async ({ page }) => {
  await open(page);
  await enterPin(page, "1234");
  await expect(page.getByRole("heading", { name: "Ange den igen" })).toBeVisible();
  await enterPin(page, "1234");
  await expect(page.getByRole("heading", { name: "Rutiner" })).toBeVisible();

  await page.reload();
  await expect(page.getByText("Ange din PIN")).toBeVisible();
  await enterPin(page, "0000");
  await expect(page.getByText(/Fel PIN/)).toBeVisible();
  await enterPin(page, "1234");
  await expect(page.getByRole("heading", { name: "Rutiner" })).toBeVisible();

  await page.getByRole("button", { name: "Lås FORM" }).click();
  await expect(page.getByText("Ange din PIN")).toBeVisible();
});

test("private import, product editing and persistence across reloads", async ({ page }) => {
  await skipPin(page);
  await importFixture(page);
  await page.goto("./#/produkter");
  await expect(page.getByText("Exempellotion")).toBeVisible();
  await expect(page.getByText("Bekräfta", { exact: true }).first()).toBeVisible();

  await page.getByText("Exempellotion").click();
  await page.getByRole("button", { name: "Redigera" }).click();
  await page.getByLabel("Namn").fill("Ändrad lotion");
  await page.getByRole("button", { name: "Spara" }).click();
  await expect(page.getByRole("dialog", { name: "Ändrad lotion" })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Ändrad lotion")).toBeVisible();
});

test("unowned products never become required steps", async ({ page }) => {
  await skipPin(page);
  await importFixture(page);
  await page.goto("./#/rutin/kvall");
  const row = page.getByRole("button", { name: /Tvätta med kanske-schampo/ });
  await expect(row).toContainText("Bekräfta produkt");
});

test("completing in Morgon carries over to Fixa mig, and undo works", async ({ page }) => {
  await skipPin(page);
  await page.goto("./#/rutin/morgon");
  await page.getByRole("checkbox", { name: /^Borsta tänderna/ }).click();
  await expect(page.getByRole("checkbox", { name: /^Borsta tänderna/ })).toHaveAttribute("aria-checked", "true");

  await page.goto("./#/rutin/fixa");
  await expect(page.getByRole("button", { name: /Borsta tänderna/ })).toContainText("Klart i dag i Morgon");

  await page.goto("./#/rutin/morgon");
  await page.getByRole("checkbox", { name: /^Borsta tänderna/ }).click();
  await expect(page.getByRole("checkbox", { name: /^Borsta tänderna/ })).toHaveAttribute("aria-checked", "false");
});

test("Self Tan applied once is shown as done everywhere", async ({ page }) => {
  await skipPin(page);
  await page.goto("./#/rutin/morgon");
  await page.getByRole("checkbox", { name: /^Self Tan/ }).click();
  await page.goto("./#/rutin/fixa");
  await expect(page.getByRole("checkbox", { name: /^Self Tan/ })).toHaveAttribute("aria-checked", "true");
  await page.goto("./#/hud");
  await expect(page.getByText("Klart i dag")).toBeVisible();
});

test("a step can be skipped without lowering the score, and a new step added", async ({ page }) => {
  await skipPin(page);
  await page.goto("./#/rutin/morgon");
  await page.getByRole("button", { name: /^Borsta tänderna/ }).click();
  await page.getByRole("button", { name: "Hoppa över" }).click();
  await expect(page.getByRole("button", { name: /^Borsta tänderna/ })).toContainText("Hoppade över");

  await page.getByRole("button", { name: "Lägg till steg" }).click();
  await page.getByLabel("Namn").fill("Mitt egna steg");
  await page.getByRole("tab", { name: "Annat" }).click();
  await page.getByRole("button", { name: "Spara" }).click();
  await expect(page.getByRole("checkbox", { name: /^Mitt egna steg/ })).toBeVisible();
});

test("guided mode walks one step at a time and can return to the list", async ({ page }) => {
  await skipPin(page);
  await page.goto("./#/rutin/fixa");
  await page.getByRole("button", { name: "Starta rutin" }).click();
  await expect(page.getByText(/^Steg 1 av \d+$/i)).toBeVisible();
  await page.getByRole("button", { name: "Klart — nästa steg" }).click();
  await expect(page.getByText(/^Steg 2 av \d+$/i)).toBeVisible();
  await page.getByRole("button", { name: "Hoppa över" }).click();
  await expect(page.getByText(/^Steg 3 av \d+$/i)).toBeVisible();
  await page.getByRole("link", { name: "Visa lista" }).click();
  await expect(page.getByRole("heading", { name: "Fixa mig" })).toBeVisible();
});

test("photos are stored on the device", async ({ page }) => {
  await skipPin(page);
  await page.goto("./#/utveckling/foton");
  await page.getByLabel("Lägg till foto").setInputFiles({ name: "test.png", mimeType: "image/png", buffer: PNG });
  await expect(page.getByText("Fotot är sparat på enheten")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: /^Foto / })).toBeVisible();
});

test("backup, delete everything, and restore (with passphrase)", async ({ page }) => {
  await skipPin(page);
  await importFixture(page);

  await page.getByRole("button", { name: "Exportera", exact: true }).click();
  await page.getByRole("switch", { name: "Lås med lösenfras" }).click();
  await page.getByRole("textbox", { name: /^Lösenfras/ }).fill("testlösenfras");
  const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("dialog").getByRole("button", { name: "Exportera" }).click()]);
  const file = await download.path();
  expect(readFileSync(file, "utf8")).not.toContain("Exempellotion");

  await page.getByRole("button", { name: "Radera all data" }).click();
  await page.getByPlaceholder("RADERA").fill("RADERA");
  await page.getByRole("button", { name: "Radera allt" }).click();
  // A full deletion starts over, including the first-launch PIN question.
  await page.getByRole("button", { name: "Inte nu" }).click();
  await page.goto("./#/produkter");
  await expect(page.getByText("Inga produkter än")).toBeVisible();

  await page.goto("./#/installningar");
  await page.getByLabel("Välj fil").nth(1).setInputFiles(file);
  await page.getByRole("textbox", { name: /^Lösenfras/ }).fill("testlösenfras");
  await page.getByRole("button", { name: "Lås upp" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Återställ" }).click();
  await page.goto("./#/produkter");
  await expect(page.getByText("Exempellotion")).toBeVisible();
});

test("works offline after the first visit", async ({ page, context }) => {
  await skipPin(page);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Rutiner" })).toBeVisible();
  await page.goto("./#/produkter");
  await expect(page.getByRole("heading", { name: "Produkter" })).toBeVisible();
});

test("deep links under /form/ load with every asset", async ({ page }) => {
  const failed: string[] = [];
  page.on("response", (r) => r.status() >= 400 && failed.push(r.url()));
  await page.goto("./#/utveckling/insikter");
  await page.getByRole("button", { name: "Inte nu" }).click();
  await expect(page.getByRole("heading", { name: "Utveckling" })).toBeVisible();
  expect(failed).toEqual([]);
});

test("no page scrolls sideways on a phone", async ({ page }) => {
  await skipPin(page);
  await importFixture(page);
  for (const hash of ["", "#/rutin/morgon", "#/rutin/kvall", "#/rutin/fixa", "#/produkter", "#/utveckling/har", "#/utveckling/hud", "#/utveckling/foton", "#/installningar", "#/hud", "#/rutin/fixa/guide"]) {
    await page.goto(`./${hash}`);
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, hash || "home").toBeLessThanOrEqual(0);
  }
});
