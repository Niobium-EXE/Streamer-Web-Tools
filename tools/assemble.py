#!/usr/bin/env python3
"""Vendor the three upstream extensions into one unpacked extension tree.
Run from the repo root: python tools/assemble.py
The source copies are refreshed from upstream's main branches at build time.
"""
from pathlib import Path
import io, json, re, shutil, urllib.request, zipfile

ROOT=Path(__file__).resolve().parents[1]
SOURCES={
  "filter":"Live-Profanity-Filter-Chromium-Extension",
  "rules":"Site-Rule-Runner",
  "mhtml":"One-Click-MHTML",
}
def replace_once(content, old, new, name):
    if content.count(old)!=1:
        raise RuntimeError(f"{name}: expected one occurrence, found {content.count(old)}: {old[:60]}")
    return content.replace(old,new)
def download_source(folder, repo):
    url=f"https://github.com/Niobium-EXE/{repo}/archive/refs/heads/main.zip"
    req=urllib.request.Request(url,headers={"User-Agent":"Streamer-Web-Tools-Builder"})
    with urllib.request.urlopen(req,timeout=60) as res:
        data=res.read()
    with zipfile.ZipFile(io.BytesIO(data)) as zip_file:
        for entry in zip_file.infolist():
            path=Path(*Path(entry.filename).parts[1:])
            if not path.parts or entry.is_dir() or ".." in path.parts:
                continue
            if path.suffix.lower() not in {".js",".html",".css",".png",".json",".svg",".woff",".woff2"}:
                continue
            dest=ROOT/folder/path
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(zip_file.read(entry))
def patch(folder,path,func):
    target=ROOT/folder/path
    original=target.read_text(encoding="utf-8")
    patched=func(original)
    target.write_text(patched,encoding="utf-8")

def filter_background(s):
    s=replace_once(s,"importScripts('core.js');","importScripts('filter/core.js', 'filter_mode.js', 'filter-new-defaults.js');","filter/background.js")
    s=replace_once(s,"'enabled', 'defaultReplacement', 'surroundBrackets', 'preserveCase', 'allowlist', 'disabledSites'","'enabled', 'defaultReplacement', 'surroundBrackets', 'preserveCase', 'allowlist', 'disabledSites', 'siteListMode', 'regexAffixesEnabled'","filter/background.js")
    # Adding a word from the right-click menu honors the same saved new-word
    # defaults as the options page and compact dropdown.
    s=replace_once(s,"  const current = await readSettings();\n  await mutateSettings({\n    kind: 'addWord',", "  const current = await readSettings();\n  const defaults = await SWTWordDefaults.load();\n  await mutateSettings({\n    kind: 'addWord',", "filter/background.js context menu")
    s=replace_once(s,"      replacement: current.defaultReplacement,\n      match: 'exact'", "      replacement: current.defaultReplacement,\n      match: defaults.match,\n      repeated: defaults.repeated,\n      separators: defaults.separators", "filter/background.js context menu")
    start=s.index("  chrome.contextMenus.removeAll(() => {")
    end=s.index("\n});",start)
    # Keep the onInstalled initialization, but centralize context menus.
    s=s[:start]+s[end:]
    return s

def mhtml_background(s):
    s=replace_once(s,"const OFFSCREEN_DOCUMENT = 'offscreen.html';","const OFFSCREEN_DOCUMENT = 'mhtml/offscreen.html';","mhtml/background.js")
    start="chrome.action.onClicked.addListener(async (tab) => {"
    s=replace_once(s,start,"async function saveMhtml(tab) {","mhtml/background.js")
    anchor="\n});\n\nchrome.runtime.onMessage.addListener((message) => {"
    s=replace_once(s,anchor,"\n}\n\nchrome.runtime.onMessage.addListener((message) => {","mhtml/background.js")
    # Prevent MHTML status titles from changing the shared popup title.
    s=s.replace("await chrome.action.setTitle({ tabId, title: 'Saving page as MHTML…' });","")
    s=s.replace("await chrome.action.setTitle({ tabId, title: 'Could not save this page as MHTML' });","")
    s=s.replace("await chrome.action.setTitle({ tabId, title: 'Save this page as MHTML' });","")
    return s

def rules_background(s):
    s=replace_once(s,'importScripts("shared.js");','importScripts("rules/shared.js");',"rules/background.js")
    # This extension has its own toolbar icon and title, but the combined toolbar belongs to Streamer Web Tools.
    s=re.sub(r"    await chrome.action.setIcon\(\{ tabId, path: active \? ACTIVE_ICONS : INACTIVE_ICONS \}\);\s*await chrome.action.setTitle\(\{\s*tabId,\s*title: active \? \"Site Rule Runner — rules active on this site\" : \"Site Rule Runner — no active rules on this site\"\s*\}\);","",s,count=1)
    return s

def pop_filter(s):
    return replace_once(s,"files: ['core.js', 'content.js']","files: ['filter/core.js', 'unicode_filter.js', 'filter/content.js']","filter/popup.js") if False else s.replace("files: ['core.js', 'content.js']","files: ['filter/core.js', 'filter/content.js']").replace("chrome.runtime.openOptionsPage()","chrome.runtime.openOptionsPage()")
