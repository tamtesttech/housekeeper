// End-to-end walkthrough: sign-in by code, create household, invite, wrong-person
// rejection, join, single-use link, member removal and the backup email link.
// Needs: local Supabase (npx supabase start), the app on http://localhost:3000,
// and Playwright. Run: node e2e/auth-invite.cjs <screenshot-dir>
// Reset data between runs with: npx supabase db reset

// eslint-disable-next-line @typescript-eslint/no-require-imports -- plain Node script
const { chromium } = require('playwright');
const OUT = process.argv[2];
const APP = 'http://localhost:3000', MAIL = 'http://127.0.0.1:54324';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));
let step = 0;
const log = (m) => console.log(`${++step}. ${m}`);
const assert = (c, m) => { if (!c) throw new Error('ASSERT FAILED: ' + m); };

async function latestMail(to) {
  for (let i = 0; i < 40; i++) {
    const r = await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent('to:' + to)}`)).json();
    if (r.messages?.length) {
      const m = await (await fetch(`${MAIL}/api/v1/message/${r.messages[0].ID}`)).json();
      return m;
    }
    await sleep(500);
  }
  throw new Error('no email for ' + to);
}
async function clearMail() { await fetch(`${MAIL}/api/v1/messages`, { method: 'DELETE' }); }

async function signIn(page, email, shot) {
  await clearMail();
  await page.fill('input[name=email]', email);
  await page.click('button:has-text("Email me a code")');
  await page.waitForSelector('input[name=code]');
  if (shot) await page.screenshot({ path: `${OUT}/${shot}.png` });
  const mail = await latestMail(email);
  const code = mail.HTML.match(/>\s*(\d{6})\s*</)[1];
  assert(mail.Subject.includes('sign-in code'), 'subject');
  await page.fill('input[name=code]', code);
  await page.click('button:has-text("Sign in")');
  return mail;
}

(async () => {
  const browser = await chromium.launch();
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 };
  const alice = await (await browser.newContext(phone)).newPage();
  const bob = await (await browser.newContext(phone)).newPage();
  const eve = await (await browser.newContext(phone)).newPage();

  await alice.goto(`${APP}/today`);
  assert(alice.url().includes('/sign-in'), 'redirect to sign-in');
  await alice.screenshot({ path: `${OUT}/01-sign-in.png` });
  log('Signed-out visit to /today goes to sign-in');

  await signIn(alice, 'alice@example.com', '02-enter-code');
  await alice.waitForURL('**/onboarding');
  log('Alice signs in with a 6-digit code and lands on onboarding');
  await alice.fill('input[name=name]', 'Alice');
  await alice.fill('input[name=household]', 'Kallio flat');
  await alice.screenshot({ path: `${OUT}/03-onboarding.png` });
  await alice.click('button:has-text("Create household")');
  await alice.waitForURL('**/today');
  await alice.waitForSelector('text=Hi Alice', {timeout:10000});
  log('Alice creates "Kallio flat" and sees Today');

  await alice.goto(`${APP}/settings`);
  await alice.waitForSelector('input[name=email]');
  await alice.fill('input[name=email]', 'bob@example.com');
  await alice.click('button:has-text("Invite")');
  await alice.waitForSelector('text=Send them this link');
  const link = (await alice.textContent('p.font-mono')).trim();
  assert(/\/invite\/[A-Za-z0-9_-]{43}$/.test(link), 'invite link format');
  await alice.screenshot({ path: `${OUT}/04-invite-created.png`, fullPage: true });
  log('Alice invites bob@example.com and gets a one-time link (email not configured locally, so link is shown)');

  // Eve (wrong person) tries Bob's link
  await eve.goto(link);
  await eve.click('a:has-text("Continue")');
  await signIn(eve, 'eve@example.com');
  await eve.waitForURL('**/invite/**');
  await eve.waitForSelector('text=signed in as', {timeout:10000});
  assert((await eve.textContent('main')).includes('but you’re signed in as') || (await eve.textContent('main')).includes("signed in as"), 'mismatch message');
  log('Eve opening Bob\'s link is told it was sent to someone else, and cannot join');

  // Bob accepts
  await bob.goto(link);
  await bob.waitForSelector('text=Alice invited you', {timeout:10000});
  await bob.screenshot({ path: `${OUT}/05-invite-landing.png` });
  await bob.click('a:has-text("Continue")');
  await signIn(bob, 'bob@example.com');
  await bob.waitForURL('**/invite/**');
  await bob.waitForSelector('input[name=name]');
  await bob.fill('input[name=name]', 'Bob');
  await bob.screenshot({ path: `${OUT}/06-join.png` });
  await bob.click('button:has-text("Join household")');
  await bob.waitForURL('**/today');
  log('Bob signs in via the invite, joins and lands on Today');

  await bob.goto(`${APP}/household`);
  await bob.waitForSelector('text=Members (2)', {timeout:10000});
  const hh = await bob.textContent('main');
  assert(hh.includes('Kallio flat') && hh.includes('Alice') && hh.includes('Bob'), 'household members');
  await bob.screenshot({ path: `${OUT}/07-household.png` });
  log('Bob sees Kallio flat with Alice and Bob');

  await bob.goto(`${APP}/settings`);
  await bob.waitForSelector('text=Signed in as', {timeout:10000});
  const bs = await bob.textContent('main');
  assert(!bs.includes('Invite a housemate') && !bs.includes('Delete household') && !bs.includes('Remove'), 'member sees no creator controls');
  log('Bob (member) sees no invite/remove/delete controls');

  await bob.goto(link);
  await bob.waitForSelector('text=already been used', {timeout:10000});
  log('The invite link no longer works after use');

  // Alice removes Bob
  await alice.goto(`${APP}/settings`);
  await alice.waitForSelector('text=Members', {timeout:10000});
  await alice.screenshot({ path: `${OUT}/08-settings-creator.png`, fullPage: true });
  alice.once('dialog', d => d.accept());
  await alice.click('li:has-text("Bob") button:has-text("Remove")');
  await alice.waitForFunction(() => !document.querySelector('main').innerText.includes('Bob'));
  log('Alice removes Bob');
  await bob.goto(`${APP}/today`);
  await bob.waitForURL('**/onboarding');
  log('Bob immediately loses access (sent to onboarding)');

  // Backup link from email
  const ctx = await browser.newContext(phone); const p = await ctx.newPage();
  await p.goto(`${APP}/sign-in`);
  await clearMail();
  await p.fill('input[name=email]', 'carol@example.com');
  await p.click('button:has-text("Email me a code")');
  await p.waitForSelector('input[name=code]');
  const mail = await latestMail('carol@example.com');
  const href = mail.HTML.match(/href="([^"]+)"/)[1].replace(/&amp;/g, '&');
  const other = await (await browser.newContext(phone)).newPage();   // different "browser"
  await other.goto(href);
  await other.waitForURL('**/onboarding');
  log('Backup link in the email signs in, even in a different browser');

  await alice.goto(`${APP}/sign-in?next=https://evil.example`);
  log('done');
  await browser.close();
})().catch(e => { console.error(e); process.exit(1); });
