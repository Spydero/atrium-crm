import { expect, test, type Page } from "@playwright/test";

async function login(page: Page, ops = false) {
  const origin = ops ? "http://localhost:3001" : "http://localhost:3000";
  await page.goto(origin + "/login");
  await page.locator('input[type=email]').fill((ops ? "platform" : "owner") + "@atrium.demo");
  await page.locator('input[type=password]').fill("demo1234");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.waitForURL(origin + (ops ? "/" : "/app"));
}

for (const width of [390, 1440]) {
  test(`scheduling reveals the editor and restores focus at ${width}px`, async ({page}) => {
    await page.setViewportSize({width, height: 844});
    await login(page);
    await page.goto("http://localhost:3000/app/calendar");
    const schedule = page.getByRole("button", {name:"Schedule",exact:true});
    await schedule.click();
    const form = page.getByTestId("event-form");
    await expect(form.getByLabel("Event type")).toBeFocused();
    await expect(form.getByLabel("Event type")).toBeInViewport();
    await form.getByRole("button",{name:"Close"}).click();
    await expect(schedule).toBeFocused();
  });
}

test("mobile leads retain search and return focus after detail", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await login(page);
  await page.goto("http://localhost:3000/app/leads");
  const card = page.locator("[data-lead-card]:visible").first();
  await expect(card).toBeVisible();
  const input = page.getByLabel("Search leads");
  await input.fill("unmatched-test-name-9876");
  await expect(page.getByText(/No matching leads/)).toBeVisible();
  await input.clear();
  await card.click();
  await page.getByRole("button",{name:"Close",exact:true}).first().click();
  await expect(card).toBeFocused();
});

test("single eligible money source stays compact without a false median", async ({page}) => {
  await login(page);
  await page.route("**/api/money/map**", async route => {
    const response = await route.fetch();
    const data = await response.json();
    data.rows = [{...data.rows[0], spend:500, viewings:1, costPerViewing:500}];
    data.benchmarks.medianCostPerViewing = null;
    data.callouts.missingSpend = [data.rows[0].source];
    await route.fulfill({response,json:data});
  });
  await page.goto("http://localhost:3000/app/money");
  const chart = page.getByTestId("money-chart");
  await expect(chart).not.toContainText("Dashed line");
  await expect(page.getByText(/1 source has incomplete spend/)).toBeVisible();
  const bar = chart.locator(".recharts-bar-rectangle path").first();
  await expect(bar).toBeVisible();
  expect((await bar.boundingBox())!.height).toBeLessThanOrEqual(29);
});

test("Ops count details and narrow directory", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await login(page,true);
  await page.getByRole("button",{name:/Users · View/i}).click();
  await expect(page.getByText("Brokerage users",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:/Access requests · View/i}).click();
  await expect(page.getByText("Open access requests",{exact:true})).toBeVisible();
  await page.goto("http://localhost:3001/organizations");
  await expect(page.locator("tbody tr").first()).toBeVisible();
  expect(await page.locator("table").evaluate(e=>e.scrollWidth <= e.parentElement!.clientWidth)).toBeTruthy();
});

test("mobile filters, shortlist selection and compact source details", async ({page}) => {
  await page.setViewportSize({width:390,height:844});
  await login(page);
  await page.goto("http://localhost:3000/app/listings");
  const filters = page.getByRole("button",{name:/Filters \(/});
  await filters.click();
  await page.getByLabel("Minimum price").fill("500");
  await filters.click();
  await expect(filters).toContainText("(1)");
  await page.getByRole("button",{name:"Reset",exact:true}).click();
  await expect(filters).toContainText("(0)");
  await page.goto("http://localhost:3000/app/shortlists");
  await page.getByRole("checkbox").first().check();
  await expect(page.getByText("1 selected",{exact:true})).toBeVisible();
  await page.goto("http://localhost:3000/app/money");
  await page.locator('details[id^="summary-"] summary').first().click();
  await expect(page.getByRole("button",{name:"Edit source spend"}).first()).toBeVisible();
  await page.getByRole("button",{name:"Compare all columns and sort"}).click();
  await expect(page.getByTestId("money-table")).toBeVisible();
});

test("unusable invitations explain recovery", async ({page}) => {
  for (const error of ["Invite not found","Invite expired"]) {
    await page.route("**/api/invites/**",route=>route.fulfill({status:error.includes("expired")?410:404,json:{error}}));
    await page.goto("http://localhost:3000/invite/unusable");
    await expect(page.getByText(/Ask your brokerage administrator/)).toBeVisible();
    await page.unroute("**/api/invites/**");
  }
});
