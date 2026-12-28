# User Guide

> **For reference only. This calculation does not replace your doctor's advice.** Consult your doctor before setting any parameter, and have your doctor confirm them.

Mealtime Insulin Dose is a small web tool that helps you work out a short-acting (mealtime) insulin dose quickly: you choose the food, enter its weight and your current blood glucose, and it uses the parameters your doctor gave you to calculate how many units (U) of short-acting insulin this meal needs.
It works on both computers and phones. There is nothing to install and no account to create.

For the formula and the safety rules, see [How It Works](how-it-works.md).

## 1. Before you start

**Address: <https://insulin-dose-auto-calc.vercel.app/>**. Open it in the browser on your phone or computer. There is nothing to download. Bookmark it, or add it to your phone's home screen (section 5).

- A computer or phone with internet access and a common browser (Chrome, Edge, Safari, etc.). **The calculation needs an internet connection.**
- The numbers your doctor gave you: ICR (strong), ICR (weak), ISF and target blood glucose, and optionally a dose upper and lower limit.
- A kitchen scale (weigh only the part of the food you will eat).
- Your current blood glucose reading, in mmol/L.

## 2. First time: settings

Tap the gear icon at the top right (**Settings**) to open the settings page; the back arrow at the top left returns to the calculation page. Settings are **saved automatically**; there is no Save button.

The question-mark icon to the right of the gear (**Help**) opens the help page: who the tool is for, the disclaimer, the formula and where it comes from, and the food data sources.

| Setting | What to enter |
|---|---|
| Language | English or 中文. It switches immediately. The first time, it follows your browser's language. |
| Food table | Which food data to use: "AUSNUT 2023 (Australia)" or "China food composition table (Chinese Nutrition Society)". Switching the food table clears all foods in the current meal. |
| ICR (strong), ICR (weak) | The two carbohydrate ratios from your doctor, in g/U. |
| ISF | Insulin sensitivity factor from your doctor, in mmol/L/U. |
| Target blood glucose | The blood glucose your doctor wants you to reach, in mmol/L. |
| Dose lower limit / Dose upper limit (optional) | Fill these in if you want a reminder range. If a calculated dose falls outside it, you are told to consult your doctor; **the dose itself is never changed**. Leave them empty if you don't need them. |
| Nutrition shown for the selected food | Tick the items you want to see (energy, protein, etc.). For reference only; never used in the calculation. |
| Show how the dose was calculated (step-by-step) | Under "Result". When ticked, the calculation steps are shown below the result. Off by default. |

> **About the initial values**: the first time you open the app, the settings page is already filled in with initial values provided by a doctor (ICR strong 5, weak 7, ISF 2, target blood glucose 7, dose lower limit 0, upper limit 31).
> Check with your own doctor that these suit you before using the tool. If a required item is cleared or out of range, the page tells you, and **you cannot calculate** until it is fixed.
> To go back to the initial values, tap **Restore initial settings** at the bottom of the page (you are asked to confirm).

**Note: settings are stored only in this browser on this device.** Your phone and computer do not sync. After changing phones or browsers, or clearing browser data, you need to set them up again.

## 3. Calculating a meal

Go back to the **Calculate** page and work from top to bottom.

### Step 1: choose the food

There are four tabs at the top: **Search**, **Label**, **Photo**, **Carbs**. If you already know how many grams of carbohydrate you will eat, **Carbs** is the quickest.

**Option 1: Search (recommended)**

1. Tap **Search** and type in **Food name**, in English or Chinese, for example "rice" or "米饭".
2. Matching foods are listed, each with its carbohydrate per 100 g. Tap the one you want.
3. If you made a typo, foods marked **similar** may appear. These are the system's guesses, so check the name before choosing.
4. If you see "Many foods match. Type more to narrow the list.", type a few more letters.
5. If you picked the wrong food, tap **Remove** on the food card and choose again.

