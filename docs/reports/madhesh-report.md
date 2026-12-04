# TrendStitch: Dynamic Pricing and Demand Forecasting Platform

**Name:** Madhesh
**Role:** Team Lead, ML Core
**Team:** 12
**Modules:** Architecture and integration, demand forecasting, declining-demand detection, pricing engine

## 1. Introduction

A retail shop collects sales data every day but finds it difficult to judge which products are
losing demand, when stock will run out and what price to charge. TrendStitch is a back-office
web application that studies sales history, forecasts demand for the next 30 days, identifies
falling demand and recommends prices within business limits. A manager makes the final decision.

The application is used only by the shop's staff. It is not connected to an online shop or a
billing system. The demonstration data is simulated.

## 2. Objectives

- Forecast product demand for the next 30 days.
- Identify products with declining demand.
- Estimate how customers react to price changes.
- Recommend prices that protect the minimum margin.
- Compare original and recommended prices and record decisions.

## 3. My role as team lead

My responsibilities were the overall architecture, project setup, integration of the modules and
the core machine learning work (Requirements 3, 5, 6, 7 and 9).

| Member | Module |
|---|---|
| Madhesh | Architecture, integration, demand forecast, pricing engine |
| Yogeshwara Perumal | Product and inventory management |
| Dinesh | Sales data upload and simulator |
| Yogesh | Analytics dashboard and reports |
| Dheenadhayalan | AI pricing assistant |

## 4. System architecture

**[Insert Figure 1: system-full.png - Overall system architecture]**

The system has three main parts:

- **Frontend (React):** the pages used by admin, manager and analyst.
- **Backend (Express):** checks login and roles, and is the only part that reads and writes the
  main database.
- **ML service (FastAPI, Python):** forecasting, trend detection, pricing and the AI assistant.

The backend sends sales data to the ML service, which returns results for the backend to store.
This separation keeps the data in one place and lets the ML part be changed independently.

**Technology:** React, Tailwind CSS, Node.js, Express, SQLite, Python, FastAPI, pandas,
scikit-learn, LightGBM and Ollama.

## 5. Demand forecasting

**[Insert Figure 2: arch-1-overview.png - Forecasting model architecture]**

### 5.1 Input features

Sales are arranged as one row per product per day. A day with no record counts as zero sales.
Fifteen features are created:

| Group | Features |
|---|---|
| Product | product_id, category |
| Calendar | day_of_week, month, is_weekend, is_festival, days_to_next_festival |
| Past sales | lag_7, lag_14, lag_28, rolling_mean_7, rolling_mean_28, rolling_std_7 |
| Price | unit_price, price_ratio |

The value predicted is the number of units sold per day.

### 5.2 Models

**LightGBM** is a gradient boosting method that builds many small decision trees one after
another, each correcting the error of the earlier ones. One shared model learns from all
products. Three versions give a low (p10), expected (p50) and high (p90) estimate.

Settings: 300 trees, learning rate 0.03, 31 leaves, at least 30 samples per leaf, 90% row and
feature sampling, random seed 42.

**Baseline:** the average of the same weekday over the last 4 weeks. It is used to check whether
LightGBM adds value, and replaces it for a product where LightGBM did worse on validation.

### 5.3 Training and testing

The data is divided by time and never shuffled. A 30-day validation period selects the model for
each product. The last 30 days are kept unseen for the final test. The model is then retrained
on all data. At least 90 days of history are required.

### 5.4 Forecast method

**[Insert Figure 3: arch-3-forecast-loop.png - 30-day recursive forecast]**

The model predicts one day at a time. Each prediction is added to the history and used for the
next day. Future prices are assumed to stay at today's price.

## 6. Declining-demand detection

**[Insert Figure 4: 3-declining-demand.png - Demand trend detection]**

Price and festival effects are first removed. The last 28 days are then compared with the
previous 28 days.

| Label | Rule |
|---|---|
| Rising | Change of +10% or more |
| Declining | Change of -10% or lower, with a falling 8-week trend |
| Stable | All other cases |

A fall above 25% is marked serious, otherwise mild, and an action is suggested.

## 7. Price elasticity and pricing engine

### 7.1 Price elasticity

A Poisson regression estimates how sales change with price, allowing for weekday, month and
festival effects. An elasticity of -1.5 means a 10% price rise lowers demand by about 13%.
Values are limited to the range -3.0 to -0.2.

### 7.2 Pricing engine

**[Insert Figure 5: 4-pricing.png - Price recommendation process]**

- Prices within 15% of the current price, ending in 9, are considered.
- Prices below cost plus the minimum margin are removed.
- Expected demand = forecast x (new price / current price) ^ elasticity.
- Units that can be sold = the smaller of demand and stock, except when overstocked.
- Profit = (price - cost) x units sold.
- The price with the highest profit is chosen. When overstocked, sales value is used instead.
- The price of a declining product is not raised, unless it is below the minimum margin.

The manager approves or rejects each recommendation. Approval updates the price and records it
in the price history.

## 8. Evaluation

| Metric | Meaning |
|---|---|
| WAPE | Total absolute error divided by total actual sales |
| MAE | Average absolute error in units |
| RMSE | Square root of the average squared error |
| Coverage | Share of actual values inside the low-to-high range (target 80%) |

| Result (simulated data) | 12 products, 2 years | 3 menswear products, about 6 months |
|---|---|---|
| LightGBM WAPE | 23.7% | 38.7% |
| Baseline WAPE | 33.8% | 48.8% |
| Improvement over baseline | 29.9% | 20.6% |
| WAPE with per-product fallback | 22.7% | 45.2% |
| Coverage | 62.2% | 56.7% |

On the 12-product data, MAE was 3.97 units, RMSE 5.33 units, and the estimated elasticity
differed from the true simulated value by about 0.14 on average.

**Observation:** LightGBM performed better than the baseline overall on both data sets. On the
menswear data, the per-product fallback increased the error, because the choice made on the
validation period did not suit the test period.

## 9. Integration and testing

- Modules were developed on separate branches and merged.
- 39 backend tests and 26 ML service tests pass.
- The full flow was tested: login, sales data, forecast, pricing, approval, AI assistant and
  report downloads.
- Continuous integration on GitHub passed for the first pushed version.

## 10. Limitations

- All data is simulated, so accuracy for a real shop is unknown.
- The forecast range is too narrow.
- Forecasts are poor for products whose demand falls sharply.
- Stock changes only through sales upload or manual editing.
- The system supports one shop.
- Docker setup has not been tested.

## 11. Future work

- Calibrate the forecast range.
- Test with real shop sales data.
- Connect to billing software.
- Add sizes and colours for menswear.
- Host the system with backups and support several branches.

## 12. Conclusion

The project combines inventory data, sales history, demand forecasting and pricing rules in one
application. It shows which products are losing demand, what is expected to sell and what price
could be charged, while leaving the final decision to a manager. Its results are based on
simulated data, and testing with real sales is the next step.
