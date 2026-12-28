# How the System Is Built

> This document is for readers who want to know what is inside the website and how the parts work together. No programming knowledge is needed.
> To run it on your own computer, see the [Installation and Running Guide](deployment.md); to check or change the code, see the [Development Guide](development.md).

## 1. In one sentence

You open the web page in the browser on your phone or computer. The page **shows the screens and collects what you enter**;
the actual **food search and dose calculation** are done by a "calculation service" behind the website, which sends the result back to the page.

```
 Your phone / computer (browser)
 ┌──────────────────────────┐
 │ Web page                 │   ① sends foods, weights, blood glucose, parameters
 │ · Calculate, Settings    │ ───────────────────────────────┐
 │ · your settings are kept │                                 ▼
 │   here (browser storage) │              ┌──────────────────────────┐
 └──────────────────────────┘              │ Calculation service      │
            ▲                               │ · food search            │
            │ ② sends the result back       │ · dose calculation (core)│
            └───────────────────────────────│ · two food tables        │
                                            │   (loaded at start-up)   │
                                            └──────────────────────────┘
```

Key points:

- **The calculation service remembers nothing**: it does not store your settings, foods or blood glucose, and there are no accounts or history. Each calculation, the page sends everything needed in one go.
- **Your settings live only in the browser**, so your phone and computer do not sync.
- **The page and the calculation service share one address**, so to you it is a single website.

## 2. Technical terms (only those used here)

| Term | Plain explanation |
|---|---|
| Frontend | The part you see and tap in the browser (the screens). |
| Backend | The calculation service behind the website, which does the search and the calculation. |
| API | The "window" through which the frontend asks the backend questions and gets answers, such as "search foods" or "calculate dose". |
| Deployment | Putting the finished website on the internet so others can reach it at an address. The online version is hosted on Vercel (a website hosting service); to install it on your own computer, see the [Installation and Running Guide](deployment.md). |
| Tests | Programs that automatically check the program for mistakes. The calculation has a large set of automated tests. |

## 3. Main folders in the project

```
project root
├─ README.md / README-CN.md   project home page (English, Chinese)
├─ params.json                all "adjustable numbers" in one place (see section 5)
├─ frontend/                  frontend: the web pages
├─ backend/                   backend: search and calculation
├─ api/                       entry point when deployed online (very short; points to backend)
├─ data/
│  ├─ processed/              the two prepared food tables (read by the program at run time)
│  └─ translations/           English–Chinese translation tables for food names
├─ scripts/                   small tools to prepare the food data and generate icons
├─ docs/                      these documents
├─ pyproject.toml / uv.lock   list of components the backend uses (generated and managed automatically)
└─ package.json               shortcuts for common commands
```

### Frontend (`frontend/`)

| Location | Purpose |
|---|---|
| `src/pages/` | The three pages: Calculate, Settings and Help |
| `src/components/` | The parts of the pages: food search, label input, direct carbohydrate input, result card, number fields, etc.; `photo/` is the Photo tab |
| `src/state/` | What is currently entered: settings (stored in the browser), the foods in this meal, blood glucose and strong/weak (only in the page, not stored) |
| `src/i18n/` | English and Chinese screen text (`en.json`, `zh.json`); every word on screen is here |
| `src/lib/` | Small helpers: per-serving to per-100 g conversion, exact decimal rounding and addition (total carbohydrate), nutrient scaling, etc.; also the photo recognition order (barcode first, then nutrition table), barcode reading, text recognition and nutrition-table parsing |
| `src/api/` | The code that sends requests to the backend, all in one file |
| `public/` | Icons and the description file needed for "Add to Home Screen"; at start-up or build time, the files for barcode reading and text recognition are also placed here automatically (they are not kept in the code repository) |

### Backend (`backend/app/`)

| File | Purpose |
|---|---|
| `calculator.py` | **The core of the dose calculation.** It only calculates; it reads no files and uses no network, which makes it the easiest part to test and the least likely to go wrong |
| `validation.py` | Checks whether inputs are out of range; the low blood glucose check is here too |
| `search.py` | Food search: first foods whose name contains the search words, then similarly spelled ones |
| `data_loader.py` | Reads the two food tables into memory at start-up |
| `routers/` | The API "windows": search foods, look up a food, calculate, look up a barcode, recognise a food photo (not yet implemented) |
| `barcode.py`, `off_client.py` | Barcode: checks the barcode is valid, looks it up in Open Food Facts and extracts the carbohydrate values (only the barcode number is sent) |
| `models.py`, `errors.py` | The format of requests and answers; standard error codes |
| `params.py` | Reads `params.json` |

