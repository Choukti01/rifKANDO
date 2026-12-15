# Products COD: measuring delivered orders

Run from the backend directory with the intended PostgreSQL environment:

```sh
npm run report:product-cod
npm run report:product-cod -- 2026-09-17 2026-12-15
```

Use a least-privilege `COD_REPORT_DATABASE_URL` where available; otherwise the command uses the configured database connection in a bounded, TLS-verified, read-only transaction. The default window is 28 days and excludes the most recent three complete UTC days to give new orders time to progress. Custom UTC dates are start-inclusive, end-exclusive. A rerun of the same window updates its outcomes as deliveries finish.

**Primary outcome:** fully delivered Products COD orders / placed Products COD orders. The SQL excludes FINDit, Food Market, and mixed carts. It counts a multi-parcel order once and only marks it delivered if every parcel is delivered. Terminal exception counts may overlap per order. No names, addresses, prices, order IDs, or payment details appear in the output. The current schema has no reliable test-order flag, so the report does not assume old records represent real customers.

After deploying the frontend and API, filter Railway API logs on `product_cod_checkout_stage` and count `opened`, `review_reached`, and `submit_attempted` in the same UTC time window. These are approximate checkout activity counts, best effort and once per page mount per stage. They do not track product browsing or identify users, and they can't be joined to individual orders. Don't compare a partial rollout or incomplete log-retention window as if it were a complete cohort. Successful order creation and delivery come only from the database.

For the next real batch, check the report after at least three days, then repeat weekly when there are enough orders. Compare seller confirmation, handoff request, delivery plan, dispatch and delivery. A counter records what was logged, not *why* an order stopped; older parcels can also lack milestones added later. Ask Operations what happened before changing fees, expiry rules, or pickup policy. Compare delivered counts and rate on comparable date windows after any fix.
