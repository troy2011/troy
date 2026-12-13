import { expect } from '@playwright/test';

export async function chooseAvatar(page) {
  const dialog = page.locator('#ktAvatarShop');
  await dialog.getByRole('button', {name:'この仲間を選ぶ'}).click();
  await dialog.getByRole('button', {name:'無料で選ぶ'}).click();
  await expect(dialog.getByRole('button', {name:'愚者 使用中'})).toBeVisible();
  await dialog.getByRole('button', {name:'閉じる'}).click();
  await expect(dialog).toBeHidden();
}
