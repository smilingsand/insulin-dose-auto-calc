# How It Works: Calculation and Safety Rules

> **For reference only. This calculation does not replace your doctor's advice.** Every parameter in this tool should be confirmed by a doctor.
> This tool is not a medical device and cannot replace a doctor's judgement.

This document answers three questions: **How is the dose calculated? What limits does the tool apply for safety? Where does the carbohydrate data for foods come from?**
It is for doctors, family members, and anyone who wants to understand exactly what the tool calculates.

## 1. A few terms

| Term | Meaning |
|---|---|
| Carbohydrate (carb) | The main part of food that raises blood glucose, in grams (g). |
| ICR (insulin-to-carbohydrate ratio) | Roughly how many grams of carbohydrate 1 unit (U) of insulin "covers". The smaller the number, the more insulin the same carbohydrate needs. |
| ISF (insulin sensitivity factor) | Roughly how much 1 unit of insulin lowers blood glucose (mmol/L). |
| Target blood glucose | The blood glucose your doctor wants you to reach before a meal. |
| Strong / Weak | The tool has two ICR settings, both given by your doctor. "Strong" is the smaller number (more insulin for the same carbohydrate); "Weak" is the larger one. You pick one for each calculation. |
| U | Unit of insulin. |

## 2. The formula

There are two steps.

**Step 1: the carbohydrate in the meal**

```
Carbohydrate (g) = food weight (g) × carbohydrate per 100 g (g) ÷ 100
```

When a meal has several foods, each food's carbohydrate is calculated this way and then **all are added up** to give the meal's total carbohydrate, which is what step 2 uses. A food with no weight yet, or a weight outside the allowed range, is not counted in the total and not used in the calculation; the page marks it in red.

If you already know the grams of carbohydrate, you can enter them directly on the **Carbs** tab and skip this conversion. The number is added to the total carbohydrate as it is, without any adjustment, and can be combined with other foods.

**Step 2: the insulin dose**

```
Dose = round down( carbohydrate ÷ ICR + (current blood glucose − target blood glucose) ÷ ISF )
```

In other words:

- **Meal part** = carbohydrate ÷ ICR: the insulin needed for the carbohydrate eaten.
- **Correction part** = (current blood glucose − target) ÷ ISF: a little more if blood glucose is high, a little less if it is low.
- The two parts are **added first, then rounded down** to a whole number. The same applies with several foods: only the final total is rounded, once; foods are not rounded one by one.
- If the sum is negative, the dose is 0.

The formula and rounding are fixed. The tool never "improves" them, adds factors, or changes the rounding.

This "meal part + correction part" method is a standard one, described in public education material such as The Royal Children's Hospital Melbourne clinical guideline *Diabetes Mellitus: new presentation* and the UCSF Diabetes Teaching Center page *Calculating Insulin Dose*. The tool is not affiliated with these organisations. Unlike the RCH guideline, it rounds down to a whole unit, following the doctor's chart (the RCH guideline rounds to 0.5 unit), and its settings come from the doctor rather than rules of thumb. The **Help** page in the app has the same explanation and links.

### Why round down

Rounding down means dropping the fractional part: 9.95 becomes 9, not 10. This matches the doctor's conversion tables exactly.
We checked the tool against the doctor's two tables (strong and weak, 506 cells each, 1012 in total) cell by cell, and every result is identical.

### Examples

These use the doctor-provided initial parameters: **ICR (strong) = 5, ICR (weak) = 7, ISF = 2, target blood glucose = 7**.

**Example 1: a typical meal**
60 g carbohydrate, blood glucose 9.0, "Strong".

- Meal part: 60 ÷ 5 = 12
- Correction part: (9.0 − 7) ÷ 2 = 1
- Total 13 → dose **13 U**

**Example 2: the fraction is dropped**
45 g carbohydrate, blood glucose 8.9, "Strong".

- Meal part: 45 ÷ 5 = 9
- Correction part: (8.9 − 7) ÷ 2 = 0.95
- Total 9.95 → rounded down, dose **9 U** (not 10 U)

When the fractional part is 0.5 or more, a note appears next to the result: "Before rounding the dose was 9.9 U. It has been rounded down to 9 U as the rule requires."
It only tells you that a fair amount was dropped; **it does not change the dose**. Use your own judgement, or follow your doctor's instructions.

**Example 3: a negative result**
5 g carbohydrate, blood glucose 4.0, "Strong".

- Meal part: 5 ÷ 5 = 1
- Correction part: (4.0 − 7) ÷ 2 = −1.5
- Total −0.5 → dose **0 U**, with an explanation.

**Example 4: a meal with two foods**
150 g of cooked white rice (34.7 g carbohydrate per 100 g) plus 20 g of a labelled food (50 g carbohydrate per 100 g), blood glucose 9.0, "Strong".

