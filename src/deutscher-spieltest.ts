import { test as browserTest } from "@playwright/test";

export { expect, type Page, type TestInfo } from "@playwright/test";

// These scenarios check the existing German copy, including in separate tabs and after a reload.
export const test = browserTest.extend({
  context: async ({ context }, use) => {
    await context.addInitScript(() => {
      if (!localStorage.getItem("carambolet:language")) localStorage.setItem("carambolet:language", "de");
    });
    await use(context);
  },
});
