# Product and Inventory module: architecture

```mermaid
flowchart TD
  U["<b>User</b><br/>Admin edits, others view"]
  F["<b>Frontend (React)</b><br/>Products and Inventory page<br/>Product table, add and edit form, Next month plan"]
  R["<b>Routes</b><br/>/api/products and /api/inventory<br/>Login check, role check, input validation"]
  C["<b>Controller</b><br/>Receives the request and sends the response"]
  S["<b>Service</b><br/>Product rules, stock status, days of stock,<br/>order quantity, safe delete"]
  P["<b>Repository</b><br/>Database queries"]
  D[("<b>Database (SQLite)</b><br/>products, inventory, price_history")]
  X[("Sales and forecasts<br/>from other modules")]
  U --> F
  F -->|REST with login token| R
  R --> C --> S --> P --> D
  X --> S
```
