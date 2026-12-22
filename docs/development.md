# Development Guide: Checking and Changing the Program

> This document is for people who want to check or change this project. If you only want to use the tool, you don't need it; see the [User Guide](user-guide.md).
> For the overall structure, see [How the System Is Built](architecture.md).

## 1. Install and run it first

Downloading the code, installing the tools (uv, Node.js), starting the backend and frontend, and connecting a phone are all described in the [Installation and Running Guide](deployment.md). Follow it first.

Extra things to know when developing:

- Backend address <http://localhost:8000>, frontend address <http://localhost:5173>; the frontend forwards requests starting with `/api` to the backend.
- The backend reloads automatically when you change its code; the frontend page refreshes automatically.
- If you only work on the screens and don't need a phone connection, start the frontend without `--host`: `npm run dev`.

## 2. Checking for problems

After a change, run these checks; everything must pass:

```
uv run ruff check                    # backend code style
uv run pytest                        # backend automated tests
npm --prefix frontend run lint       # frontend code style
npm --prefix frontend run typecheck  # frontend type check
npm --prefix frontend run test       # frontend automated tests
```

Shortcut: `npm run lint` and `npm run test` run the backend and frontend checks one after the other.

**If you change anything related to the dose calculation, all calculation tests must pass.**

## 3. Common changes

More detailed maintainer notes are in `docs/developers/` (Chinese only): [params.json reference](developers/params-guide-CN.md), [scripts](developers/scripts-guide-CN.md), [publishing to the internet with Vercel](developers/release-guide-CN.md).

### Changing a number (ranges, low blood glucose threshold, search counts, initial parameters)

Edit `params.json` in the project root; see section 5 of [How the System Is Built](architecture.md).

- It takes effect after restarting the backend and rebuilding the frontend.
- `input_ranges` (input ranges), `safety` (low blood glucose threshold) and `dose` (rounding note) are safety rules: **check with a doctor before changing them**.

### Changing screen text

All text is in `frontend/src/i18n/en.json` (English) and `zh.json` (Chinese). When adding an entry, **add it to both files** with the same key; a test checks this.
The screen code may not contain text directly; it can only refer to these entries.

### Updating the food data

1. Put the new Excel files in `data/raw/` (this folder is not included in the repository; you need to provide it).
2. If needed, edit the translation tables in `data/translations/`.
3. Run `uv run python scripts/build_food_data.py` and read the report it prints (foods dropped, coverage).
4. Commit the updated files in `data/processed/`.

### Regenerating the phone icons

`uv run python scripts/make_icons.py`

## 4. Building the website

`npm run build` packages the frontend into files that can be put online (in `frontend/dist/`).
Publishing the website to the internet is up to the project's maintainer and is not covered here.

`npm run dev` and `npm run build` first run `frontend/scripts/copy-recognition-assets.mjs` automatically. It copies the files needed for photo recognition (about 1 MB for barcode reading, about 30 MB for text recognition) from the installed components into `frontend/public/barcode/` and `frontend/public/ocr/`. These files are not kept in the code repository; if nutrition-table recognition is switched off in `params.json`, the text recognition files are not copied.

## 5. Common problems

| Symptom | What to do |
|---|---|
| The page says it cannot reach the server | The backend is not running, or not on port 8000. Start it with `npm run dev:api` |
| Port 5173 or 8000 is already in use | A program from last time is still running. End the node or python process in Task Manager and try again |
| A change to `params.json` has no effect | Restart the backend and restart (or rebuild) the frontend |
| After taking a photo: "Text recognition failed", or barcodes are never read | The recognition files were not copied. Run `npm --prefix frontend install`, then restart the frontend |
| A phone cannot open the page on the computer | Check they are on the same Wi-Fi, the frontend was started with `--host`, and the firewall allows it |

## 6. Commit conventions

- One thing per commit, with a message in the form `type(scope): summary`, for example `feat(calculator): add dose formula`.
- Never commit passwords, tokens or other secrets. `.gitignore` already excludes common secret files and local caches.
- Don't edit `uv.lock` by hand; add backend components with `uv add`.
- Food composition tables may be copyrighted: don't commit the original Excel files.
