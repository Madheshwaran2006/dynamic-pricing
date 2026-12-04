# Machine Learning Architecture: Demand Forecasting

## 1. Architecture

```mermaid
flowchart TD
  I["<b>1. Input data</b><br/>Daily sales, product details, festival calendar"]
  F["<b>2. Feature engineering (15 features)</b><br/>Product, calendar and festival, past sales, price"]
  M["<b>3. Models</b><br/>LightGBM: p10 low, p50 expected, p90 high<br/>Baseline: same-weekday average"]
  E["<b>4. Evaluation</b><br/>Choose LightGBM or baseline for each product"]
  O["<b>5. Output</b><br/>30-day demand forecast with low and high range"]
  I --> F --> M --> E --> O
```

## 2. Input features

| No. | Feature | Meaning |
|---|---|---|
| 1 | product_id | Which product |
| 2 | category | Product category |
| 3 | day_of_week | Monday to Sunday |
| 4 | month | Month of the year |
| 5 | is_weekend | Saturday or Sunday |
| 6 | is_festival | Day falls in a festival or sale period |
| 7 | days_to_next_festival | Days until the next one |
| 8 | lag_7 | Units sold 7 days earlier |
| 9 | lag_14 | Units sold 14 days earlier |
| 10 | lag_28 | Units sold 28 days earlier |
| 11 | rolling_mean_7 | Average of the previous 7 days |
| 12 | rolling_mean_28 | Average of the previous 28 days |
| 13 | rolling_std_7 | How much the previous 7 days varied |
| 14 | unit_price | Selling price that day |
| 15 | price_ratio | Price compared with its 28-day average |

The target (the value being predicted) is **units sold per day**.

## 3. The LightGBM model

LightGBM is a gradient boosting method. It builds many small decision trees one after another,
and each new tree corrects part of the error left by the earlier ones.

```mermaid
flowchart LR
  X["Features of<br/>one product-day"] --> T1["Tree 1<br/>first estimate"]
  T1 --> T2["Tree 2<br/>corrects error"]
  T2 --> T3["Tree 3<br/>corrects error"]
  T3 --> TD["... up to<br/>tree 300"]
  TD --> Y["Predicted units"]
```

| Setting | Value |
|---|---|
| Objective | Quantile regression |
| Quantiles | 0.1, 0.5 and 0.9 (three separate models) |
| Number of trees | 300 |
| Learning rate | 0.03 |
| Leaves per tree | 31 |
| Minimum samples per leaf | 30 |
| Row and feature sampling | 90% |
| Random seed | 42 |

**One global model:** all products are trained together, so a product with little history can
learn from patterns in the others.

**Why LightGBM:** it handles mixed inputs (categories and numbers), learns non-linear effects
such as festival peaks, and trains in seconds on an ordinary computer.

## 4. Baseline model

The seasonal naive baseline predicts the average sales of the same weekday over the last
4 weeks. For example, next Monday's forecast is the average of the last 4 Mondays.

It shows whether LightGBM adds value, and replaces LightGBM for any product where LightGBM did
worse on the validation period.

## 5. Training and testing

Data is split by time and never shuffled.

| Period | Used for |
|---|---|
| All days before the last 60 | Training for validation |
| Days 60 to 31 before the end | Validation: choose the model for each product |
| Last 30 days | Final test on unseen data |
| All days | Final training before forecasting |

At least 90 days of history are required. The trained model is saved to a file.

## 6. How the 30-day forecast is made

The model predicts one day at a time. Each predicted day is added to the history and used to
build the features of the following days.

```mermaid
flowchart TD
  A["Known sales history"] --> B["Build features for the next day"]
  B --> C["Predict low, expected and high"]
  C --> D["Add the expected value<br/>to the history"]
  D --> E{"30 days done?"}
  E -- No --> B
  E -- Yes --> F["30-day forecast"]
```

Future prices are assumed to stay at today's price. Because predictions feed later ones, errors
can build up towards the end of the 30 days.

## 7. From forecast to decisions

| Output | How it is used |
|---|---|
| Sum of the 30 expected values | Demand for the next month |
| Demand against stock | Days of stock left and order quantity |
| Demand with price elasticity | Recommended price |

## 8. Accuracy

WAPE is the total error divided by total actual sales. Lower is better.

| Data (simulated) | LightGBM WAPE | Baseline WAPE | Improvement | Range coverage |
|---|---|---|---|---|
| 12 products, 2 years | 23.7% | 33.8% | 29.9% | 62.2% |
| 3 menswear products, about 6 months | 38.7% | 48.8% | 20.6% | 56.7% |

The target coverage is 80%, so the low-to-high range is currently too narrow. Accuracy on real
shop data has not been measured.
