import { createRequire } from "node:module";
import { expect, test } from "@playwright/test";
import type { Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const password = "Restaurant-test-123!";
async function checkAccessibility(page: Page) {
  const result = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(
    result.violations.map((issue) => ({
      id: issue.id,
      nodes: issue.nodes.map((node) => ({
        target: node.target,
        summary: node.failureSummary,
      })),
    })),
  ).toEqual([]);
}
async function login(
  page: Page,
  email = "admin@example.com",
  secret = password,
) {
  await page.goto("/login");
  await page.getByLabel("Work email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(secret);
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(
    page.getByRole("heading", { name: /Good (morning|afternoon|evening)/ }),
  ).toBeVisible();
}
async function navigate(page: Page, label: string) {
  const open = page.getByRole("button", { name: "Open navigation" });
  if (await open.isVisible()) await open.click();
  await page
    .getByRole("navigation", { name: "Main navigation" })
    .getByRole("link", { name: label, exact: true })
    .click();
}

test("sign-in feedback, overview and responsive navigation", async ({
  page,
}, testInfo) => {
  const dishName = `Test paneer dish ${testInfo.project.name}`;
  await page.goto("/login");
  await page
    .getByLabel("Work email", { exact: true })
    .fill("admin@example.com");
  await checkAccessibility(page);
  await page.getByLabel("Password", { exact: true }).fill("incorrect");
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Email or password is incorrect",
  );
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page
    .getByRole("button", { name: "Show password", exact: true })
    .click();
  await expect(page.getByLabel("Password", { exact: true })).toHaveAttribute(
    "type",
    "text",
  );
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(page.getByText("Everyone on the team")).toBeVisible();
  await expect(page.getByText("Newest team members")).toBeVisible();
  await expect(page.getByRole("alert")).toHaveCount(0);
  await checkAccessibility(page);
  await page.screenshot({
    path: `test-results/overview-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole("link", { name: "Welcome a team member" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await navigate(page, "Menu settings");
  await expect(
    page
      .getByRole("group", { name: "Menu categories", exact: true })
      .getByRole("button", { name: "Desserts", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Menu settings", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add dish", exact: true }).click();
  const dishDialog = page.getByRole("dialog");
  await dishDialog.getByLabel("Dish name", { exact: true }).fill(dishName);
  await dishDialog.getByLabel("Price (₹)", { exact: true }).fill("250");
  await dishDialog
    .getByRole("combobox", { name: "Food preference", exact: true })
    .selectOption("VEG");
  await dishDialog
    .getByRole("button", { name: "Save dish & add photos", exact: true })
    .click();
  await expect(
    dishDialog.getByText("Dish saved to the database. Add photos below."),
  ).toBeVisible();
  await dishDialog.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(
    "Draft saved in this browser",
  );
  await page.reload();
  await page.getByLabel("Search dishes", { exact: true }).fill(dishName);
  await expect(
    page.getByRole("heading", { name: dishName, exact: true }),
  ).toBeVisible();
  await page
    .getByLabel(`${dishName} available in draft`, { exact: true })
    .uncheck();
  await page
    .getByRole("combobox", { name: "Availability", exact: true })
    .selectOption("available");
  await expect(
    page.getByRole("heading", { name: "No matching dishes", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Availability", exact: true })
    .selectOption("unavailable");
  await expect(
    page.getByRole("heading", { name: dishName, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save draft", exact: true }).click();
  await checkAccessibility(page);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/menu-settings-${testInfo.project.name}.png`,
    fullPage: true,
  });
});

test("search, status filters, paging and recoverable load failures", async ({
  page,
}, testInfo) => {
  await login(page);
  await navigate(page, "Team members");
  await expect(page.getByRole("table")).toBeVisible();
  await checkAccessibility(page);
  await expect(page.getByText("Page 1", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Next page" }).click();
  await expect(page.getByText("Page 2", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Previous page" }).click();
  await page.getByLabel("Search team members").fill("staff12@example.com");
  await expect(page.locator("tbody tr")).toHaveCount(1);
  await expect(page.locator("tbody")).toContainText("Team Member 12");
  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByLabel("Filter by status").selectOption("INVITED");
  await expect(page.locator("tbody tr").first()).toContainText("Setup pending");
  await page.getByLabel("Search team members").fill("NoSuchMemberEver");
  await expect(page.getByText("No matching team members")).toBeVisible();
  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByLabel("Filter by status").selectOption("");
  await expect(page.getByRole("table")).toBeVisible();
  await page.screenshot({
    path: `test-results/team-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.route("**/api/admin/staff?**", (route) => route.abort());
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("couldn’t connect");
  await page.unroute("**/api/admin/staff?**");
  await page.getByRole("button", { name: "Refresh", exact: true }).click();
  await expect(page.getByRole("table")).toBeVisible();
});

test("invite, complete setup, manage access, recover password and disable account", async ({
  page,
  browser,
}, testInfo) => {
  const name = `Priya ${testInfo.project.name}`;
  const email = `priya-${testInfo.project.name}@example.com`;
  await login(page);
  await navigate(page, "Team members");
  await page.getByRole("button", { name: "Add team member" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Full name", { exact: true }).fill(name);
  await dialog.getByLabel("Work email", { exact: true }).fill(email);
  await dialog.getByRole("button", { name: "Create & get setup link" }).click();
  await expect(
    dialog.getByText("Your team member’s setup link is ready."),
  ).toBeVisible();
  const link = await dialog.getByLabel("Account setup link").inputValue();
  expect(link).toMatch(/\/setup#token=/);
  await page.screenshot({
    path: `test-results/invite-${testInfo.project.name}.png`,
    fullPage: true,
  });
  const memberContext = await browser.newContext();
  const member = await memberContext.newPage();
  try {
    await member.goto(link);
    await member.getByLabel("Password", { exact: true }).fill(password);
    await member
      .getByLabel("Confirm password", { exact: true })
      .fill("mismatching-password");
    await member.getByRole("button", { name: "Save my password" }).click();
    await expect(member.getByRole("alert")).toContainText("don’t match");
    await member.getByLabel("Confirm password", { exact: true }).fill(password);
    await member.getByRole("button", { name: "Save my password" }).click();
    await expect(member.getByText("You’re all set.")).toBeVisible();
    await member.getByRole("link", { name: "Go to sign in" }).click();
    await expect(
      member.getByRole("heading", { name: "Welcome to your shift." }),
    ).toBeVisible();
    await login(member, email);
    await expect(
      member
        .getByRole("navigation")
        .getByRole("link", { name: "Team members" }),
    ).toHaveCount(0);
    await member.goto("/team");
    await expect(
      member.getByRole("heading", { name: "This space is for admins." }),
    ).toBeVisible();
    await member.goto("/profile");
    await member
      .getByLabel("Full name", { exact: true })
      .fill(`${name} Updated`);
    await member.getByRole("button", { name: "Save details" }).click();
    await expect(member.getByRole("status")).toContainText(
      "Your profile is up to date",
    );
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    await page.getByLabel("Search team members").fill(email);
    await page
      .getByRole("button", { name: `Manage ${name} Updated`, exact: true })
      .click();
    page.on("dialog", (event) => event.accept());
    await dialog.getByRole("button", { name: "Create recovery link" }).click();
    const recovery = await dialog.getByLabel("Recovery link").inputValue();
    await member.evaluate(() => window.dispatchEvent(new Event("focus")));
    await expect(
      member.getByRole("heading", { name: "Welcome to your shift." }),
    ).toBeVisible();
    await expect(member.getByRole("status")).toContainText(
      "Your session has ended",
    );
    await member.goto(recovery);
    await member
      .getByLabel("Password", { exact: true })
      .fill("My-new-restaurant-password!");
    await member
      .getByLabel("Confirm password", { exact: true })
      .fill("My-new-restaurant-password!");
    await member.getByRole("button", { name: "Save my password" }).click();
    await expect(member.getByText("You’re all set.")).toBeVisible();
    await dialog.getByRole("button", { name: "Done", exact: true }).click();
    await page
      .getByRole("button", { name: `Manage ${name} Updated`, exact: true })
      .click();
    await dialog.getByLabel("Account status").selectOption("DISABLED");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("tbody tr").first()).toContainText("Disabled");
  } finally {
    await memberContext.close();
  }
});

test("permissions drafts survive navigation and saved role changes reach the API", async ({
  page,
}, testInfo) => {
  await login(page);
  await navigate(page, "Roles & access");
  const checkbox = page.getByLabel("Accept orders", { exact: true });
  await expect(checkbox).toBeChecked();
  await checkAccessibility(page);
  await checkbox.uncheck();
  await expect(
    page.getByText("1 unsaved change", { exact: true }),
  ).toBeVisible();
  await navigate(page, "My profile");
  await page
    .getByLabel("Full name", { exact: true })
    .fill("Unsaved profile name");
  await navigate(page, "Roles & access");
  await expect(checkbox).not.toBeChecked();
  page.on("dialog", (event) => event.accept());
  await page.getByRole("button", { name: "Save permissions" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Manager permissions saved.",
  );
  await page.screenshot({
    path: `test-results/roles-${testInfo.project.name}.png`,
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await checkbox.check();
  await page.getByRole("button", { name: "Save permissions" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Manager permissions saved.",
  );
  await page
    .getByRole("button", { name: "Admin Full access", exact: false })
    .click();
  await expect(page.getByText("Admin access is fixed")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save permissions" }),
  ).toHaveCount(0);
  await navigate(page, "My profile");
  await expect(page.getByLabel("Full name", { exact: true })).toHaveValue(
    "Unsaved profile name",
  );
  await page.getByLabel("Full name", { exact: true }).fill("Ananya Patel");
});

test("last active admin cannot be disabled and duplicate invitation feedback preserves input", async ({
  page,
}) => {
  await login(page);
  await navigate(page, "Team members");
  await page.getByLabel("Search team members").fill("admin@example.com");
  await page
    .getByRole("button", { name: "Manage Ananya Patel", exact: true })
    .click();
  page.on("dialog", (event) => event.accept());
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Account status").selectOption("DISABLED");
  await dialog.getByRole("button", { name: "Save changes" }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "At least one active admin must remain",
  );
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Add team member" }).click();
  await dialog.getByLabel("Full name", { exact: true }).fill("Duplicate Admin");
  await dialog
    .getByLabel("Work email", { exact: true })
    .fill("admin@example.com");
  await dialog.getByRole("button", { name: "Create & get setup link" }).click();
  await expect(dialog.getByRole("alert")).toContainText(
    "An account with that email already exists",
  );
  await expect(dialog.getByLabel("Full name", { exact: true })).toHaveValue(
    "Duplicate Admin",
  );
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
});

test("password change signs out all sessions and accepts only the new password", async ({
  page,
  request,
}, testInfo) => {
  const email =
    testInfo.project.name === "mobile"
      ? "staff2@example.com"
      : "staff1@example.com";
  await login(page, email);
  await navigate(page, "My profile");
  const next = "Staff-password-updated!";
  await page.getByLabel("Current password", { exact: true }).fill(password);
  await page.getByLabel("New password", { exact: true }).fill(next);
  await page.getByLabel("Confirm new password", { exact: true }).fill(next);
  const oldToken = await page.evaluate(() =>
    sessionStorage.getItem("restaurant.staff.session"),
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page
    .getByRole("button", { name: "Update password", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Welcome to your shift." }),
  ).toBeVisible();
  await expect(page.getByRole("status")).toContainText(
    "Your password has been changed",
  );
  const revoked = await request.get("/api/auth/me", {
    headers: { Authorization: `Bearer ${oldToken}` },
  });
  expect(revoked.status()).toBe(401);
  const oldPassword = await request.post("/api/auth/login", {
    data: { email, password },
  });
  expect(oldPassword.status()).toBe(401);
  const loginResult = await request.post("/api/auth/login", {
    data: { email, password: next },
  });
  expect(loginResult.status()).toBe(200);
});

test("dish photos upload, cover, ordering, original download, gallery and deletion persist", async ({
  page,
}, testInfo) => {
  test.setTimeout(60_000);
  const sharp = createRequire(
    new URL("../../backend/package.json", import.meta.url),
  )("sharp");
  const first = await sharp({
    create: { width: 1600, height: 1200, channels: 3, background: "#dba45c" },
  })
    .jpeg({ quality: 95 })
    .toBuffer();
  const second = await sharp({
    create: { width: 900, height: 650, channels: 3, background: "#6f9559" },
  })
    .png()
    .toBuffer();
  const name =
    testInfo.project.name === "mobile"
      ? "Chicken masala"
      : "Paneer butter masala";
  await login(page);
  await navigate(page, "Menu settings");
  await page.getByLabel("Search dishes", { exact: true }).fill(name);
  await page
    .getByRole("button", { name: `Photos for ${name}`, exact: true })
    .click();
  const editor = page.getByRole("dialog", { name: "Edit dish", exact: true });
  const chooser = editor.getByLabel("Choose dish photos", { exact: true });
  await chooser.setInputFiles([
    { name: "front-view.jpg", mimeType: "image/jpeg", buffer: first },
    { name: "side-view.png", mimeType: "image/png", buffer: second },
  ]);
  await expect(
    editor.getByText("2 photos saved. Photos are stored permanently."),
  ).toBeVisible();
  await expect(editor.locator(".admin-photo")).toHaveCount(2);
  await editor
    .getByRole("button", { name: "Set as cover", exact: true })
    .click();
  await expect(
    editor.locator(".admin-photo").nth(1).getByText("Cover", { exact: true }),
  ).toBeVisible();
  await editor
    .getByRole("button", { name: "Move photo 2 earlier", exact: true })
    .click();
  await expect(
    editor.locator(".admin-photo").first().getByText("Cover", { exact: true }),
  ).toBeVisible();
  await checkAccessibility(page);
  await page.screenshot({
    path: `test-results/dish-photos-${testInfo.project.name}.png`,
    fullPage: true,
  });
  await editor
    .getByRole("button", { name: "Preview dish gallery", exact: true })
    .click();
  const gallery = page.getByRole("dialog", { name, exact: true });
  await expect(gallery.locator(".gallery-main img")).toBeVisible();
  await expect
    .poll(() =>
      gallery
        .locator(".gallery-main img")
        .evaluate((image: HTMLImageElement) => image.naturalWidth),
    )
    .toBeGreaterThan(0);
  await gallery
    .getByRole("button", { name: "Next photo", exact: true })
    .click();
  await expect(
    gallery.getByText("Photo 2 of 2", { exact: true }),
  ).toBeVisible();
  await gallery
    .getByRole("button", { name: "Previous photo", exact: true })
    .click();
  await checkAccessibility(page);
  await gallery.getByRole("button", { name: "Close", exact: true }).click();
  const downloadPromise = page.waitForEvent("download");
  await editor
    .getByRole("button", { name: "Download original photo 1", exact: true })
    .click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("dish-original.png");
  await chooser.setInputFiles({
    name: "broken.png",
    mimeType: "image/png",
    buffer: Buffer.from("not a photo"),
  });
  await expect(
    editor.getByText("Upload failed", { exact: true }),
  ).toBeVisible();
  await expect(editor.getByRole("alert")).toContainText("could not be read");
  await editor
    .getByRole("button", { name: "Remove selected broken.png", exact: true })
    .click();
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await page.getByLabel("Search dishes", { exact: true }).fill(name);
  await expect(
    page.getByRole("button", { name: `View photos of ${name}`, exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: `Photos for ${name}`, exact: true })
    .click();
  await expect(editor.locator(".admin-photo")).toHaveCount(2);
  page.once("dialog", (dialog) => dialog.accept());
  await editor
    .getByRole("button", { name: "Remove photo 1", exact: true })
    .click();
  await expect(editor.locator(".admin-photo")).toHaveCount(1);
  await expect(
    editor.locator(".admin-photo").getByText("Cover", { exact: true }),
  ).toBeVisible();
  await editor.getByRole("button", { name: "Close", exact: true }).click();
  await page.reload();
  await page.getByLabel("Search dishes", { exact: true }).fill(name);
  await page
    .getByRole("button", { name: `Photos for ${name}`, exact: true })
    .click();
  await expect(editor.locator(".admin-photo")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await editor.getByRole("button", { name: "Close", exact: true }).click();
});
