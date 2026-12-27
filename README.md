# Streamer Web Tools

[![License: Non-Commercial](https://img.shields.io/badge/License-Non--Commercial-red)](LICENSE)

**Commercial use is prohibited without written permission from Niobium-EXE.**

> **License: non-commercial use only.** Streamer Web Tools may not be used to earn money, including monetized streaming, sponsored content, paid work, or resale, without prior written permission from Niobium-EXE. See the [LICENSE](LICENSE) and the [in-extension Terms of Use](terms.html). The project's public GitHub source and free Chrome Web Store download do not grant commercial-use rights.

A Chromium / Opera GX extension combining:

- **Live Web Filter** (from [Live Profanity Filter](https://github.com/Niobium-EXE/Live-Profanity-Filter-Chromium-Extension))
- **Site Rule Runner** (from [Site Rule Runner](https://github.com/Niobium-EXE/Site-Rule-Runner))
- **Save as MHTML** (from [One-Click MHTML](https://github.com/Niobium-EXE/One-Click-MHTML))

The toolbar button **always opens the combined popup**. Right-click the webpage and choose **Save page as MHTML**; you can also right-click the extension's icon and choose the same command. There is also a Save as MHTML button within the popup.

## Unicode lookalike filtering (v1.2.2)

Existing and newly added **Web Filter** words automatically match common lookalike characters, including Latin accented variants such as `ķ`, decomposed accents, fullwidth/styled Latin letters, and common Cyrillic/Greek lookalikes. For example, a saved rule for `cock` also matches `cocķ` and `coсķ` (the latter uses Cyrillic `с`). There is no setting to migrate and no stored filters are overwritten or reset. Existing per-rule options (exact, partial, whole, repeated letters, separators, and case sensitivity) continue to work. Advanced regex rules are kept unchanged to preserve their regex semantics.

## Import and export

The **full settings page** has separate JSON import/export buttons for **Filter** and **Site Rules** (the compact dropdown no longer has a Backup tab). Import is a **merge**, not a full replacement:

- Matching filter words (case-insensitive, normalized Unicode) are updated with the imported entry, keeping their existing identifiers.
- Nonmatching filter words remain untouched. Nonmatching imported words are added.
- Filter allowlist and disabled-site lists are unioned without erasing existing entries.
- The current filter enabled state and global preferences are preserved.
- CSS rule duplicates match an existing rule by ID, or website plus title (when titled), or website plus selector.
- JavaScript rule duplicates match by ID, or website plus title (when titled), or website plus exact code.
- Updated site rules keep their original IDs; unrelated rules are never deleted.
- Imports from the original extensions, and Advanced Profanity Filter's JSON format, are supported.

**Storage migration:** Chrome stores settings separately for each extension ID. Export your settings from the old standalone extensions and import them into Streamer Web Tools before removing the old copies. Imports don't erase unrelated entries.

## Developer installation

This source repository uses an **assembly step** to fetch the upstream extension modules. Open **Actions → Build unpacked extension → Run workflow**, download the `Streamer-Web-Tools-unpacked` artifact, extract it, and select its folder from Chrome / Opera **Extensions → Developer mode → Load unpacked**. Alternatively, run `python tools/assemble.py` locally, then load this repository folder. The repository root alone is not installable until the assembly step has run.

## Packed .crx releases and auto updates

When a GitHub release tag such as `v1.4.0` matches `manifest.json`'s version, the `Publish CRX` workflow can publish the signed CRX and a GitHub Pages `update.xml`.

1. Generate a **permanent, dedicated** CRX signing key (never commit it or reuse another extension's signing key).
2. Set GitHub Actions repository secret `CRX_PRIVATE_KEY_B64` to the **base64-encoded PEM private key**. A new key produces a different extension ID and separate storage.
3. Enable GitHub Pages with **GitHub Actions** as the publishing source and allow the `github-pages` environment.
4. Publish a release with tag `v1.4.0`. The workflow signs `Streamer-Web-Tools-v1.4.0.crx`, uploads an unpacked ZIP and publishes the update manifest.

**Important:** Chrome/Opera can restrict installation and automatic updating of extensions outside their official stores. Signed self-hosted CRX automatic updates work only where browser policy/installation methods permit them. A .crx release is not a way to bypass browser extension security restrictions.

## Permissions

Site rules and live filtering need access to matched websites. MHTML uses `pageCapture`, `downloads`, `offscreen` and a context menu. JavaScript rules need the browser's User Scripts permission; depending on your Chromium version, **Allow User Scripts** must be enabled manually.

The original repositories remain independent. The build process fetches and adapts copies into `filter/`, `rules/`, and `mhtml/`. Original extension sources are not committed to this repository. For repeatable releases, pin upstream commits in the assembly script before publishing.

## Full settings page

Use Open full settings in the popup. The options page is based on the original Site Rule Runner layout, with CSS Rules, JavaScript Rules, Web Filter, and Import & Export tabs. Each tool retains its own editable configuration, with merge-on-import for both tools.

## Chrome Web Store

A dedicated **Build Chrome Web Store ZIP** GitHub Actions workflow assembles the three upstream modules and creates a sanitized store upload ZIP (independent of the CRX signing secret). The optional release-time **chrome-web-store** job can upload new versions of an existing listing through the Google Chrome Web Store API v2 once configured.

For initial submission and automated update setup, read [CHROME-WEB-STORE.md](CHROME-WEB-STORE.md). The extension-specific [privacy policy](PRIVACY.md) provides a public URL for the Store listing. A store listing, screenshots, Google developer account, service account and actual Google review must be completed by the developer.

## Custom store and toolbar icon

To install new branding in both the GitHub and Chrome Web Store builds, create a `branding/` folder in this repository and upload `icon16.png`, `icon32.png`, `icon48.png`, and `icon128.png` to it. The assembly script automatically selects this complete set for the manifest, and the Store ZIP packager includes the folder. Do not upload the entire icon-pack ZIP to the root; upload its individual PNG files to `branding/`. The new artwork is only integrated into the binary *after* those files are committed and a new ZIP is built.

## Website blacklist and whitelist modes (v1.3.1)

The **website list**, formerly Site Exclusions, now has a two-way mode selector in the compact popup and on the full Web Filter settings page, with inline explanations.

- **Blacklist** (default): the filter works on every website **except** the domains in the saved list.
- **Whitelist**: the filter works **only** on the domains in the saved list. When the list is empty, no websites are filtered.

The same list is used in both modes; subdomains are included. The current site's quick enable/disable button updates membership in that list. Switching modes preserves all saved domains, filtered words, replacements and advanced Unicode lookalike matching.

**Correction from v1.3.0:** The previous, unintended feature that inverted the *word* list has been removed. The filter always replaces matched saved words normally. Existing v1.3.0 word-mode settings are ignored, and the website mode defaults to Blacklist until deliberately changed.

### Cleaner popup

The dropdown no longer embeds the standalone filter and Site Rule Runner popups in nested iframes. It now uses a single scrollable middle section, fixed tool tabs and footer, compact forms for adding/editing filter words, per-rule toggles and JavaScript Run actions, plus separate import/export tools. The dedicated full-page settings interface remains available from **Full settings**.

## Settings dashboard and selected-rule exports (v1.4.0)

The full settings page opens on an **Overview** dashboard with direct links to CSS rules, JavaScript rules, Web Filter and backups. Long explanations now appear in small, keyboard-accessible **(i)** help buttons; hover, focus, or click to read them. The Web Filter editor also uses help buttons in place of long static instructions.

Every CSS and JavaScript rule has its own **Export** button to download a JSON file for that rule. Checkboxes let you select several rules; **Select visible** checks rules shown by the current search, **Clear** removes that type's selection, and **Export selected** downloads only the checked rules. The Import & Export page also offers a combined export of any selected CSS **and** JavaScript rules.

Selected-rule files include original IDs, titles, matching websites, CSS selectors or JavaScript code, and enabled states. They are compatible with the existing merge importer: matching rules update, new rules are added, and unrelated rules remain intact. Selective exports never change saved rules.

**Data continuity:** This release does not reset browser storage. The website blacklist/whitelist mode, Unicode matching, full backups, and existing rule editor behavior are preserved.

## Scrollable filter rule list and switches (v1.4.1)

The Web Filter **Words and phrases** table now scrolls within a roughly 430px-tall area; its headings remain visible while scrolling long lists. On narrow layouts where the editor shows rule cards, those cards scroll inside the same area instead of stretching the entire settings page.

All ordinary checkboxes in the combined popup, Site Rule Runner editor, and Web Filter settings now appear as sliding **on/off switches**. Existing Site Rule Runner switches keep their original styling, avoiding duplicate sliders. Rule selection, repeat-letter, separator, enabled-state, and replacement-option controls retain their original behavior and saved values. This is a purely visual layout update: it doesn't reset or change any stored configurations.

## New-filter defaults and compact popup (v1.4.2)

The Web Filter settings page now includes a **Defaults for new filters** panel near its bottom. Choose the match type (Exact, Partial, Whole containing word, or Regular expression) and toggle Repeat letters or Allow separators. Changes save automatically under `swtNewWordDefaults` in local extension storage and are used for **new words only**, whether added through the full editor, the compact dropdown, or the right-click **Add selection** action. Changing these preferences never changes existing saved words, replacements, or the website list.

In the CSS and JavaScript rule lists, the **Select for export** switch now sits immediately to the **right** of each rule's **Export** button. The compact extension popup now has only Web Filter and Site Rules tabs. Import/export remains available in full settings. The current website's long hostname has been removed from the popup header; site-based controls still work internally.

## Regex defaults and preserving word affixes (v1.4.3)

**Regular expression** is now the default match type for **new** Web Filter entries. You can change the default in **Web Filter → Defaults for new filters**. An explicitly saved default match type is retained across upgrades; previous saved words and custom regexes are not rewritten.

In **Regex** mode, when a pattern matches part of a larger word, the unmatched prefix and/or suffix is preserved and wrapped in backticks. For example, a regex word `ass` with replacement `butt` transforms `assing` into `butt\`ing\``, `unass` into `\`un\`butt`, and `unassing` into `\`un\`butt\`ing\``. If **Surround replacements with brackets** is enabled, `assing` becomes `[butt]\`ing\``. Case preservation, the allowlist, and existing replacement choices continue to work.

Regex expressions containing syntax (such as `a.s` or `foo(bar)\\1`) keep their original meaning. Plain-word regex patterns also receive the existing Unicode lookalike matching (so a regex for `cock` catches `cocķ`). Regex without a match leaves the text untouched. Other match types (Exact, Partial, Whole containing word) behave as before.

## New-filter defaults are now visible (v1.4.4)

Open **Full settings → Web Filter**. The **Defaults for new filters** panel appears prominently **above the embedded word list**, immediately after the Web Filter heading. It lets you choose Regex (the initial default), Exact, Partial or Whole containing word and toggle repeated letters or separators. Saving is automatic and synchronized with the embedded word editor, the popup, and the right-click Add selection action. An existing saved default choice remains unchanged. The old panel inserted at the bottom of the embedded filter frame has been removed to avoid double scroll regions and invisible settings.

## Common-prefix / suffix matching and toggle (v1.4.5)

In **Full settings → Web Filter**, the new **Regex prefix / suffix handling** switch controls *all* regex word rules. It starts **On** to preserve earlier behavior and is saved in your existing filter settings as `regexAffixesEnabled`. Turn it **Off** to use normal regular-expression replacements without special affix handling or backticks. Existing saved filter words, the selected default match type, and other settings remain unchanged.

With the switch **On**, the filter only accepts a regex match when the matched text is a whole word or the unmatched characters are **recognized English prefixes/suffixes**. Examples for regex `ass` → `butt`: `assing` → `butt\`ing\``, `unass` → `\`un\`butt`, and `assed` → `butt\`ed\``. Unrelated partial hits such as `class`, `glass`, and `passing` are left alone. Matching is conservative: it uses curated affix lists rather than guessing from arbitrary letters, so unusual or language-specific affixes might not match. The switch affects only **Regex** entries, not Exact/Partial/Whole entries. When disabled, those regex patterns use their usual partial-word behavior.


## Spelling-aware regex prefixes and suffixes (v1.4.6)

When **Full settings → Web Filter → Regex prefix / suffix handling** is enabled, recognized English inflections are now found even when adding a suffix changes the original word's spelling. For example:

| Regex word | Replacement | Text found | Result |
|---|---|---|---|
| make | build | making | build + backticked ing |
| happy | glad | happier | glad + backticked er |
| happy | glad | happiness | glad + backticked ness |
| die | end | dying | end + backticked ing |
| run | dash | running | dash + backticked ing |
| stop | halt | stopped | halt + backticked ed |

It recognizes silent **e** removal, consonant + **y → i**, **ie → y**, and doubling a final consonant in short single-vowel roots. Common prefixes such as un- and re- can combine with these endings, while case-preserving replacements and Unicode lookalikes continue to work.

The matching stays **conservative**: a custom regex using regex syntax (rather than a plain word) is never rewritten, and arbitrary partial-word hits are not treated as spelling changes. This uses common English spelling patterns, not a dictionary, so irregular or uncommon forms may not match.

The existing **Regex prefix / suffix handling** switch still controls all of this: when disabled, regex uses normal matching and does not add backtick affixes. Saved filters, site inclusion/exclusion preferences, default match type and existing replacements remain unchanged.

## Apply the new-word defaults to all saved filters (v1.4.7)

Under **Full settings → Web Filter → Defaults for new filters**, choose the match type, Repeated letters and Separators options. **Apply defaults to all saved filters** copies those three options to every saved Web Filter entry, including disabled entries. A confirmation displays the total saved filters, how many actually differ, and the options being applied. Cancel leaves all entries unchanged.

This bulk action preserves each saved word, replacement, ID, enabled status, case sensitivity, and other extension preferences. It does not alter the saved site blacklist/whitelist, the regex prefix/suffix setting, or the default values themselves. There is no automatic undo: export your filter configuration first if you might need to restore the previous per-word options. The normal background batch mutation saves all changes together and refreshes the filter on open pages via the existing storage change mechanism.
