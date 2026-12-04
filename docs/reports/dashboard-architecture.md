# Dashboard and Reports module: architecture

```mermaid
flowchart TD
  U["<b>User</b><br/>Admin, Manager, Analyst"]
  F["<b>Frontend (React)</b><br/>Dashboard page: key figures and charts<br/>Reports page: choose type, dates, format"]
  R["<b>Routes and Controllers</b><br/>/api/dashboard and /api/reports<br/>Login check, input validation"]
  S["<b>Dashboard service</b><br/>Totals, comparison with previous period,<br/>top products, demand trend"]
  T["<b>Report service</b><br/>Sales, pricing and inventory reports"]
  P["<b>Repository</b><br/>Database queries"]
  D[("<b>Database (SQLite)</b><br/>products, inventory, sales,<br/>forecasts, price_recommendations")]
  U --> F
  F -->|REST with login token| R
  R --> S
  R --> T
  S --> P
  T --> P
  P --> D
```

## Report generation

```mermaid
flowchart TD
  A["User chooses report, dates and format"] --> B["Check the request"]
  B --> C["Read data from the database"]
  C --> D["Build rows and totals"]
  D --> E{"AI summary wanted?<br/>Excel or PDF only"}
  E -- Yes --> F["AI writes a summary<br/>numbers are checked"]
  E -- No --> G{"Format"}
  F --> G
  G --> H["CSV"]
  G --> I["Excel"]
  G --> J["PDF"]
  H --> K["Download"]
  I --> K
  J --> K
```
