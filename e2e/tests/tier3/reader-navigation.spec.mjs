import { test, expect } from '@playwright/test';
import { startPreviewServer } from '../../lib/server.mjs';

let server;
test.beforeAll(async () => { server = await startPreviewServer({ moduleSlugs: ['module-python-basic'] }); });
test.afterAll(async () => { await server?.close(); });

test('On a narrow screen, the lesson outline opens by keyboard and focuses the selected heading', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(server.baseUrl + '/module-python-basic/lessons/lesson-1-1');

  const toggle = page.getByRole('button', { name: '本讲目录' });
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await toggle.focus();
  await page.keyboard.press('Enter');
  const outline = page.getByRole('navigation', { name: '讲义目录导航' });
  const section = outline.getByRole('button', { name: /CPython 如何执行/ });
  await expect(section).toBeVisible();
  await section.focus();
  await page.keyboard.press('Enter');

  const heading = page.getByRole('heading', { name: /CPython 如何执行/ });
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  const header = await page.locator('header.app-bar').boundingBox();
  const target = await heading.boundingBox();
  expect(target.y).toBeGreaterThanOrEqual(header.y + header.height);

  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('navigation', { name: '模块导航' })
    .getByRole('link', { name: '课程列表' })).toHaveAttribute('aria-current', 'page');
});

test('Python parameter names are identical in the lesson and its outline', async ({ page }) => {
  await page.goto(server.baseUrl + '/module-python-basic/lessons/lesson-2-1');
  const name = '1. *args、**kwargs 与仅限关键字参数';
  const heading = page.getByRole('heading', { name, exact: true });
  await expect(heading).toBeVisible();
  await expect(heading.locator('code')).toHaveText(['*args', '**kwargs']);
  await page.getByRole('navigation', { name: '讲义目录导航' }).getByRole('button', { name, exact: true }).click();
  await expect(heading).toBeFocused();
});

test('Failed note writes keep the text available for retry and clearing a legacy note survives reload', async ({ page }) => {
  const base = '/module-python-basic/';
  await page.goto(server.baseUrl + base);
  const lesson = await page.evaluate(async (url) => {
    const lessons = await (await fetch(url + 'data/lessons.json')).json();
    return lessons.find((row) => row.slug === 'lesson-1-1');
  }, base);
  const key = 'osg:module-python-basic:note:lesson:' + lesson.id;
  await page.evaluate((id) => localStorage.setItem('openskill-note-lesson-' + id, '旧笔记'), lesson.id);
  await page.goto(server.baseUrl + base + 'lessons/' + lesson.slug);
  const editor = page.getByRole('textbox', { name: '个人学习笔记' });
  await expect(editor).toHaveValue('旧笔记');
  await page.evaluate((noteKey) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === noteKey && window.blockNoteWrites) throw new DOMException('Storage full', 'QuotaExceededError');
      return write.call(this, key, value);
    };
    window.blockNoteWrites = true;
  }, key);
  await editor.fill('今天的新笔记');
  await expect(page.getByRole('status').filter({ hasText: '未保存' })).toBeVisible();
  await expect(editor).toHaveValue('今天的新笔记');
  expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe('旧笔记');
  await page.evaluate(() => { window.blockNoteWrites = false; });
  await page.getByRole('button', { name: '重试保存' }).click();
  await expect(page.getByRole('status').filter({ hasText: '已保存' })).toBeVisible();
  await page.reload();
  await expect(editor).toHaveValue('今天的新笔记');
  await page.getByRole('button', { name: '清空笔记' }).click();
  await page.reload();
  await page.getByRole('button', { name: /个人学习笔记/ }).click();
  await expect(editor).toHaveValue('');
});
