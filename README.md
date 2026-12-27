# Pocketday

**[Open Pocketday](https://pocketday-log-k7v4.harikaus98.chatgpt.site/)** · [Install on a phone](#phone-installation-and-sharing) · [Build from source](#development)

Pocketday is an expense tracker for Windows and the web. Log a purchase or refund, set a budget around payday, and explore daily, weekly, monthly and yearly spending. Use it locally as a guest or sign in with ChatGPT for automatic cloud sync.

![Pocketday dashboard with sample purchases, a refund and a weekly spending graph](docs/overview.png)

*The screenshot uses sample transactions. A new ledger starts empty.*

## Phone installation and sharing

[Open Pocketday](https://pocketday-log-k7v4.harikaus98.chatgpt.site/) or scan [the QR code](Pocketday-QR.png). Anyone can use the public link. On iPhone use Safari, Share, Add to Home Screen, Open as Web App, then Add. On Android open Chrome and tap Install in Pocketday. Launch the new icon online once before relying on offline access.

## Account and sync

Select **Sign in** and **Continue with ChatGPT** on each device. Use the same ChatGPT account everywhere. Select the cloud indicator to check the account email, trigger **Sync now**, import local entries or sign out. Each account has a separate cloud ledger. The hosted app and the updated Windows app use the same service.

New changes save automatically. Pocketday checks for changes on focus, when connectivity returns, and every 12 seconds while the signed-in app is visible. **Pending** means the change is still on this device. Reconnect and wait for **Synced** before signing out. Opening a cloud ledger requires an online identity check. If two devices change the same item, review the conflict and choose which version to keep. Different purchases can merge automatically.

Existing guest entries stay local until you choose **Import** in Account & sync. Importing keeps the original local copy. On a shared browser or Windows profile, other people using that profile can see guest data and any account still signed in. Sign out before handing over a device. Pending changes can remain in browser storage until synced. Back up before clearing storage.

Signed-in records are stored in a hosted database. The application separates users by the identity supplied by the hosting gateway. This is not end-to-end encryption. The hosting provider and authorized database administrators can access stored data. A cloud ledger is limited to 1,500,000 bytes of JSON.

For manual transfers, choose **Settings → Download backup** on the source device, move the JSON file privately, then **Settings → Restore backup** on the destination. **Add new entries** copies unseen entry IDs and preserves local edits and settings. It cannot propagate deletions or identify separately entered copies of a purchase. **Replace and restore** overwrites the destination ledger and settings.

## Daily use

- Type the amount or tap the number pad, pick a category, and press **Save expense**. Use **Credit** for refunds and reimbursements. A credit lowers net spending for the date and category you give it.
- Choose **Yesterday** or **Pick date** to log earlier purchases. Each save returns to today. The category stays selected.
- Select the arrows beside Settings for a compact window that stays above other apps. Expand it to return. In Settings you can enable **Ctrl + Alt + E** to open quick entry while Pocketday is running. Other apps may already use that combination.
- Click **Edit** beside Category to change names, emoji, colours, or order. Select **Done** after changing a category and **Save categories** to apply all changes. Scroll the category grid for more than eight categories.
- **Set budget** applies the same limit and start day across all months. For day 25, the December cycle runs from 25 December through 24 January. The yearly report groups twelve cycles by their starting year. Weekly totals run from Monday to Sunday.
- A daily average includes every elapsed day of the period, even days before your first entry. Projections multiply that average by the period length. Missing days count as zero, so partial history can understate spending.
- Click an entry to edit or delete it. Click a weekday bar or a category in Insights to see its entries. Green bars represent net credits. **History → Export CSV** exports the visible filter results including any additional pages.
- The default currency is INR. Changing it relabels all amounts without exchange-rate conversion.

## Keep a backup

Use **Settings → Download backup** regularly. The JSON file includes entries, categories, currency and budget. CSV files are for spreadsheets only. Keep backups private. The ledger and backups are ordinary unencrypted files.

The Windows app stores guest data under `%LOCALAPPDATA%\Pocketday`. The current file is `ledger.json`. After subsequent saves, `ledger.bak` holds the preceding version. If the current file becomes unreadable, close Pocketday and copy both files somewhere safe before recovering an earlier copy.

**Pocketday.html** is a standalone, local-only alternative. Moving or renaming the HTML file, using private browsing, or clearing site data may make that ledger unavailable. Use JSON backups to transfer data to the hosted app.

## Development

The React interface and ledger logic are in `src`. The browser stores entries locally. The Windows shell in `src/App.cs` uses WebView2 and writes to the user's local app data folder.

### Web

Use Node.js 24 and npm. From the project root, run

```sh
npm ci
npm run build:web
npm test
```

Open `Pocketday.html` for the standalone version. The build also generates a local-only installable app in `mobile/dist/`. Serve that directory at the root of an HTTPS origin or on localhost to enable the service worker.

### Cloud deployment

`build/worker.js` is the separate Sites Worker bundle including the installable app, account UI and same-origin API. Deploy it only behind the Sites authenticated gateway, with a D1 binding named `DB` and the migration in `drizzle/`. The gateway owns the sign-in and sign-out paths and supplies trusted identity headers. Never expose this Worker directly to traffic that can supply those headers. Server reads and writes use the gateway user ID. A revision check on every write prevents stale clients from silently overwriting newer records.

### Windows

On 64-bit Windows with the .NET Framework 4.x compiler, PowerShell and Edge WebView2 Runtime, run the following after `npm ci`. The build downloads the WebView2 SDK from NuGet on first use.

```powershell
npm run build:windows
.\build\Pocketday.exe
```

Optionally run `.\tools\install-windows.ps1` after closing Pocketday. It copies the staged build to `%LOCALAPPDATA%\Programs\Pocketday` and creates desktop and Start menu shortcuts. Third-party notices are bundled in the executable.

### Verification

| Command | Coverage |
| --- | --- |
| `npm test` | Amounts, credits, date boundaries, backup validation, CSV and merging |
| `npm run check` | Entry and history workflows across nine viewport sizes |
| `npm run test:mobile` | Touch input, app manifest, offline reload and backup transfer |
| `npm run test:cloud` | Simulated gateway identities, SQLite migration, per-user access, automatic sync and offline merging |
| `.\build\Pocketday.exe --self-test` | Windows storage, reopening, compact view and backup export |

Run the browser tests after a web build with Google Chrome installed. The Windows self-test uses a temporary ledger.
