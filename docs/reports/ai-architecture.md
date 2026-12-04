# AI Pricing Assistant module: architecture

```mermaid
flowchart TD
  U["<b>User</b><br/>Chat button, Explain, report summary"]
  F["<b>Frontend (React)</b><br/>Floating assistant and answer view"]
  B["<b>Backend (Express)</b><br/>/api/ai: login check, rate limit"]
  A["<b>Assistant (FastAPI)</b><br/>Builds the prompt and checks numbers"]
  R["<b>Retrieval</b><br/>Policy documents split, embedded<br/>and searched"]
  I[("<b>AI index</b><br/>ai_chunks")]
  T["<b>Live data tools</b><br/>Metrics, declining, low stock,<br/>recommendation, sales summary"]
  O["<b>Ollama (local)</b><br/>Embedding model and chat model"]
  U --> F -->|REST with login token| B --> A
  A --> R --> I
  A <--> T
  T -->|reads with the user's token| B
  A <--> O
  R -.->|embeddings| O
```

## How a question is answered

```mermaid
flowchart TD
  Q["User asks a question"] --> E["Turn the question into an embedding"]
  E --> S["Find the 4 closest document pieces"]
  S --> M["Send question and pieces to the chat model"]
  M --> N{"Needs live data?"}
  N -- Yes --> T["Call a tool through the backend"]
  T --> M
  N -- No --> W["Write the answer"]
  W --> C["Check every number against the data"]
  C --> A["Show answer, sources and any warning"]
```