**Option 2: Label (packaged food with a nutrition label)**

Tap **Label** and choose how the package states it:

- **Per 100 g**: the label says "carbohydrate X g per 100 g". Enter X.
- **Per serving**: the label says "serving size A g, carbohydrate B g". Enter **Serving size** A and **Carbohydrate per serving** B; the tool converts it. Later you enter **how many servings** you eat.

The food name is optional. When done, tap **Use this food**.

**Option 3: Photo (packaged food)**

1. Tap **Photo**, then **Take or choose a photo**. You don't have to say what you are photographing: the package's **barcode** and **nutrition table** can be in the same photo.
2. The tool first looks for the barcode (the striped one, usually 13 digits, not a square QR code) and looks up its carbohydrate in Open Food Facts, an open food database maintained by volunteers.
3. If there is no barcode, or the database has no carbohydrate value, the tool reads the nutrition table in the photo instead.
4. When something is recognised, the app switches to **Label** with the carbohydrate and name **filled in**, and says where it came from ("Filled in from the barcode (Open Food Facts)" or "Filled in from the nutrition table photo"). Only the way of stating it that was actually recognised is offered (**Per 100 g** and/or **Per serving**); if both were recognised you can switch between them to compare.
5. **Check the numbers against the nutrition table on the package** and correct them if needed. If they came from the nutrition table photo, you must first tick "I have checked the carbohydrate value against the package" before **Use this food** works. You still weigh the food and enter the weight yourself.
6. If nothing could be recognised, the page explains what happened with the barcode and with the nutrition table. Take the photo again, **type the barcode number** below and tap **Look up**, or tap **Fill in the label by hand**.

- The photo is processed on your phone and is not uploaded; only the barcode number is sent to the server. The first time a nutrition table is read, about 20 MB of recognition files are downloaded; after that they are kept on the phone.
- Text recognition can misread, **most often by dropping a decimal point** (for example reading 2.5 g as 25 g), so always check numbers that came from the nutrition table. If the per-serving and per-100 g values on the same line don't agree, the tool assumes it misread them and **fills nothing in**, explaining why; if the per-100 g value could not be read clearly, the per-serving values are used instead and you are told so.
- Labels for liquids such as milk or drinks give values "per 100 mL" and servings like "250 mL". The tool takes **1 mL as about 1 g** ("per 100 mL" as "per 100 g") and tells you so. Enter the amount in millilitres as the weight too, e.g. 200 g for 200 mL.
- Open Food Facts data is entered by volunteers and may be wrong or out of date.
- Photographing a meal itself (recognising dishes) is not available yet.

**Option 4: Carbs (when you already know the grams of carbohydrate)**

1. Tap **Carbs** and enter the grams you will eat in **Carbohydrate amount**, from 0 to 300 g. **This is the grams of carbohydrate, not the weight of the food**: a 150 g bowl of cooked rice contains about 52 g of carbohydrate, so enter 52, not 150. The tool cannot detect this mistake and the dose would be far too large, so always check.
2. Tap **Use this amount**. No weight is needed; the cursor moves straight to **Current blood glucose**.
3. Above 300 g you see "Value out of range." and the amount cannot be used. Check whether you typed an extra digit.
4. You can change the number in the card afterwards, or tap **+ Add food** and add more with any of the four options. Don't include a food in this number and also add it separately, or its carbohydrate is counted twice.

Once a food is chosen, a blue food card appears. If you ticked nutrition items in settings, the card also shows the values per 100 g and for the weight you entered; items without data show "No data".

**A meal with several foods**

