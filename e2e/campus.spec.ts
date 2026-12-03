import { test, expect, type Page } from "@playwright/test";
import { ready, choosePlace, chooseDestination } from "./helpers";

test("supplied room numbers appear beside names in destinations and every floor map", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await ready(page);
  await expect(
    page.getByRole("figure", { name: "Campus overview" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Set destination", exact: true })
    .click();
  const choices = page.getByRole("dialog", {
      name: "Choose destination",
      exact: true,
    }),
    labels = await choices.getByRole("option").allTextContents();
  for (const room of [
    "Clinic 101",
    "Curie 102",
    "Laboratory 103",
    "Marsden 201",
    "Franklin 202",
    "Rutherford 203",
    "CLEM 301",
    "Darwin 302/303",
    "ICT 101",
    "Computer Lab 102",
    "Admin 103",
    "SBM 104",
    "Euler 105",
  ])
    expect(
      labels.some((label) => label.startsWith(room + " · ")),
      room,
    ).toBe(true);
  await choices
    .getByRole("button", { name: "Close panel", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Expand campus map", exact: true })
    .click();
  const map = page.getByRole("dialog", {
    name: "Whole campus map",
    exact: true,
  });
  await map.getByLabel("Ynares floor shown").selectOption("0");
  for (const room of [
    "Clinic 101",
    "Curie 102",
    "Lab 103",
    "ICT 101",
    "Computer Lab 102",
    "Admin 103",
    "SBM 104",
    "Euler 105",
  ])
    await expect(map.getByText(room, { exact: true })).toBeVisible();
  await page.screenshot({
    path: "reports/room-number-labels.png",
    fullPage: true,
  });
  await map.getByLabel("Ynares floor shown").selectOption("1");
  for (const room of ["Marsden 201", "Franklin 202", "Rutherford 203"])
    await expect(map.getByText(room, { exact: true })).toBeVisible();
  await page.screenshot({
    path: "reports/room-number-second-floor.png",
    fullPage: true,
  });
  await map.getByLabel("Ynares floor shown").selectOption("2");
  for (const room of ["CLEM 301", "Darwin 302/303"])
    await expect(map.getByText(room, { exact: true })).toBeVisible();
});

async function walkRoute(page: Page, max = 100) {
  let count = 0;
  while (
    await page.getByRole("button", { name: /Reached next point/ }).count()
  ) {
    if (++count > max) throw new Error("Campus route did not finish");
    const marker = page.getByTestId("minimap-user"),
      before = await marker.getAttribute("transform");
    await page.getByRole("button", { name: /Reached next point/ }).click();
    await expect(marker).not.toHaveAttribute("transform", before!);
  }
  await expect(page.locator(".hud-maneuver")).toContainText(
    "reached the selected destination",
  );
  return count;
}

test("one campus map includes both room plans, all Ynares floors and the E entrance / exit", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 1366, height: 900 });
  await ready(page);
  const overview = page.getByRole("figure", { name: "Campus overview" });
  await expect(overview.getByTestId("campus-building-admin")).toBeVisible();
  await expect(overview.getByTestId("campus-building-ynares")).toBeVisible();
  await expect(overview.getByText("Road", { exact: true })).toBeVisible();
  const adminShape = await overview
    .getByTestId("campus-building-admin")
    .locator("polygon")
    .first()
    .boundingBox();
  expect(adminShape!.height).toBeGreaterThan(adminShape!.width * 2.5);
  await expect(
    overview.getByText("Entrance / Exit", { exact: true }),
  ).toBeVisible();
  await choosePlace(page);
  await chooseDestination(page, "Darwin 302/303 · Right door");
  await expect(overview.getByTestId("minimap-user")).toBeVisible();
  await expect(overview.getByTestId("minimap-destination")).toHaveCount(0);
  await overview.getByRole("button", { name: "Expand campus map" }).click();
  const dialog = page.getByRole("dialog", {
    name: "Whole campus map",
    exact: true,
  });
  await expect(dialog.getByText("Marsden 201", { exact: true })).toBeVisible();
  await expect(dialog.getByText("ICT 101", { exact: true })).toBeVisible();
  await dialog.getByLabel("Ynares floor shown").selectOption("2");
  await expect(
    dialog.getByText("Darwin 302/303", { exact: true }),
  ).toBeVisible();
  await expect(dialog.getByText("CLEM 301", { exact: true })).toBeVisible();
  await page.screenshot({
    path: "reports/campus-combined-map.png",
    fullPage: true,
  });
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(
    overview.getByRole("button", { name: "Expand campus map" }),
  ).toBeFocused();
  expect(errors).toEqual([]);
});

test("a room on Ynares second floor connects to Admin and then to the campus exit", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await ready(page);
  await choosePlace(page);
  await chooseDestination(page, "ICT 101 · Back right");
  await expect(page.locator(".navigation-live-status")).toContainText(
    "Admin Building",
  );
  expect(await walkRoute(page)).toBeGreaterThan(10);
  await expect(page.getByTestId("estimated-place-name")).toHaveText("ICT 101");
  await expect(page.getByTestId("estimated-place-region")).toHaveText(
    "Back right",
  );
  await expect(
    page.getByRole("combobox", { name: "Building", exact: true }),
  ).toHaveValue("admin");
  await chooseDestination(page, "E · Campus entrance / exit");
  await page.screenshot({
    path: "reports/campus-route-to-exit.png",
    fullPage: true,
  });
  expect(await walkRoute(page)).toBeGreaterThan(5);
  await expect(page.getByTestId("estimated-place-name")).toHaveText(
    "E · Campus entrance / exit",
  );
  expect(errors).toEqual([]);
});

test("E can be a starting point and route up to a Ynares third-floor room on a phone", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 390, height: 844 });
  await ready(page);
  await page.getByRole("button", { name: "Set location", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Set your location",
    exact: true,
  });
  await dialog
    .getByRole("combobox", { name: "Location area", exact: true })
    .selectOption("campus");
  await dialog
    .getByRole("button", { name: "Use this outdoor location", exact: true })
    .click();
  await expect(page.getByTestId("estimated-place-name")).toHaveText(
    "E · Campus entrance / exit",
  );
  await chooseDestination(page, "Darwin 302/303 · Right door");
  await page.screenshot({
    path: "reports/campus-navigation-mobile.png",
    fullPage: true,
  });
  expect(await walkRoute(page)).toBeGreaterThan(10);
  await expect(
    page.getByRole("combobox", { name: "Floor", exact: true }),
  ).toHaveValue("2");
  await expect(page.getByTestId("estimated-place-name")).toHaveText(
    "Darwin 302/303",
  );
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        document.documentElement.scrollHeight <= innerHeight + 1,
    ),
  ).toBe(true);
  expect(errors).toEqual([]);
});