- Carbohydrate: 150 × 34.7 ÷ 100 = 52.05, 20 × 50 ÷ 100 = 10, total 62.05 g
- Meal part: 62.05 ÷ 5 = 12.41
- Correction part: (9.0 − 7) ÷ 2 = 1
- Total 13.41 → rounded down, dose **13 U**

If the second food has no weight yet, it is not counted: the total carbohydrate is 52.05 g and the dose is 52.05 ÷ 5 + 1 = 11.41 → **11 U**. A red note says that 1 food without a valid weight or carbohydrate amount is not counted.

## 3. Safety rules

### 3.1 Blood glucose below 4.0: no dose

When current blood glucose is **below 4.0 mmol/L**, the tool **does not calculate a dose**. It only shows a red message: treat the low blood glucose first and do not use this tool.
At exactly 4.0 the calculation runs normally.

Basis: the doctor's conversion tables cover blood glucose from 4 to 25 only, and state that below 4 the low blood glucose must be treated first.

### 3.2 Above the upper or below the lower limit: a warning, not a changed dose

On the settings page you can enter a dose upper limit and lower limit (optional). If the calculated dose is outside them, the tool shows a prominent "Please consult your doctor",
**but the dose is shown as calculated; it is never quietly reduced or increased**. Whether and how much to inject is for you and your doctor to decide.

### 3.3 Input range checks

If a number is outside the ranges below, the tool refuses to calculate and says which input is wrong. This catches slips such as an extra 0.

| Input | Allowed range |
|---|---|
| Food weight | 1 – 3000 g |
| Carbohydrate per 100 g (when entering a label) | 0 – 100 g |
| Carbohydrate entered directly (each entry) | 0 – 110 g, the range of the doctor's tables; this limits each entry, not the meal total |
| Current blood glucose | 1.0 – 33.3 mmol/L (below 4.0, see above) |
| ICR (strong, weak) | above 0, up to 100 g/U |
| ISF | above 0, up to 20 mmol/L/U |
| Target blood glucose | 3.0 – 15.0 mmol/L |
| Dose upper and lower limit | 0 – 100 U; the lower limit cannot be above the upper limit |
| Foods per meal | up to 10 |

### 3.4 Parameters must be complete

If any of ICR (strong), ICR (weak), ISF or target blood glucose is missing (or out of range), no calculation is possible and the page directs you to the settings page.
There is no hidden "default parameter" filled in behind your back: every calculation uses the values you can see on the settings page.

### 3.5 The disclaimer is always shown

Every result ends with "For reference only. This calculation does not replace your doctor's advice."

### 3.6 Old results do not stay on screen

As soon as you change any input (food, weight, blood glucose, strong/weak) or a setting, the previous result disappears and you must tap **Calculate** again.
So the dose on screen never disagrees with the current inputs.

### 3.7 Several foods: incomplete foods are not counted

With several foods, only foods whose **weight is entered and within the allowed range** are counted in the total carbohydrate and the calculation. An incomplete food is marked in red as "not counted", with a red note under the total.
So check before calculating: is there red text under the total? **If you forget a food's weight, it is not in the dose, and the dose will be too low.**

### 3.8 Exact numbers

Computers handle decimals with tiny errors that can turn 6.0 into 5.999999, which rounds down to one unit too few.
This tool calculates in exact decimal arithmetic to avoid such errors, and has automated tests specifically for this.

## 4. Carbohydrate data for foods

The "carbohydrate per 100 g" of a food comes from two published food composition tables; you choose which one on the settings page:

| Food table | Notes |
|---|---|
| AUSNUT 2023 (Australia) | Australia's official food nutrient database, about 3,700 foods. Originally in English; Chinese names translated by AI. |
| China food composition table | The Chinese Nutrition Society's food composition table, about 1,350 foods. Originally in Chinese; English names translated by AI. |

> Food names were translated by AI in bulk, and a few may be inaccurate. Names only affect how you find a food; **they never affect the carbohydrate value**.

### 4.1 Which "carbohydrate"

The tool always uses **available carbohydrate**: the part the body absorbs and that raises blood glucose.

- **AUSNUT 2023**: available carbohydrate *without* sugar alcohols.
- **China food composition table**: "carbohydrate − dietary fibre" if the table has fibre data for the food; otherwise "carbohydrate" as it is.
  - **Why subtract fibre**: this table's "carbohydrate" is total carbohydrate, which includes dietary fibre. Fibre is largely not absorbed and does not noticeably raise blood glucose, so it is subtracted to leave the available carbohydrate. AUSNUT already gives available carbohydrate, so nothing is subtracted there.
  - **⚠️ Most foods have no fibre data**: only about one fifth of the foods in the China table (about 240) have fibre data. For the rest, the value used is total carbohydrate, which **may be higher than the carbohydrate that actually raises blood glucose, so the dose may be too high, with a risk of low blood glucose**. Keep this in mind for China table foods and discuss with your doctor; for packaged foods, the **Label** input is more accurate.
  - The app warns you: when you choose such a food, the food card shows an amber message ("This food has no dietary fibre data, so fibre was not subtracted from its carbohydrate. The carbohydrate may be overestimated and the dose too high. Consult your doctor."), and the same message appears with the result. It is only a warning; **it does not change the carbohydrate value or the dose**.