1. After the first food has a weight, a row appears below the card: **Total carbohydrate** on the left and **+ Add food** on the right. Tap it; the four tabs appear above "Total carbohydrate", and you add another food with any of them. Up to 10 foods per meal; the same food can be added twice, each with its own weight.
2. The new food opens with the cursor in its weight box; earlier foods collapse into one line showing "weight · carbohydrate". Tap a line to open and edit it. "Total carbohydrate" and "+ Add food" always stay below all the foods.
3. **The dose is calculated from "Total carbohydrate".** A food with no weight, or a weight out of range, is **not counted** in the total and not used in the calculation: it is marked in red ("Weight not entered · not counted"), and a red note under the total says how many foods are not counted. To count it, open it and enter the weight; if you don't want it, tap its **Remove**.
4. To replace all foods before calculating, tap **Clear meal** and confirm (blood glucose is kept). To begin again after calculating, use **Start over** below the result. Switching the food table in settings also clears all foods in the meal.

### Step 2: enter the weight (or servings)

- Foods chosen with Search: enter the grams you will eat in **Weight (edible part only)**. **Weigh only the part you can eat** (without stones, bones, peel, shells, etc.). The food table values are per edible part, so entering the whole weight with stones or shells overestimates the carbohydrate and the dose. **If you weighed the whole item, multiply the whole weight by the edible-portion percentage and enter that.** For example, dried apricots weigh 100 g whole and the table's edible portion is 25%: enter 25 g. See section 4.2 of [How It Works](how-it-works.md).
- Label foods entered **Per serving**: enter the number of **Servings**; the total weight is shown below.
- Carbohydrate entered with **Carbs**: there is no weight, so skip this step.
- **Carbohydrate** on the right shows how much carbohydrate this amount contains. Compare it with the package or your experience to spot anything obviously wrong.

### Step 3: blood glucose and ICR

- **Current blood glucose**: the value you just measured; one decimal place is allowed.
- **ICR**: choose **Strong** or **Weak**; each option shows its value (for example "Strong 5"). Which one to use is your doctor's decision.

**If your blood glucose is below 4.0 mmol/L**, a red message tells you to treat the low blood glucose first. **No dose is given** and **Calculate** cannot be tapped.

### Step 4: tap Calculate

The page scrolls to **Result**:

- The **large number** is the dose, in U.
- **Small text next to the dose**: if the fractional part before rounding was 0.5 or more, it says "Before rounding the dose was X U. It has been rounded down to Y U as the rule requires." A fair amount was dropped, so take note, or follow your doctor's instructions.
- **How it was calculated** (only if ticked in settings): each step of the calculation, so you can check it. With several foods, each food's carbohydrate has its own line, followed by "Total carbohydrate".
- **Warnings**: explained in section 4 below.
- The **last line** is always: "For reference only. This calculation does not replace your doctor's advice."

As soon as you change any input, the old result disappears and you must tap **Calculate** again. This is deliberate, so that you never inject based on an outdated result.

**Next meal: tap Start over**

There is a **Start over** button below the result. One tap clears the foods, blood glucose and result, sets ICR back to **Strong** and returns to the top of the page; your settings are not changed. It does not ask again and the tool keeps no history, so **note the dose before you clear it**.

## 4. What the messages mean

