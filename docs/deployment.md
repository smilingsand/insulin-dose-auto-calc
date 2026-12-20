# Installation and Running Guide: Use It on Your Own Computer, from a Browser or Phone

> If you only want to use the tool, open the online version: <https://insulin-dose-auto-calc.vercel.app/>. You don't need this document.
> This document is for people who want to **install it on their own computer and run it themselves**. Once installed, both the computer's browser and a phone's browser can connect to your copy.

## 1. Why install your own copy

- No internet needed: once installed, it works without internet access (a phone connects to your own computer and must be on the same Wi-Fi). The exception is the barcode lookup in **Photo**, which queries Open Food Facts and needs internet.
- Your foods, parameters and calculations stay on your own computer and never pass through someone else's server.
- You want to try changing or checking the program.

The trade-off: every time you use it, **the computer must be on and the program started first**. A phone cannot use it on its own.

## 2. How it fits together

```
 Phone browser    ──(same Wi-Fi)──►  your computer (running the program)
 Computer browser ──(itself)──────►
```

The program runs on your computer; a browser (on the computer or a phone) just opens its pages. There is no phone app to install: the phone uses its browser, and the page can be added to the home screen so it looks like an app.

## 3. Preparation (only once)

Your computer needs two free tools, and you need to download the project code.

### 3.1 Install uv (prepares the program's environment)

**Windows**: open the Start menu, type `PowerShell`, open it, paste the line below and press Enter:

```
powershell -ExecutionPolicy ByPass -c "irm https://astral.sh/uv/install.ps1 | iex"
```

**macOS / Linux**: open Terminal, paste the line below and press Enter:

```
curl -LsSf https://astral.sh/uv/install.sh | sh
```

When it finishes, **close the terminal and open it again**, then type `uv --version`. If you see a version number, it worked. Website: <https://docs.astral.sh/uv/>.

> You don't need to install Python yourself. uv downloads the Python version the project needs.

### 3.2 Install Node.js (runs the web pages)

1. Open <https://nodejs.org/> and download the installer marked **LTS** (long-term support).
2. Run it and click "Next" through every step.
3. When it finishes, **open a new terminal** and type `node --version`. If you see a version number, it worked.

### 3.3 Download the project code

The project is on GitHub: <https://github.com/smilingsand/insulin-dose-auto-calc>. Use either method.

- **Method 1: download a ZIP (simplest, no Git needed)**
  1. Open the address above, click the green **Code** button and choose **Download ZIP**.
  2. Extract the ZIP somewhere you can find it, for example `D:\insulin-dose-auto-calc`. The resulting folder is called the "project folder" below.
- **Method 2: download with Git** (only if Git is installed)
  ```
  git clone https://github.com/smilingsand/insulin-dose-auto-calc.git
  ```

### 3.4 Open a terminal in the project folder

- **Windows**: in an empty area of the folder, hold Shift, right-click and choose "Open PowerShell window here" or "Open in Terminal".
- **macOS**: in Finder, right-click the folder and choose "New Terminal at Folder".

Whenever this guide says "run in the project folder", open the terminal this way.

### 3.5 Install the components the program needs (only once)

In the terminal in the project folder, run the two lines below one after the other. Wait for each to finish before running the next; the first time downloads some files and takes a few minutes:

```
uv sync
npm --prefix frontend install
```

## 4. Each time: start the program

You need **two terminal windows open at the same time**, both in the project folder (see 3.4). Run:

**Window 1: start the calculation part (backend)**

```
npm run dev:api
```

When you see something like "Uvicorn running on http://127.0.0.1:8000", it has started.

**Window 2: start the page part (frontend)**

```
npm --prefix frontend run dev -- --host
```

When you see "Local: http://localhost:5173/" and a line "Network: http://192.168.…:5173/", it has started.

> **Keep both windows open while you use it.** If either is closed, the page stops working.

## 5. Open it in the computer's browser

Type this in the computer browser's address bar:

```
http://localhost:5173
```

You will see the same page as the online version. To check the calculation part is working, also open <http://localhost:8000/api/health>; it should show the number of foods in each of the two food tables.

## 6. Connect a phone

### 6.1 The phone and computer must be on the same Wi-Fi

Both devices must be on the Wi-Fi of the same router. Office or school networks sometimes don't allow devices to reach each other; in that case it won't connect.

### 6.2 Find the computer's local network address

The easiest way: look at the line "Network: http://192.168.×.×:5173/" in window 2. That is the address the phone needs.

If it isn't there, look it up:

- **Windows**: type `ipconfig` in a terminal and find "IPv4 Address", something like `192.168.1.23`.
- **macOS**: open "System Settings → Network → Wi-Fi → Details"; the IP address is there.

### 6.3 Open it in the phone's browser

In the phone's browser (Safari on iPhone, Chrome on Android), type in the address bar:

```
http://<computer address>:5173
```

For example `http://192.168.1.23:5173`. If you see the page, you are connected.

### 6.4 If the phone can't open it

- Check both windows are still open, and window 2 was started with `-- --host`.
- Check the phone and computer are on the same Wi-Fi.
- **The computer's firewall may be blocking it**: the first time, Windows may ask whether to allow node through the firewall; choose Allow (private networks). If you clicked Deny then, allow Node.js manually under "Windows Security → Firewall & network protection → Allow an app through firewall".
- Don't let the computer go to sleep.

### 6.5 Add it to the phone's home screen

- **iPhone / iPad**: in Safari tap **Share** → **Add to Home Screen**; it then opens like an app.
- **Android**: over an http address, Chrome's "Install app" may not appear and only a shortcut can be added; for the full install experience, use the online version.

> Note: the home screen icon points to your computer's address. **If the computer is off, the program isn't running, or the computer is on a different Wi-Fi, the icon won't open.**

## 7. Settings are stored separately

Your settings (ICR, ISF, etc.) are stored in each browser, **separately for each address**:

- `localhost:5173` on the computer, `192.168.…:5173` on the phone, and the online address **do not share settings**; set each one up once.
- On first use the settings page is filled with the doctor-provided initial values; check them with your doctor first (see the [User Guide](user-guide.md)).

## 8. When you are done: shut down

Press **Ctrl + C** once in each of the two terminal windows, then close them. Next time, just repeat section 4 (no need to install again).

## 9. Updating to a new version

- If you **downloaded a ZIP**: download the latest ZIP, extract it to a new folder, and repeat the installation in 3.5.
- If you **used Git**: run `git pull` in a terminal in the project folder, then run the two lines in 3.5 again.

## 10. Common problems

| Symptom | What to do |
|---|---|
| `uv` or `node` gives "command not found" | Close and reopen the terminal after installing; if that doesn't help, restart the computer |
| The page says "Cannot reach the server" | Window 1 (backend) isn't running, or was closed |
| A port is already in use (5173 or 8000) | The program from last time didn't shut down properly. End the node or python processes in Task Manager and try again |
| The phone opens the page, but Calculate does nothing or shows an error | Window 1 was closed; start it again |
| It worked yesterday but not today | The computer's local address may have changed; check it again as in 6.2 |
| You want more details or to change the program | See the [Development Guide](development.md) |