def pop_rules(s):
    return s.replace("chrome.runtime.openOptionsPage()","chrome.runtime.openOptionsPage()")
def filter_sidebar(s):
    return s.replace("chrome.runtime.getURL('options.html?source=opera-sidebar')","chrome.runtime.getURL('options.html?source=opera-sidebar')")

def main():
    for folder, repo in SOURCES.items():
        print(f"Downloading {repo}")
        target=ROOT/folder
        if target.exists():shutil.rmtree(target)
        download_source(folder,repo)
    # Keep the upstream regex engine and its allowlist behavior, but use a
    # dedicated replacement branch for regex matches with word affixes.
    patch("filter","core.js",lambda s:replace_once(s,
        "      output = output.replace(rule.regex, (match) => chooseReplacement(rule, settings, match));",
        "      if (rule.match === 'regex' && settings.regexAffixesEnabled !== false && globalThis.SWTRegexAffixV2) {\n"
        "        output = globalThis.SWTRegexAffixV2.replace(output, rule, settings, chooseReplacement);\n"
        "      } else {\n"
        "        output = output.replace(rule.regex, (match) => chooseReplacement(rule, settings, match));\n"
        "      }",
        "filter/core.js regex-affix replacement"))
    patch("filter","background.js",filter_background)
    patch("filter","popup.js",pop_filter)
    patch("filter","popup.js",lambda s:s.replace("files: ['filter/core.js', 'filter/content.js']","files: ['filter/core.js', 'unicode_filter.js', 'filter-regex-affixes.js', 'filter_mode.js', 'filter/content.js']"))
    patch("filter","sidebar.js",filter_sidebar)
    patch("filter","options.js",lambda s:s.replace("await mutate({ kind: 'replaceSettings', settings: imported });","await SWTBackup.mergeFilter(imported); await getSettings();"))
    # After adding a new filter, reset the creation controls to the user's
    # saved defaults instead of hard-coding exact / false / false.
    patch("filter","options.js",lambda s:replace_once(s,"    els.newMatch.value = 'exact';\n    els.newRepeated.checked = false;\n    els.newSeparators.checked = false;", "    const defaults = await SWTWordDefaults.load();\n    SWTWordDefaults.useInForm(document, defaults);", "filter/options.js addWord"))
    # Mark upgraded content contexts so popup recovery injects the latest filtering adapters.
    patch("filter","content.js",lambda s:replace_once(s,"revision: settings.revision,","revision: settings.revision, swtModeVersion: 3,","filter/content.js"))
    patch("filter","popup.html",lambda s:replace_once(s,'<script src="core.js"></script>','<script src="core.js"></script><script src="../unicode_filter.js"></script><script src="../filter-regex-affixes.js"></script>',"filter/popup.html"))
    patch("filter","popup.html",lambda s:s.replace('<link rel="stylesheet" href="popup.css">','<link rel="stylesheet" href="popup.css"><link rel="stylesheet" href="../toggle-switches.css">'))
    patch("filter","options.html",lambda s:s.replace('<link rel="stylesheet" href="options.css">','<link rel="stylesheet" href="options.css"><link rel="stylesheet" href="../filter-embedded.css"><link rel="stylesheet" href="../toggle-switches.css">').replace('<script src="options.js"></script>','<script src="../rules/shared.js"></script><script src="../shared/backup.js"></script><script src="options.js"></script>'))
    patch("filter","options.html",lambda s:replace_once(s,'<script src="core.js"></script>','<script src="core.js"></script><script src="../unicode_filter.js"></script><script src="../filter-regex-affixes.js"></script><script src="../filter_mode.js"></script><script src="../filter-new-defaults.js"></script>',"filter/options.html"))
    patch("filter","options.html",lambda s:replace_once(s,'<script src="options.js"></script>','<script src="options.js"></script><script src="../filter_mode_ui.js"></script><script src="../filter-help.js"></script>',"filter/options.html"))
    patch("rules","background.js",rules_background)
    patch("rules","popup.js",pop_rules)
    patch("mhtml","background.js",mhtml_background)
    # Optionally allow disabling all site rules without destructively modifying individual rule toggles.
    # The normal CSS and JS editors remain unchanged.
    # Optional publisher-provided icon set. These files are not fetched from
    # upstream, so the Store and toolbar branding can be kept consistent.
    sizes=(16,32,48,128)
    if all((ROOT/"branding"/f"icon{size}.png").is_file() for size in sizes):
        manifest_path=ROOT/"manifest.json"
        manifest=json.loads(manifest_path.read_text("utf-8"))
        icons={str(size):f"branding/icon{size}.png" for size in sizes}
        manifest["icons"]=icons
        manifest["action"]["default_icon"]=icons
        if "sidebar_action" in manifest:
            manifest["sidebar_action"]["default_icon"]=icons["32"]
        manifest_path.write_text(json.dumps(manifest,indent=2)+"\n",encoding="utf-8")
        print("Publisher branding icons enabled.")
    print("Combined extension assembled at",ROOT)
if __name__=="__main__":main()
