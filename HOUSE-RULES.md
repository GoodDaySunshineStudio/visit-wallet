# Visit Wallet house rules

One line each, with why. Every change follows these.

1. **Senior-first, never overwhelming.** Big text, few choices, plain words, because our people are often tired and stressed.
2. **New users see a blank Welcome.** No sample people sneak into a real record.
3. **Maggie only through `?demo=1`.** She's for demos, not for real users.
4. **Daisy only through See an example, and never saved.** Looking at an example must never leave sample data behind.
5. **No AI names and no word "JSON" in anything people see.** It's jargon that confuses people and hurts trust.
6. **Patient-owned and on the device. No accounts, no cloud (for now).** The record belongs to the patient, not to us.
7. **Never erase without a clear warning that names the person.** Erasing can't be undone.
8. **Save a copy is only the open person.** Each person's information stays separate.
9. **Old Save a copy files must always still open.** When the cloud comes later, current users must never have to start over.
10. **Never invent medical advice.** We organize what the patient and doctors say, nothing more.
11. **Draft locally. Never publish, sell, email, or list on Etsy without Maria's okay.** Maria decides what goes out.
12. **Bump the cache name in site/sw.js on every change.** Otherwise phones keep showing the old version.
13. **The deploy root is `site/`, and its index.html sits at the top of the zip.** The welcome page is at `/` (site/index.html), and the app is in `/app/` (site/app/). Otherwise Netlify shows the wrong page or "not found."
14. **Run `bash scripts/check.sh` before every deploy zip.** It catches problems before anyone sees them.
15. **Make deploy zips with Python, because `zip` isn't installed.** From this folder, run `python3 -c "import shutil; shutil.make_archive('visit-wallet-netlify-deploy-vNN', 'zip', 'site')"`. That zips what's inside site/, so index.html ends up at the top.
16. **Keep `sw.js` at `/sw.js` and the app's address at `/app/`.** Testers' phones and Home Screen icons depend on them. See docs/learning-landing-move.md.
