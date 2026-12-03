CREATE TABLE findit_offer_products (
  offer_id BIGINT PRIMARY KEY REFERENCES findit_offers(id),
  product_id BIGINT REFERENCES products(id) ON DELETE SET NULL
);
CREATE INDEX idx_findit_offer_products_product ON findit_offer_products(product_id);
