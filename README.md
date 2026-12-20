# Agenda

Offline single-computer shop management in Pakistani rupees. No account or database installation needed. All fonts and icons are local.

## Windows 10 and 11

Download the ZIP, select Extract All and double-click **Install Agenda** (Windows Command Script). Close any running Agenda server before installing updates. Setup uses an existing Python 3.9+ or requests Python 3.13 through Windows Package Manager. If winget is unavailable, install Python manually with the launcher and retry. Setup copies the app to %LOCALAPPDATA%\Programs\Agenda and creates the Agenda desktop shortcut. Keep the console open while working. Shop files stay in your home folder.

## Manual start

1. Install Python 3.9 or later. On Windows enable the Python launcher or add Python to PATH.
2. Download and extract the entire repository. On Windows double-click Agenda.bat. For a desktop shortcut, right-click the batch file and choose Send to → Desktop (create shortcut). On macOS or Linux run `python3 Agenda.py` in this folder.
3. Keep the terminal open. If the browser doesn't open, visit http://127.0.0.1:3091 on this computer. Close the terminal to stop Agenda.
4. Set receipt details in Settings. Add inventory first. Use a distinct SKU for every colour, size or shade. Use Edit / restock to enter the new total quantity. Metres, yards and grams support three decimal places.

## Daily workflow

Scan an exact SKU followed by Enter, or click a product. Change the quantity in the cart. Discounts apply to the entire sale. Record fully paid purchases only. Print or reprint from Sales. Process returns from the receipt. Refunds use the original proportional discount and restore stock. Adjust damaged stock manually. For an exchange, refund first and ring up a new sale.

Reports use the computer's date and an inclusive date range. Net profit equals sales minus refunds and sold inventory cost plus returned inventory cost and other income minus expenses. Costs use the unit cost at checkout. Update unit costs manually when restocking. Avoid recording stock purchases again as operating expenses. Reports do not calculate taxes, debts or payroll. CSV amounts are unsigned for refunds and expenses, identified by the Type column.

## Keep records safe

Use one trusted computer and one tab. Anyone with local access may see or change records. Shop files are plain JSON in AgendaData inside your home folder. The server keeps previous.json and the prior state before the first write each day as backup-YYYY-MM-DD.json when an existing file is present. Download a backup in Settings regularly and keep it on a separate drive. Keep all data outside Git.

To restore, stop Agenda, move shop.json to a safe location, copy a trusted backup into AgendaData as shop.json, then restart and verify the reports. Close old browser tabs before reopening. The local file limit per save is 32 MiB. This version rewrites the whole file on each save. Monitor backup size and disk space.

## Development

Run `AGENDA_HEADLESS=1 python3 Agenda.py` to skip browser launch. Set AGENDA_HOME to a separate empty directory for tests. The server binds to loopback only. No npm install or build step is needed.
