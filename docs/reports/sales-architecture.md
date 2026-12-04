# Sales Data module: architecture

```mermaid
flowchart TD
  U["<b>User</b><br/>Admin uploads, others view"]
  F["<b>Frontend (React)</b><br/>Sales Data page: upload, sample generator,<br/>upload history, sales table"]
  R["<b>Routes and Controller</b><br/>/api/sales<br/>Login check, role check, CSV file check"]
  S["<b>Service</b><br/>Row validation, overwrite warning"]
  G["<b>Simulator (ML service)</b><br/>Creates sample sales"]
  P["<b>Repositories</b><br/>Save sales, reduce stock, keep history"]
  D[("<b>Database (SQLite)</b><br/>sales, sales_uploads,<br/>sales_upload_rows, inventory")]
  U --> F
  F -->|REST with login token| R
  R --> S
  S <-->|generate| G
  S --> P --> D
```
