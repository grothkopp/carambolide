import { expect, test, type Page } from "@playwright/test";

async function observeGate(page: Page, screenshot: string) {
  const scene = "window.game.scene.getScenes(true)[0]";
  // Park at the far corner of P and observe the actual draw and collision positions throughout pickup.
  await page.evaluate(`(() => {
      const s=${scene}, {zone,car} = s;
      const leaves=s.objects.filter(o=>o.mesh==="bergetor");
      const panels=s.children.getAll("name","torfluegel");
      car.setPosition(zone.paint.x+21,zone.paint.y-13);
      const read=()=>leaves.map((leaf,i)=>[leaf.y-zone.paint.y, panels[i].y-leaf.y]);
      const wall=s.children.getByName("anlauf-waende");
      const at = y => wall.texture.context.getImageData(
        Math.floor((320-wall.x)/wall.scaleX), Math.floor((y-wall.y)/wall.scaleY), 1, 1
      ).data[3];
      const run={closed:read(), gapInk:at(zone.paint.y), solidInk:at(zone.paint.y+41),
        entry:false,exit:false,obstructions:0,finish:[],pause:false};
      window.gateRun=run;
      s.settle();
      const tick=()=>{
        if (!zone.truck.visible) {
          run.finish=read();
          s.events.off("postupdate",tick);
          return;
        }
        // Ground footprint of the truck extends 25 behind and 46 ahead of its pivot.
        if (zone.truck.x+46<320 || zone.truck.x-25>320) return;
        const open=read().every(([offset,error])=>Math.abs(offset)>53.9 && Math.abs(error)<0.001);
        if (!open || Math.abs(zone.truck.y-zone.paint.y)>.01) run.obstructions++;
        if (zone.pickup.progress<.43) run.entry=true;
        if (zone.pickup.progress>.72) run.exit=true;
        if (run.entry && !run.pause) {run.pause=true;zone.pickup.pause();}
      };
      s.events.on("postupdate",tick);
    })()`);
  await page.waitForFunction("window.gateRun?.pause");
  await page.screenshot({ path: screenshot });
  await page.evaluate(`${scene}.zone.pickup.resume(); void 0`);
  await expect(page.locator("#ergebnis")).toBeVisible();
  return page.evaluate<{ solidInk: number }>("window.gateRun");
}

for (const renderer of ["comic-webgl", "canvas"]) {
  test("Service gate clears the rig on arrival and departure in " + renderer, async ({ page }, info) => {
    await page.setViewportSize({ width: 375, height: 667 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    if (renderer === "canvas") {
      await page.addInitScript(`const get = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function(type,...args) {return type.includes("webgl") ? null : get.call(this,type,...args)}`);
    }
    await page.goto("/examples/restwert/?bahn=hof&grafik=comic");
    await expect(page.locator("canvas")).toHaveAttribute("data-renderer", renderer);
    const result = await observeGate(page, info.outputPath("tow-gate-open.png"));
    expect(result.solidInk).toBeGreaterThan(0);
    expect(result).toMatchObject({
      gapInk: 0,
      closed: [
        [-18, 0],
        [18, 0],
      ],
      entry: true,
      exit: true,
      obstructions: 0,
      finish: [
        [-18, 0],
        [18, 0],
      ],
    });
    await page.locator("#replay").click();
    expect(
      await page.evaluate(
        'window.game.scene.getScenes(true)[0].objects.filter(o=>o.mesh==="bergetor").length',
      ),
    ).toBe(2);
  });
}
