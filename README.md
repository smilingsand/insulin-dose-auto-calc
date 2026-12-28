# Mealtime Insulin Dose

**English** | [中文](README-CN.md)

> **⚠️ For reference only. This calculation does not replace your doctor's advice.**
> This tool is not a medical device. Every parameter (ICR, ISF, target blood glucose, dose limits) must be confirmed by a doctor. Consult your doctor before setting them.

## What it is

A small web tool that helps you quickly work out a short-acting insulin dose: choose the food, enter its weight and your current blood glucose, and it uses the parameters your doctor gave you to calculate the **short-acting insulin dose** for this meal.

- One website that **works on computers and phones**; on a phone you can "Add to Home Screen" and open it like an app.
- No sign-up, no account, no history; your settings are kept only in your own browser.
- English and Chinese screens; switch at any time.

## Use it online

Open it in any browser: **<https://insulin-dose-auto-calc.vercel.app/>** (computer or phone, nothing to install).
Before using it for the first time, read the [User Guide](docs/user-guide.md) and confirm the parameters on the settings page with your doctor.

## Features

| Feature | Description |
| --- | --- |
| Food search | Two food composition tables are available; choose one and search by food name: Australia's AUSNUT 2023 (about 3,700 foods) and the China food composition table (about 1,350 foods). Search in English or Chinese; small typos are tolerated. |
| Package labels | Enter packaged food straight from its label: carbohydrate per 100 g, or serving size and carbohydrate per serving. |
| Photo recognition of packages | Take one photo of the package: the barcode is looked up in Open Food Facts first; if that gives no carbohydrate, the nutrition table is read. The carbohydrate is filled into **Label** for you to check before using (values from the nutrition table must be ticked as checked). You can also type the barcode number. Photos are not uploaded. |
| Direct carbohydrate input | If you already know the grams of carbohydrate, enter them on the **Carbs** tab (0 – 300 g per entry) without choosing or weighing a food; they can be combined with other foods. |
| Dose calculation | Formula: `dose = round down(carbohydrate ÷ ICR + (current blood glucose − target blood glucose) ÷ ISF)`; a negative result is 0. ICR has two settings, "Strong" and "Weak". |
| Several foods per meal | Up to 10 foods per meal, added or removed at any time; their carbohydrate is added up into "Total carbohydrate", which is used for the dose. Foods without a valid weight or carbohydrate amount are not counted and are flagged in red. **Start over** below the result clears the meal for the next one. |
| Safety | No dose when blood glucose is below 4.0 mmol/L; a result outside your own limits is flagged, never changed; a note when rounding drops a fair amount; warnings for foods with sugar alcohols or without fibre data. |
| Nutrition information | Optionally show energy, protein, fat, carbohydrate, dietary fibre and sodium, for reference only. |
| Help | The "?" at the top right opens the help page: who the tool is for, the disclaimer, the formula and its sources (public education material from The Royal Children's Hospital Melbourne and the UCSF Diabetes Teaching Center), and the food data sources. |

## Not yet available

- Recognising a meal (dishes) from a photo (later in phase 3; the interfaces are already in place).
- Accounts and logins, cloud sync, history, a native phone app.

## Documentation

| Document | For | Contents |
|---|---|---|
| [User Guide](docs/user-guide.md) | Everyone who uses it | First-time setup, calculating a meal, what the messages mean, adding to the home screen |
| [How It Works](docs/how-it-works.md) | Doctors, family, anyone who wants the details | Formula, examples, safety limits, how food data is chosen, what the tool does not consider |
| [How the System Is Built](docs/architecture.md) | Anyone curious about the structure | Overall structure, folders, food data sources, the parameter file, future extensions |
| [Development Guide](docs/development.md) | Anyone who wants to check or change the program | Check commands, common changes, updating food data, commit conventions |
| [Installation and Running Guide](docs/deployment.md) | Anyone who wants to run it on their own computer | Downloading, installing, starting, and connecting a computer browser and a phone |
| [Maintainer notes](docs/developers/) | People maintaining the project | Parameter file, data scripts, publishing to the internet (Chinese only) |

Chinese versions have the same file names with a `-CN` suffix (for example `docs/user-guide-CN.md`).

## Quick start (run it on your own computer)

You don't need this to use the tool; just open the address above.

1. **Download the code**: on the [GitHub project page](https://github.com/smilingsand/insulin-dose-auto-calc), click the green **Code** button and choose **Download ZIP**, then extract it;
   or with Git: `git clone https://github.com/smilingsand/insulin-dose-auto-calc.git`
2. Install [uv](https://docs.astral.sh/uv/) and [Node.js](https://nodejs.org/) (LTS).
3. Open a terminal in the project folder and run:

```
uv sync
npm --prefix frontend install
npm run dev:api     # terminal 1: backend
npm run dev         # terminal 2: frontend, then open http://localhost:5173 in a browser
```

Every step is explained in detail, including how to connect a phone, in the [Installation and Running Guide](docs/deployment.md).

## Tech stack (in brief)

- Frontend: React + TypeScript + Tailwind CSS;
- Backend: Python + FastAPI; hosted on Vercel (free plan).

## Data sources

- AUSNUT 2023: food nutrient data published by Food Standards Australia New Zealand (FSANZ) (<https://www.foodstandards.gov.au/science-data/food-nutrient-databases/ausnut/data-files>).
- China food composition table: food composition data from the Chinese Nutrition Society (<https://nlc.chinanutri.cn/fq>).
- Open Food Facts: the open food database queried for barcodes (<https://world.openfoodfacts.org>), used under the ODbL licence and maintained by volunteers.
- Food names in the second language were translated by AI and a few may be inaccurate; this never affects the carbohydrate values.
- The original spreadsheets are not included in the repository. How the carbohydrate value is chosen is described in section 4 of [How It Works](docs/how-it-works.md).

## License

[MIT](LICENSE). The software is provided "as is", without responsibility for the consequences of its use; rights to the food data belong to their respective sources.
