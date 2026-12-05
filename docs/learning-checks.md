# Learning: the automatic checks

*For Maria, from Cecil*

## What is an automatic check?

Think of the walk-through you do before leaving the house: stove off, door locked, keys in your bag. You don't do it because something is wrong. You do it so you never get surprised.

An **automatic check** (programmers call it a **test**) is that same walk-through, done by the computer. It opens Visit Wallet in a pretend phone, taps the buttons the way a person would, and makes sure each thing still works. The whole list takes about 15 seconds.

## What does "lint" mean?

**Lint** is a spelling-and-grammar checker for code. Just like a word processor underlines a typo, lint points out code mistakes, like a word the computer won't recognize. The name comes from the fuzz in a dryer's lint trap: small bits you clean out before they cause trouble.

## What each check protects

| Check | What it protects, in plain words |
|---|---|
| Lint | The code has no typos that could stop the app from working. |
| New person sees a blank Welcome | A new user never sees Maggie, Daisy, or anyone else's information. |
| Adding and switching people keeps records separate | Mom's medicines never end up in Dad's record. |
| A record is still there after closing and reopening | Closing the app doesn't lose anything. |
| Old single-person records move over without loss | People who started before there was a Switch button keep everything. |
| Save a copy holds only the open person | A saved file never carries anyone else's information. |
| Bring a copy back reads old files | A file saved months ago still opens, and nobody else on the phone gets wiped. |
| Start over erases only who was picked | Erasing one person leaves everyone else alone. |
| Daisy example is never saved | Looking at the example never leaves sample data behind. |
| No AI names or "JSON" in what people see | The screens stay free of confusing tech words. |
| Deploy zip has index.html at the top | Netlify shows the app, not a blank page. |
| Cache name changed | Phones pick up the new version instead of the old one. |
| Only the Cloudflare visit counter is added | The counter is on Home, About and Privacy once each, with your token. No other outside code sneaks in, and the app's own code never talks to the counter. |

## What PASSED and FAILED look like

When everything is fine, the last line says something like:

```
PASSED 36 of 36  - OK to make the deploy zip
```

If something needs fixing, it says how many and lists them in plain words:

```
FAILED 1 of 36  - stop and fix before deploying:
  - Daisy example is never saved: nothing saved while looking
```

**A failure does not mean anything broke on the live site.** The checks only run on Cecil's computer, on the new version that isn't live yet. A failure just means "stop and fix this before making the zip." That's the whole point: problems get caught here instead of on someone's phone.

You may also see **WARN**. That's a gentle reminder, not a failure. For example, "bump the cache name before the next zip."

## Who runs it?

Cecil runs the checks before every deploy zip. You never have to. If you're curious, you can ask "did the checks pass?" any time, and Cecil will show you the results.

## Short glossary

- **Test / automatic check**: a step-by-step walk-through the computer does for you.
- **Lint**: a spelling-and-grammar checker for code.
- **Deploy**: putting a new version on the website (you do this by dropping the zip into Netlify).
- **Zip**: one file that holds a bunch of files, like a folder in an envelope.
- **Cache**: the copy of the app your phone keeps so it works without internet.
- **Fixture**: a pretend sample file used only for checks. Ours uses made-up names.
- **Script**: a small list of computer instructions. `check.sh` is the script that runs every check.

*Update, October 18, 2026: the visit counter check brought the total to 48.*
