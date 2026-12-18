const express = require('express');
const { buildSellerTrust } = require('../services/sellerTrustService');
const {
  MAX_SAVED_SEARCHES_PER_USER,
  SavedProductSearchError,
  normalizeFilters,
  signatureFor,
  parseFilters,
  notifyMatchingProductSearches,
} = require('../services/savedProductSearchService');
const { all, get, run, withTransaction } = require('../services/bookingProtocolService');
const { buildSearchFilter, buildTitleRelevance, buildCityFilter } = require('../utils/catalogSearch');

/**
 * Active product domain routes.
 *
 * Dependencies are injected by the application composition root. Keeping the
 * router free of application globals makes the authorization and data access
 * rules explicit and lets it be tested independently from the HTTP server.
 */
const createProductRoutes = ({
  db,
  protect,
  requireSeller,
  isAdmin,
  validateIdParams,
  validateProductCreate,
  validateProductQuery,
  validateProductReview,
  validateSellerReviewReply,
  validateProductUpdate,
  Money,
  AuditService,
  NotificationService,
  CodFulfillmentService,
}) => {
  const router = express.Router();
  const reportReasons = new Set(['scam', 'prohibited', 'misleading', 'counterfeit', 'other']);
  const requiredListingPhotos = (condition) => (condition === 'new' ? 1 : 2);

  const listingMediaQualityError = (media, condition) => {
    if (!Array.isArray(media) || media.length === 0) return 'Add at least one clear product photo.';
    if (media[0]?.type !== 'image') return 'The first listing media must be a product photo. Videos can be added after the cover photo.';
    const imageCount = media.filter((item) => item?.type === 'image').length;
    const requiredPhotos = requiredListingPhotos(condition);
    if (imageCount < requiredPhotos) {
      return `${condition === 'new' ? 'New' : 'Pre-owned'} listings need at least ${requiredPhotos} clear product photo${requiredPhotos === 1 ? '' : 's'}.`;
    }
    return null;
  };

  const sendListingQualityError = (res, field, message) => res.status(422).json({
    error: message,
    code: 'VALIDATION_ERROR',
    fields: [{ field, message }],
  });

  // Reviews are evidence of a completed marketplace transaction, not a general
  // comment system. A COD fulfilment is the authoritative delivery record for
  // product orders, so a mutable legacy order status cannot grant review access.
  const findDeliveredReviewOrder = (productId, userId, callback) => {
    db.get(
      `SELECT o.id AS order_id, f.id AS fulfillment_id
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       JOIN products p ON p.id = oi.product_id
       JOIN cod_fulfillments f ON f.order_id = o.id AND f.seller_id = p.seller_id
       WHERE oi.product_id = ?
         AND o.user_id = ?
         AND p.seller_id <> o.user_id
         AND f.source = 'product'
         AND f.status = 'delivered'
       ORDER BY COALESCE(f.delivered_at, f.updated_at) DESC, f.id DESC
       LIMIT 1`,
      [productId, userId],
      callback,
    );
  };

  const getReviewEligibility = (productId, userId, callback) => {
    db.get(
      'SELECT id FROM product_reviews WHERE product_id = ? AND user_id = ?',
      [productId, userId],
      (reviewError, existingReview) => {
        if (reviewError) return callback(reviewError);
        if (existingReview) return callback(null, { eligible: false, reason: 'already_reviewed' });
        return findDeliveredReviewOrder(productId, userId, (orderError, deliveredOrder) => {
          if (orderError) return callback(orderError);
          if (!deliveredOrder) return callback(null, { eligible: false, reason: 'delivery_required' });
          return callback(null, {
            eligible: true,
            orderId: deliveredOrder.order_id,
            fulfillmentId: deliveredOrder.fulfillment_id,
          });
        });
      },
    );
  };

  const refreshProductReviewSummary = (productId, callback) => {
    db.get(
      'SELECT AVG(rating) AS average_rating, COUNT(*) AS review_count FROM product_reviews WHERE product_id = ?',
      [productId],
      (summaryError, summary) => {
        if (summaryError) return callback(summaryError);
        const averageRating = Math.round(Number(summary?.average_rating || 0) * 10) / 10;
        const reviewCount = Number(summary?.review_count || 0);
        return db.run(
          'UPDATE products SET rating = ?, review_count = ? WHERE id = ?',
          [averageRating, reviewCount, productId],
          (updateError) => callback(updateError, { averageRating, reviewCount }),
        );
      },
    );
  };

  const attachMedia = (products, done) => {
    if (!products.length) return done(products);

    // Fetch media for one catalogue page in a single query. The former
    // per-product queries became an N+1 bottleneck as listings increased.
    const productIds = products.map((product) => product.id);
    db.all(
      `SELECT * FROM product_media
       WHERE product_id IN (${productIds.map(() => '?').join(', ')})
       ORDER BY product_id, display_order, id`,
      productIds,
      (error, media) => {
        if (error) return done(products.map((product) => ({ ...product, media: [] })));
        const mediaByProduct = new Map();
        for (const item of media || []) {
          const collection = mediaByProduct.get(item.product_id) || [];
          collection.push(item);
          mediaByProduct.set(item.product_id, collection);
        }
        return done(products.map((product) => ({
          ...product,
          media: mediaByProduct.get(product.id) || [],
        })));
      },
    );
  };

  // Populate the public seller signals in two bounded aggregate queries rather
  // than a query per listing. Only delivered COD records and reviews tied to a
  // delivery are eligible; unpublished activity is never exposed.
  const attachSellerTrust = (products, done) => {
    if (!products.length) return done(products);
    const sellerIds = [...new Set(products.map((product) => Number(product.seller_id)).filter(Number.isInteger))];
    if (!sellerIds.length) return done(products);
    const placeholders = sellerIds.map(() => '?').join(', ');

    db.all(
      `SELECT seller_id, COUNT(*) AS delivered_orders
       FROM cod_fulfillments
       WHERE seller_id IN (${placeholders})
         AND source = 'product'
         AND status = 'delivered'
       GROUP BY seller_id`,
      sellerIds,
      (deliveryError, deliveries) => {
        if (deliveryError) return done(products.map((product) => ({ ...product, seller_trust: null })));
        db.all(
          `SELECT p.seller_id,
                  COUNT(r.id) AS verified_review_count,
                  COALESCE(AVG(r.rating), 0) AS verified_average_rating
           FROM products p
           LEFT JOIN product_reviews r ON r.product_id = p.id AND r.order_id IS NOT NULL
           WHERE p.seller_id IN (${placeholders})
           GROUP BY p.seller_id`,
          sellerIds,
          (reviewError, reviews) => {
            if (reviewError) return done(products.map((product) => ({ ...product, seller_trust: null })));
            const deliveriesBySeller = new Map((deliveries || []).map((row) => [Number(row.seller_id), row]));
            const reviewsBySeller = new Map((reviews || []).map((row) => [Number(row.seller_id), row]));
            return done(products.map((product) => {
              const delivery = deliveriesBySeller.get(Number(product.seller_id)) || {};
              const review = reviewsBySeller.get(Number(product.seller_id)) || {};
              return {
                ...product,
                seller_trust: buildSellerTrust({
                  sellerSince: product.seller_since,
                  deliveredOrders: delivery.delivered_orders,
                  verifiedReviewCount: review.verified_review_count,
                  verifiedAverageRating: review.verified_average_rating,
                }),
              };
            }));
          },
        );
      },
    );
  };

  router.get('/products', validateProductQuery, (req, res) => {
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const offset = (page - 1) * limit;
    const search = req.query.search || '';
    const category = req.query.category || '';
    const city = req.query.city || '';
    const minPrice = req.query.minPrice ? Money.toMinor(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Money.toMinor(req.query.maxPrice) : null;
    const minRating = req.query.minRating ? parseFloat(req.query.minRating) : null;
    const sortBy = req.query.sortBy || 'newest';
    const condition = req.query.condition || '';
    const section = req.query.section || 'products';
    const foodChannel = req.query.food_channel || '';
    // A seller with an overdue, verified-delivery COD commission cannot accept
    // new sales. This is enforced in the catalogue and again at checkout.
    let whereClause = `p.status = 'published'
      AND COALESCE(p.marketplace_section, 'products') = ?
      AND COALESCE(u.marketplace_status, 'active') = 'active'
      AND NOT EXISTS (
      SELECT 1 FROM cod_fulfillments debt
      WHERE debt.seller_id = p.seller_id
        AND debt.commission_payment_status = 'due'
        AND debt.commission_due_at <= CURRENT_TIMESTAMP
    )`;
    const params = [section];

    if (condition) {
      whereClause += ' AND p.condition = ?';
      params.push(condition);
    }
    if (foodChannel) {
      whereClause += ' AND p.food_channel = ?';
      params.push(foodChannel);
    }
    if (search) {
      const filter = buildSearchFilter("COALESCE(p.title, '') || ' ' || COALESCE(p.description, '')", search, db.dialect);
      whereClause += ' AND ' + filter.sql;
      params.push(...filter.values);
    }
    if (category) {
      whereClause += ' AND p.category = ?';
      params.push(category);
    }
    if (city) {
      const filter = buildCityFilter("COALESCE(NULLIF(TRIM(p.origin_city), ''), u.city, '')", city, db.dialect);
      whereClause += ' AND ' + filter.sql;
      params.push(...filter.values);
    }
    if (minPrice !== null) {
      whereClause += ' AND p.price_minor >= ?';
      params.push(minPrice);
    }
    if (maxPrice !== null) {
      whereClause += ' AND p.price_minor <= ?';
      params.push(maxPrice);
    }
    if (minRating !== null) {
      whereClause += ' AND p.rating >= ?';
      params.push(minRating);
    }

    const relevance = sortBy === 'relevance' ? buildTitleRelevance('p.title', search, db.dialect) : { sql: '', values: [] };
    const sort = {
      price_asc: 'p.price_minor ASC',
      price_desc: 'p.price_minor DESC',
      rating: 'p.rating DESC',
      popular: 'p.sold DESC',
    }[sortBy] || 'p.created_at DESC';
    const orderBy = `ORDER BY ${relevance.sql}${sort}, p.id DESC`;

    db.get(
      `SELECT COUNT(*) as total FROM products p JOIN users u ON p.seller_id = u.id WHERE ${whereClause}`,
      params,
      (countError, countResult) => {
        if (countError) return res.status(500).json({ error: countError.message });

        const total = countResult.total;
        const totalPages = Math.ceil(total / limit);
        if (req.query.view === 'count') {
          return res.json({ success: true, pagination: { page, limit, total, totalPages } });
        }
        db.all(
          `SELECT p.*, u.name as seller_name, u.id as seller_id,
                  u.created_at AS seller_since,
                  COALESCE(NULLIF(p.origin_city, ''), u.city, '') AS listing_city
           FROM products p
           JOIN users u ON p.seller_id = u.id
           WHERE ${whereClause}
           ${orderBy}
           LIMIT ? OFFSET ?`,
          [...params, ...relevance.values, limit, offset],
          (productsError, products) => {
            if (productsError) return res.status(500).json({ error: productsError.message });
            attachMedia(products, (productsWithMedia) => attachSellerTrust(productsWithMedia, (productsWithTrust) => res.json({
              success: true,
              products: productsWithTrust,
              pagination: { page, limit, total, totalPages },
            })));
          },
        );
      },
    );
  });

  // Saved catalogue searches are private to their owner. They are intentionally
  // not a generic subscription feed: the normalized filters must be specific,
  // and the UI can later turn them off/delete them without affecting history.
  router.get('/product-searches', protect, async (req, res) => {
    try {
      const searches = await all(db, `
        SELECT id, filters, active, created_at, updated_at
        FROM saved_product_searches
        WHERE user_id = ?
        ORDER BY created_at DESC, id DESC
        LIMIT ?
      `, [req.user.id, MAX_SAVED_SEARCHES_PER_USER]);
      return res.json({
        success: true,
        searches: searches.map((search) => ({
          ...search,
          active: Boolean(search.active),
          filters: parseFilters(search.filters) || {},
        })),
      });
    } catch (error) {
      return res.status(500).json({ error: 'Unable to load saved searches.' });
    }
  });

  router.post('/product-searches', protect, async (req, res) => {
    try {
      const filters = normalizeFilters(req.body?.filters, Money);
      const signature = signatureFor(filters);
      const count = await get(db, 'SELECT COUNT(*) AS count FROM saved_product_searches WHERE user_id = ?', [req.user.id]);
      if (Number(count?.count || 0) >= MAX_SAVED_SEARCHES_PER_USER) {
        return res.status(422).json({ error: `You can save up to ${MAX_SAVED_SEARCHES_PER_USER} product searches.` });
      }
      const existing = await get(db, 'SELECT id FROM saved_product_searches WHERE user_id = ? AND filter_signature = ?', [req.user.id, signature]);
      if (existing) return res.status(409).json({ error: 'This search is already saved.' });
      const inserted = await run(db, `
        INSERT INTO saved_product_searches (user_id, filters, filter_signature)
        VALUES (?, ?, ?)
      `, [req.user.id, JSON.stringify(filters), signature]);
      const saved = await get(db, 'SELECT id, filters, active, created_at, updated_at FROM saved_product_searches WHERE id = ?', [inserted.lastID]);
      if (AuditService) void AuditService.record({
        actorUserId: req.user.id,
        actorRole: req.user.role,
        action: 'product_search.saved',
        resourceType: 'saved_product_search',
        resourceId: saved.id,
        metadata: { section: filters.section },
      }).catch(() => undefined);
      return res.status(201).json({ success: true, search: { ...saved, active: Boolean(saved.active), filters } });
    } catch (error) {
      if (error instanceof SavedProductSearchError) return res.status(error.statusCode).json({ error: error.message });
      return res.status(500).json({ error: 'Unable to save this search.' });
    }
  });

  router.delete('/product-searches/:id', protect, validateIdParams('id'), async (req, res) => {
    try {
      const deleted = await run(db, 'DELETE FROM saved_product_searches WHERE id = ? AND user_id = ?', [req.params.id, req.user.id]);
      if (Number(deleted?.changes || 0) !== 1) return res.status(404).json({ error: 'Saved search not found.' });
      if (AuditService) void AuditService.record({
        actorUserId: req.user.id,
        actorRole: req.user.role,
        action: 'product_search.deleted',
        resourceType: 'saved_product_search',
        resourceId: Number(req.params.id),
      }).catch(() => undefined);
      return res.json({ success: true });
    } catch (_) {
      return res.status(500).json({ error: 'Unable to remove this saved search.' });
    }
  });

  router.get('/products/:id', validateIdParams('id'), (req, res) => {
    db.get(
      `SELECT p.*, u.name as seller_name, u.id as seller_id,
              u.city AS seller_city, u.created_at AS seller_since
       FROM products p
       JOIN users u ON p.seller_id = u.id
       WHERE p.id = ? AND p.status = 'published'
         AND COALESCE(u.marketplace_status, 'active') = 'active'
         AND NOT EXISTS (
           SELECT 1 FROM cod_fulfillments debt
           WHERE debt.seller_id = p.seller_id
             AND debt.commission_payment_status = 'due'
             AND debt.commission_due_at <= CURRENT_TIMESTAMP
         )`,
      [req.params.id],
      (error, product) => {
        if (error) return res.status(500).json({ error: error.message });
        if (!product) return res.status(404).json({ error: 'Product not found' });
        attachMedia([product], (productsWithMedia) => attachSellerTrust(productsWithMedia, ([productWithTrust]) => {
          res.json({ success: true, product: productWithTrust });
        }));
      },
    );
  });

  router.post('/products', protect, requireSeller, validateProductCreate, async (req, res, next) => {
    const { title, description, price, old_price: oldPrice, category, stock, media, condition, origin_city: originCity, preparation_days: preparationDays, marketplace_section: marketplaceSection = 'products', food_channel: foodChannel = null, food_unit: foodUnit = null, food_origin: foodOrigin = '', food_storage: foodStorage = null, ingredients = '', allergen_notes: allergenNotes = '', pickup_available: pickupAvailable = false } = req.body;
    if (!originCity) return sendListingQualityError(res, 'origin_city', 'Dispatch city is required so buyers know where the parcel starts.');
    const listingMediaError = listingMediaQualityError(media, condition || 'new');
    if (listingMediaError) return sendListingQualityError(res, 'media', listingMediaError);
    try {
      const priceMinor = Money.toMinor(price);
      const oldPriceMinor = oldPrice === undefined ? null : Money.toMinor(oldPrice);
      const productId = await withTransaction(db, async transaction => {
        const inserted = await run(transaction, `
          INSERT INTO products
            (title, description, price, old_price, price_minor, old_price_minor, delivery_fee, delivery_fee_minor,
             category, stock, seller_id, condition, origin_city, preparation_days, estimated_delivery_days,
             marketplace_section, food_channel, food_unit, food_origin, food_storage, ingredients, allergen_notes, pickup_available)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `, [
          title, description, Money.fromMinor(priceMinor),
          oldPriceMinor === null ? null : Money.fromMinor(oldPriceMinor), priceMinor, oldPriceMinor,
          0, 0, category, stock, req.user.id, condition || 'new',
          // This legacy estimate remains populated for schema compatibility.
          // COD Operations sets the actual buyer deadline per order.
          originCity || '', preparationDays ?? 1, 3,
          marketplaceSection, foodChannel, foodUnit, foodOrigin, foodStorage, ingredients, allergenNotes, pickupAvailable ? 1 : 0,
        ]);
        for (const [index, item] of media.entries()) {
          await run(transaction,
            'INSERT INTO product_media (product_id, media_type, media_url, display_order, is_primary) VALUES (?, ?, ?, ?, ?)',
            [inserted.lastID, item.type, item.url, index, index === 0 ? 1 : 0]);
        }
        return inserted.lastID;
      });
      const createdProduct = {
        id: productId,
        seller_id: req.user.id,
        title,
        description,
        category,
        condition: condition || 'new',
        origin_city: originCity,
        price_minor: priceMinor,
        marketplace_section: marketplaceSection,
        rating: 0,
      };
      // Notify saved-search subscribers only after the listing and media commit.
      void notifyMatchingProductSearches({ db, NotificationService, product: createdProduct })
        .catch((notifyError) => console.error('Saved search notification error:', notifyError.message));
      return res.json({ success: true, product: { ...req.body, id: productId } });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/products/:id', protect, requireSeller, validateIdParams('id'), validateProductUpdate, (req, res) => {
    const { title, description, price, old_price: oldPrice, category, stock, media, condition, origin_city: originCity, preparation_days: preparationDays, marketplace_section: marketplaceSection, food_channel: foodChannel, food_unit: foodUnit, food_origin: foodOrigin, food_storage: foodStorage, ingredients, allergen_notes: allergenNotes, pickup_available: pickupAvailable } = req.body;
    const priceMinor = price === undefined ? undefined : Money.toMinor(price);
    const oldPriceMinor = oldPrice === undefined ? undefined : Money.toMinor(oldPrice);

    db.get('SELECT seller_id, condition FROM products WHERE id = ?', [req.params.id], (lookupError, product) => {
      if (lookupError || !product) return res.status(404).json({ error: 'Product not found' });
      if (product.seller_id !== req.user.id && !isAdmin(req.user)) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const validateEffectiveMedia = (effectiveMedia) => {
        const listingMediaError = listingMediaQualityError(effectiveMedia, condition || product.condition || 'new');
        if (listingMediaError) return sendListingQualityError(res, 'media', listingMediaError);

        return db.run(
        `UPDATE products SET
           title = COALESCE(?, title),
           description = COALESCE(?, description),
           price = COALESCE(?, price),
           old_price = COALESCE(?, old_price),
           price_minor = COALESCE(?, price_minor),
           old_price_minor = COALESCE(?, old_price_minor),
           category = COALESCE(?, category),
           stock = COALESCE(?, stock),
           condition = COALESCE(?, condition),
           origin_city = COALESCE(?, origin_city),
           preparation_days = COALESCE(?, preparation_days),
           marketplace_section = COALESCE(?, marketplace_section),
           food_channel = COALESCE(?, food_channel),
           food_unit = COALESCE(?, food_unit),
           food_origin = COALESCE(?, food_origin),
           food_storage = COALESCE(?, food_storage),
           ingredients = COALESCE(?, ingredients),
           allergen_notes = COALESCE(?, allergen_notes),
           pickup_available = COALESCE(?, pickup_available)
         WHERE id = ?`,
        [
          title,
          description,
          priceMinor === undefined ? undefined : Money.fromMinor(priceMinor),
          oldPriceMinor === undefined ? undefined : Money.fromMinor(oldPriceMinor),
          priceMinor,
          oldPriceMinor,
          category,
          stock,
          condition,
          originCity,
          preparationDays,
          marketplaceSection,
          foodChannel,
          foodUnit,
          foodOrigin,
          foodStorage,
          ingredients,
          allergenNotes,
          pickupAvailable === undefined ? undefined : (pickupAvailable ? 1 : 0),
          req.params.id,
        ],
          (updateError) => {
          if (updateError) return res.status(400).json({ error: updateError.message });
          // Omitted media means a normal partial edit. Do not erase existing
          // images unless the seller explicitly supplied a replacement list.
          if (media === undefined) return res.json({ success: true, message: 'Product updated' });

          db.run('DELETE FROM product_media WHERE product_id = ?', [req.params.id], (deleteError) => {
            if (deleteError) return res.status(500).json({ error: 'Unable to update product media.' });
            if (!media.length) return res.json({ success: true, message: 'Product updated' });

            let inserted = 0;
            let failed = false;
            media.forEach((item, index) => {
              db.run(
                'INSERT INTO product_media (product_id, media_type, media_url, display_order, is_primary) VALUES (?, ?, ?, ?, ?)',
                [req.params.id, item.type, item.url, index, index === 0 ? 1 : 0],
                (mediaError) => {
                  if (failed) return;
                  if (mediaError) {
                    failed = true;
                    return res.status(500).json({ error: 'Unable to save product media.' });
                  }
                  inserted += 1;
                  if (inserted === media.length) return res.json({ success: true, message: 'Product updated' });
                },
              );
            });
          });
          },
        );
      };

      // A seller may change either the media or the condition. Validate the
      // resulting listing in both cases so a crafted partial update cannot
      // downgrade the evidence required for Used as New or Joutiya listings.
      if (media !== undefined) return validateEffectiveMedia(media);
      if (condition !== undefined && condition !== product.condition) {
        return db.all(
          'SELECT media_url AS url, media_type AS type FROM product_media WHERE product_id = ? ORDER BY display_order, id',
          [req.params.id],
          (mediaError, existingMedia) => {
            if (mediaError) return res.status(500).json({ error: 'Unable to verify existing listing media.' });
            return validateEffectiveMedia(existingMedia || []);
          },
        );
      }
      return validateEffectiveMedia([{ type: 'image' }, ...Array(requiredListingPhotos(product.condition || 'new') - 1).fill({ type: 'image' })]);
    });
  });

  router.delete('/products/:id', protect, requireSeller, validateIdParams('id'), async (req, res) => {
    const get = (sql, params) => new Promise((resolve, reject) => db.get(sql, params, (error, row) => (error ? reject(error) : resolve(row))));
    const all = (sql, params) => new Promise((resolve, reject) => db.all(sql, params, (error, rows) => (error ? reject(error) : resolve(rows || []))));
    const run = (sql, params) => new Promise((resolve, reject) => db.run(sql, params, function onRun(error) {
      if (error) reject(error);
      else resolve({ changes: this.changes });
    }));

    try {
      const product = await get('SELECT seller_id FROM products WHERE id = ?', [req.params.id]);
      if (!product) return res.status(404).json({ error: 'Product not found' });
      if (Number(product.seller_id) !== Number(req.user.id) && !isAdmin(req.user)) {
        return res.status(403).json({ error: 'Not authorized' });
      }

      const activeFulfillments = await all(`
        SELECT DISTINCT f.id, f.order_id, f.status, f.delivery_partner_pickup_at, o.user_id AS buyer_id
        FROM cod_fulfillments f
        JOIN order_items oi ON oi.order_id = f.order_id
        JOIN orders o ON o.id = f.order_id
        WHERE oi.product_id = ?
          AND f.status IN ('pending_confirmation', 'confirmed', 'shipped')
      `, [req.params.id]);
      const collectedOrInTransit = activeFulfillments.filter((fulfillment) => (
        fulfillment.status === 'shipped' || fulfillment.delivery_partner_pickup_at
      ));
      if (collectedOrInTransit.length > 0) {
        return res.status(409).json({
          error: 'This listing has a parcel already collected by the delivery network. Finish its delivery or record its return before removing the listing.',
        });
      }
      if (activeFulfillments.length > 0 && Number(product.seller_id) !== Number(req.user.id)) {
        return res.status(409).json({
          error: 'This listing has open COD orders. The seller must cancel them before an administrator can remove the listing.',
        });
      }

      // Deleting a listing is an explicit seller cancellation for every COD
      // parcel that has not reached Toufiq. The service performs the stock,
      // order, settlement, and history updates atomically per fulfillment.
      for (const fulfillment of activeFulfillments) {
        await CodFulfillmentService.sellerAction({
          fulfillmentId: fulfillment.id,
          sellerId: product.seller_id,
          action: 'cancel',
          note: 'Listing removed by seller before delivery-partner pickup.',
        });
        if (NotificationService) {
          void NotificationService.create({
            userId: fulfillment.buyer_id,
            kind: 'order.cancelled',
            title: 'Order cancelled by seller',
            body: 'The seller removed this listing before delivery-partner pickup. No COD payment is due.',
            href: `/orders/${fulfillment.order_id}`,
            metadata: { orderId: fulfillment.order_id, fulfillmentId: fulfillment.id },
          }).catch(() => undefined);
        }
      }

      const orderCount = await get('SELECT COUNT(*) AS count FROM order_items WHERE product_id = ?', [req.params.id]);
      // Order items are immutable. A listing with any order history is ended
      // after safe pre-pickup cancellations, not physically deleted.
      if (Number(orderCount?.count || 0) > 0) {
        await run("UPDATE products SET status = 'ended', stock = 0 WHERE id = ?", [req.params.id]);
        if (AuditService) void AuditService.record({
          actorUserId: req.user.id,
          actorRole: req.user.role,
          action: 'product.archived',
          resourceType: 'product',
          resourceId: req.params.id,
          metadata: { cancelledFulfillments: activeFulfillments.length },
        }).catch(() => undefined);
        return res.json({
          success: true,
          archived: true,
          cancelledFulfillments: activeFulfillments.length,
          message: activeFulfillments.length
            ? 'Product removed from sale and its unpicked COD order was cancelled safely.'
            : 'Product removed from sale. Its completed order history was kept safely.',
        });
      }

      await run("UPDATE products SET status = 'ended', stock = 0 WHERE id = ?", [req.params.id]);
      await run('DELETE FROM cart WHERE product_id = ?', [req.params.id]);
      try {
        await run('DELETE FROM products WHERE id = ?', [req.params.id]);
        return res.json({ success: true, deleted: true, message: 'Product deleted.' });
      } catch (error) {
        if (/foreign key|constraint/i.test(error.message || '')) {
          return res.json({ success: true, archived: true, message: 'Product removed from sale. Its order history was kept safely.' });
        }
        throw error;
      }
    } catch (error) {
      const status = /fulfilment changed|unshipped COD order|invalid status/i.test(error.message || '') ? 409 : 500;
      return res.status(status).json({ error: error.message || 'Could not delete this product.' });
    }
  });

  router.get('/my-products', protect, requireSeller, (req, res) => {
    const section = req.query.section || 'products';
    if (!['products', 'mida'].includes(section)) return res.status(422).json({ error: 'Invalid marketplace section.' });
    db.all(
      `SELECT p.*, u.name as seller_name
       FROM products p
       JOIN users u ON p.seller_id = u.id
       WHERE p.seller_id = ? AND COALESCE(p.marketplace_section, 'products') = ?`,
      [req.user.id, section],
      (error, products) => {
        if (error) return res.status(500).json({ error: error.message });
        attachMedia(products, (productsWithMedia) => {
          res.json({ success: true, products: productsWithMedia });
        });
      },
    );
  });

  // A storefront intentionally exposes only seller-facing marketplace data.
  // Contact details, roles, and account controls remain private even though a
  // public listing links here.
  router.get('/sellers/:id/storefront', validateIdParams('id'), (req, res) => {
    const requestedPage = Number.parseInt(req.query.page, 10) || 1;
    const requestedLimit = Number.parseInt(req.query.limit, 10) || 24;
    if (requestedPage < 1 || requestedLimit < 1 || requestedLimit > 48) {
      return res.status(422).json({ error: 'page must be positive and limit must be between 1 and 48.' });
    }
    const offset = (requestedPage - 1) * requestedLimit;
    const sellerId = Number(req.params.id);
    const visibleListingClause = `p.status = 'published' AND NOT EXISTS (
      SELECT 1 FROM cod_fulfillments debt
      WHERE debt.seller_id = p.seller_id
        AND debt.commission_payment_status = 'due'
        AND debt.commission_due_at <= CURRENT_TIMESTAMP
    )`;

    db.get(
      `SELECT u.id, u.name, u.bio, u.city, u.country, u.seller_type,
              u.profilePicture AS profile_picture,
              u.created_at AS seller_since,
              COUNT(p.id) AS product_count,
              COALESCE(SUM(COALESCE(p.review_count, 0)), 0) AS review_count,
              COALESCE(
                ROUND(
                  CAST(SUM(COALESCE(p.rating, 0) * COALESCE(p.review_count, 0)) AS NUMERIC)
                  / NULLIF(SUM(COALESCE(p.review_count, 0)), 0),
                  1
                ),
                0
              ) AS average_rating,
              COALESCE((
                SELECT COUNT(*) FROM cod_fulfillments f
                WHERE f.seller_id = u.id AND f.source = 'product' AND f.status = 'delivered'
              ), 0) AS delivered_orders,
              COALESCE((
                SELECT COUNT(*) FROM product_reviews r
                JOIN products reviewed_product ON reviewed_product.id = r.product_id
                WHERE reviewed_product.seller_id = u.id AND r.order_id IS NOT NULL
              ), 0) AS verified_review_count,
              COALESCE((
                SELECT AVG(r.rating) FROM product_reviews r
                JOIN products reviewed_product ON reviewed_product.id = r.product_id
                WHERE reviewed_product.seller_id = u.id AND r.order_id IS NOT NULL
              ), 0) AS verified_average_rating
       FROM users u
       LEFT JOIN products p ON p.seller_id = u.id AND ${visibleListingClause}
       WHERE u.id = ? AND COALESCE(u.marketplace_status, 'active') = 'active'
       GROUP BY u.id, u.name, u.bio, u.city, u.country, u.seller_type, u.profilePicture, u.created_at`,
      [sellerId],
      (sellerError, seller) => {
        if (sellerError) return res.status(500).json({ error: 'Unable to load this seller storefront.' });
        if (!seller) return res.status(404).json({ error: 'Seller storefront not found.' });

        db.get(
          `SELECT COUNT(*) AS total FROM products p WHERE p.seller_id = ? AND ${visibleListingClause}`,
          [sellerId],
          (countError, countResult) => {
            if (countError) return res.status(500).json({ error: 'Unable to load this seller storefront.' });
            const total = Number(countResult?.total || 0);
            db.all(
              `SELECT p.*, u.name AS seller_name, u.id AS seller_id
               FROM products p
               JOIN users u ON u.id = p.seller_id
               WHERE p.seller_id = ? AND ${visibleListingClause}
               ORDER BY p.created_at DESC
               LIMIT ? OFFSET ?`,
              [sellerId, requestedLimit, offset],
              (productsError, products) => {
                if (productsError) return res.status(500).json({ error: 'Unable to load this seller storefront.' });
                return attachMedia(products || [], (productsWithMedia) => res.json({
                  success: true,
                  seller: {
                    id: seller.id,
                    name: seller.name,
                    bio: seller.bio || '',
                    city: seller.city || '',
                    country: seller.country || '',
                    sellerType: seller.seller_type || 'product',
                    profilePicture: seller.profile_picture || '',
                    sellerSince: seller.seller_since,
                    activeListings: Number(seller.product_count || 0),
                    reviewCount: Number(seller.review_count || 0),
                    averageRating: Number(seller.average_rating || 0),
                    trust: buildSellerTrust({
                      sellerSince: seller.seller_since,
                      deliveredOrders: seller.delivered_orders,
                      verifiedReviewCount: seller.verified_review_count,
                      verifiedAverageRating: seller.verified_average_rating,
                    }),
                  },
                  products: productsWithMedia,
                  pagination: {
                    page: requestedPage,
                    limit: requestedLimit,
                    total,
                    totalPages: Math.ceil(total / requestedLimit),
                  },
                }));
              },
            );
          },
        );
      },
    );
  });

  router.get('/products/:id/reviews', validateIdParams('id'), (req, res) => {
    db.all(
      `SELECT r.id, r.product_id, r.user_id, r.rating, r.comment, r.created_at,
              r.seller_reply, r.seller_reply_at,
              CASE WHEN r.order_id IS NULL THEN 0 ELSE 1 END AS verified_purchase,
              u.name AS user_name
       FROM product_reviews r
       JOIN users u ON r.user_id = u.id
       WHERE r.product_id = ?
       ORDER BY r.created_at DESC`,
      [req.params.id],
      (error, reviews) => {
        if (error) return res.status(500).json({ error: error.message });
        return res.json({ success: true, reviews });
      },
    );
  });

  router.get('/products/:id/review-eligibility', protect, validateIdParams('id'), (req, res) => {
    getReviewEligibility(req.params.id, req.user.id, (error, eligibility) => {
      if (error) return res.status(500).json({ error: 'Unable to verify review eligibility.' });
      return res.json({ success: true, ...eligibility });
    });
  });

  router.post('/products/:id/reports', protect, validateIdParams('id'), (req, res) => {
    const reason = String(req.body?.reason || '').trim().toLowerCase();
    const details = String(req.body?.details || '').trim();
    if (!reportReasons.has(reason) || details.length < 10 || details.length > 1_000) {
      return res.status(422).json({ error: 'Choose a report reason and provide 10 to 1000 characters of detail.' });
    }
    db.get('SELECT seller_id FROM products WHERE id = ?', [req.params.id], (productError, product) => {
      if (productError) return res.status(500).json({ error: 'Unable to verify this listing.' });
      if (!product) return res.status(404).json({ error: 'Product not found.' });
      if (Number(product.seller_id) === Number(req.user.id)) return res.status(403).json({ error: 'You cannot report your own listing.' });
      db.get("SELECT id FROM product_reports WHERE product_id = ? AND reporter_id = ? AND status = 'pending'", [req.params.id, req.user.id], (lookupError, existing) => {
        if (lookupError) return res.status(500).json({ error: 'Unable to submit this report.' });
        if (existing) return res.status(409).json({ error: 'You already have a report under review for this listing.' });
        db.run('INSERT INTO product_reports (product_id, reporter_id, reason, details) VALUES (?, ?, ?, ?)', [req.params.id, req.user.id, reason, details], async function onReportCreated(insertError) {
          if (insertError) return res.status(500).json({ error: 'Unable to submit this report.' });
          if (AuditService) void AuditService.record({ actorUserId: req.user.id, actorRole: req.user.role, action: 'product.reported', resourceType: 'product_report', resourceId: this.lastID, metadata: { productId: Number(req.params.id), reason } }).catch(() => undefined);
          if (NotificationService) void NotificationService.createForRoles(['admin', 'super_admin'], {
            kind: 'moderation.report_created',
            title: 'New product report',
            body: 'A listing was reported and is ready for moderation review.',
            href: '/admin/product-reports',
            metadata: { productId: Number(req.params.id), reportId: this.lastID, reason },
          }).catch(() => undefined);
          return res.status(201).json({ success: true, message: 'Thanks. Our team will review this listing.', reportId: this.lastID });
        });
      });
    });
  });

  router.get('/admin/product-reports', protect, (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Administrator access is required.' });
    db.all(`SELECT r.id, r.reason, r.details, r.status, r.resolution_note, r.created_at,
                   p.id AS product_id, p.title AS product_title, p.status AS product_status,
                   reporter.name AS reporter_name, reviewer.name AS reviewer_name
            FROM product_reports r
            JOIN products p ON p.id = r.product_id
            JOIN users reporter ON reporter.id = r.reporter_id
            LEFT JOIN users reviewer ON reviewer.id = r.reviewed_by
            ORDER BY CASE r.status WHEN 'pending' THEN 0 ELSE 1 END, r.created_at ASC`, [], (error, reports) => {
      if (error) return res.status(500).json({ error: 'Unable to load moderation reports.' });
      return res.json({ success: true, reports });
    });
  });

  router.patch('/admin/product-reports/:id', protect, validateIdParams('id'), (req, res) => {
    if (!isAdmin(req.user)) return res.status(403).json({ error: 'Administrator access is required.' });
    const decision = String(req.body?.decision || '').trim();
    const note = String(req.body?.note || '').trim();
    if (!['dismiss', 'warn_seller', 'remove_listing', 'suspend_seller'].includes(decision) || note.length < 3 || note.length > 1_000) return res.status(422).json({ error: 'Choose a moderation decision and provide a short note.' });
    db.get(`SELECT r.id, r.product_id, p.seller_id, p.title AS product_title, seller.role AS seller_role
            FROM product_reports r
            JOIN products p ON p.id = r.product_id
            JOIN users seller ON seller.id = p.seller_id
            WHERE r.id = ? AND r.status = 'pending'`, [req.params.id], (lookupError, report) => {
      if (lookupError) return res.status(500).json({ error: 'Unable to review this report.' });
      if (!report) return res.status(404).json({ error: 'Open report not found.' });
      const resolve = () => db.run("UPDATE product_reports SET status = ?, resolution_note = ?, reviewed_by = ?, reviewed_at = CURRENT_TIMESTAMP WHERE id = ? AND status = 'pending'", [decision === 'dismiss' ? 'dismissed' : 'resolved', note, req.user.id, report.id], async function onResolved(updateError) {
        if (updateError || this.changes !== 1) return res.status(409).json({ error: 'This report was already reviewed.' });
        if (AuditService) void AuditService.record({ actorUserId: req.user.id, actorRole: req.user.role, action: `product_report.${decision}`, resourceType: 'product_report', resourceId: report.id, metadata: { productId: report.product_id } }).catch(() => undefined);
        const notificationCopy = {
          warn_seller: {
            title: 'Listing warning',
            body: `rifKANDO reviewed a report about "${report.product_title}". Please correct the issue described in the moderation note.`,
          },
          remove_listing: {
            title: 'Listing removed from sale',
            body: `Your listing "${report.product_title}" was removed after moderation review.`,
          },
          suspend_seller: {
            title: 'Marketplace account suspended',
            body: 'Your marketplace account was suspended after moderation review. Contact rifKANDO support if you believe this is an error.',
          },
          dismiss: {
            title: 'Listing report reviewed',
            body: `A report about "${report.product_title}" was reviewed and dismissed.`,
          },
        }[decision];
        if (NotificationService) void NotificationService.create({
          userId: report.seller_id,
          kind: `moderation.report_${decision}`,
          title: notificationCopy.title,
          body: notificationCopy.body,
          href: '/seller/dashboard/products',
          metadata: { productId: report.product_id, reportId: report.id },
        }).catch(() => undefined);
        return res.json({ success: true });
      });
      if (decision === 'dismiss' || decision === 'warn_seller') return resolve();
      if (decision === 'suspend_seller') {
        if (['admin', 'super_admin'].includes(report.seller_role)) {
          return res.status(422).json({ error: 'Administrator accounts cannot be suspended from a listing report.' });
        }
        return db.run(
          `UPDATE users
           SET marketplace_status = 'suspended', marketplace_status_note = ?,
               marketplace_status_updated_at = CURRENT_TIMESTAMP, marketplace_status_updated_by = ?
           WHERE id = ? AND COALESCE(marketplace_status, 'active') <> 'suspended'`,
          [note, req.user.id, report.seller_id],
          function onSellerSuspended(suspensionError) {
            if (suspensionError) return res.status(500).json({ error: 'Unable to suspend this seller.' });
            return db.run("UPDATE products SET status = 'ended', stock = 0 WHERE seller_id = ? AND status = 'published'", [report.seller_id], (productsError) => {
              if (productsError) return res.status(500).json({ error: 'Seller suspended, but active listings could not be removed.' });
              return db.run("UPDATE auth_sessions SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP), revocation_reason = COALESCE(revocation_reason, 'marketplace_suspension') WHERE user_id = ?", [report.seller_id], (sessionsError) => {
                if (sessionsError) return res.status(500).json({ error: 'Seller suspended, but active sessions could not be revoked.' });
                return resolve();
              });
            });
          },
        );
      }
      db.run("UPDATE products SET status = 'ended', stock = 0 WHERE id = ?", [report.product_id], (productError) => {
        if (productError) return res.status(500).json({ error: 'Unable to remove this listing from sale.' });
        return resolve();
      });
    });
  });

  router.put('/products/:productId/reviews/:reviewId/reply', protect, validateIdParams('productId', 'reviewId'), validateSellerReviewReply, (req, res) => {
    const productId = Number(req.params.productId);
    const reviewId = Number(req.params.reviewId);
    db.get(
      `SELECT r.id, r.product_id, r.user_id AS buyer_id, p.seller_id
       FROM product_reviews r
       JOIN products p ON p.id = r.product_id
       WHERE r.id = ? AND r.product_id = ?`,
      [reviewId, productId],
      (lookupError, review) => {
        if (lookupError) return res.status(500).json({ error: 'Unable to load this review.' });
        if (!review) return res.status(404).json({ error: 'Review not found.' });
        if (Number(review.seller_id) !== Number(req.user.id)) return res.status(403).json({ error: 'Only this product seller can reply to the review.' });
        return db.run(
          `UPDATE product_reviews
           SET seller_reply = ?, seller_reply_at = CURRENT_TIMESTAMP, seller_reply_by = ?
           WHERE id = ? AND product_id = ?`,
          [req.body.reply, req.user.id, reviewId, productId],
          async function onReplySaved(updateError) {
            if (updateError || this.changes !== 1) return res.status(500).json({ error: 'Unable to save the seller reply.' });
            if (AuditService) void AuditService.record({
              actorUserId: req.user.id,
              actorRole: req.user.role,
              action: 'product_review.seller_reply_saved',
              resourceType: 'product_review',
              resourceId: reviewId,
              metadata: { productId },
            }).catch(() => undefined);
            if (NotificationService) void NotificationService.create({
              userId: review.buyer_id,
              kind: 'product_review.seller_reply',
              title: 'Seller replied to your review',
              body: 'The seller replied to your product review.',
              href: `/product/${productId}`,
              metadata: { productId, reviewId },
            }).catch(() => undefined);
            return res.json({ success: true, sellerReply: req.body.reply });
          },
        );
      },
    );
  });

  const submitDeliveredOrderReview = (req, res) => {
    const productId = req.params.id;
    const { rating, comment } = req.body;
    getReviewEligibility(productId, req.user.id, (eligibilityError, eligibility) => {
      if (eligibilityError) return res.status(500).json({ error: 'Unable to verify review eligibility.' });
      if (!eligibility.eligible) {
        return res.status(eligibility.reason === 'already_reviewed' ? 409 : 403).json({
          error: eligibility.reason === 'already_reviewed'
            ? 'You have already reviewed this product.'
            : 'Only the buyer of a delivered COD order can review this product.',
          reason: eligibility.reason,
        });
      }
      return db.run(
        'INSERT INTO product_reviews (product_id, user_id, order_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
        [productId, req.user.id, eligibility.orderId, rating, comment || ''],
        function onReviewCreated(insertError) {
          if (insertError) {
            if (/unique|duplicate/i.test(insertError.message || '')) {
              return res.status(409).json({ error: 'You have already reviewed this product.', reason: 'already_reviewed' });
            }
            return res.status(500).json({ error: 'Unable to save your review.' });
          }
          return refreshProductReviewSummary(productId, (summaryError, summary) => {
            if (summaryError) return res.status(500).json({ error: 'Your review was saved, but its summary could not be refreshed.' });
            if (AuditService) void AuditService.record({
              actorUserId: req.user.id,
              actorRole: req.user.role,
              action: 'product.review_created',
              resourceType: 'product_review',
              resourceId: this.lastID,
              metadata: { productId: Number(productId), orderId: eligibility.orderId, fulfillmentId: eligibility.fulfillmentId },
            }).catch(() => undefined);
            return res.status(201).json({
              success: true,
              message: 'Review added.',
              review: { id: this.lastID, verifiedPurchase: true },
              summary,
            });
          });
        },
      );
    });
  };

  router.post('/products/:id/reviews', protect, validateIdParams('id'), validateProductReview, submitDeliveredOrderReview);
  // Keep the former singular endpoint safe for older deployed clients.
  router.post('/products/:id/review', protect, validateIdParams('id'), validateProductReview, submitDeliveredOrderReview);

  return router;
};

module.exports = createProductRoutes;
