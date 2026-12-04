# Machine Learning Service

## 1. Purpose

The ML service forecasts product demand, estimates how buyers react to price, detects falling
demand and recommends prices. It is written in Python with FastAPI and runs on port 8000.

It does not read or write the main database. The backend sends the data it needs, the service
calculates, and the backend stores the results.

**Tools used:** Python, FastAPI, pandas, NumPy, scikit-learn, LightGBM, joblib, Ollama.

## 2. Position in the system

```mermaid
flowchart LR
  U["Shop staff"] --> F["Web application<br/>React"]
  F --> B["Backend API<br/>Express"]
  B <--> D[("Database<br/>SQLite")]
  B -- "products and sales" --> M["ML service<br/>FastAPI"]
  M -- "forecasts, trends, prices" --> B
  M <--> A[("Saved model files")]
```

## 3. Training and forecasting

```mermaid
flowchart TD
  S["Daily sales history<br/>minimum 90 days"] --> P["Prepare data<br/>one row per product per day"]
  P --> FE["Create features"]
  FE --> V["Validation test<br/>choose model for each product"]
  V --> T["Final test<br/>last 30 days, unseen"]
  T --> R["Retrain on all data"]
  R --> SV["Save model"]
  SV --> FC["Forecast next 30 days<br/>one day at a time"]
  FC --> O["Low, middle and high estimate"]
```

### 3.1 Data preparation

- Sales are arranged as one row per product per day.
- A day with no record is counted as zero units sold.
- Days are never shuffled, because the order of time matters.

### 3.2 Input features

| Group | Features |
|---|---|
| Product | product, category |
| Calendar | day of week, month, weekend, festival, days to next festival |
| Past sales | sales 7, 14 and 28 days earlier; 7-day and 28-day average; 7-day variation |
| Price | unit price, price compared with its 28-day average |

Past-sales features use only earlier days, so the model never sees the value it is predicting.

### 3.3 Models

| Model | Description | Role |
|---|---|---|
| Seasonal naive (baseline) | Average of the same weekday over the last 4 weeks | Comparison and fallback |
| LightGBM | Gradient-boosted decision trees; one shared model for all products | Main forecast |

Three LightGBM quantile models are trained: p10 (low), p50 (middle) and p90 (high).

**Settings:** 300 trees, learning rate 0.03, 31 leaves, at least 30 samples per leaf,
90% row and feature sampling, fixed random seed 42.

### 3.4 Testing and model selection

1. **Validation:** the 30 days before the final test period decide, for each product, whether
   LightGBM or the baseline is used.
2. **Final test:** the last 30 days are predicted without being used for training.
3. The service then retrains on all data and saves the model.

| Measure | Meaning |
|---|---|
| WAPE | Total error divided by total actual sales; lower is better |
| MAE | Average error in units |
| RMSE | Error measure that penalises large misses |
| Coverage | Share of actual values inside the p10 to p90 range; target 80% |

## 4. Price sensitivity (elasticity)

A Poisson regression estimates, for each product, how sales change when the price changes.
It allows for weekday, month and festival effects.

- An elasticity of -1.5 means a 10% price rise lowers demand by about 13%.
- Values are limited to the range -3.0 to -0.2.
- If the price hardly changed in the history, a category default is used.

## 5. Declining demand detection

This is a rule, not a trained model.

```mermaid
flowchart TD
  A["Daily sales"] --> B["Remove price and festival effects"]
  B --> C["Compare last 28 days<br/>with previous 28 days"]
  C --> D{"Change"}
  D -- "+10% or more" --> E["Rising"]
  D -- "-10% or lower<br/>and 8-week trend falling" --> F["Declining"]
  D -- "otherwise" --> G["Stable"]
  F --> H{"Fall above 25%?"}
  H -- Yes --> I["Serious"]
  H -- No --> J["Mild"]
```

## 6. Price recommendation

This is a calculation with business limits, not a trained model.

```mermaid
flowchart TD
  A["Inputs: 30-day forecast, elasticity,<br/>cost, price, stock"] --> B{"In stock and<br/>demand expected?"}
  B -- No --> N["No recommendation"]
  B -- Yes --> C["Try prices within 15% of current,<br/>ending in 9"]
  C --> D["Remove prices below<br/>cost plus minimum margin"]
  D --> E{"Any price left?"}
  E -- No --> R["Manual review"]
  E -- Yes --> F{"Overstocked or<br/>demand declining?"}
  F -- Yes --> G["Keep only prices at or<br/>below the current price"]
  F -- No --> H["Keep all allowed prices"]
  G --> I{"Overstocked?<br/>more than 60 days"}
  H --> I
  I -- Yes --> J["Pick highest sales value"]
  I -- No --> P["Pick highest profit"]
  J --> Q{"Better than the<br/>current price?"}
  P --> Q
  Q -- No --> W["No change"]
  Q -- Yes --> K["Recommended price with reason"]
  K --> L["Manager approves or rejects"]
```

**Formulas**

- Expected demand at a new price = forecast demand × (new price ÷ current price) ^ elasticity
- Units that can be sold = the smaller of expected demand and stock (except when overstocked)
- Expected profit = (price − cost) × units that can be sold

If the current price is below the minimum margin, a higher price is recommended even when demand
is declining.

## 7. AI assistant

The assistant explains results. It does not forecast or set prices.

```mermaid
flowchart LR
  Q["User question"] --> R["Find related policy text"]
  Q --> T["Fetch live figures<br/>from the backend"]
  R --> L["Local language model<br/>Ollama"]
  T --> L
  L --> C["Check numbers against the data"]
  C --> A["Answer with sources"]
```

## 8. Service endpoints

| Endpoint | Purpose |
|---|---|
| `POST /simulate` | Generate sample sales |
| `POST /analyze` | Trends, declining demand, elasticity |
| `POST /forecast/train` | Test, train and save the model |
| `POST /forecast/predict` | Forecast the next days |
| `GET /forecast/evaluation` | Accuracy of the latest model |
| `POST /price` | Recommend prices |
| `GET /health` | Service and model status |
| `/ai/...` | Assistant: chat, explanation, report summary, indexing |

## 9. Results

All results come from **simulated** sales data. Accuracy on real shop data is not known.

| Measure | Demo data (12 products, 2 years) | Menswear data (3 products, about 6 months) |
|---|---|---|
| LightGBM WAPE | 23.7% | 38.7% |
| Baseline WAPE | 33.8% | 48.8% |
| Improvement over baseline | 29.9% | 20.6% |
| Coverage (target 80%) | 62.2% | 56.7% |

On the demo data, MAE was 3.97 units, RMSE 5.33 units, and estimated elasticity differed from
the true simulated value by about 0.14 on average.

## 10. Limitations

- The p10 to p90 range is too narrow.
- Forecasts were poor for products whose demand fell sharply.
- One of three simulated declining products was not detected in the demo data.
- Menswear results include a few days of low test sales, which affect the trend.
- Forecast errors can grow towards the end of the 30 days.
- The AI assistant can describe a correct figure wrongly.

## 11. Future work

- Calibrate the forecast range.
- Train and test with real shop sales.
- Connect to billing software for automatic sales and stock updates.