- Values written as "Tr" (trace) are treated as 0. Foods with missing or unreadable values are not included.

### 4.2 Values are per edible portion

In both tables, nutrient values are per 100 g of the **edible part**, not per 100 g of the food as bought.

For example, "dried apricot" in the China table has an edible portion of 25%: dried apricots are bought with stones, and only 25% is flesh. The table's 83.2 g carbohydrate means 83.2 g **per 100 g of flesh** (water, protein, fat, ash and carbohydrate add up to about 100 g), not 25 g.

For you this means: **weigh only the part you will eat** (without stones, bones, peel, shells, etc.), enter that weight, and the table values apply directly. The tool does not multiply by the edible-portion percentage, so entering the whole weight with stones overestimates the carbohydrate.

If you weighed the whole item, convert it first: **edible weight = whole weight × edible-portion percentage**, and enter that. For example, dried apricots weighing 100 g whole with a 25% edible portion: enter 25 g.

### 4.3 Be careful with sugar alcohols

Sugar alcohols (common in "sugar-free" foods) are only partly absorbed and raise blood glucose less. To avoid overestimating carbohydrate and making the dose too high, the tool leaves them out.
But some "sugar-free" foods contain a lot of sugar alcohol, so this may **underestimate** their carbohydrate. For these foods (about 70), an amber message appears when the food is chosen and with the result:
"This food contains sugar alcohols, so its carbohydrate may be underestimated." It is only a warning and does not change the carbohydrate value or the dose. Discuss such foods with your doctor.

### 4.4 Nutrition information is for display only

On the settings page you can choose which nutrients to display (energy, protein, fat, carbohydrate, dietary fibre, sodium). They are for reference only and **never used in the dose calculation**.
Missing values show "No data"; they are never treated as 0.

### 4.5 Data from photos (barcode and nutrition table)

When the photo contains a barcode, the tool looks it up in Open Food Facts, an open food database maintained by volunteers and licensed under the ODbL. The carbohydrate found **is treated as a package label value**, exactly as if you had typed it into **Label** yourself; the tool does not convert it. It only fills the numbers in for you.

- The data may have been entered wrongly or be out of date, so **always check it against the package** before tapping **Use this food**.
- Labels differ between countries: Australian and European labels usually exclude dietary fibre from carbohydrate; the US "Total Carbohydrate" includes fibre, so a dose based on it may be too high.
- If the barcode gives no carbohydrate, the tool reads the nutrition table in the photo. Text recognition can misread, most often by dropping a decimal point (reading 2.5 g as 25 g), so numbers from the nutrition table can only be used after you tick that you have checked them. Values with "<" (less than), without a unit, out of range, or contradicting each other are never filled in; the tool would rather leave it to you.
  - "Contradicting" includes: per serving and per 100 g that don't agree (if a 20 g serving has 12.1 g, per 100 g should be about 60.5 g); and a serving of 25 g stated as "less than 1.0 g", which means per 100 g must be below 4 g, so reading 25 g is a misread.
- Liquid labels (per 100 mL, a 250 mL serving) are converted at 1 mL ≈ 1 g: 1 mL of water weighs exactly 1 g, and milk and similar drinks are only slightly heavier (about 1.03 g), which makes little difference for the amount in one meal. A note says the conversion was made.
  - If the per-100 g value was read without its unit but the per-serving value is clear, the tool uses the serving size and carbohydrate per serving instead, and tells you.
- The tool never estimates weight from a photo; you still weigh the food and enter the weight.

## 5. What this tool does not take into account

The following affect how much insulin you really need, but the tool does **not** consider them; you and your doctor have to judge them:

- Changes in your body such as exercise, emotions, illness or menstruation;
- Insulin from an earlier injection that is still acting;
- The delayed effect of fat and protein on blood glucose, and how quickly a food raises blood glucose;
- Differences between what you weighed and what you actually ate, and between the table values and your actual portion;
- China table foods without fibre data, whose carbohydrate may be too high (see 4.1).

## 6. Data and privacy

- Your settings (ICR, ISF, etc.) are stored only **in this device's browser**. They are not uploaded, and there are no accounts or logins.
- When you calculate, the page sends the foods, weights, blood glucose and parameters to the server to get the result. The server **stores nothing** and keeps no history.
- When you use **Photo**, the photo is processed on your device (both the barcode and the nutrition table) and is not uploaded; the server receives only the **barcode number**, which it uses to look up the product in Open Food Facts.
- Because of this, settings on your phone and computer **do not sync**; set up each device once.
