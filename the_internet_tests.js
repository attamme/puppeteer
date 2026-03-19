import puppeteer from 'puppeteer';

const BASE_URL = 'https://the-internet.herokuapp.com';

async function runTask(browser, name, path, taskFn) {
  const page = await browser.newPage();

  try {
    await page.goto(`${BASE_URL}${path}`, {
      waitUntil: 'domcontentloaded',
    });

    console.log(`\n========== ${name} ==========`);

    await taskFn(page);
  } catch (error) {
    console.error(`${name} failed:`, error.message);
  } finally {
    await page.close();
  }
}

const browser = await puppeteer.launch({
  headless: false,
});

try {
  // 1. A/B Testimine
  await runTask(browser, '1. A/B Testimine', '/abtest', async (page) => {
    await page.waitForSelector('h3');
    const title = await page.$eval('h3', (el) => el.textContent.trim());
    console.log('Pealkiri:', title);
  });

  // 2. Lisa/Eemalda Elemendid
  await runTask(browser, '2. Lisa/Eemalda Elemendid', '/add_remove_elements/', async (page) => {
    const addButton = 'button[onclick="addElement()"]';

    await page.waitForSelector(addButton);
    await page.click(addButton);
    await page.click(addButton);

    let deleteCount = await page.$$eval('.added-manually', (buttons) => buttons.length);
    console.log('Delete nuppe pärast 2 lisamist:', deleteCount);

    if (deleteCount !== 2) {
      throw new Error(`Ootasin 2 Delete nuppu, sain ${deleteCount}`);
    }

    await page.click('.added-manually');

    deleteCount = await page.$$eval('.added-manually', (buttons) => buttons.length);
    console.log('Delete nuppe pärast 1 eemaldamist:', deleteCount);
  });

  // 3. Katkised Pildid
  await runTask(browser, '3. Katkised Pildid', '/broken_images', async (page) => {
    await page.waitForSelector('img');

    await page.evaluate(() => {
      return Promise.all(
        Array.from(document.images).map((img) => {
          if (img.complete) return Promise.resolve();

          return new Promise((resolve) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', resolve, { once: true });
          });
        })
      );
    });

    const brokenCount = await page.$$eval('img', (imgs) =>
      imgs.filter((img) => img.complete && img.naturalWidth === 0).length
    );

    console.log('Katkiseid pilte:', brokenCount);
  });

  // 4. Checkboxes
  await runTask(browser, '4. Checkboxes', '/checkboxes', async (page) => {
    await page.waitForSelector('input[type="checkbox"]');

    await page.$$eval('input[type="checkbox"]', (boxes) => {
      boxes.forEach((box) => {
        if (!box.checked) box.click();
      });
    });

    const checkedStates = await page.$$eval('input[type="checkbox"]', (boxes) =>
      boxes.map((box) => box.checked)
    );

    console.log('Checkboxide olekud:', checkedStates);

    if (!checkedStates.every(Boolean)) {
      throw new Error('Mõlemad checkboxid ei ole märgitud');
    }
  });

  // 5. Kontekstimenüü
  await runTask(browser, '5. Kontekstimenüü', '/context_menu', async (page) => {
    await page.waitForSelector('#hot-spot');

    const dialogPromise = new Promise((resolve) => {
      page.once('dialog', async (dialog) => {
        console.log('Alert sõnum:', dialog.message());
        await dialog.accept();
        resolve();
      });
    });

    await page.click('#hot-spot', { button: 'right' });
    await dialogPromise;

    console.log('Alert accepted.');
  });

  // 6. Loe elemendid
  await runTask(browser, '6. Loe elemendid', '/disappearing_elements', async (page) => {
    await page.waitForSelector('.example ul li');

    const navCount = await page.$$eval('.example ul li', (items) => items.length);
    console.log('Menüü elemente:', navCount);
  });

  // 7. Dropdown
  await runTask(browser, '7. Dropdown', '/dropdown', async (page) => {
    await page.waitForSelector('#dropdown');

    await page.select('#dropdown', '2');

    const selectedValue = await page.$eval('#dropdown', (select) => select.value);
    const selectedText = await page.$eval(
      '#dropdown',
      (select) => select.options[select.selectedIndex].text.trim()
    );

    console.log('Valitud väärtus:', selectedValue);
    console.log('Valitud tekst:', selectedText);

    if (selectedValue !== '2') {
      throw new Error(`Ootasin väärtust "2", sain "${selectedValue}"`);
    }
  });
} finally {
  await browser.close();
}