| Message | Meaning | What to do |
|---|---|---|
| Blood glucose is below 4.0 mmol/L. Treat low blood glucose first. Do not use this tool to calculate a dose. (red) | Blood glucose is too low for the formula. | Treat the low first, as your doctor taught you. |
| Before rounding the dose was X U. It has been rounded down to Y U as the rule requires. | Rounding dropped a fair amount. | Just be aware; ask your doctor if unsure. |
| The total before rounding is negative (X U), so the dose is set to 0 U. | Blood glucose is below target and there is little carbohydrate, so the result is negative. | Now you know why it is 0; ask your doctor whether anything else is needed. |
| The dose (X U) is above your upper limit (or below your lower limit). Please consult your doctor. The dose has not been changed. | The result is outside the range you set yourself. | Consult your doctor first; don't inject based on this number alone. |
| This food has no dietary fibre data, so fibre was not subtracted from its carbohydrate. … (amber; shown on the food card and the result) | This food's carbohydrate (most foods in the China table) has not had fibre subtracted. | Discuss with your doctor; if the food has a label, use **Label** instead. See section 4.1 of [How It Works](how-it-works.md). |
| This food contains sugar alcohols, so its carbohydrate may be underestimated. | Such foods (often "sugar-free") may contain more carbohydrate than shown. | Discuss with your doctor how to handle it. |
| Either of the two above followed by "(Foods: …)" | With several foods, the brackets list which foods are affected. | As above. |
| N food(s) without a valid weight or carbohydrate amount are not counted in the total carbohydrate or the dose. (red) | A food has no weight (or directly entered carbohydrate) yet, or the value is out of range, so it is not in the dose. | Open that food and enter the value, or tap **Remove**. |
| Up to 10 foods per meal. | The meal already has 10 foods; **+ Add food** is disabled. | Remove a food you don't need first. |
| Many foods match. Type more to narrow the list. | The search found too many foods. | Type a few more letters. |
| Must be greater than 0. / Value out of range. / Required. | An input is not valid. | Check the field named and enter a value within the allowed range. |
| Cannot reach the server. Check your connection and try again. | No internet, or the service is temporarily unavailable. | Check your connection and try again. |
| Couldn't read a carbohydrate value from this photo. | No barcode was found or it had no carbohydrate, and the nutrition table could not be read either. The reasons for each are listed below it. | Take the photo again closer, type the barcode number, or tap **Fill in the label by hand**. |
| This product is not in Open Food Facts. / Could not look up the barcode right now. | The barcode was not found, or the lookup service is temporarily unavailable. | Photograph the nutrition table, or tap **Fill in the label by hand** and copy the package. |
| Nutrition table: The per-serving and per-100 g carbohydrate values don't agree… / Nutrition table: A carbohydrate value was read without its unit… | The photo was misread (e.g. a lost decimal point, or "g" read as "9"), so the tool did not use it. | Take the photo again closer, or tap **Fill in the label by hand**. |
| The per-100 g value could not be read clearly, so the per-serving values were used. Check them against the package. | The per-100 g value was unclear, so serving size and carbohydrate per serving were used. | Check against the package before using it. |
| Open Food Facts has no carbohydrate value for this product. Fill it in from the package. | The product was found, but without a carbohydrate value. | Enter the package value in **Carbohydrate per 100 g**. |

## 5. Add it to your phone's home screen

From the home screen it opens like an app, without the address bar.

**iPhone / iPad (open the address in Safari)**

1. Tap the **Share** button (a square with an upward arrow).
2. Scroll down and tap **Add to Home Screen**.
3. Confirm the name and tap **Add**.

**Android (open the address in Chrome)**

1. Tap the three-dot menu at the top right.
2. Choose **Install app** or **Add to Home screen**.
3. Confirm.

Your settings stay on the phone after adding it to the home screen.

## 6. FAQ

**Why is the dose 0?**
There may be very little carbohydrate while your blood glucose is below target, so the total is negative. The tool records 0 as the rule requires and explains why.

**I changed phones and my settings are gone.**
Settings live only in each device's own browser; they are not uploaded or synced. Fill them in again on the new device.

**Can anyone else see my data?**
Your settings stay on your own device. What is sent for a calculation is used only to produce the result; the server stores nothing, and there are no accounts and no history.

**Can I calculate a meal with several foods?**
Yes, up to 10. Add them one by one with **+ Add food**; the tool adds up the carbohydrate before calculating the dose (see Step 1 in section 3).

**A food name is translated poorly.**
The name in the second language was translated by AI and some may be inaccurate. It only affects searching, never the carbohydrate value. Try searching in the other language, or another name for the food.

**I can't find my food.**
Try another name, or the other food table. For packaged food, **Label** is the most accurate.

**Does it work offline?**
No. The calculation runs on the server and needs an internet connection.