The backend only returns **numbers and codes** (for example "warning DOSE_ROUNDED_DOWN"), **never screen text**. All text you see is translated by the frontend, so switching between English and Chinese never produces mixed or missing text.

## 4. Where the food data comes from

```
 Original Excel (two)     ──┐
                            ├─►  preparation script  ──►  prepared data files  ──►  read by the website
 Name translation tables  ──┘    scripts/                 data/processed/
```

1. The original data is two Excel files: Australia's AUSNUT 2023 and the China food composition table.
2. `scripts/build_food_data.py` converts both into one common format: it extracts the "carbohydrate used for calculation" and 6 nutrients, adds the English and Chinese names, drops foods without a carbohydrate value, and prints a report (how many were dropped, coverage of each item).
3. The prepared files go in `data/processed/`. The website reads only these at run time, **never the Excel files**, which makes start-up faster and uses fewer resources.
4. To update the food data: replace the Excel → rerun the script → commit → redeploy.

For how the carbohydrate is chosen, see section 4 of [How It Works](how-it-works.md).

> The original Excel files are large and copyrighted, so they are not included in the code repository; the prepared data files are.

## 5. The parameter file `params.json`

"Numbers" such as the input ranges (weight limit, blood glucose range…), the 4.0 low blood glucose threshold, the 0.5 rounding note, search result counts and the 10-foods-per-meal limit are **all kept in `params.json` in the project root**.
The frontend, the backend and the preparation script all read them from there; the code never keeps a second copy. Change one place and everything follows, so the frontend and backend can never disagree about a range.

The doctor-provided initial parameters (ICR strong 5, weak 7, ISF 2, target blood glucose 7, upper limit 31, etc.) are also here, used only to fill in the settings page on first use and on "Restore initial settings". **The backend never uses default values when calculating**; it always uses the parameters sent with the request.

## 6. Web and phone

- One responsive page: it works at phone width (about 375 px) and computer width; on phones, buttons are large enough and input boxes do not trigger automatic zoom.
- Number inputs bring up the phone's numeric keyboard.
- Icons and a description file are provided, so you can "Add to Home Screen" and open it like an app.
- It does not work offline, because the calculation runs on the backend.

## 7. Quality assurance

- The **calculation engine** has a full set of automated tests: the ten standard formula cases, floating-point traps, boundary values, and a cell-by-cell check of the doctor's 1,012-cell tables; for several foods, adding before rounding and the 10-food limit are tested too.
- Backend search, range checks and error cases, and frontend number conversion, result display and the English/Chinese screens all have automated tests.
- A test also makes sure the English and Chinese text files contain exactly the same entries.
- Photo recognition: barcode validation and Open Food Facts data extraction, the nutrition-table parsing rules (values with "<", without a unit, out of range or contradictory are never filled in), the "barcode first, then nutrition table" order, and the rule that nutrition-table values must be ticked as checked all have automated tests; the tests use no network and do not load the real recognition libraries.

## 8. Future extensions

**Several foods per meal** is done (phase 2): up to 10 foods per meal (the number is in `params.json`). The page sends the foods that have a weight to the calculation service in one go; the service adds their carbohydrate exactly and then calculates the dose, rounding only the final result, once. Foods without a valid weight are not counted and not sent.

**Photo recognition of packaged food** is done (first step of phase 3): one photo is first searched for a barcode in the browser, and the calculation service looks it up in Open Food Facts; if that gives no carbohydrate, the nutrition table is read in the browser. The result only pre-fills **Label**, which you check before using.

The system also has room reserved for the following, which are **not available yet**:

| Future feature | What is reserved | What would be needed |
|---|---|---|
| Recognising a meal from a photo | A step in the photo flow and the backend's recognition API (currently answers "not implemented") | Connect a recognition service and let the user confirm a food from the food table before calculating |
| A third food table | The food table register and the preparation script | Define the column mapping, generate the data, add a display name |

## 9. Things deliberately not done

Accounts and logins, a database, history, cloud sync, a native phone app. These are not planned, to keep the tool simple and light and to handle as little personal data as possible.
