# TrioAgents – Travel Agency Bookkeeping

Bookkeeping tools for a small travel agency that splits case profits with its agents.
The interface and spreadsheet are in Hebrew (right-to-left).

It tracks:

- **Agents** and each agent's share of the profit (for example 50% or 40%).
- **Cases** (trips/clients) per agent and month, open or closed.
- **Income and expenses** per case or general, with VAT included or excluded, regular or exempt.
- **Payments** to agents: advances, final payments, loans and loan repayments.
- **Summaries**: per agent, per month and overall, including VAT to pay and what is still owed to each agent.

There are two ways to use it: a web app (online, shared by several users) and an Excel template.

## Project structure

```
TrioAgents/
├── app/                               # The web app (this folder is what Vercel publishes)
│   ├── index.html                     # The app: screens, calculations, Excel export
│   ├── cloud.js                       # Online mode: login, admin approval, shared data, live updates
│   ├── picker.js                      # Searchable dropdown for agents and cases
│   ├── config.js                      # Supabase address and public key (fill in once)
│   ├── vercel.json                    # Hosting settings (security headers)
│   └── vendor/                        # Libraries: supabase-js 2.118.0, SheetJS 0.18.5
├── supabase/
│   └── schema.sql                     # Database tables and security rules (run once in Supabase)
├── docs/
│   └── SETUP.md                       # Step-by-step: Supabase, Google login, email, Vercel
├── legacy/
│   └── first-version.html             # First, simpler version, kept for reference
├── excel/
│   ├── scripts/build_excel_template.py
│   └── template/bookkeeping-shared.xlsx
├── .github/workflows/
│   └── keep-supabase-awake.yml        # Stops the free database from pausing
├── requirements.txt                   # Python dependency for the Excel script
└── README.md
```

## Web app

### Online (shared)

With Supabase connected (see **[docs/SETUP.md](docs/SETUP.md)**):

- Users log in with **Google** or a **code sent by email**.
- New users wait until an **admin approves them once**. The first user to log in is the admin.
- All approved users see and edit the same data. Changes appear for everyone **immediately**.
- The database enforces access, not just the screen: logged-out or unapproved users get no data.
- Any approved user can import data from Excel or JSON. Only admins can manage users and delete all data.

### Without the online database

If `app/config.js` has no Supabase address, the app works as before:

- **Opened directly in a browser:** data is saved only in that browser (`localStorage`).
- **Run as a Claude artifact:** it uses Claude's shared database.

### Tabs

- **מבט כללי** (overview): totals, VAT, and the balance of each agent.
- **הוספה** (adding): agents, cases, income/expenses, payments and loans, and the VAT rate.
- **תיקים** (records): all cases, lines and payments, for all agents or one agent.
  Press a case to open its summary and lines. Editing opens a form right under the row, with a
  **שמור שינויים** (save changes) button.
- **גיבויים** (backup): import, export and deleting all data.

### Light and dark mode

The sun/moon switch at the top of the page changes between light and dark. The choice is saved in that browser only.
Until it is used, the app follows the device's setting.

### Searching in the dropdowns

The agent and case dropdowns have a search box. Type any part of the client name, agent or month
(`2026-12` or `12/2026`), in any order. Arrow keys, Enter and Esc work too.

### Open and closed cases

Each case is marked **פתוח** (open) or **סגור** (closed, grey label). Under "תיקים" the case list can be
filtered by agent, month and status. The month and status filters only change the list: totals and balances always include every case.

### Import and export (ייבוא וייצוא, in the "גיבויים" tab)

Choose an action (**ייצוא** / **ייבוא**) and a format (**אקסל** / **JSON**), then press the button.

- **Export to Excel:** report sheets (rows, monthly, cases, agents, payments, VAT) plus
  "נתונים - …" data sheets that make the file importable again.
- **Export to JSON:** a full backup of all data.
- **Import (Excel or JSON):** replaces all current data for every user, after asking.
  Any approved user can import. Excel files with the "נתונים" sheets import exactly; the data sheets
  can be edited in Excel as long as the headers and ID columns stay as they are.
- **Older Excel exports** (report sheets only) can be imported too: the data is rebuilt from the
  "שורות", "סיכום תיקים", "סיכום סוכנים" and "תשלומים והלוואות" sheets. Amounts may differ by an agora
  from rounding, an agent with no cases gets 0% (the file doesn't contain it), and a payment is matched
  to its case by name, so two cases with the same name for one agent need checking. The app warns about each.
- Each case can still be exported on its own from its row. Those files are reports only and can't be imported.

`legacy/first-version.html` is the original, simpler version, kept for reference.

## Excel template

`excel/template/bookkeeping-shared.xlsx` can be used as is in Excel or LibreOffice. Sheets:

| Sheet | Purpose |
|---|---|
| סיכום כללי | Overall summary: income, expenses, profit, VAT, agents' share |
| הוראות | Instructions |
| הגדרות | VAT rate, summary year, agents and their profit share |
| תיקים | One row per case |
| תנועות | One row per income or expense |
| תשלומים | One row per payment or loan |
| סיכום סוכנים | Per-agent summary (calculated) |
| סיכום חודשי | Monthly summary (calculated) |

Light-yellow cells are for input; grey headers are calculated columns. Rows marked "דוגמה" are examples
and can be cleared. Room is provided for 300 cases and 2,000 transactions/payments.

### Rebuilding the template

Requires Python 3.9+.

```bash
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt

python excel/scripts/build_excel_template.py                  # writes excel/template/bookkeeping-shared.xlsx
python excel/scripts/build_excel_template.py -o my-copy.xlsx  # or choose another path
```

## Notes

- Profit is calculated before VAT. VAT to pay = output VAT minus input VAT.
- The default VAT rate is 18%. Check it is current before use.
- This is not a replacement for an accountant. Confirm VAT classification for specific transactions with one.
- Don't commit spreadsheets or exports that contain real client data. `exports/` and `*.local.xlsx` are git-ignored for that.
